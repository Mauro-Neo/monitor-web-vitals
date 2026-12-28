import { readFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { extname, join, normalize } from 'node:path'
import { pathToFileURL } from 'node:url'

const TIPOS = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.map': 'application/json',
  '.webmanifest': 'application/manifest+json',
}

/** Serve a pasta dist para conferir o build de produção. */
export function servir(porta = 4173) {
  const servidor = createServer(async (pedido, resposta) => {
    try {
      const caminho = normalize(decodeURIComponent(new URL(pedido.url, 'http://local').pathname))
      const arquivo = caminho.endsWith('/') ? join(caminho, 'index.html') : caminho
      const conteudo = await readFile(join('dist', arquivo))
      resposta.setHeader('Content-Type', TIPOS[extname(arquivo)] ?? 'application/octet-stream')
      resposta.end(conteudo)
    } catch {
      resposta.writeHead(404).end('Não encontrado')
    }
  })
  return new Promise((pronto) => servidor.listen(porta, '127.0.0.1', () => pronto(servidor)))
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  await servir()
  console.log('http://localhost:4173')
}
