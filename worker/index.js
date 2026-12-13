const PREVIEW_COOKIE = 'omri_preview';
const PREVIEW_TOKEN = 'omri-9x4k2m';
const PUBLIC_ASSETS = new Set(['/isotipo-negro-omri.png', '/favicon.ico']);

const COMING_SOON_HTML = `<!doctype html>
<html lang="es">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="robots" content="noindex, nofollow" />
    <link rel="icon" type="image/png" href="/isotipo-negro-omri.png" />
    <title>Omri — Próximamente</title>
    <style>
      * { box-sizing: border-box; margin: 0; padding: 0; }
      body {
        min-height: 100svh;
        display: grid;
        place-items: center;
        padding: 24px;
        font-family: -apple-system, BlinkMacSystemFont, "Inter", "Segoe UI", Roboto, sans-serif;
        background: #0b0b0c;
        color: #f5f5f7;
        -webkit-font-smoothing: antialiased;
      }
      main {
        max-width: 440px;
        width: 100%;
        text-align: center;
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 20px;
      }
      .logo-badge {
        width: 72px;
        height: 72px;
        border-radius: 18px;
        background: #ffffff;
        display: grid;
        place-items: center;
        padding: 14px;
        box-shadow: 0 12px 36px rgba(0, 0, 0, 0.35);
      }
      .logo-badge img {
        width: 100%;
        height: 100%;
        object-fit: contain;
      }
      .pill {
        font-size: 12px;
        letter-spacing: 0.14em;
        text-transform: uppercase;
        color: #a1a1aa;
        border: 1px solid rgba(255, 255, 255, 0.14);
        padding: 6px 14px;
        border-radius: 999px;
      }
      h1 {
        font-size: clamp(1.75rem, 4vw, 2.25rem);
        font-weight: 600;
        letter-spacing: -0.03em;
        line-height: 1.15;
      }
      p {
        font-size: 0.98rem;
        line-height: 1.6;
        color: #a1a1aa;
      }
      footer {
        margin-top: 12px;
        font-size: 0.8rem;
        color: #71717a;
      }
    </style>
  </head>
  <body>
    <main>
      <div class="logo-badge">
        <img src="/isotipo-negro-omri.png" alt="Omri" />
      </div>
      <span class="pill">Trabajo en progreso</span>
      <h1>Estamos preparando nuestra nueva tienda.</h1>
      <p>Muy pronto podrás descubrir nuestra colección oficial en <strong>omrivzla.com</strong>.</p>
      <footer>© 2026 Omri Venezuela</footer>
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

    // Si tiene la cookie privada o pide el isotipo/favicon, servir el sitio real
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

    // Visitantes públicos: pantalla de "Trabajo en progreso"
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
