import { expect, test, type Page } from '@playwright/test'

const TELAS = [
  { width: 320, height: 568 },
  { width: 360, height: 780 },
  { width: 375, height: 812 },
  { width: 414, height: 896 },
  { width: 600, height: 960 },
  { width: 768, height: 1024 },
  { width: 812, height: 375 },
  { width: 1024, height: 768 },
  { width: 1366, height: 768 },
  { width: 1920, height: 1080 },
]

const CASOS = [
  { nome: 'padrão' },
  { nome: 'milhões', agora: '1.000.000', porMes: '1.000.000' },
  { nome: '30 anos', prazo: '30 anos' },
  { nome: 'limite', agora: '10.000.000', porMes: '1.000.000', prazo: '30 anos' },
]

for (const tela of TELAS) {
  const comToque = tela.width < 1024
  const lado = tela.width >= 1024

  test.describe(`${tela.width}x${tela.height}`, () => {
    test.use({ viewport: tela, hasTouch: comToque, isMobile: comToque })

    for (const { nome, agora, porMes, prazo } of CASOS) {
      test(nome, async ({ page }, info) => {
        await page.goto('/')
        await expect(page.locator('.grafico svg text').first()).toBeVisible()
        if (agora) await page.getByLabel(/guardar agora/).fill(agora)
        if (porMes) await page.getByLabel(/guardar por mês/).fill(porMes)
        if (prazo) await page.getByLabel('Por quanto tempo').selectOption(prazo)
        if (agora) await expect(page.locator('.apoio').first()).not.toContainText('12.200')
        if (prazo) await expect(page.locator('.grafico')).toContainText('30 anos')
        await expect(page.locator('main')).toHaveAttribute('aria-busy', 'false')

        await page.screenshot({ path: info.outputPath('fechado.png'), fullPage: true })
        expect(await problemas(page)).toEqual([])

        const cdb = page.getByRole('button', { name: 'CDB' })
        await (comToque ? cdb.tap() : cdb.click())
        const conta = page.locator(lado ? '.escolhido' : '.investimentos').getByText('guardados')
        await expect(conta).toBeVisible()
        await page.screenshot({ path: info.outputPath('aberto.png'), fullPage: true })
        expect(await problemas(page)).toEqual([])
      })
    }
  })
}

test.describe('celular', () => {
  test.use({ viewport: { width: 375, height: 812 }, hasTouch: true, isMobile: true })

  test('mostra a conclusão e o primeiro investimento sem rolar', async ({ page }) => {
    await page.goto('/')
    await expect(page.locator('.linha').first()).toBeInViewport({ ratio: 1 })
  })

  test('toca no percentual sem abrir a conta', async ({ page }) => {
    await page.goto('/')
    const campo = page.getByLabel('Percentual do CDI pago por CDB')
    await campo.tap()
    await expect(campo).toBeFocused()
    await expect(page.locator('.investimentos .detalhe')).toHaveCount(0)
  })

  test('não faz o iPhone dar zoom ao tocar em um campo', async ({ page }) => {
    await page.goto('/')
    const fontes = await page
      .locator('input, select')
      .evaluateAll((campos) => campos.map((campo) => parseFloat(getComputedStyle(campo).fontSize)))
    expect(Math.min(...fontes)).toBeGreaterThanOrEqual(16)
  })
})

for (const width of [320, 768, 1366]) {
  test(`aviso de taxas velhas em ${width}px`, async ({ page }) => {
    test.skip(Boolean(process.env.ENDERECO), 'depende da API falsa')
    await page.setViewportSize({ width, height: 800 })
    await page.goto('http://localhost:3001')
    await expect(
      page.getByText('última atualização completa das taxas foi em 15/12/2026'),
    ).toBeVisible()
    expect(await problemas(page)).toEqual([])
  })
}

