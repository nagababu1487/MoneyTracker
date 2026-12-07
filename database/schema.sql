create table if not exists app_users (
    id bigserial primary key,
    username varchar(50) not null unique,
    password_hash varchar(100) not null,
    created_at timestamptz not null default now()
);

create table if not exists money_transactions (
    id bigserial primary key,
    user_id bigint not null references app_users(id) on delete cascade,
    transaction_type varchar(10) not null check (transaction_type in ('ADD','DEDUCT')),
    amount numeric(14,2) not null check (amount > 0),
    note varchar(200),
    created_at timestamptz not null default now()
);

create index if not exists idx_money_transactions_user_created
on money_transactions(user_id, created_at desc);
