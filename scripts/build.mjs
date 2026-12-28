import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { gzipSync } from 'node:zlib'
import { build, context } from 'esbuild'

const DEV = process.argv.includes('--dev')
/** O coletor roda no app dos outros, então o limite dele é o que mais importa. */
const LIMITES = { coletor: 5 * 1024, painel: 75 * 1024 }

await rm('dist', { recursive: true, force: true })
await mkdir('dist')
await cp('public', 'dist', { recursive: true })

const arquivo = JSON.parse(await readFile('supabase.json', 'utf8'))
const supabase = {
  url: process.env.SUPABASE_URL ?? arquivo.url,
  chavePublicavel: process.env.SUPABASE_CHAVE_PUBLICAVEL ?? arquivo.chavePublicavel,
}

const comuns = { bundle: true, outdir: 'dist', format: 'esm', target: 'es2022', minify: !DEV, sourcemap: true, metafile: true }
// Endereço fixo: é ele que os apps medidos importam.
const coletor = { ...comuns, entryPoints: { coletor: 'src/coletor/coletor.ts' } }
const painel = {
  ...comuns,
  entryPoints: { painel: 'src/painel/main.tsx' },
  jsx: 'automatic',
  entryNames: DEV ? '[name]' : '[name]-[hash]',
  define: {
    SUPABASE: JSON.stringify(supabase),
    'process.env.NODE_ENV': DEV ? '"development"' : '"production"',
  },
}

async function escreverHtml(js, css) {
  const html = await readFile('public/index.html', 'utf8')
  await writeFile(
    'dist/index.html',
    html
      .replace('<!-- ESTILO -->', `<link rel="stylesheet" href="./${css}" />`)
      .replace('<!-- CODIGO -->', `<script type="module" src="./${js}"></script>`),
  )
}

async function verificarTamanho(nome, arquivos) {
  let tamanho = 0
  for (const a of arquivos) tamanho += gzipSync(await readFile(`dist/${a}`)).length
  console.log(`${nome}: ${(tamanho / 1024).toFixed(1)} KB com gzip (limite: ${LIMITES[nome] / 1024} KB)`)
  if (tamanho > LIMITES[nome]) {
    console.error('O limite de tamanho foi ultrapassado.')
    process.exitCode = 1
  }
}

if (DEV) {
  await escreverHtml('painel.js', 'painel.css')
  await build(coletor)
  const ctx = await context(painel)
  await ctx.watch()
  const { port } = await ctx.serve({ servedir: 'dist', port: 5174 })
  console.log(`http://localhost:${port} (recarregue a página para ver as mudanças)`)
} else {
  await build(coletor)
  const { metafile } = await build(painel)
  const [entrada, { cssBundle }] = Object.entries(metafile.outputs).find(([, saida]) => saida.entryPoint)
  const [js, css] = [entrada, cssBundle].map((a) => a.replace('dist/', ''))
  await escreverHtml(js, css)
  await verificarTamanho('coletor', ['coletor.js'])
  await verificarTamanho('painel', [js, css])
}
