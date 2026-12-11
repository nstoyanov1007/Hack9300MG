import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig(({ mode }) => {
  const { SCHOOL_API_PROXY_TARGET } = loadEnv(mode, '.', 'SCHOOL_')
  const proxy = SCHOOL_API_PROXY_TARGET
    ? { '/api': { target: SCHOOL_API_PROXY_TARGET, changeOrigin: true } }
    : undefined

  return {
    plugins: [react()],
    server: { host: '0.0.0.0', port: 3000, strictPort: true, proxy },
    preview: {
      host: '0.0.0.0',
      port: 3000,
      strictPort: true,
      proxy,
    },
  }
})
