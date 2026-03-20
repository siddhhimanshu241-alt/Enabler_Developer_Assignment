# Enabler: Packaging & Compliance Data Platform

A local full-stack tool for reconciling existing packaging master data with new packaging structures and sales data. Also includes a small PDF extraction demo. 

Built with React/Vite, Node/Express, and Postgres.

## Screenshots

![Screenshot 1](./screenshot/Screenshot%20from%202026-03-20%2016-36-19.png)
![Screenshot 2](./screenshot/Screenshot%20from%202026-03-20%2016-36-48.png)
![Screenshot 3](./screenshot/Screenshot%20from%202026-03-20%2016-37-11.png)
![Screenshot 4](./screenshot/Screenshot%20from%202026-03-20%2016-37-40.png)
![Screenshot 5](./screenshot/Screenshot%20from%202026-03-20%2016-38-06.png)
![Screenshot 6](./screenshot/Screenshot%20from%202026-03-20%2016-38-16.png)
![Screenshot 7](./screenshot/Screenshot%20from%202026-03-20%2016-38-43.png)

## Requirements

- Node.js (v18+)
- PostgreSQL (v14+) — local or via Docker
- npm (v9+)

## Getting Started

### 1. Database

You just need a Postgres instance running locally. If you prefer Docker:
```bash
docker run -d --name enabler-pg -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=enabler_db -p 5432:5432 postgres:15
```

Once Postgres is up, run the init script to build the schema:
```bash
# If using local generic pg:
psql -U postgres -d enabler_db -f db/001_init.sql

# If using Docker:
docker exec -i enabler-pg psql -U postgres -d enabler_db < db/001_init.sql
```

### 2. Backend

```bash
cd backend
npm install
node index.js
```
The API spins up on `http://localhost:3001`. 
*Note: DB connection defaults to `postgres:postgres@localhost:5432/enabler_db`. You can override these via standard DB_* env vars.*

### 3. Frontend

```bash
cd frontend
npm install
npm run dev
```
Vite runs on `http://localhost:5173`.

---

## Testing It Out

There are three sample files included in the project root:
- `Existing_Packaging_master_expanded.xlsx`
- `New_Packaging_Data_expanded.xlsx`
- `Sales_data_expanded.xlsx`

**Flow:**
1. Head to the **Packaging Master** module and upload the existing master file.
2. Head to the **Country Data** module and upload both the new packaging and sales files.
3. Check the **Combined View** tab to see the reconciled dataset and unmatched record flags.
4. Try searching for a specific SKU (e.g., `SKU0001`) in the Packaging Master to see its components.
5. For the **PDF Extraction**, there's a script to generate a sample text-based PDF:
   ```bash
   node create_sample_pdf.js
   ```
   Upload `sample_packaging_spec.pdf` to the PDF Extraction module to see regex-based field parsing in action.

---

## Technical Notes & Architecture

The app is split into a standard SPA client and a monolithic express API, backed by Postgres. 

```text
enabler/
├── backend/          # Express API (routes: central, country, pdf)
├── frontend/         # React SPA (Vite + raw CSS)
└── db/               # Postgres schema + sample queries
```

### Data Flow & Linking
- Files are parsed in-memory using `xlsx` and validated before batch-inserting into Postgres.
- **No strict FK constraints**: We assume data comes from disparate external systems and might be dirty. The app handles referential integrity at the query/API layer to explicitly surface "unmatched" records.
- **Relational Map**:
  - `Existing Master` ← *[Component_ID]* → `New Packaging Data`
  - `Existing Master` ← *[Product_SKU]* → `Sales Data`
- Joins are handled via `LOWER(TRIM(...))` to ensure robustness against whitespace/case inconsistencies.
- **`combined_country_view`** handles the heavy lifting of joining the three datasets and aggregating sales data per SKU.

### PDF Extraction
The PDF module uses `pdf-parse` to grab raw text, then falls back to regex patterns to pluck out 10 standard schema fields. 

*Assumptions/Limitations:*
- Built for text-based PDFs. Scans/images won't work without plumbing in an OCR engine (like Tesseract).
- First regex match wins. Confidence is binary ("High" or "Not extracted").
- Extracts directly to a normalized view and allows exporting to a standardized Excel format.
