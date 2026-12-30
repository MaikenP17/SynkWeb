// GET /api/wompi/comprar?curso=<slug>  →  lleva al alumno a la página de pago de Wompi
const { PRECIOS, ventasAbiertas, urlDePago } = require('../_wompi');

module.exports = (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET') return res.status(405).end();
  const curso = String(req.query.curso || '');
  if (!Object.hasOwn(PRECIOS, curso)) return res.redirect(303, '/synk-house/');
  const pagina = '/synk-house/curso/' + curso;
  if (!ventasAbiertas()) return res.redirect(303, pagina + '?pago=cerrado');
  const sitio = process.env.VERCEL_ENV === 'production' ? 'https://www.synkcreat.com'
    : (req.headers['x-forwarded-proto'] || 'http') + '://' + req.headers.host;
  res.redirect(303, urlDePago(curso, sitio + pagina));
};
