import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// MEMORIUM 공식 소개 웹사이트 — 기존 앱과 분리된 독립 Vite 프로젝트입니다.
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    host: '0.0.0.0',
    port: 3002,
  },
  preview: {
    host: '0.0.0.0',
    port: 3002,
  },
})
