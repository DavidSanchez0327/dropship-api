const { Pool } = require('pg')

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.NODE_ENV === 'production'
    ? { rejectUnauthorized: false }
    : false,
})

/**
 * Inicializa las tablas si no existen.
 * Seguro para ejecutar múltiples veces (IF NOT EXISTS).
 */
async function initDB() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS products (
      id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      title       TEXT NOT NULL,
      description TEXT,
      provider    TEXT NOT NULL,
      dropi_link  TEXT,
      sku         TEXT,
      dropi_id    TEXT,
      category    TEXT,
      dropshipper TEXT,
      tags        TEXT[]  DEFAULT '{}',
      images      TEXT[]  DEFAULT '{}',
      created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE OR REPLACE FUNCTION update_updated_at()
    RETURNS TRIGGER AS $$
    BEGIN
      NEW.updated_at = NOW();
      RETURN NEW;
    END;
    $$ LANGUAGE plpgsql;

    DROP TRIGGER IF EXISTS set_updated_at ON products;

    CREATE TRIGGER set_updated_at
    BEFORE UPDATE ON products
    FOR EACH ROW EXECUTE FUNCTION update_updated_at();
  `)
  console.log('✅ Base de datos inicializada')
}

module.exports = { pool, initDB }
