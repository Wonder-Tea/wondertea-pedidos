-- Custos lançados à mão pela equipe (insumos, embalagens, motoboy...) para a aba Finanças do painel.
create table if not exists expenses (
  id uuid primary key default gen_random_uuid(),
  spent_on date not null default current_date,
  description text not null check (char_length(description) between 1 and 200),
  category text not null check (category in ('insumos','embalagens','entrega','outros')),
  amount numeric(10,2) not null check (amount > 0),
  created_at timestamptz not null default now()
);
create index if not exists expenses_spent_on_idx on expenses (spent_on desc);

alter table expenses enable row level security;
create policy "staff lê custos" on expenses for select to authenticated using (true);
create policy "staff cria custos" on expenses for insert to authenticated with check (true);
create policy "staff altera custos" on expenses for update to authenticated using (true);
create policy "staff apaga custos" on expenses for delete to authenticated using (true);

grant select, insert, update, delete on expenses to authenticated;
grant all on expenses to service_role;
