const router = require('express').Router();
const db = require('../db/database');

// Unirse o crear un piso
router.post('/join', (req, res) => {
  const { codigo, nombre } = req.body;
  if (!codigo || !nombre) return res.status(400).json({ error: 'Faltan campos' });

  const code = codigo.toUpperCase().trim();
  let piso = db.prepare('SELECT * FROM pisos WHERE codigo = ?').get(code);

  if (!piso) {
    const result = db.prepare('INSERT INTO pisos (codigo, nombre) VALUES (?, ?)').run(code, nombre);
    piso = db.prepare('SELECT * FROM pisos WHERE id = ?').get(result.lastInsertRowid);
  }

  res.json(piso);
});

router.get('/:codigo', (req, res) => {
  const piso = db.prepare('SELECT * FROM pisos WHERE codigo = ?').get(req.params.codigo.toUpperCase());
  if (!piso) return res.status(404).json({ error: 'Piso no encontrado' });
  res.json(piso);
});

module.exports = router;
