require('dotenv').config()
const express = require('express')
const cors = require('cors')
const { initDB } = require('./db')
const productsRouter = require('./routes/products')

const app = express()
const PORT = process.env.PORT || 3001

// ── Middlewares ──────────────────────────────────────────────────────────────
app.use(cors({
  origin: process.env.FRONTEND_URL || '*',
  methods: ['GET', 'POST', 'PUT', 'DELETE'],
  allowedHeaders: ['Content-Type'],
}))

app.use(express.json({ limit: '2mb' }))

// ── Rutas ────────────────────────────────────────────────────────────────────
app.get('/health', (req, res) => res.json({ status: 'ok', time: new Date().toISOString() }))

app.use('/api/products', productsRouter)

// Alias para categories y suppliers
app.get('/api/categories', async (req, res, next) => {
  try {
    const { pool } = require('./db')
    const { rows } = await pool.query(
      `SELECT DISTINCT category FROM products WHERE category IS NOT NULL ORDER BY category`
    )
    res.json(rows.map((r) => r.category))
  } catch (err) { next(err) }
})

app.get('/api/suppliers', async (req, res, next) => {
  try {
    const { pool } = require('./db')
    const { rows } = await pool.query(
      `SELECT DISTINCT provider FROM products WHERE provider IS NOT NULL ORDER BY provider`
    )
    res.json(rows.map((r) => r.provider))
  } catch (err) { next(err) }
})

// ── Manejador de errores ─────────────────────────────────────────────────────
app.use((err, req, res, next) => {
  console.error('❌', err.message)
  const status = err.status || 500
  res.status(status).json({
    message: process.env.NODE_ENV === 'production'
      ? 'Error interno del servidor'
      : err.message,
  })
})

// ── Inicio ───────────────────────────────────────────────────────────────────
initDB()
  .then(() => {
    app.listen(PORT, () => {
      console.log(`🚀 API corriendo en http://localhost:${PORT}`)
    })
  })
  .catch((err) => {
    console.error('❌ Error al conectar con la BD:', err.message)
    process.exit(1)
  })
