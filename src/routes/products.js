const express = require('express')
const { body, param, query, validationResult } = require('express-validator')
const { pool } = require('../db')

const router = express.Router()

// Middleware de validación
const validate = (req, res, next) => {
  const errors = validationResult(req)
  if (!errors.isEmpty()) {
    return res.status(422).json({ message: 'Datos inválidos', errors: errors.array() })
  }
  next()
}

// ──────────────────────────────
// GET /api/products
// Listado con búsqueda y filtros
// ──────────────────────────────
router.get(
  '/',
  [
    query('search').optional().trim().escape(),
    query('category').optional().trim(),
    query('dropshipper').optional().trim(),
    query('page').optional().isInt({ min: 1 }).toInt(),
    query('limit').optional().isInt({ min: 1, max: 100 }).toInt(),
  ],
  validate,
  async (req, res, next) => {
    try {
      const { search, category, dropshipper, page = 1, limit = 50 } = req.query
      const offset = (page - 1) * limit

      let conditions = []
      let values = []
      let idx = 1

      if (search) {
        conditions.push(`(
          title       ILIKE $${idx} OR
          provider    ILIKE $${idx} OR
          sku         ILIKE $${idx} OR
          dropshipper ILIKE $${idx}
        )`)
        values.push(`%${search}%`)
        idx++
      }

      if (category) {
        conditions.push(`category = $${idx}`)
        values.push(category)
        idx++
      }

      if (dropshipper) {
        conditions.push(`dropshipper = $${idx}`)
        values.push(dropshipper)
        idx++
      }

      const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : ''

      const [{ rows: products }, { rows: [{ count }] }] = await Promise.all([
        pool.query(
          `SELECT * FROM products ${where}
           ORDER BY created_at DESC
           LIMIT $${idx} OFFSET $${idx + 1}`,
          [...values, limit, offset]
        ),
        pool.query(`SELECT COUNT(*) FROM products ${where}`, values),
      ])

      res.json({
        products,
        total: parseInt(count),
        page,
        limit,
        pages: Math.ceil(count / limit),
      })
    } catch (err) {
      next(err)
    }
  }
)

// ──────────────────────────────
// GET /api/products/:id
// ──────────────────────────────
router.get(
  '/:id',
  [param('id').isUUID()],
  validate,
  async (req, res, next) => {
    try {
      const { rows } = await pool.query(
        'SELECT * FROM products WHERE id = $1',
        [req.params.id]
      )
      if (!rows[0]) return res.status(404).json({ message: 'Producto no encontrado' })
      res.json(rows[0])
    } catch (err) {
      next(err)
    }
  }
)

// ──────────────────────────────
// POST /api/products
// ──────────────────────────────
router.post(
  '/',
  [
    body('title').trim().notEmpty().withMessage('El título es obligatorio'),
    body('provider').trim().notEmpty().withMessage('El proveedor es obligatorio'),
    body('description').optional().trim(),
    body('dropi_link').optional().trim(),
    body('sku').optional().trim(),
    body('category').optional().trim(),
    body('dropshipper').optional().trim(),
    body('precio_proveedor').optional().isFloat({ min: 0 }).toFloat(),
    body('precio_venta').optional().isFloat({ min: 0 }).toFloat(),
    body('producto_id_dropi').optional().trim(),
    body('tags').optional().isArray(),
    body('images').optional().isArray(),
  ],
  validate,
  async (req, res, next) => {
    try {
      const {
        title, description, provider, dropi_link,
        sku, category, dropshipper, precio_proveedor, precio_venta,
        producto_id_dropi, tags = [], images = []
      } = req.body

      const { rows } = await pool.query(
        `INSERT INTO products
           (title, description, provider, dropi_link, sku, category, dropshipper, precio_proveedor, precio_venta, producto_id_dropi, tags, images)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
         RETURNING *`,
        [title, description, provider, dropi_link, sku, category, dropshipper, precio_proveedor ?? null, precio_venta ?? null, producto_id_dropi || null, tags, images]
      )

      res.status(201).json({ product: rows[0], message: 'Producto creado' })
    } catch (err) {
      next(err)
    }
  }
)

// ──────────────────────────────
// PUT /api/products/:id
// ──────────────────────────────
router.put(
  '/:id',
  [
    param('id').isUUID(),
    body('title').trim().notEmpty().withMessage('El título es obligatorio'),
    body('provider').trim().notEmpty().withMessage('El proveedor es obligatorio'),
    body('description').optional().trim(),
    body('dropi_link').optional().trim(),
    body('sku').optional().trim(),
    body('category').optional().trim(),
    body('dropshipper').optional().trim(),
    body('precio_proveedor').optional().isFloat({ min: 0 }).toFloat(),
    body('precio_venta').optional().isFloat({ min: 0 }).toFloat(),
    body('producto_id_dropi').optional().trim(),
    body('tags').optional().isArray(),
    body('images').optional().isArray(),
  ],
  validate,
  async (req, res, next) => {
    try {
      const {
        title, description, provider, dropi_link,
        sku, category, dropshipper, precio_proveedor, precio_venta,
        producto_id_dropi, tags = [], images = []
      } = req.body

      const { rows } = await pool.query(
        `UPDATE products SET
           title=$1, description=$2, provider=$3, dropi_link=$4,
           sku=$5, category=$6, dropshipper=$7, precio_proveedor=$8, precio_venta=$9,
           producto_id_dropi=$10, tags=$11, images=$12
         WHERE id=$13
         RETURNING *`,
        [title, description, provider, dropi_link, sku, category, dropshipper, precio_proveedor ?? null, precio_venta ?? null, producto_id_dropi || null, tags, images, req.params.id]
      )

      if (!rows[0]) return res.status(404).json({ message: 'Producto no encontrado' })
      res.json({ product: rows[0], message: 'Producto actualizado' })
    } catch (err) {
      next(err)
    }
  }
)

// ──────────────────────────────
// DELETE /api/products/:id
// ──────────────────────────────
router.delete(
  '/:id',
  [param('id').isUUID()],
  validate,
  async (req, res, next) => {
    try {
      const { rowCount } = await pool.query(
        'DELETE FROM products WHERE id = $1',
        [req.params.id]
      )
      if (!rowCount) return res.status(404).json({ message: 'Producto no encontrado' })
      res.json({ message: 'Producto eliminado' })
    } catch (err) {
      next(err)
    }
  }
)

// ──────────────────────────────
// GET /api/categories (helper)
// ──────────────────────────────
router.get('/meta/categories', async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      `SELECT DISTINCT category FROM products WHERE category IS NOT NULL ORDER BY category`
    )
    res.json(rows.map((r) => r.category))
  } catch (err) {
    next(err)
  }
})

// ──────────────────────────────
// GET /api/dropshippers (helper)
// ──────────────────────────────
router.get('/meta/dropshippers', async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      `SELECT DISTINCT dropshipper FROM products WHERE dropshipper IS NOT NULL ORDER BY dropshipper`
    )
    res.json(rows.map((r) => r.dropshipper))
  } catch (err) {
    next(err)
  }
})

module.exports = router
