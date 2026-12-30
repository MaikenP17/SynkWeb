// Lo común de los pagos con Wompi. El guion bajo evita que Vercel lo publique como ruta.
// Variables que se ponen en Vercel (nunca en el código):
//   WOMPI_PUBLIC_KEY, WOMPI_PRIVATE_KEY, WOMPI_INTEGRITY_SECRET, WOMPI_EVENTS_SECRET
//   SYNK_HOUSE_VENTAS = "abiertas" para permitir compras
const crypto = require('crypto');

// Precio en pesos de cada curso a la venta. Debe coincidir con el que muestra synk-house/index.html.
const PRECIOS = {
  'usa-mejor-las-ias': 90000,
  'imagen-con-ia': 140000,
  'video-con-ia': 200000,
  'claude-code-tu-primera-web': 200000
};

const env = (n) => (process.env[n] || '').trim();
const sha256 = (t) => crypto.createHash('sha256').update(t, 'utf8').digest('hex');
const esPrueba = () => env('WOMPI_PUBLIC_KEY').startsWith('pub_test_');

// En la web real no se aceptan llaves de prueba: cualquiera "compraría" con una tarjeta falsa.
function ventasAbiertas() {
  if (env('SYNK_HOUSE_VENTAS') !== 'abiertas') return false;
  if (!['WOMPI_PUBLIC_KEY', 'WOMPI_PRIVATE_KEY', 'WOMPI_INTEGRITY_SECRET'].every(env)) return false;
  return !(process.env.VERCEL_ENV === 'production' && esPrueba());
}

function nuevaReferencia(curso) {
  return 'SH_' + curso + '_' + PRECIOS[curso] + '_' + Date.now().toString(36) + crypto.randomBytes(6).toString('hex');
}

// El precio va dentro de la referencia, y la referencia va firmada: si el curso cambia de precio,
// las compras anteriores siguen siendo válidas.
function leerReferencia(ref) {
  const m = /^SH_([a-z0-9-]+)_(\d+)_[a-z0-9]+$/.exec(ref || '');
  return m && Object.hasOwn(PRECIOS, m[1]) ? { curso: m[1], centavos: Number(m[2]) * 100 } : null;
}

const firma = (referencia, centavos) => sha256(referencia + centavos + 'COP' + env('WOMPI_INTEGRITY_SECRET'));

function urlDePago(curso, volverA) {
  const referencia = nuevaReferencia(curso), centavos = PRECIOS[curso] * 100;
  const q = new URLSearchParams({
    'public-key': env('WOMPI_PUBLIC_KEY'),
    'currency': 'COP',
    'amount-in-cents': String(centavos),
    'reference': referencia,
    'signature:integrity': firma(referencia, centavos),
    'redirect-url': volverA
  });
  return 'https://checkout.wompi.co/p/?' + q;
}

// Devuelve la transacción, o null si Wompi no la conoce.
async function consultar(id) {
  const base = esPrueba() ? 'https://sandbox.wompi.co/v1' : 'https://production.wompi.co/v1';
  const r = await fetch(base + '/transactions/' + encodeURIComponent(id), {
    headers: { Authorization: 'Bearer ' + env('WOMPI_PRIVATE_KEY') }, signal: AbortSignal.timeout(8000)
  });
  if (r.status === 404 || r.status === 422) return null;
  if (!r.ok) throw new Error('Wompi respondió ' + r.status);
  return (await r.json()).data || null;
}

// El curso que paga esta transacción, solo si el monto y la moneda son los que cobramos.
function cursoDe(t) {
  const ref = leerReferencia(t && t.reference);
  return ref && t.currency === 'COP' && t.amount_in_cents === ref.centavos ? ref.curso : null;
}

function eventoAutentico(ev) {
  const secreto = env('WOMPI_EVENTS_SECRET'), s = ev && ev.signature;
  if (!secreto || !s || !Array.isArray(s.properties) || !s.properties.length || typeof s.checksum !== 'string') return false;
  const valores = s.properties.map((p) => String(p).split('.').reduce((o, k) => (o == null ? undefined : o[k]), ev.data));
  if (valores.some((v) => v === undefined)) return false;
  const a = Buffer.from(sha256(valores.join('') + ev.timestamp + secreto)), b = Buffer.from(s.checksum.toLowerCase());
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

module.exports = { PRECIOS, ventasAbiertas, urlDePago, consultar, cursoDe, eventoAutentico, firma, sha256 };
