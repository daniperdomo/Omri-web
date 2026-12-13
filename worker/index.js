const PREVIEW_COOKIE = 'omri_preview';
const PREVIEW_TOKEN = 'omri-9x4k2m';
const PUBLIC_ASSETS = new Set(['/isotipo-negro-omri.png', '/logo-negro-omri.webp', '/favicon.ico']);

const COMING_SOON_HTML = `<!doctype html>
<html lang="es">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="robots" content="noindex, nofollow" />
    <link rel="icon" type="image/png" href="/isotipo-negro-omri.png" />
    <title>Omri — Trabajo en proceso</title>
    <style>
      * { box-sizing: border-box; margin: 0; padding: 0; }
      body {
        min-height: 100svh;
        display: grid;
        place-items: center;
        padding: 36px 20px;
        background: #ffffff;
        color: #18181b;
        font-family: Arial, Helvetica, sans-serif;
        -webkit-font-smoothing: antialiased;
      }
      main {
        max-width: 560px;
        width: 100%;
        text-align: center;
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 28px;
      }
      h1 {
        font-size: clamp(1.9rem, 5vw, 2.6rem);
        font-weight: 700;
        letter-spacing: -0.02em;
        color: #1c1917;
      }
      .omri-logo-wrap {
        width: min(260px, 70vw);
        overflow: hidden;
        display: flex;
        align-items: center;
        justify-content: center;
      }
      .omri-logo {
        width: 100%;
        height: auto;
        display: block;
        margin: -22% 0;
      }
      .worker-scene {
        margin: 8px 0 12px;
        display: flex;
        flex-direction: column;
        align-items: center;
      }
      .jackhammer-svg {
        width: 130px;
        height: auto;
        overflow: visible;
      }
      .bounce {
        animation: jackhammer 0.16s infinite alternate ease-in-out;
        transform-origin: center bottom;
      }
      .hat-bob {
        animation: hatBob 0.16s infinite alternate ease-in-out;
        transform-origin: 62px 34px;
      }
      .dust {
        animation: dustPop 0.32s infinite ease-out;
        transform-origin: 36px 142px;
      }
      @keyframes jackhammer {
        0% { transform: translateY(0px); }
        100% { transform: translateY(2.5px); }
      }
      @keyframes hatBob {
        0% { transform: rotate(-2deg) translateY(0px); }
        100% { transform: rotate(2deg) translateY(2px); }
      }
      @keyframes dustPop {
        0% { opacity: 0.7; transform: scale(0.85); }
        100% { opacity: 0; transform: scale(1.25); }
      }
      @media (prefers-reduced-motion: reduce) {
        .bounce, .hat-bob, .dust { animation: none; }
      }
      .festive-line {
        font-size: clamp(1.65rem, 5.2vw, 2.55rem);
        font-weight: 700;
        line-height: 1.25;
        letter-spacing: -0.01em;
      }
      .festive-line span {
        text-decoration: underline;
        text-decoration-thickness: 3px;
        text-underline-offset: 4px;
      }
      .b { color: #2f4799; text-decoration-color: #2f4799; }
      .r { color: #e02424; text-decoration-color: #e02424; }
      .g { color: #54b435; text-decoration-color: #54b435; }
    </style>
  </head>
  <body>
    <main>
      <h1>Trabajo en proceso</h1>

      <div class="omri-logo-wrap">
        <img src="/logo-negro-omri.webp" alt="Omri" class="omri-logo" />
      </div>

      <div class="worker-scene" aria-label="Muñeco navideño trabajando con taladro">
        <svg class="jackhammer-svg" viewBox="0 0 120 155" fill="none" xmlns="http://www.w3.org/2000/svg" role="img">
          <defs>
            <linearGradient id="metal" x1="22" y1="80" x2="48" y2="80" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stop-color="#9ca3af" />
              <stop offset="40%" stop-color="#f3f4f6" />
              <stop offset="75%" stop-color="#d1d5db" />
              <stop offset="100%" stop-color="#6b7280" />
            </linearGradient>
          </defs>

          <!-- Pequeñas líneas de vibración en el suelo -->
          <g class="dust" stroke="#9ca3af" stroke-width="1.8" stroke-linecap="round">
            <line x1="25" y1="142" x2="18" y2="138" />
            <line x1="47" y1="142" x2="54" y2="138" />
            <line x1="36" y1="145" x2="36" y2="149" />
          </g>

          <!-- Piernas del muñeco (apoyadas en el suelo) -->
          <path d="M84 96 L64 114 L64 139" stroke="#18181b" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round" />
          <path d="M84 96 L78 120 L78 145" stroke="#18181b" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round" />

          <!-- Cuerpo, cabeza, brazos y taladro rebotando -->
          <g class="bounce">
            <!-- Torso inclinado hacia adelante -->
            <path d="M68 62 L84 96" stroke="#18181b" stroke-width="3.8" stroke-linecap="round" />

            <!-- Brazos agarrando el manubrio del taladro -->
            <path d="M71 66 L54 78 L39 78" stroke="#18181b" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round" />
            <path d="M67 60 L48 72 L30 76" stroke="#18181b" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round" />

            <!-- Cabeza -->
            <circle cx="62" cy="46" r="12" fill="#18181b" />

            <!-- Gorro navideño -->
            <g class="hat-bob">
              <path d="M51 39 C54 22, 70 14, 83 18 C79 25, 76 31, 74 39 Z" fill="#dc2626" />
              <ellipse cx="62.5" cy="39.5" rx="13.5" ry="3.8" fill="#ffffff" stroke="#e5e7eb" stroke-width="0.8" />
              <circle cx="84.5" cy="18.5" r="4.2" fill="#ffffff" stroke="#e5e7eb" stroke-width="0.8" />
            </g>

            <!-- Taladro neumático (jackhammer) -->
            <rect x="24" y="75" width="24" height="4.5" rx="2.2" fill="#9ca3af" stroke="#4b5563" stroke-width="1" />
            <rect x="33.5" y="79" width="5" height="7" fill="#9ca3af" />
            <rect x="27" y="85" width="18" height="36" rx="6" fill="url(#metal)" stroke="#6b7280" stroke-width="1.2" />
            <rect x="30" y="121" width="12" height="6" rx="2" fill="#9ca3af" stroke="#6b7280" stroke-width="1" />
            <rect x="34" y="127" width="4" height="14" fill="#6b7280" />
            <rect x="31.5" y="139" width="9" height="3" rx="1.2" fill="#4b5563" />
          </g>
        </svg>
      </div>

      <p class="festive-line">
        <span class="b">¡Llega en&nbsp;</span><span class="r">E</span><span class="g">n</span><span class="r">e</span><span class="g">r</span><span class="r">o</span><span class="b">&nbsp;</span><span class="g">2</span><span class="r">0</span><span class="g">2</span><span class="r">7</span><span class="g">!</span>
      </p>
    </main>
  </body>
</html>`;

