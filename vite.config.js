import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
// El panel administrativo (mini ERP) vive en el repositorio Omri-sistema.
export default defineConfig({
  plugins: [react()],
})
