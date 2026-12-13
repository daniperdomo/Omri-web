import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import { cloudflare } from '@cloudflare/vite-plugin'

// https://vite.dev/config/
// El panel administrativo (mini ERP) vive en el repositorio Omri-sistema.
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  let supabaseOrigin = ''
  try {
    if (env.VITE_SUPABASE_URL) supabaseOrigin = new URL(env.VITE_SUPABASE_URL).origin
  } catch {}

  return {
    plugins: [
      react(),
      cloudflare(),
      {
        name: 'supabase-preconnect',
        transformIndexHtml(html) {
          if (!supabaseOrigin) return html
          const tag = `    <link rel="preconnect" href="${supabaseOrigin}" crossorigin />\n    <link rel="dns-prefetch" href="${supabaseOrigin}" />`
          return html.replace('</head>', `${tag}\n  </head>`)
        },
      },
    ],
  }
})
