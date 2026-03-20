const express = require('express');
const router = express.Router();
const multer = require('multer');
const XLSX = require('xlsx');
const path = require('path');
const { pool } = require('../db');

const upload = multer({ dest: path.join(__dirname, '../uploads/') });

const REQ_COLS = [
  'Product_SKU', 'Component_ID', 'Component_Name', 'Packaging_Assembly_ID',
  'Material_Category', 'Packaging_Level'
];

function processRows(rows, filename) {
  const valid = [], invalid = [], warnings = [];
  const seen = new Map();

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    const sourceRow = i + 2; // header + 1-index
    const errs = [];

    if (!row.Product_SKU) errs.push('Missing Product_SKU');
    if (!row.Component_ID) errs.push('Missing Component_ID');

    const key = `${row.Product_SKU}_${row.Component_ID}`;
    if (seen.has(key)) {
      warnings.push({ row: sourceRow, message: `Duplicate key Product_SKU+Component_ID: ${key}` });
    } else {
      seen.set(key, sourceRow);
    }

    if (errs.length > 0) {
      invalid.push({ row: sourceRow, errors: errs });
    } else {
      valid.push({
        product_sku: String(row.Product_SKU || '').trim(),
        intended_end_user: String(row.Intended_End_User || '').trim(),
        regulatory_end_use_category: String(row.Regulatory_End_Use_Category || '').trim(),
        pack_size: String(row.Pack_Size || '').trim(),
        packaging_assembly_id: String(row.Packaging_Assembly_ID || '').trim(),
        component_name: String(row.Component_Name || '').trim(),
        component_id: String(row.Component_ID || '').trim(),
        material_category: String(row.Material_Category || '').trim(),
        material_subtype: String(row.Material_Subtype || '').trim(),
        total_component_weight_g: parseFloat(row.Total_Component_Weight_in_Packaging_Assembly_G) || null,
        packaging_level: String(row.Packaging_Level || '').trim(),
        flexible_plastic: String(row['Flexible_Plastic?'] || '').trim(),
        component_colour: String(row.Component_Colour || '').trim(),
        post_consumer_recycled_content_pct: parseFloat(row['Post-Consumer_Recycled_Content_(%)']) || null,
        recycled_content_certification: String(row['Recycled_Content_Certification_(EN_15343)'] || '').trim(),
        contact_with_dangerous_goods: String(row['Contact_with_Dangerous_Goods?'] || '').trim(),
        packaging_format: String(row.Packaging_Format || '').trim(),
        source_file: filename,
        source_row: sourceRow,
      });
    }
  }

  return { valid, invalid, warnings };
}

router.post('/upload', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'No file uploaded' });

    const wb = XLSX.readFile(req.file.path);
    const rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]]);

    if (!rows.length) return res.status(400).json({ error: 'File is empty' });

    const cols = Object.keys(rows[0]);
    const missing = REQ_COLS.filter(c => !cols.includes(c));
    if (missing.length) {
      return res.status(400).json({ error: `Missing required columns: ${missing.join(', ')}` });
    }

    const { valid, invalid, warnings } = processRows(rows, req.file.originalname);

    // full replace for simplicity
    await pool.query('DELETE FROM existing_packaging_master');

    if (valid.length > 0) {
      for (const r of valid) {
        await pool.query(
          `INSERT INTO existing_packaging_master (product_sku,intended_end_user,regulatory_end_use_category,pack_size,packaging_assembly_id,component_name,component_id,material_category,material_subtype,total_component_weight_g,packaging_level,flexible_plastic,component_colour,post_consumer_recycled_content_pct,recycled_content_certification,contact_with_dangerous_goods,packaging_format,source_file,source_row)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19)`,
          [r.product_sku,r.intended_end_user,r.regulatory_end_use_category,r.pack_size,r.packaging_assembly_id,r.component_name,r.component_id,r.material_category,r.material_subtype,r.total_component_weight_g,r.packaging_level,r.flexible_plastic,r.component_colour,r.post_consumer_recycled_content_pct,r.recycled_content_certification,r.contact_with_dangerous_goods,r.packaging_format,r.source_file,r.source_row]
        );
      }
    }

    res.json({
      message: 'Upload successful',
      summary: { total_rows: rows.length, valid_rows: valid.length, invalid_rows: invalid.length, warnings: warnings.length },
      invalid, warnings
    });
  } catch (err) {
    console.error('EPM upload error:', err);
    res.status(500).json({ error: err.message });
  }
});

router.get('/data', async (req, res) => {
  try {
    const dbRes = await pool.query('SELECT * FROM existing_packaging_master ORDER BY product_sku, component_id');
    res.json({ data: dbRes.rows, total: dbRes.rowCount });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/search', async (req, res) => {
  const { sku } = req.query;
  if (!sku) return res.status(400).json({ error: 'sku parameter required' });

  try {
    const dbRes = await pool.query(
      `SELECT * FROM existing_packaging_master WHERE LOWER(product_sku) LIKE LOWER($1) ORDER BY component_id`,
      [`%${sku}%`]
    );

    res.json({
      found: dbRes.rowCount > 0,
      sku_searched: sku,
      match_count: dbRes.rowCount,
      records: dbRes.rows,
      linked_component_ids: [...new Set(dbRes.rows.map(r => r.component_id))],
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
