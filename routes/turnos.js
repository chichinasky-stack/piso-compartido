const router = require('express').Router({ mergeParams: true });
const db = require('../db/database');

const getPiso = (req, res, next) => {
  const piso = db.prepare('SELECT * FROM pisos WHERE id = ?').get(req.params.pisoId);
  if (!piso) return res.status(404).json({ error: 'Piso no encontrado' });
  req.pisoCodigo = piso.codigo;
  next();
};
const emit = (req) => {
  const data = db.prepare('SELECT * FROM turnos WHERE piso_id = ? ORDER BY created_at ASC').all(req.params.pisoId);
  req.io.to(`piso:${req.pisoCodigo}`).emit('update', { section: 'turnos', data });
  return data;
};

router.use(getPiso);

router.get('/', (req, res) => {
  res.json(db.prepare('SELECT * FROM turnos WHERE piso_id = ? ORDER BY created_at ASC').all(req.params.pisoId));
});

router.post('/', (req, res) => {
  const { titulo, persona, semana, created_by } = req.body;
  if (!titulo || !persona) return res.status(400).json({ error: 'Faltan campos' });
  const r = db.prepare('INSERT INTO turnos (piso_id, titulo, persona, semana, created_by) VALUES (?,?,?,?,?)')
    .run(req.params.pisoId, titulo, persona, semana || null, created_by || null);
  emit(req);
  res.json(db.prepare('SELECT * FROM turnos WHERE id = ?').get(r.lastInsertRowid));
});

router.delete('/:id', (req, res) => {
  db.prepare('DELETE FROM turnos WHERE id = ? AND piso_id = ?').run(req.params.id, req.params.pisoId);
  emit(req);
  res.json({ ok: true });
});

module.exports = router;
