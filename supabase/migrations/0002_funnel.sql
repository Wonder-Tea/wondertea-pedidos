-- Funil do formulário: quantas pessoas chegam em cada etapa (sem dados pessoais).
create table funnel_events (
  id bigint generated always as identity primary key,
  session_id text not null,
  event text not null check (event in ('step_1','cart','step_2','step_3','submitted')),
  created_at timestamptz not null default now(),
  unique (session_id, event)
);
create index on funnel_events (created_at desc);

alter table funnel_events enable row level security;
create policy "staff lê funil" on funnel_events for select to authenticated using (true);

grant select on funnel_events to authenticated;
grant all on funnel_events to service_role;
