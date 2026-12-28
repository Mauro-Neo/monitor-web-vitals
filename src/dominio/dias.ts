const DIA_EM_MS = 86_400_000

export function hojeEmSaoPaulo(agora = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(agora)
}

export const somarDias = (dia: string, quantidade: number): string =>
  new Date(Date.parse(dia) + quantidade * DIA_EM_MS).toISOString().slice(0, 10)

/** Os últimos `quantidade` dias, terminando em `fim`. */
export const intervalo = (fim: string, quantidade: number): string[] =>
  Array.from({ length: quantidade }, (_, i) => somarDias(fim, i - quantidade + 1))

export const diaCurto = (dia: string): string => `${dia.slice(8)}/${dia.slice(5, 7)}`
