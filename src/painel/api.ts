import type { Resumo } from '../dominio/metricas.ts'

declare const SUPABASE: { url: string; chavePublicavel: string }

export type Aparelho = 'todos' | 'celular' | 'computador'

export async function buscarResumo(
  app: string,
  dias: number,
  aparelho: Aparelho,
  signal: AbortSignal,
): Promise<Resumo> {
  const resposta = await fetch(`${SUPABASE.url}/rest/v1/rpc/monitor_resumo`, {
    method: 'POST',
    signal,
    headers: { apikey: SUPABASE.chavePublicavel, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      nome_app: app,
      dias,
      tipo_aparelho: aparelho === 'todos' ? null : aparelho,
    }),
  })
  if (!resposta.ok) throw new Error(`Resposta ${resposta.status}`)
  return (await resposta.json()) as Resumo
}
