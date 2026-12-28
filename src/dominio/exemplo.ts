import { intervalo } from './dias.ts'
import { METRICAS, type MedidaDaVersao, type MedidaDoDia, type Metrica, type Resumo } from './metricas.ts'

/** Do período mais antigo para o mais novo: uma versão que piora e outra que corrige. */
const VERSOES = [
  { versao: 'exemplo-1', inicio: 0, p75: { LCP: 2100, INP: 120, CLS: 0.04 } },
  { versao: 'exemplo-2', inicio: 0.4, p75: { LCP: 3300, INP: 260, CLS: 0.05 } },
  { versao: 'exemplo-3', inicio: 0.7, p75: { LCP: 1500, INP: 90, CLS: 0.03 } },
] as const

/** Dados fictícios e sempre iguais, para conhecer o painel antes de haver visitas. */
export function exemplo(hoje: string, quantidade: number): Resumo {
  const dias: MedidaDoDia[] = []
  const versoes = new Map<string, MedidaDaVersao>()
  const datas = intervalo(hoje, quantidade)

  datas.forEach((dia, i) => {
    const atual = VERSOES.findLast((v) => i / quantidade >= v.inicio) ?? VERSOES[0]
    METRICAS.forEach((metrica, m) => {
      const oscilacao = 1 + 0.12 * Math.sin(i * 1.9 + m * 2.1)
      const amostras = 30 + ((i * 7 + m) % 12)
      dias.push({ dia, metrica, p75: atual.p75[metrica] * oscilacao, amostras })
      const chave = `${atual.versao} ${metrica}`
      const anterior = versoes.get(chave)
      versoes.set(chave, {
        versao: atual.versao,
        desde: anterior?.desde ?? `${dia}T12:00:00Z`,
        metrica,
        p75: atual.p75[metrica],
        amostras: (anterior?.amostras ?? 0) + amostras,
      })
    })
  })

  const doPeriodo = (metrica: Metrica) => dias.filter((d) => d.metrica === metrica)
  return {
    geral: METRICAS.map((metrica) => {
      const valores = doPeriodo(metrica).map((d) => d.p75).sort((a, b) => a - b)
      return {
        metrica,
        p75: valores[Math.floor(valores.length * 0.75)] ?? 0,
        amostras: doPeriodo(metrica).reduce((soma, d) => soma + d.amostras, 0),
      }
    }),
    dias,
    versoes: [...versoes.values()].reverse(),
  }
}
