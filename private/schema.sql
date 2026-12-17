create table if not exists workspace(
 id int primary key check(id=1), revision int not null default 0,
 content jsonb not null default '{"reports":[],"drafts":[],"rejected":[],"saved":[]}'
);
insert into workspace(id) values(1) on conflict do nothing;
create table if not exists telegram_offset(bot text primary key, next_id bigint not null);
create table if not exists senders(bot text,chat_id text, linked_at timestamptz not null default now(),primary key(bot,chat_id));
create table if not exists attachments(
 id uuid primary key default gen_random_uuid(), mime text not null, body bytea not null check(octet_length(body)<=15728640)
);
create table if not exists inbox(
 id uuid primary key default gen_random_uuid(), bot text not null, update_id bigint not null, chat_id text not null, message_id bigint not null,
 kind text not null, body text not null, media uuid references attachments, sent_at timestamptz not null,
 imported_at timestamptz, unique(bot,update_id),unique(bot,chat_id,message_id)
);
create table if not exists movements(
 seq bigserial primary key,id text unique not null, entry jsonb not null, recorded_at timestamptz not null default now()
);
create table if not exists decisions(
 id text primary key, original jsonb not null, decision text check(decision in ('approved','rejected')), final_value jsonb, decided_at timestamptz not null default now()
);
alter table inbox add column if not exists preparation text not null default 'pending';
alter table inbox add column if not exists analysis jsonb;
alter table inbox add column if not exists engine text not null default 'local';
create table if not exists pilot_features(name text primary key, enabled_at timestamptz not null default now());
create index if not exists inbox_waiting on inbox(sent_at) where imported_at is null and preparation='pending' and kind <> 'Aviso';