function hasPreviewCookie(request) {
  const cookieHeader = request.headers.get('Cookie') || '';
  return cookieHeader
    .split(';')
    .some((part) => part.trim() === `${PREVIEW_COOKIE}=${PREVIEW_TOKEN}`);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    // Enlace oculto para activar el modo preview privado en este navegador
    if (url.pathname === `/__preview/${PREVIEW_TOKEN}`) {
      return new Response(null, {
        status: 302,
        headers: {
          Location: '/',
          'Set-Cookie': `${PREVIEW_COOKIE}=${PREVIEW_TOKEN}; Path=/; Max-Age=2592000; HttpOnly; Secure; SameSite=Lax`,
          'Cache-Control': 'no-store',
        },
      });
    }

    // Enlace para salir del modo preview y ver la pantalla pública
    if (url.pathname === '/__preview/salir') {
      return new Response(null, {
        status: 302,
        headers: {
          Location: '/',
          'Set-Cookie': `${PREVIEW_COOKIE}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax`,
          'Cache-Control': 'no-store',
        },
      });
    }

    // Si tiene la cookie privada o pide el logo/isotipo/favicon, servir el sitio real
    if (hasPreviewCookie(request) || PUBLIC_ASSETS.has(url.pathname)) {
      const response = await env.ASSETS.fetch(request);
      const headers = new Headers(response.headers);
      headers.set('X-Robots-Tag', 'noindex, nofollow');
      return new Response(response.body, {
        status: response.status,
        statusText: response.statusText,
        headers,
      });
    }

    // Visitantes públicos: pantalla de "Trabajo en proceso"
    return new Response(COMING_SOON_HTML, {
      status: 200,
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-store',
        'X-Robots-Tag': 'noindex, nofollow',
        'X-Content-Type-Options': 'nosniff',
        'X-Frame-Options': 'DENY',
      },
    });
  },
};
