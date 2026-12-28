-- Tabelas com prefixo, porque o projeto do Supabase é dividido com outros apps.
create table public.monitor_apps (
  nome text primary key check (nome ~ '^[a-z0-9-]{1,40}$')
);
insert into public.monitor_apps values ('saldo');

create table public.monitor_medicoes (
  app text not null references public.monitor_apps (nome) on delete cascade,
  id text not null check (length(id) between 1 and 64),
  metrica text not null check (metrica in ('LCP', 'INP', 'CLS')),
  valor double precision not null check (valor >= 0 and valor <= 600000),
  pagina text not null check (length(pagina) between 1 and 200),
  versao text not null check (versao ~ '^[A-Za-z0-9._-]{1,40}$'),
  aparelho text not null check (aparelho in ('celular', 'computador')),
  recebida_em timestamptz not null default now(),
  primary key (app, id)
);
create index monitor_medicoes_por_data on public.monitor_medicoes (app, recebida_em);

create table public.monitor_cotas (
  app text not null references public.monitor_apps (nome) on delete cascade,
  dia date not null,
  total integer not null,
  primary key (app, dia)
);

-- Ninguém lê nem escreve direto nas tabelas: só pelas duas funções abaixo.
alter table public.monitor_apps enable row level security;
alter table public.monitor_medicoes enable row level security;
alter table public.monitor_cotas enable row level security;
revoke all on public.monitor_apps, public.monitor_medicoes, public.monitor_cotas from anon, authenticated;

-- Recebe {app, versao, pagina, aparelho, medicoes: [{id, metrica, valor}]}.
create function public.monitor_registrar(carga jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare
  limite_por_dia constant integer := 20000;
  quantidade integer := jsonb_array_length(carga -> 'medicoes');
  total_do_dia integer;
begin
  if quantidade is null or quantidade not between 1 and 20 then
    raise exception 'Envie de 1 a 20 medições' using errcode = '22023';
  end if;

  -- A chave pública permite que qualquer um chame esta função; a cota limita o estrago.
  insert into public.monitor_cotas as c (app, dia, total)
  values (carga ->> 'app', current_date, quantidade)
  on conflict (app, dia) do update set total = c.total + excluded.total
  returning c.total into total_do_dia;
  if total_do_dia > limite_por_dia then
    raise exception 'Cota diária atingida' using errcode = '54000';
  end if;

  -- A primeira gravação do dia apaga o que passou do prazo.
  if total_do_dia = quantidade then
    delete from public.monitor_medicoes
    where app = carga ->> 'app' and recebida_em < now() - interval '90 days';
    delete from public.monitor_cotas where app = carga ->> 'app' and dia < current_date - 90;
  end if;

  -- INP e CLS podem crescer durante a visita: o mesmo id chega de novo com o valor atualizado.
  insert into public.monitor_medicoes (app, id, metrica, valor, pagina, versao, aparelho)
  select carga ->> 'app', m.id, m.metrica, m.valor, carga ->> 'pagina', carga ->> 'versao', carga ->> 'aparelho'
  from jsonb_to_recordset(carga -> 'medicoes') as m (id text, metrica text, valor double precision)
  on conflict (app, id) do update set valor = excluded.valor;
end
$$;

-- Só números agregados. O percentil 75 é a referência usada pelo Google para os Web Vitals.
create function public.monitor_resumo(nome_app text, dias integer, tipo_aparelho text default null)
returns jsonb language sql stable security definer set search_path = '' as $$
  with todas as (
    select m.metrica, m.valor, m.versao, m.pagina, m.recebida_em,
      (m.recebida_em at time zone 'America/Sao_Paulo')::date as dia
    from public.monitor_medicoes m
    where m.app = nome_app and (tipo_aparelho is null or m.aparelho = tipo_aparelho)
  ),
  hoje as (select (now() at time zone 'America/Sao_Paulo')::date as dia),
  periodo as (
    select t.* from todas t, hoje h where t.dia > h.dia - least(greatest(dias, 1), 90)
  ),
  geral as (
    select metrica, percentile_cont(0.75) within group (order by valor) as p75, count(*) as amostras
    from periodo group by metrica
  ),
  por_dia as (
    select dia, metrica, percentile_cont(0.75) within group (order by valor) as p75, count(*) as amostras
    from periodo group by dia, metrica
  ),
  ultimas as (
    select versao, min(recebida_em) as desde from todas group by versao order by desde desc limit 10
  ),
  por_versao as (
    select t.versao, u.desde, t.metrica,
      percentile_cont(0.75) within group (order by t.valor) as p75, count(*) as amostras
    from todas t join ultimas u using (versao) group by t.versao, u.desde, t.metrica
  )
  select jsonb_build_object(
    'geral', coalesce((select jsonb_agg(to_jsonb(g)) from geral g), '[]'),
    'dias', coalesce((select jsonb_agg(to_jsonb(d) order by d.dia) from por_dia d), '[]'),
    'versoes', coalesce((select jsonb_agg(to_jsonb(v) order by v.desde desc) from por_versao v), '[]')
  )
$$;

revoke execute on function public.monitor_registrar(jsonb) from public;
revoke execute on function public.monitor_resumo(text, integer, text) from public;
grant execute on function public.monitor_registrar(jsonb) to anon, authenticated;
grant execute on function public.monitor_resumo(text, integer, text) to anon, authenticated;
