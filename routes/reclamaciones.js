const router = require('express').Router({ mergeParams: true });
const db = require('../db/database');

const getPiso = (req, res, next) => {
  const piso = db.prepare('SELECT * FROM pisos WHERE id = ?').get(req.params.pisoId);
  if (!piso) return res.status(404).json({ error: 'Piso no encontrado' });
  req.pisoCodigo = piso.codigo;
  next();
};
const getAll = (pisoId) => db.prepare('SELECT * FROM reclamaciones WHERE piso_id = ? ORDER BY created_at DESC').all(pisoId);
const emit = (req) => req.io.to(`piso:${req.pisoCodigo}`).emit('update', { section: 'reclamaciones', data: getAll(req.params.pisoId) });

router.use(getPiso);

router.get('/', (req, res) => res.json(getAll(req.params.pisoId)));

router.post('/', (req, res) => {
  const { autor, texto, destinatario } = req.body;
  if (!autor || !texto) return res.status(400).json({ error: 'Faltan campos' });
  db.prepare('INSERT INTO reclamaciones (piso_id, autor, texto, destinatario) VALUES (?,?,?,?)')
    .run(req.params.pisoId, autor, texto, destinatario || null);
  emit(req);
  res.json({ ok: true });
});

router.put('/:id/resolver', (req, res) => {
  db.prepare('UPDATE reclamaciones SET resuelta = 1 - resuelta WHERE id = ? AND piso_id = ?').run(req.params.id, req.params.pisoId);
  emit(req);
  res.json({ ok: true });
});

router.delete('/:id', (req, res) => {
  db.prepare('DELETE FROM reclamaciones WHERE id = ? AND piso_id = ?').run(req.params.id, req.params.pisoId);
  emit(req);
  res.json({ ok: true });
});

module.exports = router;