for (const width of [320, 768, 1366]) {
  test(`API dormindo em ${width}px`, async ({ page }) => {
    let dormindo = true
    await page.route('**/api/simulacoes', (rota) =>
      dormindo ? rota.fulfill({ status: 502, json: {} }) : rota.continue(),
    )
    await page.setViewportSize({ width, height: 800 })
    await page.goto('/')
    await expect(page.locator('.linha').first()).toBeVisible()
    await page.getByLabel('Por quanto tempo').selectOption('30 anos')
    await expect(page.getByText('Ligando o servidor, leva até um minuto.')).toBeVisible()
    await expect(page.locator('.antiga')).toBeVisible()
    expect(await problemas(page)).toEqual([])

    dormindo = false
    await expect(page.locator('main')).toHaveAttribute('aria-busy', 'false')
    await expect(page.locator('.grafico')).toContainText('30 anos')
    await expect(page.getByText('Ligando o servidor')).toHaveCount(0)
  })
}

test('abre sem nada guardado e sem API', async ({ page }) => {
  test.skip(Boolean(process.env.ENDERECO), 'depende de uma tela sem API')
  await page.goto('http://localhost:3002')
  await expect(page.getByText('Ligando o servidor, leva até um minuto.')).toBeVisible()
  await expect(page.getByLabel('Por quanto tempo')).toBeEditable()
})

/** Procura rolagem lateral, texto cortado ou sobreposto e linhas diferentes entre si. */
function problemas(page: Page) {
  return page.evaluate(() => {
    const achados: string[] = []
    const raiz = document.documentElement
    if (raiz.scrollWidth > raiz.clientWidth) {
      achados.push(`rolagem lateral de ${raiz.scrollWidth - raiz.clientWidth}px`)
    }

    const textos: { texto: string; r: DOMRect }[] = []
    const nos = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
    while (nos.nextNode()) {
      const no = nos.currentNode
      const pai = no.parentElement
      if (!no.textContent?.trim() || !pai?.checkVisibility()) continue
      if (pai.closest('option, script, .rolagem')) continue
      const faixa = document.createRange()
      faixa.selectNodeContents(no)
      for (const r of faixa.getClientRects()) textos.push({ texto: no.textContent.trim(), r })
    }
    for (const campo of document.querySelectorAll<HTMLInputElement>('input, select')) {
      if (!campo.checkVisibility()) continue
      if (campo.scrollWidth > campo.clientWidth + 1) achados.push(`campo cortado: ${campo.value}`)
      textos.push({ texto: campo.value, r: campo.getBoundingClientRect() })
    }

    const FOLGA = 3
    textos.forEach(({ texto, r }, i) => {
      if (r.left < -1 || r.right > raiz.clientWidth + 1) achados.push(`fora da tela: ${texto}`)
      for (const outro of textos.slice(i + 1)) {
        const largura = Math.min(r.right, outro.r.right) - Math.max(r.left, outro.r.left)
        const altura = Math.min(r.bottom, outro.r.bottom) - Math.max(r.top, outro.r.top)
        if (largura > FOLGA && altura > FOLGA)
          achados.push(`sobrepostos: ${texto} | ${outro.texto}`)
      }
    })

    const linhas = [...document.querySelectorAll('.linha')]
    const alturas = linhas.map((linha) => Math.round(linha.getBoundingClientRect().height))
    if (new Set(alturas).size !== 1) achados.push(`linhas com alturas ${alturas.join(', ')}`)
    for (const linha of linhas) {
      const [nome, valor, rendeu, taxa] = ['button', 'strong', '.rendeu', '.taxa'].map(
        (seletor) => {
          const faixa = document.createRange()
          faixa.selectNodeContents(linha.querySelector(seletor)!)
          return faixa.getBoundingClientRect()
        },
      ) as [DOMRect, DOMRect, DOMRect, DOMRect]
      if (valor.left - nome.right < 4 || taxa.left - rendeu.right < 4) {
        achados.push(`textos colados: ${linha.textContent}`)
      }
      if (Math.abs(valor.right - taxa.right) > 2) achados.push('valor e taxa desalinhados')
    }
    if (Math.min(...alturas) < 44) achados.push('linha menor que 44px para o toque')
    return achados
  })
}
