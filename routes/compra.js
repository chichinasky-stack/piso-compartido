const router = require('express').Router({ mergeParams: true });
const db = require('../db/database');

const getPiso = (req, res, next) => {
  const piso = db.prepare('SELECT * FROM pisos WHERE id = ?').get(req.params.pisoId);
  if (!piso) return res.status(404).json({ error: 'Piso no encontrado' });
  req.pisoCodigo = piso.codigo;
  next();
};
const getAll = (pisoId) => db.prepare('SELECT * FROM compra WHERE piso_id = ? ORDER BY comprado ASC, created_at DESC').all(pisoId);
const emit = (req) => req.io.to(`piso:${req.pisoCodigo}`).emit('update', { section: 'compra', data: getAll(req.params.pisoId) });

router.use(getPiso);

router.get('/', (req, res) => res.json(getAll(req.params.pisoId)));

router.post('/', (req, res) => {
  const { articulo, cantidad = '1', created_by } = req.body;
  if (!articulo) return res.status(400).json({ error: 'Falta artículo' });
  db.prepare('INSERT INTO compra (piso_id, articulo, cantidad, created_by) VALUES (?,?,?,?)')
    .run(req.params.pisoId, articulo, cantidad, created_by || null);
  emit(req);
  res.json({ ok: true });
});

router.put('/:id/toggle', (req, res) => {
  db.prepare('UPDATE compra SET comprado = 1 - comprado WHERE id = ? AND piso_id = ?').run(req.params.id, req.params.pisoId);
  emit(req);
  res.json({ ok: true });
});

router.delete('/:id', (req, res) => {
  db.prepare('DELETE FROM compra WHERE id = ? AND piso_id = ?').run(req.params.id, req.params.pisoId);
  emit(req);
  res.json({ ok: true });
});

// Borrar todos los comprados
router.delete('/', (req, res) => {
  db.prepare('DELETE FROM compra WHERE piso_id = ? AND comprado = 1').run(req.params.pisoId);
  emit(req);
  res.json({ ok: true });
});

module.exports = router;
