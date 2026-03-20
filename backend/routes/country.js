const express = require('express');
const router = express.Router();
const multer = require('multer');
const XLSX = require('xlsx');
const path = require('path');
const { pool } = require('../db');

const upload = multer({ dest: path.join(__dirname, '../uploads/') });

router.post('/upload/packaging', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'No file uploaded' });

    const wb = XLSX.readFile(req.file.path);
    const rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]]);

    if (!rows.length) return res.status(400).json({ error: 'File is empty' });
    if (!Object.keys(rows[0]).includes('Component_ID')) {
      return res.status(400).json({ error: 'Missing required column: Component_ID' });
    }

    const valid = [], invalid = [], warnings = [];
    const seen = new Set();

    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      const sourceRow = i + 2;
      
      if (!row.Component_ID) {
        invalid.push({ row: sourceRow, errors: ['Missing Component_ID'] });
        continue;
      }
      
      const cid = String(row.Component_ID).trim();
      if (seen.has(cid)) {
        warnings.push({ row: sourceRow, message: `Duplicate Component_ID: ${cid}` });
      }
      seen.add(cid);
      
      valid.push({
        component_id: cid,
        packaging_flag: String(row['Packaging_Flag?'] || '').trim(),
        use_type_flag: String(row.Use_Type_Flag || '').trim(),
        source_file: req.file.originalname,
        source_row: sourceRow,
      });
    }

    // find orphans
    const epmRes = await pool.query('SELECT DISTINCT LOWER(TRIM(component_id)) as cid FROM existing_packaging_master');
    const epmCache = new Set(epmRes.rows.map(r => r.cid));
    const orphans = valid.filter(r => !epmCache.has(r.component_id.toLowerCase())).map(r => r.component_id);

    await pool.query('DELETE FROM new_packaging_data');
    for (const r of valid) {
      await pool.query(
        `INSERT INTO new_packaging_data (component_id, packaging_flag, use_type_flag, source_file, source_row) VALUES ($1,$2,$3,$4,$5)`,
        [r.component_id, r.packaging_flag, r.use_type_flag, r.source_file, r.source_row]
      );
    }

    res.json({
      message: 'New Packaging Data uploaded',
      summary: { total_rows: rows.length, valid_rows: valid.length, invalid_rows: invalid.length, warnings: warnings.length, unmatched_components: orphans.length },
      invalid, warnings,
      unmatched_components: orphans,
    });
  } catch (err) {
    console.error('NPD upload err:', err);
    res.status(500).json({ error: err.message });
  }
});

router.post('/upload/sales', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'No file uploaded' });

    const wb = XLSX.readFile(req.file.path);
    const rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]]);

    if (!rows.length) return res.status(400).json({ error: 'File is empty' });
    if (!Object.keys(rows[0]).includes('Product_SKU')) {
      return res.status(400).json({ error: 'Missing required column: Product_SKU' });
    }

    const valid = [], invalid = [], warnings = [];

    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      const sourceRow = i + 2;
      
      if (!row.Product_SKU) {
        invalid.push({ row: sourceRow, errors: ['Missing Product_SKU'] });
        continue;
      }
      
      valid.push({
        product_sku: String(row.Product_SKU).trim(),
        sold_qty_uom: parseFloat(row.Sold_Qty_UOM) || 0,
        source_file: req.file.originalname,
        source_row: sourceRow,
      });
    }

    // find orphans
    const epmRes = await pool.query('SELECT DISTINCT LOWER(TRIM(product_sku)) as sku FROM existing_packaging_master');
    const epmCache = new Set(epmRes.rows.map(r => r.sku));
    const orphans = [...new Set(valid.filter(r => !epmCache.has(r.product_sku.toLowerCase())).map(r => r.product_sku))];

    await pool.query('DELETE FROM sales_data');
    for (const r of valid) {
      await pool.query(
        `INSERT INTO sales_data (product_sku, sold_qty_uom, source_file, source_row) VALUES ($1,$2,$3,$4)`,
        [r.product_sku, r.sold_qty_uom, r.source_file, r.source_row]
      );
    }

    res.json({
      message: 'Sales Data uploaded',
      summary: { total_rows: rows.length, valid_rows: valid.length, invalid_rows: invalid.length, warnings: warnings.length, unmatched_skus: orphans.length },
      invalid, warnings,
      unmatched_skus: orphans,
    });
  } catch (err) {
    console.error('Sales upload err:', err);
    res.status(500).json({ error: err.message });
  }
});

router.get('/combined', async (req, res) => {
  try {
    const dbRes = await pool.query(`SELECT * FROM combined_country_view ORDER BY product_sku, component_id`);

    const [epm, npd, sd] = await Promise.all([
      pool.query('SELECT COUNT(*) FROM existing_packaging_master'),
      pool.query('SELECT COUNT(*) FROM new_packaging_data'),
      pool.query('SELECT COUNT(*) FROM sales_data'),
    ]);

    const orphansNPD = await pool.query(`
      SELECT component_id FROM new_packaging_data
      WHERE LOWER(TRIM(component_id)) NOT IN (SELECT LOWER(TRIM(component_id)) FROM existing_packaging_master)
    `);
    const orphansSales = await pool.query(`
      SELECT DISTINCT product_sku FROM sales_data
      WHERE LOWER(TRIM(product_sku)) NOT IN (SELECT DISTINCT LOWER(TRIM(product_sku)) FROM existing_packaging_master)
    `);

    const skuTots = await pool.query(`
      SELECT product_sku,
        SUM(total_component_weight_g) AS total_weight_g,
        COUNT(DISTINCT component_id) AS component_count,
        MAX(total_sold_qty) AS total_sold_qty
      FROM combined_country_view
      GROUP BY product_sku
      ORDER BY product_sku
    `);

    res.json({
      rows: dbRes.rows,
      total: dbRes.rowCount,
      reconciliation: {
        epm_total: parseInt(epm.rows[0].count, 10),
        npd_total: parseInt(npd.rows[0].count, 10),
        sales_total: parseInt(sd.rows[0].count, 10),
        unmatched_components: orphansNPD.rows.map(r => r.component_id),
        unmatched_skus: orphansSales.rows.map(r => r.product_sku),
      },
      derived: skuTots.rows,
    });
  } catch (err) {
    console.error('Combined view err:', err);
    res.status(500).json({ error: err.message });
  }
});

router.get('/data/:type', async (req, res) => {
  try {
    const table = req.params.type === 'sales' ? 'sales_data' : 'new_packaging_data';
    const order = req.params.type === 'sales' ? 'product_sku' : 'component_id';
    const dbRes = await pool.query(`SELECT * FROM ${table} ORDER BY ${order}`);
    res.json({ data: dbRes.rows, total: dbRes.rowCount });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
