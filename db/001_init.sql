-- =============================================================
-- Enabler — PostgreSQL Schema Migration
-- Run: psql -U postgres -d enabler_db -f migrations/001_init.sql
-- =============================================================

-- Create database (run separately as superuser if needed)
-- CREATE DATABASE enabler_db;

-- ============================================================
-- TABLE: existing_packaging_master  (Central module)
-- Primary key: id (serial)
-- Natural composite key: product_sku + component_id
-- Indexed: product_sku (for SKU search), component_id (for join)
-- ============================================================
CREATE TABLE IF NOT EXISTS existing_packaging_master (
    id                                    SERIAL PRIMARY KEY,
    product_sku                           VARCHAR(100) NOT NULL,
    intended_end_user                     VARCHAR(255),
    regulatory_end_use_category           VARCHAR(255),
    pack_size                             VARCHAR(100),
    packaging_assembly_id                 VARCHAR(100),
    component_name                        VARCHAR(255),
    component_id                          VARCHAR(100) NOT NULL,
    material_category                     VARCHAR(100),
    material_subtype                      VARCHAR(100),
    total_component_weight_g              NUMERIC(10,3),
    packaging_level                       VARCHAR(100),
    flexible_plastic                      VARCHAR(10),
    component_colour                      VARCHAR(100),
    post_consumer_recycled_content_pct    NUMERIC(5,2),
    recycled_content_certification        VARCHAR(100),
    contact_with_dangerous_goods          VARCHAR(10),
    packaging_format                      VARCHAR(100),
    source_file                           VARCHAR(255),
    source_row                            INTEGER,
    uploaded_at                           TIMESTAMP DEFAULT NOW()
);

-- Indexes for Central SKU search and Component join
CREATE INDEX IF NOT EXISTS idx_epm_product_sku   ON existing_packaging_master(product_sku);
CREATE INDEX IF NOT EXISTS idx_epm_component_id  ON existing_packaging_master(component_id);
-- Case-insensitive search support
CREATE INDEX IF NOT EXISTS idx_epm_sku_lower     ON existing_packaging_master(LOWER(product_sku));
CREATE INDEX IF NOT EXISTS idx_epm_cid_lower     ON existing_packaging_master(LOWER(component_id));


