import { defineConfig } from '@playwright/test'

// Com ENDERECO, os testes usam uma tela que já está no ar.
const endereco = process.env.ENDERECO

export default defineConfig({
  testDir: './telas',
  testMatch: '*.telas.ts',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  reporter: 'line',
  use: { baseURL: endereco ?? 'http://localhost:3000', locale: 'pt-BR' },
  webServer: endereco
    ? undefined
    : [
        { command: 'node telas/api-falsa.ts', url: 'http://localhost:8000/indicadores/ultimos' },
        {
          command: 'node servidor/server.js',
          url: 'http://localhost:3000/saude',
          env: { API_URL: 'http://localhost:8000', HOSTNAME: '0.0.0.0', PORT: '3000' },
        },
      ],
})
