const { Pool } = require('pg');

const pool = new Pool({
  host: process.env.DB_HOST || 'localhost',
  port: process.env.DB_PORT || 5432,
  database: process.env.DB_NAME || 'enabler_db',
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || 'postgres',
});

const initDB = async () => {
  const client = await pool.connect();
  try {
    await client.query(`
      -- Central module: Existing Packaging Master
      CREATE TABLE IF NOT EXISTS existing_packaging_master (
        id SERIAL PRIMARY KEY,
        product_sku VARCHAR(100) NOT NULL,
        intended_end_user VARCHAR(255),
        regulatory_end_use_category VARCHAR(255),
        pack_size VARCHAR(100),
        packaging_assembly_id VARCHAR(100),
        component_name VARCHAR(255),
        component_id VARCHAR(100) NOT NULL,
        material_category VARCHAR(100),
        material_subtype VARCHAR(100),
        total_component_weight_g NUMERIC(10,3),
        packaging_level VARCHAR(100),
        flexible_plastic VARCHAR(10),
        component_colour VARCHAR(100),
        post_consumer_recycled_content_pct NUMERIC(5,2),
        recycled_content_certification VARCHAR(100),
        contact_with_dangerous_goods VARCHAR(10),
        packaging_format VARCHAR(100),
        source_file VARCHAR(255),
        source_row INTEGER,
        uploaded_at TIMESTAMP DEFAULT NOW()
      );

      CREATE INDEX IF NOT EXISTS idx_epm_product_sku ON existing_packaging_master(product_sku);
      CREATE INDEX IF NOT EXISTS idx_epm_component_id ON existing_packaging_master(component_id);

      -- Country module: New Packaging Data
      CREATE TABLE IF NOT EXISTS new_packaging_data (
        id SERIAL PRIMARY KEY,
        component_id VARCHAR(100) NOT NULL,
        packaging_flag VARCHAR(10),
        use_type_flag VARCHAR(255),
        source_file VARCHAR(255),
        source_row INTEGER,
        uploaded_at TIMESTAMP DEFAULT NOW()
      );

      CREATE INDEX IF NOT EXISTS idx_npd_component_id ON new_packaging_data(component_id);

      -- Country module: Sales Data
      CREATE TABLE IF NOT EXISTS sales_data (
        id SERIAL PRIMARY KEY,
        product_sku VARCHAR(100) NOT NULL,
        sold_qty_uom NUMERIC(15,3),
        source_file VARCHAR(255),
        source_row INTEGER,
        uploaded_at TIMESTAMP DEFAULT NOW()
      );

      CREATE INDEX IF NOT EXISTS idx_sd_product_sku ON sales_data(product_sku);

      -- PDF extraction output
      CREATE TABLE IF NOT EXISTS pdf_extraction_output (
        id SERIAL PRIMARY KEY,
        source_pdf VARCHAR(255),
        extracted_field VARCHAR(255),
        extracted_value TEXT,
        confidence VARCHAR(50),
        extracted_at TIMESTAMP DEFAULT NOW()
      );

      -- PostgreSQL view for combined Country view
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
        npd.component_id IS NOT NULL AS has_new_packaging,
        COALESCE(agg.total_sold_qty, 0) AS total_sold_qty,
        COALESCE(agg.sales_record_count, 0) AS sales_record_count,
        agg.product_sku IS NOT NULL AS has_sales,
        epm.source_file AS epm_source_file,
        epm.source_row AS epm_source_row,
        npd.source_file AS npd_source_file,
        npd.source_row AS npd_source_row
      FROM existing_packaging_master epm
      LEFT JOIN new_packaging_data npd ON LOWER(TRIM(epm.component_id)) = LOWER(TRIM(npd.component_id))
      LEFT JOIN (
        SELECT product_sku, SUM(sold_qty_uom) AS total_sold_qty, COUNT(*) AS sales_record_count
        FROM sales_data
        GROUP BY product_sku
      ) agg ON LOWER(TRIM(epm.product_sku)) = LOWER(TRIM(agg.product_sku));
    `);
    console.log('Database initialized successfully');
  } finally {
    client.release();
  }
};

module.exports = { pool, initDB };
