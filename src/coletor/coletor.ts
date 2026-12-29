import { onCLS, onINP, onLCP, type Metric } from 'web-vitals'

export interface Opcoes {
  /** Nome cadastrado em monitor_apps. */
  app: string
  versao: string
  /** Projeto do Supabase e a chave publicável. */
  url: string
  chavePublicavel: string
}

/**
 * Mede LCP, INP e CLS da visita e envia quando a pessoa sai da aba.
 * Não usa cookies nem identifica a pessoa, e nunca envia o texto da página nem a busca do endereço.
 */
export function medir({ app, versao, url, chavePublicavel }: Opcoes): void {
  const porEnviar = new Map<string, { id: string; metrica: string; valor: number }>()
  const anotar = ({ id, name, value }: Metric) => porEnviar.set(id, { id, metrica: name, valor: value })

  onLCP(anotar)
  onINP(anotar)
  onCLS(anotar)

  // Em window, para rodar depois dos ouvintes da biblioteca, que ficam em document.
  addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'hidden' || porEnviar.size === 0) return
    const carga = {
      app,
      versao,
      pagina: location.pathname.slice(0, 200),
      aparelho: matchMedia('(pointer: coarse)').matches ? 'celular' : 'computador',
      medicoes: [...porEnviar.values()].slice(0, 20),
    }
    porEnviar.clear()
    // keepalive deixa o envio terminar com a página já fechada, mas um preflight de CORS não termina a
    // tempo. Por isso vai como formulário e com a chave, que é pública, no endereço: JSON ou um
    // cabeçalho próprio exigiriam o preflight. Uma falha aqui não pode afetar o app.
    fetch(`${url}/rest/v1/rpc/monitor_registrar?apikey=${encodeURIComponent(chavePublicavel)}`, {
      method: 'POST',
      keepalive: true,
      body: new URLSearchParams({ carga: JSON.stringify(carga) }),
    }).catch(() => {})
  })
}
