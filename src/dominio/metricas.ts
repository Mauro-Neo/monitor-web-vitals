export const METRICAS = ['LCP', 'INP', 'CLS'] as const
export type Metrica = (typeof METRICAS)[number]
export type Nota = 'boa' | 'regular' | 'ruim'

export interface Medida {
  metrica: Metrica
  p75: number
  amostras: number
}
export interface MedidaDoDia extends Medida {
  /** "2026-12-28" */
  dia: string
}
export interface MedidaDaVersao extends Medida {
  versao: string
  desde: string
}
export interface Resumo {
  geral: Medida[]
  dias: MedidaDoDia[]
  /** Da versão mais nova para a mais antiga. */
  versoes: MedidaDaVersao[]
}

/** Limites oficiais dos Core Web Vitals: até `boa`, até `regular`, acima disso é ruim. */
export const LIMITES: Record<Metrica, { boa: number; regular: number }> = {
  LCP: { boa: 2500, regular: 4000 },
  INP: { boa: 200, regular: 500 },
  CLS: { boa: 0.1, regular: 0.25 },
}

export const EXPLICACOES: Record<Metrica, { nome: string; texto: string }> = {
  LCP: { nome: 'Carregamento', texto: 'Tempo até o maior conteúdo da tela aparecer.' },
  INP: { nome: 'Resposta', texto: 'Tempo que a tela leva para reagir a um toque ou tecla.' },
  CLS: { nome: 'Estabilidade', texto: 'Quanto o conteúdo se desloca sem a pessoa pedir.' },
}

export function avaliar(metrica: Metrica, valor: number): Nota {
  const { boa, regular } = LIMITES[metrica]
  return valor <= boa ? 'boa' : valor <= regular ? 'regular' : 'ruim'
}

const numero = (valor: number, casas: number) =>
  valor.toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas })

export function formatar(metrica: Metrica, valor: number): string {
  if (metrica === 'CLS') return numero(valor, 2)
  return valor >= 1000 ? `${numero(valor / 1000, 1)} s` : `${numero(valor, 0)} ms`
}

/** Com menos visitas que isto, o percentil 75 muda demais para comparar versões. */
export const MINIMO_DE_AMOSTRAS = 20
const VARIACAO_RELEVANTE = 0.1

export type Comparacao = 'melhorou' | 'piorou' | 'estável' | 'poucos dados'

export function comparar(atual: Medida, anterior: Medida | undefined): Comparacao | null {
  if (!anterior) return null
  if (Math.min(atual.amostras, anterior.amostras) < MINIMO_DE_AMOSTRAS) return 'poucos dados'
  // Uma fração do limite como piso: de 2 ms para 4 ms é o dobro, mas ninguém percebe.
  const relevante = Math.max(anterior.p75 * VARIACAO_RELEVANTE, LIMITES[atual.metrica].boa * 0.04)
  const diferenca = atual.p75 - anterior.p75
  if (Math.abs(diferenca) <= relevante) return 'estável'
  return diferenca > 0 ? 'piorou' : 'melhorou'
}
