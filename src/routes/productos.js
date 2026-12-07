import { Router } from 'express';
import pg from 'pg';
import dotenv from 'dotenv';
import { verificarToken, requerirRol } from '../middlewares/auth.js';

dotenv.config();
const router = Router();
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });

router.get('/', verificarToken, async (req, res) => {
  try {
    const { buscar } = req.query;
    let query = 'SELECT * FROM "Producto" WHERE activo = true';
    let valores = [];

    if (buscar) {
      query += ' AND (nombre ILIKE $1 OR categoria ILIKE $1)';
      valores = [`%${buscar}%`];
    }
    
    const { rows } = await pool.query(query, valores);
    res.json(rows);
  } catch (error) {
    res.status(500).json({ error: 'Error al obtener productos' });
  }
});

router.post('/', verificarToken, requerirRol('ADMINISTRADOR'), async (req, res) => {
  const { nombre, precio, stock, stockMinimo, categoria } = req.body;
  
  if (!nombre || !categoria) return res.status(400).json({ error: 'Nombre y categoría son obligatorios' });
  if (isNaN(precio) || precio <= 0) return res.status(400).json({ error: 'El precio debe ser un número mayor a 0' });
  if (isNaN(stock) || stock < 0) return res.status(400).json({ error: 'El stock debe ser un número positivo' });
  if (isNaN(stockMinimo) || stockMinimo < 0) return res.status(400).json({ error: 'El stock mínimo debe ser un número positivo' });

  try {
    const { rows } = await pool.query(
      'INSERT INTO "Producto" (nombre, precio, stock, "stockMinimo", categoria) VALUES ($1, $2, $3, $4, $5) RETURNING *',
      [nombre.trim(), precio, stock, stockMinimo, categoria.trim()]
    );
    res.status(201).json(rows[0]);
  } catch (error) { res.status(500).json({ error: 'Error al crear' }); }
});

router.put('/:id', verificarToken, requerirRol('ADMINISTRADOR'), async (req, res) => {
  const { nombre, precio, stock, stockMinimo, categoria } = req.body;
  
  if (!nombre || !categoria) return res.status(400).json({ error: 'Nombre y categoría son obligatorios' });
  if (isNaN(precio) || precio <= 0) return res.status(400).json({ error: 'El precio debe ser un número mayor a 0' });
  if (isNaN(stock) || stock < 0) return res.status(400).json({ error: 'El stock debe ser un número positivo' });

  try {
    await pool.query(
      'UPDATE "Producto" SET nombre=$1, precio=$2, stock=$3, "stockMinimo"=$4, categoria=$5 WHERE id=$6',
      [nombre.trim(), precio, stock, stockMinimo, categoria.trim(), req.params.id]
    );
    res.json({ mensaje: 'Producto actualizado' });
  } catch (error) { res.status(500).json({ error: 'Error al actualizar' }); }
});

router.delete('/:id', verificarToken, requerirRol('ADMINISTRADOR'), async (req, res) => {
  try {
    await pool.query('UPDATE "Producto" SET activo = false WHERE id = $1', [req.params.id]);
    res.json({ mensaje: 'Producto eliminado (Soft Delete)' });
  } catch (error) { res.status(500).json({ error: 'Error al eliminar' }); }
});

export default router;