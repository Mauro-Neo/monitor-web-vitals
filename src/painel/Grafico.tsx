import { useState } from 'react'
import { diaCurto } from '../dominio/dias.ts'
import { EXPLICACOES, formatar, LIMITES, type MedidaDoDia, type Metrica } from '../dominio/metricas.ts'

interface Props {
  metrica: Metrica
  datas: string[]
  medidas: MedidaDoDia[]
  /** Primeiro dia de cada versão publicada no período. */
  publicacoes: { dia: string; versao: string }[]
}

const LARGURA = 1000
const ALTURA = 180

export function Grafico({ metrica, datas, medidas, publicacoes }: Props) {
  const [foco, setFoco] = useState<number | null>(null)
  const porDia = new Map(medidas.map((m) => [m.dia, m]))
  const limite = LIMITES[metrica].boa
  const teto = Math.max(limite * 1.2, ...medidas.map((m) => m.p75 * 1.1))
  const x = (i: number) => ((i + 0.5) / datas.length) * LARGURA
  const y = (valor: number) => ALTURA - (valor / teto) * ALTURA
  const porcento = (parte: number, total: number) => `${(parte / total) * 100}%`

  // Um dia sem visitas interrompe a linha: ligar os vizinhos inventaria uma medição.
  let linha = ''
  datas.forEach((dia, i) => {
    const medida = porDia.get(dia)
    if (!medida) return
    const continua = i > 0 && porDia.has(datas[i - 1] ?? '')
    linha += `${continua ? 'L' : 'M'}${x(i)} ${y(medida.p75)}`
  })

  const diaEmFoco = foco === null ? undefined : datas[foco]
  const medidaEmFoco = diaEmFoco ? porDia.get(diaEmFoco) : undefined
  const publicadas = publicacoes.filter((p) => p.dia === diaEmFoco).map((p) => p.versao)

  return (
    <div className="grafico">
      <div
        className="area"
        onPointerMove={(evento) => {
          const area = evento.currentTarget.getBoundingClientRect()
          const i = Math.floor(((evento.clientX - area.left) / area.width) * datas.length)
          setFoco(Math.min(datas.length - 1, Math.max(0, i)))
        }}
        onPointerLeave={() => setFoco(null)}
      >
        <svg
          viewBox={`0 0 ${LARGURA} ${ALTURA}`}
          preserveAspectRatio="none"
          role="img"
          aria-label={`${EXPLICACOES[metrica].nome} por dia. Os valores estão na tabela ao final da página.`}
        >
          {publicacoes.map((p) => (
            <line
              key={p.versao}
              className="publicacao"
              x1={x(datas.indexOf(p.dia))}
              x2={x(datas.indexOf(p.dia))}
              y1="0"
              y2={ALTURA}
            />
          ))}
          <line className="limite" x1="0" x2={LARGURA} y1={y(limite)} y2={y(limite)} />
          <line className="base" x1="0" x2={LARGURA} y1={ALTURA} y2={ALTURA} />
          {foco !== null && <line className="mira" x1={x(foco)} x2={x(foco)} y1="0" y2={ALTURA} />}
          <path className="linha" d={linha} />
        </svg>
        {datas.map((dia, i) => {
          const medida = porDia.get(dia)
          const isolado = medida && !porDia.has(datas[i - 1] ?? '') && !porDia.has(datas[i + 1] ?? '')
          if (!medida || (!isolado && i !== foco)) return null
          return (
            <i
              key={dia}
              className="ponto"
              style={{ left: porcento(x(i), LARGURA), top: porcento(y(medida.p75), ALTURA) }}
            />
          )
        })}
        {foco !== null && diaEmFoco && (
          <div
            className="dica"
            style={foco < datas.length / 2 ? { left: porcento(x(foco), LARGURA) } : { right: porcento(LARGURA - x(foco), LARGURA) }}
          >
            <strong>{medidaEmFoco ? formatar(metrica, medidaEmFoco.p75) : 'Sem visitas'}</strong>
            <span>
              {diaCurto(diaEmFoco)}
              {medidaEmFoco && `, medições: ${medidaEmFoco.amostras}`}
            </span>
            {publicadas.length > 0 && <span>Publicada: {publicadas.join(', ')}</span>}
          </div>
        )}
      </div>
      <div className="eixo">
        <span>{diaCurto(datas[0] ?? '')}</span>
        <span className="legenda">Bom até {formatar(metrica, limite)}</span>
        <span>{diaCurto(datas.at(-1) ?? '')}</span>
      </div>
    </div>
  )
}