-- ============================================================
-- TABLE: new_packaging_data  (Country module)
-- Primary key: id (serial)
-- Linked to existing_packaging_master via component_id
-- ============================================================
CREATE TABLE IF NOT EXISTS new_packaging_data (
    id              SERIAL PRIMARY KEY,
    component_id    VARCHAR(100) NOT NULL,
    packaging_flag  VARCHAR(10),
    use_type_flag   VARCHAR(255),
    source_file     VARCHAR(255),
    source_row      INTEGER,
    uploaded_at     TIMESTAMP DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_npd_component_id      ON new_packaging_data(component_id);
CREATE INDEX IF NOT EXISTS idx_npd_component_id_lower ON new_packaging_data(LOWER(component_id));


-- ============================================================
-- TABLE: sales_data  (Country module)
-- Primary key: id (serial)
-- Linked to existing_packaging_master via product_sku
-- ============================================================
CREATE TABLE IF NOT EXISTS sales_data (
    id            SERIAL PRIMARY KEY,
    product_sku   VARCHAR(100) NOT NULL,
    sold_qty_uom  NUMERIC(15,3),
    source_file   VARCHAR(255),
    source_row    INTEGER,
    uploaded_at   TIMESTAMP DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_sd_product_sku       ON sales_data(product_sku);
CREATE INDEX IF NOT EXISTS idx_sd_product_sku_lower ON sales_data(LOWER(product_sku));


-- ============================================================
-- TABLE: pdf_extraction_output  (PDF module)
-- ============================================================
CREATE TABLE IF NOT EXISTS pdf_extraction_output (
    id               SERIAL PRIMARY KEY,
    source_pdf       VARCHAR(255),
    extracted_field  VARCHAR(255),
    extracted_value  TEXT,
    confidence       VARCHAR(50),
    extracted_at     TIMESTAMP DEFAULT NOW()
);


-- ============================================================
-- VIEW: combined_country_view
-- Joins all 3 tables for the Country combined view.
-- Sales data is aggregated (SUM) per SKU before joining.
-- ============================================================
CREATE OR REPLACE VIEW combined_country_view AS
SELECT
    epm.product_sku,
    epm.component_id,
    epm.component_name,
    epm.packaging_assembly_id,
    epm.material_category,
    epm.material_subtype,
    epm.total_component_weight_g,
    epm.packaging_level,
    epm.packaging_format,
    epm.flexible_plastic,
    epm.post_consumer_recycled_content_pct,
    npd.packaging_flag,
    npd.use_type_flag,
    (npd.component_id IS NOT NULL)             AS has_new_packaging,
    COALESCE(agg.total_sold_qty, 0)            AS total_sold_qty,
    COALESCE(agg.sales_record_count, 0)        AS sales_record_count,
    (agg.product_sku IS NOT NULL)              AS has_sales,
    epm.source_file                            AS epm_source_file,
    epm.source_row                             AS epm_source_row,
    npd.source_file                            AS npd_source_file,
    npd.source_row                             AS npd_source_row
FROM existing_packaging_master epm
LEFT JOIN new_packaging_data npd
       ON LOWER(TRIM(epm.component_id)) = LOWER(TRIM(npd.component_id))
LEFT JOIN (
    SELECT
        product_sku,
        SUM(sold_qty_uom)  AS total_sold_qty,
        COUNT(*)           AS sales_record_count
    FROM sales_data
    GROUP BY product_sku
) agg ON LOWER(TRIM(epm.product_sku)) = LOWER(TRIM(agg.product_sku));


-- ============================================================
-- REPRESENTATIVE QUERIES
-- ============================================================

-- 1. SKU Search (Central module) — find all components for a SKU
SELECT *
FROM existing_packaging_master
WHERE LOWER(product_sku) LIKE LOWER('%SKU0001%')
ORDER BY component_id;

-- 2. Unmatched Components — New Packaging IDs not in EPM
SELECT component_id
FROM new_packaging_data
WHERE LOWER(TRIM(component_id)) NOT IN (
    SELECT LOWER(TRIM(component_id)) FROM existing_packaging_master
);

-- 3. Unmatched SKUs — Sales SKUs not in EPM
SELECT DISTINCT product_sku
FROM sales_data
WHERE LOWER(TRIM(product_sku)) NOT IN (
    SELECT DISTINCT LOWER(TRIM(product_sku)) FROM existing_packaging_master
);

-- 4. Combined Country View — full linked result
SELECT * FROM combined_country_view
ORDER BY product_sku, component_id;

-- 5. Derived: Total sales quantity per SKU
SELECT
    product_sku,
    SUM(sold_qty_uom) AS total_sold_qty,
    COUNT(*)          AS transaction_count
FROM sales_data
GROUP BY product_sku
ORDER BY total_sold_qty DESC;

-- 6. Derived: Number of linked components per SKU
SELECT
    product_sku,
    COUNT(DISTINCT component_id)          AS component_count,
    SUM(total_component_weight_g)         AS total_weight_g,
    COUNT(DISTINCT packaging_assembly_id) AS assembly_count
FROM existing_packaging_master
GROUP BY product_sku
ORDER BY product_sku;

-- 7. Derived: Total packaging weight per SKU (joined with sales)
SELECT
    epm.product_sku,
    SUM(epm.total_component_weight_g)  AS total_weight_g,
    COALESCE(SUM(sd.sold_qty_uom), 0)  AS total_sold_qty,
    COUNT(DISTINCT epm.component_id)   AS linked_components
FROM existing_packaging_master epm
LEFT JOIN sales_data sd ON LOWER(TRIM(epm.product_sku)) = LOWER(TRIM(sd.product_sku))
GROUP BY epm.product_sku
ORDER BY epm.product_sku;

-- 8. Reconciliation summary
SELECT
    (SELECT COUNT(*) FROM existing_packaging_master) AS epm_rows,
    (SELECT COUNT(*) FROM new_packaging_data)         AS npd_rows,
    (SELECT COUNT(*) FROM sales_data)                 AS sales_rows,
    (SELECT COUNT(DISTINCT product_sku) FROM existing_packaging_master) AS epm_unique_skus,
    (SELECT COUNT(DISTINCT component_id) FROM existing_packaging_master) AS epm_unique_components,
    (SELECT COUNT(*) FROM new_packaging_data
     WHERE LOWER(TRIM(component_id)) NOT IN
           (SELECT LOWER(TRIM(component_id)) FROM existing_packaging_master)) AS unmatched_npd,
    (SELECT COUNT(DISTINCT product_sku) FROM sales_data
     WHERE LOWER(TRIM(product_sku)) NOT IN
           (SELECT DISTINCT LOWER(TRIM(product_sku)) FROM existing_packaging_master)) AS unmatched_sales_skus;
