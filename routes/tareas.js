const router = require('express').Router({ mergeParams: true });
const db = require('../db/database');

const emit = (req, data) => req.io.to(`piso:${req.pisoCodigo}`).emit('update', { section: 'tareas', data });

router.use((req, _res, next) => {
  const piso = db.prepare('SELECT * FROM pisos WHERE id = ?').get(req.params.pisoId);
  if (!piso) return _res.status(404).json({ error: 'Piso no encontrado' });
  req.pisoCodigo = piso.codigo;
  next();
});

router.get('/', (req, res) => {
  const tareas = db.prepare('SELECT * FROM tareas WHERE piso_id = ? ORDER BY completada ASC, created_at DESC').all(req.params.pisoId);
  res.json(tareas);
});

router.post('/', (req, res) => {
  const { titulo, prioridad = 'media', asignado_a, created_by } = req.body;
  if (!titulo) return res.status(400).json({ error: 'Falta título' });
  const r = db.prepare('INSERT INTO tareas (piso_id, titulo, prioridad, asignado_a, created_by) VALUES (?, ?, ?, ?, ?)')
    .run(req.params.pisoId, titulo, prioridad, asignado_a || null, created_by || null);
  const tareas = db.prepare('SELECT * FROM tareas WHERE piso_id = ? ORDER BY completada ASC, created_at DESC').all(req.params.pisoId);
  emit(req, tareas);
  res.json(db.prepare('SELECT * FROM tareas WHERE id = ?').get(r.lastInsertRowid));
});

router.put('/:id', (req, res) => {
  const { titulo, prioridad, asignado_a, completada } = req.body;
  db.prepare('UPDATE tareas SET titulo = COALESCE(?, titulo), prioridad = COALESCE(?, prioridad), asignado_a = COALESCE(?, asignado_a), completada = COALESCE(?, completada) WHERE id = ? AND piso_id = ?')
    .run(titulo ?? null, prioridad ?? null, asignado_a ?? null, completada ?? null, req.params.id, req.params.pisoId);
  const tareas = db.prepare('SELECT * FROM tareas WHERE piso_id = ? ORDER BY completada ASC, created_at DESC').all(req.params.pisoId);
  emit(req, tareas);
  res.json({ ok: true });
});

router.delete('/:id', (req, res) => {
  db.prepare('DELETE FROM tareas WHERE id = ? AND piso_id = ?').run(req.params.id, req.params.pisoId);
  const tareas = db.prepare('SELECT * FROM tareas WHERE piso_id = ? ORDER BY completada ASC, created_at DESC').all(req.params.pisoId);
  emit(req, tareas);
  res.json({ ok: true });
});

module.exports = router;
