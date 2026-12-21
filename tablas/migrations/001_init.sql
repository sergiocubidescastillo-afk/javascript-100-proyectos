create table work_tables (
  id text primary key,
  owner_sub text not null,
  name text not null,
  emoji text not null default '📋',
  description text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index work_tables_owner_updated on work_tables (owner_sub, updated_at desc);

create table work_columns (
  id text primary key,
  table_id text not null references work_tables(id) on delete cascade,
  name text not null,
  type text not null,
  options jsonb not null default '[]'::jsonb,
  position int not null
);

create index work_columns_table on work_columns (table_id, position);

create table work_rows (
  id text primary key,
  table_id text not null references work_tables(id) on delete cascade,
  position int not null,
  cells jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index work_rows_table on work_rows (table_id, position);
