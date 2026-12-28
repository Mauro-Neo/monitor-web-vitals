# 0001: O que coletar, e o que não coletar

Situação: proposta

## Contexto

O monitor roda dentro de apps de outras pessoas. O primeiro deles, o Saldo, guarda dados financeiros.

## Decisão

Cada medição leva só: a métrica (LCP, INP ou CLS), o valor, o caminho da página sem a busca, a versão
do app e se o aparelho é celular ou computador. As medições são apagadas depois de 90 dias. O painel
é público e mostra apenas números agregados.

Não coletamos identificador de pessoa ou sessão, cookies, navegador, país nem qualquer texto da página.

## Consequências

- Não dá para saber quantas pessoas visitaram, só quantas medições chegaram.
- Um problema que afeta só um navegador fica escondido na média.
- O endereço IP não vai para as nossas tabelas, mas passa pelo Supabase, como em qualquer requisição.
- Se um app colocar dados pessoais no caminho da página, eles serão gravados. Esse app não deve usar o coletor sem tratar isso antes.
