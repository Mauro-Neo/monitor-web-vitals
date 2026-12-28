import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'

export function criarBanco(nome: string) {
  const psql = (sql: string, banco = nome) =>
    execFileSync('psql', ['-d', banco, '-XqAt', '-v', 'ON_ERROR_STOP=1'], {
      input: sql, encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'],
    }).trim()

  psql(`drop database if exists ${nome}`, 'postgres')
  psql(`create database ${nome}`, 'postgres')
  psql(readFileSync('testes/supabase-falso.sql', 'utf8'))
  psql(readFileSync('supabase/migrations/20261228000000_monitor.sql', 'utf8'))

  const comoAnonimo = (sql: string) => psql(`begin; set local role anon; ${sql}; commit;`)
  const json = (valor: unknown) => `$json$${JSON.stringify(valor)}$json$::jsonb`
  return {
    psql,
    comoAnonimo,
    registrar: (carga: unknown) => void comoAnonimo(`select public.monitor_registrar(${json(carga)})`),
    resumir: (app: string, dias: number, aparelho: string | null = null) =>
      JSON.parse(
        comoAnonimo(`select public.monitor_resumo('${app}', ${dias}, ${aparelho ? `'${aparelho}'` : 'null'})`),
      ),
    apagar: () => void psql(`drop database ${nome} with (force)`, 'postgres'),
  }
}
