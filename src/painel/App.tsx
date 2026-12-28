import { useEffect, useMemo, useState } from 'react'
import { diaCurto, hojeEmSaoPaulo, intervalo } from '../dominio/dias.ts'
import { exemplo } from '../dominio/exemplo.ts'
import {
  avaliar,
  comparar,
  EXPLICACOES,
  formatar,
  METRICAS,
  MINIMO_DE_AMOSTRAS,
  type Comparacao,
  type Nota,
  type Resumo,
} from '../dominio/metricas.ts'
import { buscarResumo, type Aparelho } from './api.ts'
import { Grafico } from './Grafico.tsx'

const APP = 'saldo'
const PERIODOS = [7, 28, 90]
const APARELHOS: [Aparelho, string][] = [
  ['todos', 'Todos'],
  ['celular', 'Celular ou tablet'],
  ['computador', 'Computador'],
]
const NOTAS: Record<Nota, { sinal: string; texto: string }> = {
  boa: { sinal: '●', texto: 'Bom' },
  regular: { sinal: '▲', texto: 'Precisa melhorar' },
  ruim: { sinal: '■', texto: 'Ruim' },
}
const SINAIS: Record<Comparacao, string> = { melhorou: '↓', piorou: '↑', estável: '=', 'poucos dados': '' }

type Busca = { estado: 'buscando' } | { estado: 'falhou' } | { estado: 'pronta'; resumo: Resumo }

