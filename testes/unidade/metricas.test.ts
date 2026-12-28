import assert from 'node:assert/strict'
import { test } from 'node:test'
import { hojeEmSaoPaulo, intervalo } from '../../src/dominio/dias.ts'
import { exemplo } from '../../src/dominio/exemplo.ts'
import { avaliar, comparar, formatar, type Medida } from '../../src/dominio/metricas.ts'

const lcp = (p75: number, amostras = 100): Medida => ({ metrica: 'LCP', p75, amostras })

test('usa os limites oficiais, com o valor exato contando como bom', () => {
  assert.equal(avaliar('LCP', 2500), 'boa')
  assert.equal(avaliar('LCP', 2501), 'regular')
  assert.equal(avaliar('INP', 501), 'ruim')
  assert.equal(avaliar('CLS', 0.1), 'boa')
})

test('formata cada métrica na sua unidade', () => {
  assert.equal(formatar('LCP', 1540), '1,5 s')
  assert.equal(formatar('INP', 88.4), '88 ms')
  assert.equal(formatar('CLS', 0.043), '0,04')
})

test('só compara versões quando a diferença significa algo', () => {
  assert.equal(comparar(lcp(1000), undefined), null)
  assert.equal(comparar(lcp(3000, 19), lcp(1000)), 'poucos dados')
  assert.equal(comparar(lcp(1300), lcp(1000)), 'piorou')
  assert.equal(comparar(lcp(700), lcp(1000)), 'melhorou')
  assert.equal(comparar(lcp(1090), lcp(1000)), 'estável')
  assert.equal(comparar({ ...lcp(4), metrica: 'INP' }, { ...lcp(2), metrica: 'INP' }), 'estável')
})

test('o dia segue o horário de São Paulo', () => {
  assert.equal(hojeEmSaoPaulo(new Date('2026-12-29T02:00:00Z')), '2026-12-28')
  assert.deepEqual(intervalo('2027-01-01', 3), ['2026-12-30', '2026-12-31', '2027-01-01'])
})

test('o exemplo cobre o período inteiro', () => {
  const resumo = exemplo('2026-12-28', 7)
  assert.equal(new Set(resumo.dias.map((d) => d.dia)).size, 7)
  assert.equal(resumo.versoes[0]?.versao, 'exemplo-3')
})
