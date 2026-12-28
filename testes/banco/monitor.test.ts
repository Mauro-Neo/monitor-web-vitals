import assert from 'node:assert/strict'
import { after, beforeEach, test } from 'node:test'
import type { Resumo } from '../../src/dominio/metricas.ts'
import { criarBanco } from '../banco-de-teste.ts'

const banco = criarBanco('monitor_teste')
after(banco.apagar)
beforeEach(() => void banco.psql('delete from public.monitor_medicoes; delete from public.monitor_cotas'))

const carga = (medicoes: object[], extra = {}) => ({
  app: 'saldo', versao: 'v1', pagina: '/', aparelho: 'celular', medicoes, ...extra,
})
const lcp = (id: string, valor: number) => ({ id, metrica: 'LCP', valor })

test('calcula o percentil 75 e separa por aparelho', () => {
  banco.registrar(carga([lcp('a', 1000), lcp('b', 2000), lcp('c', 3000), lcp('d', 4000), lcp('e', 5000)]))
  banco.registrar(carga([lcp('f', 100)], { aparelho: 'computador', versao: 'v2' }))
  const celular = banco.resumir('saldo', 7, 'celular') as Resumo
  assert.deepEqual(celular.geral, [{ metrica: 'LCP', p75: 4000, amostras: 5 }])
  const todos = banco.resumir('saldo', 7) as Resumo
  assert.equal(todos.geral[0]?.amostras, 6)
  assert.deepEqual(todos.versoes.map((v) => v.versao), ['v2', 'v1'])
})

test('o mesmo id atualiza a medição em vez de duplicar', () => {
  banco.registrar(carga([{ id: 'a', metrica: 'CLS', valor: 0.01 }]))
  banco.registrar(carga([{ id: 'a', metrica: 'CLS', valor: 0.2 }]))
  assert.deepEqual((banco.resumir('saldo', 7) as Resumo).geral, [{ metrica: 'CLS', p75: 0.2, amostras: 1 }])
})

test('recusa apps desconhecidos e medições impossíveis', () => {
  for (const ruim of [
    carga([lcp('a', 1)], { app: 'outro' }), carga([lcp('a', -1)]), carga([]), {}, carga([lcp('a', 1)], { versao: '<b>' }),
    carga([{ id: 'a', metrica: 'XYZ', valor: 1 }]), carga([lcp('a', 1)], { aparelho: 'geladeira' }),
    carga(Array.from({ length: 21 }, (_, i) => lcp(`x${i}`, 1))),
  ])
    assert.throws(() => banco.registrar(ruim), JSON.stringify(ruim).slice(0, 80))
  assert.equal(banco.psql('select count(*) from public.monitor_medicoes'), '0')
})

test('para de aceitar ao atingir a cota do dia', () => {
  banco.registrar(carga([lcp('a', 1)]))
  banco.psql('update public.monitor_cotas set total = 20000')
  assert.throws(() => banco.registrar(carga([lcp('b', 1)])), /Cota diária/)
})

test('apaga medições com mais de 90 dias', () => {
  banco.registrar(carga([lcp('velha', 1)]))
  banco.psql("update public.monitor_medicoes set recebida_em = now() - interval '91 days'; delete from public.monitor_cotas")
  banco.registrar(carga([lcp('nova', 1)]))
  assert.equal(banco.psql('select id from public.monitor_medicoes'), 'nova')
})

test('ninguém lê as tabelas diretamente', () => {
  for (const tabela of ['monitor_medicoes', 'monitor_apps', 'monitor_cotas'])
    assert.throws(() => banco.comoAnonimo(`select * from public.${tabela}`), /permission denied/)
})
