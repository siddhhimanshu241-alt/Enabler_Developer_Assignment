import React, { useRef, useState } from 'react';
import { Upload, FileText, FileSpreadsheet, CheckCircle } from './Icons.jsx';

export default function FileUploader({ onFile, accept = '.xlsx', label, hint }) {
  const inputRef = useRef();
  const [isDragging, setIsDragging] = useState(false);
  const [file, setFile] = useState(null);

  const select = f => {
    setFile(f);
    onFile(f);
  };

  const Icon = accept === '.pdf' ? FileText : FileSpreadsheet;

  return (
    <div
      className={`upload-zone ${isDragging ? 'drag' : ''} ${file ? 'selected' : ''}`}
      onDragOver={e => { e.preventDefault(); setIsDragging(true); }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={e => { 
        e.preventDefault(); 
        setIsDragging(false); 
        const f = e.dataTransfer.files[0]; 
        if (f) select(f); 
      }}
      onClick={() => inputRef.current.click()}
    >
      {file ? <CheckCircle size={36} className="upload-icon" /> : <Icon size={36} className="upload-icon" />}
      <h3>{file ? file.name : (label || 'Drop file here or click to browse')}</h3>
      <p>{file ? `${(file.size / 1024).toFixed(1)} KB — Click to change` : (hint || `Accepts ${accept} files`)}</p>
      
      <input 
        ref={inputRef} 
        type="file" 
        accept={accept} 
        onChange={e => { 
          if (e.target.files[0]) select(e.target.files[0]); 
        }} 
      />
    </div>
  );
}
