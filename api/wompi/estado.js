// GET /api/wompi/estado?id=<transacción>  →  le pregunta a Wompi si ese pago quedó aprobado
const { ventasAbiertas, consultar, cursoDe } = require('../_wompi');

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET') return res.status(405).end();
  const id = String(req.query.id || '');
  if (!/^[A-Za-z0-9-]{5,80}$/.test(id)) return res.status(400).json({ error: 'id' });
  if (!ventasAbiertas()) return res.status(503).json({ error: 'cerrado' });
  try {
    const t = await consultar(id), curso = cursoDe(t);
    if (!curso) return res.status(404).json({ error: 'no-encontrado' });
    res.status(200).json({ estado: t.status, curso });
  } catch (e) {
    console.error('wompi estado:', e.message);
    res.status(502).json({ error: 'wompi' });
  }
};
