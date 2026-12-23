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
        tela(3000, 'http://localhost:8000'),
        tela(3001, 'http://localhost:8000/atrasada'),
        tela(3002, 'http://localhost:8999'),
      ],
})

function tela(porta: number, api: string) {
  return {
    command: 'node servidor/server.js',
    url: `http://localhost:${porta}/saude`,
    env: { API_URL: api, HOSTNAME: '0.0.0.0', PORT: String(porta) },
  }
}
