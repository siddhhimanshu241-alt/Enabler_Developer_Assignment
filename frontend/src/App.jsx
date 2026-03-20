import React from 'react';
import { BrowserRouter, Routes, Route, NavLink } from 'react-router-dom';
import CentralModule from './pages/CentralModule.jsx';
import CountryModule from './pages/CountryModule.jsx';
import PDFModule from './pages/PDFModule.jsx';
import Dashboard from './pages/Dashboard.jsx';
import { Package, LayoutDashboard, Database, Globe, FileText } from './components/Icons.jsx';

const navCls = ({ isActive }) => `nav-item ${isActive ? 'active' : ''}`;

function Sidebar() {
  return (
    <aside className="sidebar">
      <div className="sidebar-logo">
        <h1><Package size={20} /> Enabler</h1>
        <p>Packaging & Compliance</p>
      </div>
      <nav className="sidebar-nav">
        <div className="nav-section">
          <div className="nav-label">Overview</div>
          <NavLink to="/" end className={navCls}><LayoutDashboard /> Dashboard</NavLink>
        </div>
        <div className="nav-section">
          <div className="nav-label">Modules</div>
          <NavLink to="/central" className={navCls}><Database /> Packaging Master</NavLink>
          <NavLink to="/country" className={navCls}><Globe /> Country Data</NavLink>
          <NavLink to="/pdf" className={navCls}><FileText /> PDF Extraction</NavLink>
        </div>
      </nav>
    </aside>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <div className="app">
        <Sidebar />
        <main className="main">
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/central" element={<CentralModule />} />
            <Route path="/country" element={<CountryModule />} />
            <Route path="/pdf" element={<PDFModule />} />
          </Routes>
        </main>
      </div>
    </BrowserRouter>
  );
}
