# 0002: Aceitar medições sem login, com cota diária

Situação: proposta

## Contexto

Quem visita não tem conta, e a chave publicável do Supabase fica visível no código do app. Qualquer
pessoa pode, portanto, enviar medições falsas. O projeto do Supabase é dividido com o Saldo.

## Decisão

Ninguém acessa as tabelas diretamente. Uma função valida os campos, só aceita apps cadastrados e
para de gravar ao passar de 20 mil medições por app em um dia.

## Alternativas descartadas

- **Um servidor próprio na frente:** permitiria limitar por IP, mas traz hospedagem e manutenção.
- **Exigir login:** deixaria de medir quase todas as visitas.

## Consequências

- Uma pessoa mal-intencionada ainda pode distorcer os números ou esgotar a cota de um dia. Aceitamos isso porque os números orientam melhorias, e não cobrança nem decisão automática.
- Os dados do Saldo não ficam expostos: estão em outra tabela, com regras próprias.
- O espaço ocupado tem um teto conhecido.
