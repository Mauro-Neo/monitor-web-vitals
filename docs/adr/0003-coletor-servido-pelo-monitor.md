# 0003: Os apps importam o coletor do endereço do monitor

Situação: proposta

## Contexto

O app medido precisa do coletor, mas ele não pode atrasar a abertura nem quebrar o app.

## Decisão

O coletor é um módulo em endereço fixo (`coletor.js`), importado depois que o app abre. Se não
carregar, por exemplo sem internet, o app segue sem medir.

## Alternativas descartadas

- **Pacote no npm:** versiona melhor, mas cada correção exigiria publicar o pacote e o app. Vale reconsiderar se houver vários apps.

## Consequências

- O coletor não conta no tamanho inicial do app.
- Quem controla o monitor executa código no app medido. Só é aceitável porque os dois são da mesma pessoa.
- Uma mudança incompatível no coletor quebraria a medição dos apps: a função `medir` só pode ganhar opções que não sejam obrigatórias.
