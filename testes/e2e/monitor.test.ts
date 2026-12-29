import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import { after, before, test } from 'node:test'
import { chromium, type Browser, type Page } from 'playwright'
import { servir } from '../../scripts/servidor.mjs'
import { criarBanco } from '../banco-de-teste.ts'

const SUPABASE = 'http://localhost:4191'
const APP = 'http://localhost:4192'
const PAINEL = 'http://localhost:4193'
const construir = (ambiente: Record<string, string>) =>
  execFileSync(process.execPath, ['scripts/build.mjs'], { env: { ...process.env, ...ambiente } })

let banco: ReturnType<typeof criarBanco>
let navegador: Browser
const servidores: Server[] = []

before(async () => {
  banco = criarBanco('monitor_e2e')
  construir({ SUPABASE_URL: SUPABASE, SUPABASE_CHAVE_PUBLICAVEL: 'teste' })

  // Responde como a API do Supabase, com o PostgreSQL de verdade por trás.
  servidores.push(
    createServer(async (pedido, resposta) => {
      const registro = pedido.url?.includes('/monitor_registrar')
      // Um preflight não termina a tempo com a página fechando, então aqui ele nunca é respondido.
      if (registro && pedido.method === 'OPTIONS') return
      resposta.setHeader('Access-Control-Allow-Origin', '*')
      resposta.setHeader('Access-Control-Allow-Headers', 'apikey, content-type')
      if (pedido.method === 'OPTIONS') return void resposta.end()
      let corpo = ''
      for await (const parte of pedido) corpo += String(parte)
      if (registro) {
        const formulario = pedido.headers['content-type']?.startsWith('application/x-www-form-urlencoded')
        const carga = formulario ? JSON.parse(new URLSearchParams(corpo).get('carga') ?? '') : JSON.parse(corpo).carga
        banco.registrar(carga)
        return void resposta.writeHead(204).end()
      }
      const dados = JSON.parse(corpo)
      resposta.setHeader('Content-Type', 'application/json')
      resposta.end(JSON.stringify(banco.resumir(dados.nome_app, dados.dias, dados.tipo_aparelho)))
    }).listen(4191),
  )
  // Um app qualquer, em outra origem, que carrega o coletor.
  servidores.push(
    createServer((pedido, resposta) => {
      if (pedido.url === '/coletor.js') {
        resposta.setHeader('Content-Type', 'text/javascript')
        return void resposta.end(readFileSync('dist/coletor.js'))
      }
      resposta.setHeader('Content-Type', 'text/html; charset=utf-8')
      resposta.end(`<!doctype html><h1>Aluguel R$ 1.650,00</h1><button>Clique</button>
        <script type="module">
          import { medir } from '/coletor.js'
          medir({ app: 'saldo', versao: 'abc1234', url: '${SUPABASE}', chavePublicavel: 'teste' })
        </script>`)
    }).listen(4192),
  )
  servidores.push(await servir(4193))
  navegador = await chromium.launch()
})
after(async () => {
  await navegador.close()
  for (const servidor of servidores) {
    servidor.closeAllConnections()
    servidor.close()
  }
  banco.apagar()
  construir({}) // o que vai ao ar não pode apontar para o servidor de teste
})

async function abrir(endereco: string, opcoes = {}): Promise<Page> {
  const pagina = await (await navegador.newContext({ locale: 'pt-BR', ...opcoes })).newPage()
  pagina.setDefaultTimeout(5000)
  await pagina.goto(endereco)
  return pagina
}

test('uma visita ao app aparece no painel', async () => {
  const vazio = await abrir(PAINEL)
  await vazio.getByRole('heading', { name: 'Nenhuma medição neste período' }).waitFor()

  const visita = await abrir(`${APP}/conta?segredo=123`)
  await visita.waitForLoadState('networkidle')
  await visita.getByRole('button').click()
  await visita.waitForTimeout(300)
  await visita.goto('about:blank') // sair da página dispara o envio

  let linhas: string[] = []
  for (let i = 0; i < 30 && linhas.length === 0; i++) {
    await vazio.waitForTimeout(100)
    linhas = banco.psql("select metrica || ' ' || pagina || ' ' || versao || ' ' || aparelho from public.monitor_medicoes order by 1").split('\n').filter(Boolean)
  }
  assert.ok(linhas.some((l) => l.startsWith('LCP')), linhas.join())
  for (const linha of linhas) assert.match(linha, /^(CLS|INP|LCP) \/conta abc1234 computador$/)

  await vazio.reload()
  await vazio.getByRole('heading', { name: 'Carregamento LCP' }).waitFor()
  await vazio.getByRole('rowheader', { name: 'abc1234' }).waitFor()
  await vazio.getByLabel('Aparelho').selectOption('celular')
  await vazio.getByRole('heading', { name: 'Nenhuma medição neste período' }).waitFor()
})

test('o exemplo avisa que os dados são fictícios e aponta a versão que piorou', async () => {
  const pagina = await abrir(`${PAINEL}/?exemplo`)
  await pagina.getByText('Dados fictícios.').waitFor()
  assert.match(await pagina.getByRole('row', { name: /exemplo-2/ }).innerText(), /piorou/)
  assert.match(await pagina.getByRole('row', { name: /exemplo-3/ }).innerText(), /melhorou/)
})

test('se a busca falha, o painel explica e permite tentar de novo', async () => {
  const pagina = await (await navegador.newContext()).newPage()
  await pagina.route(`${SUPABASE}/**`, (rota) => rota.abort())
  await pagina.goto(PAINEL)
  await pagina.getByText('Não foi possível buscar as medições.').waitFor()
  await pagina.unroute(`${SUPABASE}/**`)
  await pagina.getByRole('button', { name: 'Tentar de novo' }).click()
  await pagina.getByLabel('Período').waitFor()
  await pagina.getByText('Não foi possível buscar as medições.').waitFor({ state: 'detached' })
})

for (const colorScheme of ['light', 'dark'] as const) {
  test(`acessível e sem rolagem lateral no celular, tema ${colorScheme}`, async (t) => {
    const pagina = await abrir(`${PAINEL}/?exemplo`, { colorScheme, viewport: { width: 320, height: 700 } })
    await pagina.getByText('Dados fictícios.').waitFor()
    assert.equal(await pagina.evaluate(() => document.documentElement.scrollWidth), 320)
    let axe: string
    try {
      axe = readFileSync('node_modules/axe-core/axe.min.js', 'utf8')
    } catch {
      return t.skip('axe-core não instalado')
    }
    await pagina.evaluate(axe)
    const problemas = await pagina.evaluate(`axe.run().then(({ violations }) =>
      violations.flatMap((v) => v.nodes.map((n) => v.id + ': ' + n.target + ' ' + n.failureSummary)))`)
    assert.deepEqual(problemas, [])
  })
}
