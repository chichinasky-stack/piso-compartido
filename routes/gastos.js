const router = require('express').Router({ mergeParams: true });
const db = require('../db/database');

const getPiso = (req, res, next) => {
  const piso = db.prepare('SELECT * FROM pisos WHERE id = ?').get(req.params.pisoId);
  if (!piso) return res.status(404).json({ error: 'Piso no encontrado' });
  req.pisoCodigo = piso.codigo;
  next();
};

function calcularBalance(gastos) {
  const balance = {};
  for (const g of gastos) {
    const participantes = JSON.parse(g.participantes);
    const porPersona = g.importe / participantes.length;
    if (!balance[g.pagado_por]) balance[g.pagado_por] = 0;
    balance[g.pagado_por] += g.importe;
    for (const p of participantes) {
      if (!balance[p]) balance[p] = 0;
      balance[p] -= porPersona;
    }
  }
  return balance;
}

router.use(getPiso);

router.get('/', (req, res) => {
  const gastos = db.prepare('SELECT * FROM gastos WHERE piso_id = ? ORDER BY created_at DESC').all(req.params.pisoId);
  const balance = calcularBalance(gastos);
  res.json({ gastos, balance });
});

router.post('/', (req, res) => {
  const { descripcion, importe, pagado_por, participantes } = req.body;
  if (!descripcion || !importe || !pagado_por || !participantes?.length)
    return res.status(400).json({ error: 'Faltan campos' });
  db.prepare('INSERT INTO gastos (piso_id, descripcion, importe, pagado_por, participantes) VALUES (?,?,?,?,?)')
    .run(req.params.pisoId, descripcion, parseFloat(importe), pagado_por, JSON.stringify(participantes));
  const gastos = db.prepare('SELECT * FROM gastos WHERE piso_id = ? ORDER BY created_at DESC').all(req.params.pisoId);
  const balance = calcularBalance(gastos);
  req.io.to(`piso:${req.pisoCodigo}`).emit('update', { section: 'gastos', data: { gastos, balance } });
  res.json({ ok: true });
});

router.delete('/:id', (req, res) => {
  db.prepare('DELETE FROM gastos WHERE id = ? AND piso_id = ?').run(req.params.id, req.params.pisoId);
  const gastos = db.prepare('SELECT * FROM gastos WHERE piso_id = ? ORDER BY created_at DESC').all(req.params.pisoId);
  const balance = calcularBalance(gastos);
  req.io.to(`piso:${req.pisoCodigo}`).emit('update', { section: 'gastos', data: { gastos, balance } });
  res.json({ ok: true });
});

module.exports = router;
