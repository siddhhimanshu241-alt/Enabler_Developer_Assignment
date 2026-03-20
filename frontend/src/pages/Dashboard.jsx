import React, { useEffect, useState } from 'react';
import { apiGet } from '../api.js';
import { Database, Globe, FileText, Link2, Zap, ArrowRight } from '../components/Icons.jsx';

export default function Dashboard() {
  const [counts, setCounts] = useState(null);

  useEffect(() => {
    Promise.all([
      apiGet('/central/data'),
      apiGet('/country/data/packaging'),
      apiGet('/country/data/sales'),
    ])
      .then(([epm, npd, sd]) => setCounts({ epm: epm.total, npd: npd.total, sd: sd.total }))
      .catch(() => {}); // silently fail — landing page shouldn't break if backend is down
  }, []);

  return (
    <div className="page">
      <div className="page-header">
        <div className="page-title">Dashboard</div>
        <div className="page-subtitle">Packaging & Compliance Data Management — overview and quick navigation</div>
      </div>

      <div className="section grid-3">
        <MetricCard icon={Database} title="Packaging Master" value={counts?.epm ?? '—'} label="Master Records" desc="Upload, view, and search the existing packaging master data by product SKU." />
        <MetricCard icon={Globe} title="Country Data" value={`${counts?.npd ?? '—'} / ${counts?.sd ?? '—'}`} label="New Packaging / Sales Records" desc="Upload new packaging and sales data. View the combined linked dataset." />
        <MetricCard icon={FileText} title="PDF Extraction" value="10" label="Standard Fields" desc="Upload a PDF, extract structured data, and download a standardized Excel file." />
      </div>

      <div className="section">
        <div className="card">
          <div className="card-title"><Link2 size={16} /> Data Linking Logic</div>
          <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', marginTop: 4 }}>
            <LinkFlow from="Packaging Master" via="Component ID" to="New Packaging Data" icon={Database} />
            <LinkFlow from="Sales Data" via="Product SKU" to="Packaging Master" icon={Globe} />
          </div>
        </div>
      </div>

      <div className="section">
        <div className="card">
          <div className="card-title"><Zap size={16} /> Quick Start</div>
          <ol className="quick-start-list">
            <li><strong>Packaging Master</strong> — Upload the existing packaging master file (.xlsx)</li>
            <li><strong>Country Data</strong> — Upload new packaging data and sales data files</li>
            <li><strong>Country Data → Combined View</strong> — Inspect the linked dataset and reconciliation summary</li>
            <li><strong>Packaging Master → Search</strong> — Look up any Product SKU to see its components</li>
            <li><strong>PDF Extraction</strong> — Upload any PDF to extract and standardize fields</li>
          </ol>
        </div>
      </div>
    </div>
  );
}

// pulled out to keep render clean
function MetricCard({ icon: Icon, title, value, label, desc }) {
  return (
    <div className="dashboard-card">
      <div className="card-title"><Icon size={16} /> {title}</div>
      <div className="metric">{value}</div>
      <div className="metric-label">{label}</div>
      <div className="card-desc">{desc}</div>
    </div>
  );
}

function LinkFlow({ from, via, to, icon: Icon }) {
  return (
    <div className="link-flow">
      <Icon size={16} />
      <span style={{ fontWeight: 500 }}>{from}</span>
      <ArrowRight />
      <span className="badge badge-info">{via}</span>
      <ArrowRight />
      <span style={{ fontWeight: 500 }}>{to}</span>
    </div>
  );
}
