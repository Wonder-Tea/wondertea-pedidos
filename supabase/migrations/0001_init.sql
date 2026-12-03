-- Wonder Tea · pedidos
create type order_status as enum ('aguardando_pagamento','pago','em_producao','pronto','entregue','cancelado');

create sequence order_number_seq start 1001;

create table orders (
  id uuid primary key default gen_random_uuid(),
  number int not null unique default nextval('order_number_seq'),
  status order_status not null default 'aguardando_pagamento',
  customer_name text not null,
  customer_phone text not null,
  cep text not null,
  street text not null,
  address_number text not null,
  complement text,
  district text not null,
  city text not null,
  uf char(2) not null,
  notes text,
  subtotal numeric(10,2) not null,
  shipping numeric(10,2),            -- null = frete a combinar (fora de SP capital)
  shipping_pending boolean not null default false,
  total numeric(10,2) not null,
  paid_at timestamptz,
  created_at timestamptz not null default now()
);

create table order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders(id) on delete cascade,
  kind text not null check (kind in ('unit','box3','box6')),
  ref_id text not null,
  label text not null,
  quantity int not null check (quantity > 0),
  unit_price numeric(10,2) not null,
  total numeric(10,2) not null,
  produced boolean not null default false
);

create index on orders (status, created_at desc);
create index on order_items (order_id);

-- LGPD: dados de clientes ficam protegidos. O formulário público grava/lê
-- somente via servidor (service role); o painel exige login.
alter table orders enable row level security;
alter table order_items enable row level security;

create policy "staff lê pedidos" on orders for select to authenticated using (true);
create policy "staff altera pedidos" on orders for update to authenticated using (true);
create policy "staff lê itens" on order_items for select to authenticated using (true);
create policy "staff altera itens" on order_items for update to authenticated using (true);

alter publication supabase_realtime add table orders;
