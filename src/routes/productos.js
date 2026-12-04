import { Router } from 'express';
import pg from 'pg';
import dotenv from 'dotenv';
import { verificarToken, requerirRol } from '../middlewares/auth.js';

dotenv.config();
const router = Router();
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });

router.get('/', verificarToken, async (req, res) => {
  const { rows } = await pool.query('SELECT * FROM "Producto" WHERE activo = true');
  res.json(rows);
});

router.post('/', verificarToken, requerirRol('ADMINISTRADOR'), async (req, res) => {
  const { nombre, precio, stock, stockMinimo, categoria } = req.body;
  try {
    const { rows } = await pool.query(
      'INSERT INTO "Producto" (nombre, precio, stock, "stockMinimo", categoria) VALUES ($1, $2, $3, $4, $5) RETURNING *',
      [nombre, precio, stock, stockMinimo, categoria]
    );
    res.status(201).json(rows[0]);
  } catch (error) { res.status(500).json({ error: 'Error al crear' }); }
});

router.put('/:id', verificarToken, requerirRol('ADMINISTRADOR'), async (req, res) => {
  const { nombre, precio, stock, stockMinimo, categoria } = req.body;
  try {
    await pool.query(
      'UPDATE "Producto" SET nombre=$1, precio=$2, stock=$3, "stockMinimo"=$4, categoria=$5 WHERE id=$6',
      [nombre, precio, stock, stockMinimo, categoria, req.params.id]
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