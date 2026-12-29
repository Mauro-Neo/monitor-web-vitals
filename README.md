# Monitor de Web Vitals

Mede o desempenho de um app em visitas reais e mostra como ele muda a cada versão. O primeiro app medido é o [Saldo](https://github.com/Mauro-Neo/Saldos).

![Painel com dados fictícios: uma versão piora o carregamento e a seguinte corrige](./docs/tela.png)

A imagem usa dados fictícios, os mesmos do endereço do painel com `?exemplo` no final.

## Como funciona

1. O **coletor** (até 5 KB) mede LCP, INP e CLS com a biblioteca `web-vitals` e envia quando a pessoa sai da aba.
2. Uma função no **PostgreSQL** do Supabase valida, aplica uma cota diária e guarda por 90 dias.
3. O **painel** mostra o percentil 75 por dia e compara cada versão com a anterior.

A biblioteca descarta de propósito o carregamento de páginas abertas em segundo plano, porque o tempo delas não representa o que a pessoa vê.

O painel só compara versões com pelo menos 20 medições cada, para não chamar acaso de melhora.

## Como medir um app

Cadastre o nome em `monitor_apps` e, depois que o app abrir:

```js
import('https://mauro-neo.github.io/monitor-web-vitals/coletor.js')
  .then(({ medir }) => medir({ app: 'saldo', versao: '1a2b3c4', url, chavePublicavel }))
  .catch(() => {})
```

`url` e `chavePublicavel` são do projeto do Supabase onde está a migração de `supabase/migrations`.

## Como rodar

É preciso ter Node.js 22 ou mais recente.

```bash
npm install
npm run dev
```

| Comando | O que faz |
|---|---|
| `npm run typecheck` | Verifica os tipos |
| `npm test` | Testa limites, formatação e comparação entre versões |
| `npm run test:banco` | Testa as funções do banco em um PostgreSQL local (usa `PGHOST`, `PGUSER` e `PGPASSWORD`) |
| `npm run test:e2e` | Percorre visita, coletor, banco e painel no Chromium; também precisa do PostgreSQL |

## Decisões

- [O que coletar, e o que não coletar](./docs/adr/0001-coleta-e-privacidade.md)
- [Aceitar medições sem login, com cota diária](./docs/adr/0002-escrita-publica-com-cota.md)
- [Os apps importam o coletor do endereço do monitor](./docs/adr/0003-coletor-servido-pelo-monitor.md)

## Autor

Mauro Silva: [LinkedIn](https://www.linkedin.com/in/mauro-silva-2a5677184/) | [GitHub](https://github.com/Mauro-Neo)
