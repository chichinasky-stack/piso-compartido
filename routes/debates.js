const router = require('express').Router({ mergeParams: true });
const db = require('../db/database');

const getPiso = (req, res, next) => {
  const piso = db.prepare('SELECT * FROM pisos WHERE id = ?').get(req.params.pisoId);
  if (!piso) return res.status(404).json({ error: 'Piso no encontrado' });
  req.pisoCodigo = piso.codigo;
  next();
};

function getDebatesConVotos(pisoId) {
  const debates = db.prepare('SELECT * FROM debates WHERE piso_id = ? ORDER BY created_at DESC').all(pisoId);
  return debates.map((d) => {
    const votos = db.prepare('SELECT opcion, usuario FROM votos WHERE debate_id = ?').all(d.id);
    const opciones = JSON.parse(d.opciones);
    const conteo = {};
    opciones.forEach((o) => (conteo[o] = 0));
    votos.forEach((v) => { if (conteo[v.opcion] !== undefined) conteo[v.opcion]++; });
    return { ...d, opciones, conteo, votos };
  });
}

router.use(getPiso);

router.get('/', (req, res) => res.json(getDebatesConVotos(req.params.pisoId)));

router.post('/', (req, res) => {
  const { titulo, descripcion, opciones, created_by } = req.body;
  if (!titulo || !opciones?.length) return res.status(400).json({ error: 'Faltan campos' });
  db.prepare('INSERT INTO debates (piso_id, titulo, descripcion, opciones, created_by) VALUES (?,?,?,?,?)')
    .run(req.params.pisoId, titulo, descripcion || null, JSON.stringify(opciones), created_by || null);
  const data = getDebatesConVotos(req.params.pisoId);
  req.io.to(`piso:${req.pisoCodigo}`).emit('update', { section: 'debates', data });
  res.json({ ok: true });
});

router.post('/:id/votar', (req, res) => {
  const { opcion, usuario } = req.body;
  if (!opcion || !usuario) return res.status(400).json({ error: 'Faltan campos' });
  // Upsert: cambia o añade voto
  db.prepare('INSERT INTO votos (debate_id, opcion, usuario) VALUES (?,?,?) ON CONFLICT(debate_id, usuario) DO UPDATE SET opcion = excluded.opcion')
    .run(req.params.id, opcion, usuario);
  const data = getDebatesConVotos(req.params.pisoId);
  req.io.to(`piso:${req.pisoCodigo}`).emit('update', { section: 'debates', data });
  res.json({ ok: true });
});

router.delete('/:id', (req, res) => {
  db.prepare('DELETE FROM debates WHERE id = ? AND piso_id = ?').run(req.params.id, req.params.pisoId);
  const data = getDebatesConVotos(req.params.pisoId);
  req.io.to(`piso:${req.pisoCodigo}`).emit('update', { section: 'debates', data });
  res.json({ ok: true });
});

module.exports = router;
