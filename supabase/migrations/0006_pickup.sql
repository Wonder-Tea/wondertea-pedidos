-- Entrega em mãos: pedido sem frete, entregue pessoalmente pela equipe.
alter table orders add column if not exists pickup boolean not null default false;
