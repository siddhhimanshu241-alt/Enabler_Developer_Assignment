import React, { useState, useEffect } from 'react';
import FileUploader from '../components/FileUploader.jsx';
import ValidationSummary from '../components/ValidationSummary.jsx';
import { apiUpload, apiGet } from '../api.js';
import { Database, Upload, Eye, Search, ChevronDown, ChevronRight, CheckCircle, XCircle, Link2, RefreshCw, ArrowRight } from '../components/Icons.jsx';

export default function CentralModule() {
  const [tab, setTab] = useState('upload');
  const [file, setFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [uploadResult, setUploadResult] = useState(null);
  const [uploadErr, setUploadErr] = useState(null);
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(false);
  const [searchQ, setSearchQ] = useState('');
  const [searchRes, setSearchRes] = useState(null);
  const [searching, setSearching] = useState(false);
  const [expanded, setExpanded] = useState(null);

  const fetchData = () => {
    setLoading(true);
    apiGet('/central/data')
      .then(r => setData(r.data))
      .catch(() => setData([]))
      .finally(() => setLoading(false));
  };

  useEffect(() => { if (tab === 'view') fetchData(); }, [tab]);

  const doUpload = async () => {
    if (!file) return;
    setUploading(true); setUploadErr(null); setUploadResult(null);
    try {
      setUploadResult(await apiUpload('/central/upload', file));
    } catch (e) {
      setUploadErr(e.message);
    }
    setUploading(false);
  };

  const doSearch = async () => {
    const q = searchQ.trim();
    if (!q) return;
    setSearching(true); setSearchRes(null);
    try {
      setSearchRes(await apiGet(`/central/search?sku=${encodeURIComponent(q)}`));
    } catch (e) {
      setSearchRes({ error: e.message });
    }
    setSearching(false);
  };

  const labelForLevel = lvl => lvl === 'Primary' ? 'badge-success' : 'badge-neutral';

  return (
    <div className="page">
      <div className="page-header">
        <div className="page-title"><Database /> Packaging Master</div>
        <div className="page-subtitle">Upload, view, and search the existing packaging master data</div>
      </div>

      <div className="tabs">
        <div className={`tab ${tab === 'upload' ? 'active' : ''}`} onClick={() => setTab('upload')}><Upload /> Upload</div>
        <div className={`tab ${tab === 'view' ? 'active' : ''}`} onClick={() => setTab('view')}><Eye /> View Data</div>
        <div className={`tab ${tab === 'search' ? 'active' : ''}`} onClick={() => setTab('search')}><Search /> SKU Search</div>
      </div>

      {tab === 'upload' && (
        <div>
          <div className="card section">
            <div className="card-title"><Upload size={16} /> Upload Packaging Master</div>
            <FileUploader
              onFile={setFile}
              accept=".xlsx"
              label="Drop your packaging master file here"
              hint="Required columns: Product SKU, Component ID, Component Name, Assembly ID, Material Category, Packaging Level"
            />
            <div style={{ marginTop: 16, display: 'flex', gap: 10 }}>
              <button className="btn btn-primary" onClick={doUpload} disabled={!file || uploading}>
                {uploading ? <><span className="spinner" /> Uploading…</> : <><Upload size={15} /> Upload & Validate</>}
              </button>
              {uploadResult && (
                <button className="btn btn-outline" onClick={() => { setTab('view'); fetchData(); }}>
                  View Data <ArrowRight />
                </button>
              )}
            </div>
          </div>

          {uploadErr && <div className="alert alert-error"><XCircle /> {uploadErr}</div>}
          {uploadResult && (
            <>
              <div className="alert alert-success"><CheckCircle /> {uploadResult.message} — {uploadResult.summary.valid_rows} rows stored successfully</div>
              <ValidationSummary result={uploadResult} />
            </>
          )}
        </div>
      )}

      {tab === 'view' && (
        <div>
          <div className="toolbar">
            <div style={{ fontWeight: 600, fontSize: 14 }}>
              {loading ? <span className="spinner" /> : `${data.length} records`}
            </div>
            <button className="btn btn-outline btn-sm" onClick={fetchData}><RefreshCw size={13} /> Refresh</button>
          </div>

          {!data.length && !loading && (
            <div className="empty"><Upload size={40} className="empty-icon" /><div>No data yet — upload a file first</div></div>
          )}

          {data.length > 0 && (
            <div className="table-container">
              <table>
                <thead>
                  <tr>
                    <th style={{ width: 36 }}></th>
                    <th>Product SKU</th><th>Component ID</th><th>Component Name</th>
                    <th>Assembly ID</th><th>Material</th><th>Level</th>
                    <th>Format</th><th>Weight (g)</th><th>Recycled %</th><th>Source</th>
                  </tr>
                </thead>
                <tbody>
                  {data.map(row => (
                    <React.Fragment key={row.id}>
                      <tr style={{ cursor: 'pointer' }} onClick={() => setExpanded(expanded === row.id ? null : row.id)}>
                        <td><span className="row-toggle">{expanded === row.id ? <ChevronDown /> : <ChevronRight />}</span></td>
                        <td><span className="badge badge-info td-mono">{row.product_sku}</span></td>
                        <td className="td-mono">{row.component_id}</td>
                        <td>{row.component_name}</td>
                        <td className="td-mono">{row.packaging_assembly_id}</td>
                        <td>{row.material_category} / {row.material_subtype}</td>
                        <td><span className={`badge ${labelForLevel(row.packaging_level)}`}>{row.packaging_level}</span></td>
                        <td>{row.packaging_format}</td>
                        <td>{row.total_component_weight_g ?? '—'}</td>
                        <td>{row.post_consumer_recycled_content_pct ?? 0}%</td>
                        <td className="source-trace">{row.source_file} row {row.source_row}</td>
                      </tr>
                      {expanded === row.id && (
                        <tr>
                          <td colSpan={11} style={{ background: 'var(--surface2)', padding: 0 }}>
                            <div className="inspector">
                              <div className="inspector-header">Full Record Detail</div>
                              <div className="inspector-grid">
                                {Object.entries(row).filter(([k]) => !['id','uploaded_at'].includes(k)).map(([k, v]) => (
                                  <div key={k} className="inspector-field">
                                    <label>{k.replace(/_/g, ' ')}</label>
                                    <span>{v ?? '—'}</span>
                                  </div>
                                ))}
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {tab === 'search' && (
        <div>
          <div className="card section">
            <div className="card-title"><Search size={16} /> Search by Product SKU</div>
            <p style={{ color: 'var(--fg-muted)', fontSize: 13.5, marginBottom: 16, lineHeight: 1.6 }}>
              Search is scoped to the Packaging Master. Enter a full or partial SKU to find matching components.
            </p>
            <div className="search-bar">
              <input
                className="search-input"
                placeholder="e.g. 234577"
                value={searchQ}
                onChange={e => setSearchQ(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && doSearch()}
              />
              <button className="btn btn-primary" onClick={doSearch} disabled={searching || !searchQ.trim()}>
                {searching ? <span className="spinner" /> : <><Search size={15} /> Search</>}
              </button>
            </div>
          </div>

          {searchRes?.error && <div className="alert alert-error"><XCircle /> {searchRes.error}</div>}

          {searchRes && !searchRes.error && (
            <div className="section">
              {searchRes.found ? (
                <div className="alert alert-success">
                  <CheckCircle /> Found <strong>{searchRes.match_count}</strong> record(s) for "<strong>{searchRes.sku_searched}</strong>"
                </div>
              ) : (
                <div className="alert alert-error">
                  <XCircle /> No records found for "<strong>{searchRes.sku_searched}</strong>" in the Packaging Master.
                </div>
              )}

              {searchRes.found && (
                <>
                  <div className="card section">
                    <div className="card-title"><Link2 size={16} /> Linked Component IDs</div>
                    <div className="pills">
                      {searchRes.linked_component_ids.map((c, i) => <span key={i} className="badge badge-info td-mono">{c}</span>)}
                    </div>
                  </div>

                  <div className="table-container">
                    <table>
                      <thead>
                        <tr>
                          <th>Product SKU</th><th>Component ID</th><th>Component Name</th>
                          <th>Assembly ID</th><th>Material</th><th>Weight (g)</th>
                          <th>Level</th><th>Recycled %</th><th>Flexible Plastic</th><th>Source</th>
                        </tr>
                      </thead>
                      <tbody>
                        {searchRes.records.map(row => (
                          <tr key={row.id}>
                            <td><span className="badge badge-info td-mono">{row.product_sku}</span></td>
                            <td className="td-mono">{row.component_id}</td>
                            <td>{row.component_name}</td>
                            <td className="td-mono">{row.packaging_assembly_id}</td>
                            <td>{row.material_category} / {row.material_subtype}</td>
                            <td>{row.total_component_weight_g ?? '—'}</td>
                            <td><span className={`badge ${labelForLevel(row.packaging_level)}`}>{row.packaging_level}</span></td>
                            <td>{row.post_consumer_recycled_content_pct ?? 0}%</td>
                            <td><span className={`badge ${row.flexible_plastic === 'Yes' ? 'badge-warning' : 'badge-neutral'}`}>{row.flexible_plastic}</span></td>
                            <td className="source-trace">{row.source_file} row {row.source_row}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
