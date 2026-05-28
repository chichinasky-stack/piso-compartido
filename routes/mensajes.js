const router = require('express').Router({ mergeParams: true });
const db = require('../db/database');

const getPiso = (req, res, next) => {
  const piso = db.prepare('SELECT * FROM pisos WHERE id = ?').get(req.params.pisoId);
  if (!piso) return res.status(404).json({ error: 'Piso no encontrado' });
  req.pisoCodigo = piso.codigo;
  next();
};

router.use(getPiso);

router.get('/', (req, res) => {
  const msgs = db.prepare('SELECT * FROM mensajes WHERE piso_id = ? ORDER BY created_at ASC').all(req.params.pisoId);
  res.json(msgs);
});

router.post('/', (req, res) => {
  const { autor, texto } = req.body;
  if (!autor || !texto) return res.status(400).json({ error: 'Faltan campos' });
  const r = db.prepare('INSERT INTO mensajes (piso_id, autor, texto) VALUES (?,?,?)').run(req.params.pisoId, autor, texto);
  const msg = db.prepare('SELECT * FROM mensajes WHERE id = ?').get(r.lastInsertRowid);
  const msgs = db.prepare('SELECT * FROM mensajes WHERE piso_id = ? ORDER BY created_at ASC').all(req.params.pisoId);
  req.io.to(`piso:${req.pisoCodigo}`).emit('update', { section: 'mensajes', data: msgs });
  res.json(msg);
});

router.delete('/:id', (req, res) => {
  db.prepare('DELETE FROM mensajes WHERE id = ? AND piso_id = ?').run(req.params.id, req.params.pisoId);
  const msgs = db.prepare('SELECT * FROM mensajes WHERE piso_id = ? ORDER BY created_at ASC').all(req.params.pisoId);
  req.io.to(`piso:${req.pisoCodigo}`).emit('update', { section: 'mensajes', data: msgs });
  res.json({ ok: true });
});

module.exports = router;
