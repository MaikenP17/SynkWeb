// POST /api/wompi/eventos  →  aviso de Wompi cuando cambia un pago (URL de eventos en su panel)
const { cursoDe, eventoAutentico } = require('../_wompi');

module.exports = (req, res) => {
  if (req.method !== 'POST') return res.status(405).end();
  let ev;
  try { ev = req.body; } catch (e) { return res.status(400).end(); }
  if (!eventoAutentico(ev)) return res.status(401).end();
  const t = ev.data && ev.data.transaction;
  // Aquí se guardará la compra en la cuenta del alumno cuando exista la base de datos.
  if (ev.event === 'transaction.updated' && t) console.log('wompi evento', ev.environment, t.id, t.status, cursoDe(t));
  res.status(200).end();
};
