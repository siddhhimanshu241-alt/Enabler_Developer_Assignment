import React, { useState } from 'react';
import FileUploader from '../components/FileUploader.jsx';
import { apiUpload } from '../api.js';
import { FileText, Upload, Search, Info, Download, CheckCircle, XCircle, Clipboard, Layers, AlertTriangle } from '../components/Icons.jsx';

const SCHEMA = {
  Document_Title: 'Name or title of the document',
  Date: 'Document date or issue date',
  Product_SKU: 'Product stock-keeping unit identifier',
  Component_ID: 'Packaging component identifier',
  Material: 'Material type described in the document',
  Weight_G: 'Component or product weight in grams',
  Packaging_Level: 'Primary / Secondary / Tertiary',
  Manufacturer: 'Manufacturer name if present',
  Batch_Number: 'Batch or lot number',
  Country_of_Origin: 'Country of origin',
};

const niceName = str => str.replace(/_/g, ' ');

export default function PDFModule() {
  const [file, setFile] = useState(null);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState(null);

  const processFile = async () => {
    if (!file) return;
    setLoading(true); setErr(null); setResult(null);
    try {
      setResult(await apiUpload('/pdf/extract', file));
    } catch (e) {
      setErr(e.message);
    }
    setLoading(false);
  };

  return (
    <div className="page">
      <div className="page-header">
        <div className="page-title"><FileText /> PDF Extraction</div>
        <div className="page-subtitle">Upload a PDF, extract structured fields, and download a standardized Excel file</div>
      </div>

      <div className="grid-2" style={{ marginBottom: 24 }}>
        <div className="card">
          <div className="card-title"><Info size={16} /> About This Module</div>
          <p style={{ fontSize: 13.5, color: 'var(--fg-muted)', lineHeight: 1.7 }}>
            This module demonstrates semi-structured document extraction. Upload any PDF (packaging specs,
            compliance docs, product sheets) and it will extract 10 standard fields using regex-based
            pattern matching on the document text.
          </p>
          <p style={{ fontSize: 13.5, color: 'var(--fg-muted)', lineHeight: 1.7, marginTop: 10 }}>
            <strong>Approach:</strong> pdf-parse extracts raw text, then field-specific regex patterns are tried in
            order. The first match wins. Unmatched fields are marked "Not found".
          </p>
          <div className="alert alert-warning" style={{ marginTop: 12, marginBottom: 0 }}>
            <AlertTriangle /> Scanned/image-only PDFs will yield minimal text — this is a known limitation of text-based extraction without OCR.
          </div>
        </div>

        <div className="card">
          <div className="card-title"><Clipboard size={16} /> Fields Extracted</div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '4px 16px' }}>
            {Object.entries(SCHEMA).map(([k, v]) => (
              <div key={k} style={{ padding: '6px 0', borderBottom: '1px solid var(--border)' }}>
                <div style={{ fontWeight: 600, fontSize: 12, color: 'var(--fg)' }}>{niceName(k)}</div>
                <div style={{ fontSize: 11.5, color: 'var(--fg-faint)' }}>{v}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="card section">
        <div className="card-title"><Upload size={16} /> Upload PDF for Extraction</div>
        <FileUploader
          onFile={setFile}
          accept=".pdf"
          label="Drop any PDF here — packaging spec, compliance doc, product sheet"
          hint="Text-based PDFs work best. Scanned PDFs require OCR (not included)."
        />
        <div style={{ marginTop: 16 }}>
          <button className="btn btn-primary" onClick={processFile} disabled={!file || loading}>
            {loading ? <><span className="spinner" /> Extracting…</> : <><Search size={15} /> Extract & Standardize</>}
          </button>
        </div>
      </div>

      {err && <div className="alert alert-error"><XCircle /> {err}</div>}

      {result && (
        <>
          <div className="alert alert-success">
            <CheckCircle /> Extraction complete — <strong>{result.fields_extracted}</strong> of {result.fields_total} fields extracted
            from <strong>{result.source_pdf}</strong> ({result.text_length.toLocaleString()} characters of text)
          </div>

          <div className="grid-2 section">
            <div className="card">
              <div className="card-title"><Layers size={16} /> Extracted Fields</div>
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr><th>Field</th><th>Extracted Value</th><th>Confidence</th></tr>
                  </thead>
                  <tbody>
                    {result.extracted.map((e, i) => (
                      <tr key={i}>
                        <td style={{ fontWeight: 600 }}>{niceName(e.field)}</td>
                        <td style={{ color: e.value === 'Not found' ? 'var(--fg-faint)' : 'var(--fg)' }}>{e.value}</td>
                        <td>
                          <span className={`badge ${e.confidence === 'High' ? 'badge-success' : 'badge-neutral'}`}>
                            {e.confidence}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div style={{ marginTop: 16 }}>
                <a className="btn btn-success" href={`/api/pdf/download/${result.excel_token}`} download="extracted_output.xlsx">
                  <Download size={15} /> Download Standardized Excel
                </a>
              </div>
            </div>

            <div className="card">
              <div className="card-title"><Info size={16} /> Assumptions & Limitations</div>
              <ul style={{ paddingLeft: 18, fontSize: 13.5, color: 'var(--fg-muted)', lineHeight: 2 }}>
                {result.assumptions.map((a, i) => <li key={i}>{a}</li>)}
              </ul>

              <div style={{ marginTop: 18 }}>
                <div className="card-title"><Layers size={16} /> Mapping Rules</div>
                <div style={{ fontSize: 13, color: 'var(--fg-muted)', lineHeight: 1.8 }}>
                  <p><strong>Document Title</strong> — Matches label "title:" or first non-empty line ≤80 chars</p>
                  <p><strong>Date</strong> — Matches "date:" label or common date patterns (DD/MM/YYYY)</p>
                  <p><strong>Product SKU</strong> — Matches "sku:" or "product_sku:" labels followed by alphanumeric code</p>
                  <p><strong>Component ID</strong> — Matches "component_id:" or "comp_id:" labels</p>
                  <p><strong>Weight (g)</strong> — Matches numeric weight followed by "g" or "grams"</p>
                  <p><strong>Packaging Level</strong> — Matches label or detects primary/secondary/tertiary keywords</p>
                </div>
              </div>
            </div>
          </div>

          <div className="card">
            <div className="card-title"><FileText size={16} /> Excel Output Schema</div>
            <p style={{ fontSize: 13.5, color: 'var(--fg-muted)', marginBottom: 14 }}>
              The standardized Excel output contains one sheet ("Extracted Data") with these columns:
            </p>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr><th>Column</th><th>Description</th><th>Example</th></tr>
                </thead>
                <tbody>
                  {[
                    ['Field', 'Standard field name', 'Product SKU'],
                    ['Extracted Value', 'Value found in the PDF', 'SKU0042'],
                    ['Confidence', 'High (regex matched) or Not extracted', 'High'],
                    ['Source PDF', 'Original PDF filename for traceability', 'spec_sheet.pdf'],
                  ].map(([col, desc, ex]) => (
                    <tr key={col}>
                      <td style={{ fontWeight: 600 }}>{col}</td>
                      <td style={{ color: 'var(--fg-muted)' }}>{desc}</td>
                      <td className="td-mono" style={{ color: 'var(--fg-faint)' }}>{ex}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
