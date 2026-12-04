import { Router } from 'express';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import pg from 'pg';
import dotenv from 'dotenv';
import { verificarToken, requerirRol } from '../middlewares/auth.js';

dotenv.config();
const router = Router();
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });

router.post('/login', async (req, res) => {
  const { nombreUsuario, password } = req.body;
  try {
    const { rows } = await pool.query('SELECT * FROM "Usuario" WHERE "nombreUsuario" = $1', [nombreUsuario]);
    if (rows.length === 0) return res.status(401).json({ error: 'Credenciales inválidas' });
    
    const usuario = rows[0];
    if (!usuario.activo) return res.status(403).json({ error: 'Tu cuenta ha sido deshabilitada.' });

    if (usuario.bloqueadoHasta && new Date(usuario.bloqueadoHasta) > new Date()) {
      const segs = Math.ceil((new Date(usuario.bloqueadoHasta) - new Date()) / 1000);
      return res.status(403).json({ error: `Cuenta bloqueada. Intente en ${segs} segundos.` });
    }

    const validaHash = await bcrypt.compare(password, usuario.passwordHash);
    const validaPlana = (password === usuario.passwordHash);

    if (!validaHash && !validaPlana) {
      const intentos = usuario.intentosFallidos + 1;
      if (intentos >= 3) {
        await pool.query('UPDATE "Usuario" SET "intentosFallidos" = 0, "bloqueadoHasta" = NOW() + INTERVAL \'30 seconds\' WHERE id = $1', [usuario.id]);
        return res.status(403).json({ error: 'Cuenta bloqueada por 30 segundos.' });
      }
      await pool.query('UPDATE "Usuario" SET "intentosFallidos" = $1 WHERE id = $2', [intentos, usuario.id]);
      return res.status(401).json({ error: `Credenciales inválidas. Intentos restantes: ${3 - intentos}` });
    }

    await pool.query('UPDATE "Usuario" SET "intentosFallidos" = 0, "bloqueadoHasta" = null WHERE id = $1', [usuario.id]);

    const token = jwt.sign({ id: usuario.id, nombreUsuario: usuario.nombreUsuario, rol: usuario.rol }, process.env.JWT_SECRET, { expiresIn: '24h' });
    res.json({ token, usuario: { id: usuario.id, nombreUsuario: usuario.nombreUsuario, rol: usuario.rol } });
  } catch (error) {
    res.status(500).json({ error: 'Error en el servidor' });
  }
});

router.post('/registro', verificarToken, requerirRol('ADMINISTRADOR'), async (req, res) => {
  const { nombreUsuario, password, rol } = req.body;
  try {
    const existe = await pool.query('SELECT * FROM "Usuario" WHERE "nombreUsuario" = $1', [nombreUsuario]);
    if (existe.rows.length > 0) return res.status(400).json({ error: 'El nombre de usuario ya existe' });

    const hash = await bcrypt.hash(password, 10);
    await pool.query('INSERT INTO "Usuario" ("nombreUsuario", "passwordHash", rol) VALUES ($1, $2, $3)', [nombreUsuario, hash, rol || 'VENDEDOR']);
    res.status(201).json({ mensaje: 'Usuario creado' });
  } catch (error) {
    res.status(500).json({ error: 'Error al crear usuario' });
  }
});

router.get('/usuarios', verificarToken, requerirRol('ADMINISTRADOR'), async (req, res) => {
  try {
    const { rows } = await pool.query('SELECT id, "nombreUsuario", rol, activo FROM "Usuario" ORDER BY id');
    res.json(rows);
  } catch (error) {
    res.status(500).json({ error: 'Error al obtener usuarios' });
  }
});

router.put('/usuarios/:id/estado', verificarToken, requerirRol('ADMINISTRADOR'), async (req, res) => {
  const { id } = req.params;
  try {
    const user = await pool.query('SELECT activo FROM "Usuario" WHERE id = $1', [id]);
    const nuevoEstado = !user.rows[0].activo;
    await pool.query('UPDATE "Usuario" SET activo = $1 WHERE id = $2', [nuevoEstado, id]);
    res.json({ mensaje: `Usuario ${nuevoEstado ? 'habilitado' : 'deshabilitado'}` });
  } catch (error) {
    res.status(500).json({ error: 'Error al cambiar estado' });
  }
});


router.put('/usuarios/:id', verificarToken, requerirRol('ADMINISTRADOR'), async (req, res) => {
  const { id } = req.params;
  const { nombreUsuario, password } = req.body;
  try {
    
    const existe = await pool.query('SELECT id FROM "Usuario" WHERE "nombreUsuario" = $1 AND id != $2', [nombreUsuario, id]);
    if (existe.rows.length > 0) return res.status(400).json({ error: 'Ese nombre de usuario ya está en uso' });

    if (password && password.trim() !== '') {
      
      const hash = await bcrypt.hash(password, 10);
      await pool.query('UPDATE "Usuario" SET "nombreUsuario" = $1, "passwordHash" = $2 WHERE id = $3', [nombreUsuario, hash, id]);
    } else {
     
      await pool.query('UPDATE "Usuario" SET "nombreUsuario" = $1 WHERE id = $2', [nombreUsuario, id]);
    }
    
    res.json({ mensaje: 'Usuario actualizado correctamente' });
  } catch (error) {
    res.status(500).json({ error: 'Error al actualizar usuario' });
  }
});

export default router;