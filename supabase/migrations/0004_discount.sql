-- Desconto (em reais) aplicado só sobre os produtos, definido pela equipe ao criar o pedido.
alter table orders add column if not exists discount numeric(10,2) not null default 0 check (discount >= 0);
