import { Router } from 'express';
import pg from 'pg';
import dotenv from 'dotenv';
import { verificarToken } from '../middlewares/auth.js';

dotenv.config();
const router = Router();
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });


router.get('/', verificarToken, async (req, res) => {
  let query = `SELECT v.id, v.fecha, v.total, v.estado, u."nombreUsuario" as vendedor FROM "Venta" v JOIN "Usuario" u ON v."usuarioId" = u.id `;
  let valores = [];
  if (req.usuario.rol === 'VENDEDOR') {
    query += ' WHERE v."usuarioId" = $1';
    valores = [req.usuario.id];
  }
  query += ' ORDER BY v.fecha DESC';
  const { rows } = await pool.query(query, valores);
  res.json(rows);
});


router.put('/:id/anular', verificarToken, async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const ventaRes = await client.query('SELECT * FROM "Venta" WHERE id = $1 FOR UPDATE', [req.params.id]);
    if (ventaRes.rows.length === 0) throw new Error('Venta no encontrada');
    
    const venta = ventaRes.rows[0];
    if (venta.estado === 'ANULADA') throw new Error('Ya está anulada');
    if (req.usuario.rol === 'VENDEDOR' && venta.usuarioId !== req.usuario.id) throw new Error('No podés anular esta venta');

    const detalles = await client.query('SELECT * FROM "DetalleVenta" WHERE "ventaId" = $1', [req.params.id]);
    for (const det of detalles.rows) {
      await client.query('UPDATE "Producto" SET stock = stock + $1 WHERE id = $2', [det.cantidad, det.productoId]);
    }
    await client.query('UPDATE "Venta" SET estado = \'ANULADA\' WHERE id = $1', [req.params.id]);
    await client.query('COMMIT');
    res.json({ mensaje: 'Venta anulada' });
  } catch (error) {
    await client.query('ROLLBACK');
    res.status(400).json({ error: error.message });
  } finally { client.release(); }
});


router.get('/resumen', verificarToken, async (req, res) => {
  try {
    const esVendedor = req.usuario.rol === 'VENDEDOR';
    const filtro = esVendedor ? `WHERE "usuarioId" = ${req.usuario.id} AND estado = 'COMPLETADA'` : `WHERE estado = 'COMPLETADA'`;
    
    const ventasHoy = await pool.query(`SELECT SUM(total) as total, COUNT(id) as cantidad FROM "Venta" ${filtro} AND fecha::date = CURRENT_DATE`);
    const stockBajo = await pool.query('SELECT COUNT(id) as cantidad FROM "Producto" WHERE stock <= "stockMinimo" AND activo = true');

    let desglose = [];
    if (!esVendedor) {
      const { rows } = await pool.query(`
        SELECT u."nombreUsuario", SUM(v.total) as total 
        FROM "Venta" v JOIN "Usuario" u ON v."usuarioId" = u.id 
        WHERE v.estado = 'COMPLETADA' GROUP BY u."nombreUsuario"
      `);
      desglose = rows;
    }

    res.json({
      ventasHoy: ventasHoy.rows[0].total || 0,
      cantidadHoy: parseInt(ventasHoy.rows[0].cantidad) || 0,
      stockBajo: parseInt(stockBajo.rows[0].cantidad) || 0,
      desglose
    });
  } catch (error) { res.status(500).json({ error: 'Error en resumen' }); }
});


router.post('/', verificarToken, async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    let totalVenta = 0;
    for (const item of req.body.items) {
      const { rows } = await client.query('SELECT * FROM "Producto" WHERE id = $1 FOR UPDATE', [item.productoId]);
      if (rows[0].stock < item.cantidad) throw new Error(`Stock insuficiente de ${rows[0].nombre}`);
      totalVenta += rows[0].precio * item.cantidad;
      await client.query('UPDATE "Producto" SET stock = stock - $1 WHERE id = $2', [item.cantidad, item.productoId]);
    }
    const ventaRes = await client.query('INSERT INTO "Venta" (total, "usuarioId") VALUES ($1, $2) RETURNING id', [totalVenta, req.usuario.id]);
    for (const item of req.body.items) {
      const prod = await client.query('SELECT precio FROM "Producto" WHERE id = $1', [item.productoId]);
      await client.query('INSERT INTO "DetalleVenta" ("ventaId", "productoId", cantidad, "precioUnitario") VALUES ($1, $2, $3, $4)', [ventaRes.rows[0].id, item.productoId, item.cantidad, prod.rows[0].precio]);
    }
    await client.query('COMMIT');
    res.status(201).json({ mensaje: 'Venta registrada' });
  } catch (error) {
    await client.query('ROLLBACK');
    res.status(400).json({ error: error.message });
  } finally { client.release(); }
});

export default router;