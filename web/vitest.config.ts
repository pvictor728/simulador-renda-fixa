import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

const caminho = (relativo: string) => fileURLToPath(new URL(relativo, import.meta.url))

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': caminho('./src'),
      // Fora do Next, este pacote sempre lança erro.
      'server-only': caminho('./src/testes/vazio.ts'),
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: './src/testes/preparar.ts',
  },
})
