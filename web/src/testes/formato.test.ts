import { describe, expect, it } from 'vitest'
import { data, lerNumero, marcasRedondas, prazo } from '@/lib/formato'

describe('lerNumero', () => {
  it.each([
    ['5000', 5000],
    ['5.000', 5000],
    ['5.000,50', 5000.5],
    ['1.234.567,8', 1234567.8],
    ['0,', 0],
  ])('lê %s', (texto, valor) => {
    expect(lerNumero(texto)).toBe(valor)
  })

  it.each(['', 'abc', '-5', '5.00', '1,234', '1.2.3', '5 mil'])('recusa "%s"', (texto) => {
    expect(lerNumero(texto)).toBeNull()
  })
})

it('escreve o prazo em anos e meses', () => {
  expect([1, 6, 12, 13, 26].map(prazo)).toEqual([
    '1 mês',
    '6 meses',
    '1 ano',
    '1 ano e 1 mês',
    '2 anos e 2 meses',
  ])
})

it('não muda o dia por causa do fuso', () => {
  expect(data('2026-12-22')).toBe('22/12/2026')
})

it.each([
  [2187, [0, 500, 1000, 1500, 2000, 2500]],
  [96, [0, 20, 40, 60, 80, 100]],
  [1000, [0, 200, 400, 600, 800, 1000]],
  [0, [0]],
])('escolhe marcas redondas até %d', (maximo, marcas) => {
  expect(marcasRedondas(maximo)).toEqual(marcas)
})
