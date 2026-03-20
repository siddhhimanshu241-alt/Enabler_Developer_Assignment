const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const XLSX = require('xlsx');
const { pool } = require('../db');

const upload = multer({ dest: path.join(__dirname, '../uploads/') });

// extraction heuristics: name -> array of regex patterns
const RULES = [
  { field: 'Document_Title', patterns: [/title[:\s]+([^\n]+)/i, /^([^\n]{5,80})/m] },
  { field: 'Date', patterns: [/date[:\s]+([\d\/\-\.]+\s*\d{4})/i, /(\d{1,2}[\/\-\.]\d{1,2}[\/\-\.]\d{2,4})/] },
  { field: 'Product_SKU', patterns: [/sku[:\s]+([A-Z0-9\-]+)/i, /product[\s_]?sku[:\s]+([A-Z0-9\-]+)/i] },
  { field: 'Component_ID', patterns: [/component[\s_]?id[:\s]+([A-Z0-9\-]+)/i, /comp[\s_]?id[:\s]+([A-Z0-9\-]+)/i] },
  { field: 'Material', patterns: [/material[:\s]+([^\n]+)/i] },
  { field: 'Weight_G', patterns: [/weight[:\s]+([\d\.]+)\s*g/i, /(\d+\.?\d*)\s*grams?/i] },
  { field: 'Packaging_Level', patterns: [/packaging[\s_]?level[:\s]+([^\n]+)/i, /(primary|secondary|tertiary)/i] },
  { field: 'Manufacturer', patterns: [/manufacturer[:\s]+([^\n]+)/i, /made by[:\s]+([^\n]+)/i] },
  { field: 'Batch_Number', patterns: [/batch[\s_]?(?:no|number|#)[:\s]+([A-Z0-9\-]+)/i] },
  { field: 'Country_of_Origin', patterns: [/country[\s_]?of[\s_]?origin[:\s]+([^\n]+)/i, /origin[:\s]+([A-Z][a-z]+)/] },
];

function runExtraction(text) {
  return RULES.map(rule => {
    let val = null;
    let match = false;
    for (const pat of rule.patterns) {
      const m = text.match(pat);
      if (m) {
        val = m[1].trim().substring(0, 200);
        match = true;
        break;
      }
    }
    return { field: rule.field, value: val || 'Not found', confidence: match ? 'High' : 'Not extracted' };
  });
}

router.post('/extract', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'No file uploaded' });
    if (!req.file.originalname.toLowerCase().endsWith('.pdf')) {
      return res.status(400).json({ error: 'Only PDF files are accepted' });
    }

    let txt = '';
    try {
      // try formal parse
      const pdfParse = require('pdf-parse');
      const buf = fs.readFileSync(req.file.path);
      const data = await pdfParse(buf);
      txt = data.text;
    } catch (e) {
      // fallback to naive ascii rip
      txt = fs.readFileSync(req.file.path, 'latin1');
    }

    const fields = runExtraction(txt);

    // flush old extraction for this file and save new
    await pool.query('DELETE FROM pdf_extraction_output WHERE source_pdf = $1', [req.file.originalname]);
    for (const f of fields) {
      await pool.query(
        `INSERT INTO pdf_extraction_output (source_pdf, extracted_field, extracted_value, confidence) VALUES ($1,$2,$3,$4)`,
        [req.file.originalname, f.field, f.value, f.confidence]
      );
    }

    // construct the excel download manifest
    const wb = XLSX.utils.book_new();
    const sheetData = [
      ['Field', 'Extracted Value', 'Confidence', 'Source PDF'],
      ...fields.map(f => [f.field, f.value, f.confidence, req.file.originalname])
    ];
    const ws = XLSX.utils.aoa_to_sheet(sheetData);
    ws['!cols'] = [{ wch: 25 }, { wch: 50 }, { wch: 15 }, { wch: 40 }];
    XLSX.utils.book_append_sheet(wb, ws, 'Extracted Data');

    const outName = `extracted_${Date.now()}.xlsx`;
    const outPath = path.join(__dirname, '../uploads/', outName);
    XLSX.writeFile(wb, outPath);

    res.json({
      message: 'Extraction complete',
      source_pdf: req.file.originalname,
      text_length: txt.length,
      fields_extracted: fields.filter(f => f.confidence === 'High').length,
      fields_total: fields.length,
      extracted: fields,
      excel_available: true,
      excel_token: outName,
      assumptions: [
        'Extraction uses regex pattern matching on raw PDF text.',
        'Fields not matching any pattern are marked as "Not found".',
        'Confidence is "High" when a regex pattern matched, otherwise "Not extracted".',
        'The sample output includes 10 standard packaging/compliance fields.',
        'PDF-parse library is used for text extraction; scanned/image PDFs may yield limited text.',
      ],
    });
  } catch (err) {
    console.error('PDF extract error:', err);
    res.status(500).json({ error: err.message });
  }
});

router.get('/download/:token', (req, res) => {
  const target = path.join(__dirname, '../uploads/', req.params.token);
  if (!fs.existsSync(target)) return res.status(404).json({ error: 'File not found' });
  res.download(target, 'extracted_output.xlsx');
});

router.get('/history', async (req, res) => {
  try {
    const dbRes = await pool.query('SELECT * FROM pdf_extraction_output ORDER BY extracted_at DESC LIMIT 100');
    res.json({ data: dbRes.rows });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
