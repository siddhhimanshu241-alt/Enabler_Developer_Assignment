import React, { useState } from 'react';
import { ChevronDown, ChevronRight, XCircle, AlertTriangle } from './Icons.jsx';

export default function ValidationSummary({ result }) {
  const [open, setOpen] = useState(false);
  
  if (!result) return null;
  
  const { summary, invalid = [], warnings = [], unmatched_skus = [], unmatched_components = [] } = result;
  const hasIssues = invalid.length > 0 || warnings.length > 0 || unmatched_skus.length > 0 || unmatched_components.length > 0;

  return (
    <div className="section">
      <div className="grid-4" style={{ marginBottom: 12 }}>
        <div className="stat">
          <div className="stat-value">{summary.total_rows}</div>
          <div className="stat-label">Total Rows</div>
        </div>
        <div className="stat success">
          <div className="stat-value">{summary.valid_rows}</div>
          <div className="stat-label">Valid</div>
        </div>
        <div className="stat danger">
          <div className="stat-value">{summary.invalid_rows}</div>
          <div className="stat-label">Invalid</div>
        </div>
        <div className="stat warning">
          <div className="stat-value">{summary.warnings + (summary.unmatched_skus || 0) + (summary.unmatched_components || 0)}</div>
          <div className="stat-label">Warnings</div>
        </div>
      </div>

      {hasIssues && (
        <>
          <button className="btn btn-outline btn-sm" onClick={() => setOpen(!open)}>
            {open ? <><ChevronDown /> Hide Details</> : <><ChevronRight /> Show Validation Details</>}
          </button>
          
          {open && (
            <div style={{ marginTop: 12 }}>
              {invalid.length > 0 && (
                <div style={{ marginBottom: 12 }}>
                  <div style={{ fontWeight: 600, fontSize: 12, marginBottom: 6, color: 'var(--red)', display: 'flex', alignItems: 'center', gap: 6 }}>
                    <XCircle /> Invalid Rows ({invalid.length})
                  </div>
                  <ul className="issue-list">
                    {invalid.slice(0, 20).map((e, i) => (
                      <li key={i} className="error"><XCircle /> Row {e.row}: {e.errors.join(', ')}</li>
                    ))}
                  </ul>
                </div>
              )}
              
              {warnings.length > 0 && (
                <div style={{ marginBottom: 12 }}>
                  <div style={{ fontWeight: 600, fontSize: 12, marginBottom: 6, color: 'var(--amber)', display: 'flex', alignItems: 'center', gap: 6 }}>
                    <AlertTriangle /> Warnings ({warnings.length})
                  </div>
                  <ul className="issue-list">
                    {warnings.slice(0, 20).map((w, i) => (
                      <li key={i} className="warning"><AlertTriangle /> Row {w.row}: {w.message}</li>
                    ))}
                  </ul>
                </div>
              )}
              
              {unmatched_skus.length > 0 && (
                <div style={{ marginBottom: 12 }}>
                  <div style={{ fontWeight: 600, fontSize: 12, marginBottom: 6, color: 'var(--amber)', display: 'flex', alignItems: 'center', gap: 6 }}>
                    <AlertTriangle /> Unmatched SKUs ({unmatched_skus.length})
                  </div>
                  <div className="pills">
                    {unmatched_skus.map(s => <span key={s} className="badge badge-warning">{s}</span>)}
                  </div>
                </div>
              )}
              
              {unmatched_components.length > 0 && (
                <div>
                  <div style={{ fontWeight: 600, fontSize: 12, marginBottom: 6, color: 'var(--amber)', display: 'flex', alignItems: 'center', gap: 6 }}>
                    <AlertTriangle /> Unmatched Component IDs ({unmatched_components.length})
                  </div>
                  <div className="pills">
                    {unmatched_components.map(c => <span key={c} className="badge badge-warning">{c}</span>)}
                  </div>
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