export function App() {
  const [dias, setDias] = useState(28)
  const [aparelho, setAparelho] = useState<Aparelho>('todos')
  const [ficticio, setFicticio] = useState(() => new URLSearchParams(location.search).has('exemplo'))
  const [tentativa, setTentativa] = useState(0)
  const [busca, setBusca] = useState<Busca>({ estado: 'buscando' })
  const hoje = hojeEmSaoPaulo()

  useEffect(() => {
    if (ficticio) {
      setBusca({ estado: 'pronta', resumo: exemplo(hoje, dias) })
      return
    }
    const controle = new AbortController()
    setBusca({ estado: 'buscando' })
    buscarResumo(APP, dias, aparelho, controle.signal).then(
      (resumo) => setBusca({ estado: 'pronta', resumo }),
      () => controle.signal.aborted || setBusca({ estado: 'falhou' }),
    )
    return () => controle.abort()
  }, [dias, aparelho, ficticio, tentativa, hoje])

  function mudarExemplo(ligado: boolean) {
    history.replaceState(null, '', ligado ? '?exemplo' : location.pathname)
    setFicticio(ligado)
  }

  return (
    <>
      <header>
        <h1>Web Vitals do Saldo</h1>
        <p>
          Desempenho medido em visitas reais ao <a href="https://mauro-neo.github.io/Saldos/">Saldo</a>. Cada
          valor é o percentil 75: três em cada quatro medições foram iguais ou melhores.
        </p>
      </header>

      <main>
        {ficticio && (
          <p className="ficticio">
            <strong>Dados fictícios.</strong> Estes números não vieram do Saldo.
            <button type="button" onClick={() => mudarExemplo(false)}>
              Ver dados reais
            </button>
          </p>
        )}

        <div className="filtros">
          <label>
            Período
            <select value={dias} onChange={(e) => setDias(Number(e.target.value))}>
              {PERIODOS.map((p) => (
                <option key={p} value={p}>
                  Últimos {p} dias
                </option>
              ))}
            </select>
          </label>
          <label>
            Aparelho
            <select
              value={aparelho}
              disabled={ficticio}
              onChange={(e) => setAparelho(e.target.value as Aparelho)}
            >
              {APARELHOS.map(([valor, nome]) => (
                <option key={valor} value={valor}>
                  {nome}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div role="status">
          {busca.estado === 'buscando' && <p>Buscando medições…</p>}
          {busca.estado === 'falhou' && (
            <p>
              Não foi possível buscar as medições.{' '}
              <button type="button" onClick={() => setTentativa(tentativa + 1)}>
                Tentar de novo
              </button>
            </p>
          )}
        </div>

        {busca.estado === 'pronta' &&
          (busca.resumo.geral.length > 0 ? (
            <Medicoes resumo={busca.resumo} datas={intervalo(hoje, dias)} />
          ) : (
            <section className="vazio">
              <h2>Nenhuma medição neste período</h2>
              <p>Os números aparecem depois que alguém visita o Saldo e sai da página.</p>
              <button type="button" onClick={() => mudarExemplo(true)}>
                Ver com dados fictícios
              </button>
            </section>
          ))}
      </main>

      <footer>
        <p>
          O coletor não usa cookies nem identifica quem visita. Guarda por 90 dias as três métricas, a página, a
          versão do app e se é celular ou computador.{' '}
          <a href="https://github.com/Mauro-Neo/monitor-web-vitals">Código no GitHub</a>
        </p>
      </footer>
    </>
  )
}

function Medicoes({ resumo, datas }: { resumo: Resumo; datas: string[] }) {
  const versoes = useMemo(() => [...new Set(resumo.versoes.map((v) => v.versao))], [resumo])
  const publicacoes = useMemo(
    () =>
      versoes
        .map((versao) => ({
          versao,
          dia: hojeEmSaoPaulo(new Date(resumo.versoes.find((v) => v.versao === versao)?.desde ?? 0)),
        }))
        .filter((p) => datas.includes(p.dia)),
    [versoes, resumo, datas],
  )

  return (
    <>
      {METRICAS.map((metrica) => {
        const geral = resumo.geral.find((g) => g.metrica === metrica)
        const nota = geral && NOTAS[avaliar(metrica, geral.p75)]
        return (
          <section className="metrica" key={metrica}>
            <div>
              <h2>
                {EXPLICACOES[metrica].nome} <abbr>{metrica}</abbr>
              </h2>
              <p className="valor">{geral ? formatar(metrica, geral.p75) : 'Sem dados'}</p>
              {geral && nota && (
                <p className={`nota ${avaliar(metrica, geral.p75)}`}>
                  <span aria-hidden="true">{nota.sinal}</span> {nota.texto}
                </p>
              )}
              <p className="apoio">
                {EXPLICACOES[metrica].texto} {geral && `Medições: ${geral.amostras.toLocaleString('pt-BR')}.`}
              </p>
            </div>
            <Grafico
              metrica={metrica}
              datas={datas}
              medidas={resumo.dias.filter((d) => d.metrica === metrica)}
              publicacoes={publicacoes}
            />
          </section>
        )
      })}
      <p className="apoio">As linhas verticais marcam o dia em que cada versão recebeu a primeira visita.</p>

      <section>
        <h2>O que mudou em cada versão</h2>
        <p className="apoio">
          Só há comparação quando as duas versões têm pelo menos {MINIMO_DE_AMOSTRAS} medições. Inclui os
          últimos 90 dias.
        </p>
        <div className="rolagem" tabIndex={0} role="region" aria-label="Tabela de versões">
          <table>
            <thead>
              <tr>
                <th scope="col">Versão</th>
                <th scope="col">Desde</th>
                {METRICAS.map((m) => (
                  <th scope="col" key={m}>
                    {EXPLICACOES[m].nome}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {versoes.map((versao, i) => {
                const da = (nome: string | undefined) => resumo.versoes.filter((v) => v.versao === nome)
                return (
                  <tr key={versao}>
                    <th scope="row">{versao}</th>
                    <td>{diaCurto(hojeEmSaoPaulo(new Date(da(versao)[0]?.desde ?? 0)))}</td>
                    {METRICAS.map((metrica) => {
                      const atual = da(versao).find((v) => v.metrica === metrica)
                      if (!atual) return <td key={metrica}>Sem dados</td>
                      const mudanca = comparar(atual, da(versoes[i + 1]).find((v) => v.metrica === metrica))
                      return (
                        <td key={metrica}>
                          {formatar(metrica, atual.p75)}
                          {mudanca && (
                            <span className={`mudanca ${mudanca === 'piorou' ? 'piorou' : ''}`}>
                              {SINAIS[mudanca]} {mudanca}
                            </span>
                          )}
                        </td>
                      )
                    })}
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </section>

      <details>
        <summary>Ver os valores por dia</summary>
        <div className="rolagem" tabIndex={0} role="region" aria-label="Tabela de valores por dia">
          <table>
            <thead>
              <tr>
                <th scope="col">Dia</th>
                {METRICAS.map((m) => (
                  <th scope="col" key={m}>
                    {EXPLICACOES[m].nome}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {datas
                .filter((dia) => resumo.dias.some((d) => d.dia === dia))
                .reverse()
                .map((dia) => (
                  <tr key={dia}>
                    <th scope="row">{diaCurto(dia)}</th>
                    {METRICAS.map((metrica) => {
                      const medida = resumo.dias.find((d) => d.dia === dia && d.metrica === metrica)
                      return <td key={metrica}>{medida ? formatar(metrica, medida.p75) : 'Sem dados'}</td>
                    })}
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </details>
    </>
  )
}
