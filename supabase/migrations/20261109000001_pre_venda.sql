-- Reservas da pré-venda, enviadas pela página pública (Documents\northline-pre-venda).
-- A página usa a chave anon: ela só pode inserir. Ninguém de fora lê, altera ou apaga.
-- Os inscritos são vistos pelo painel do Supabase (Table Editor) ou com a service role.

create table if not exists public.pre_venda (
  id          uuid primary key default gen_random_uuid(),
  criado_em   timestamptz not null default now(),
  nome        text not null check (char_length(btrim(nome)) between 2 and 80),
  email       text not null check (char_length(email) <= 160 and email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  whatsapp    text check (whatsapp is null or char_length(whatsapp) <= 30),
  plano       text not null check (plano in ('lista', 'mensal', 'anual')),
  origem      text check (origem is null or char_length(origem) <= 200),
  status      text not null default 'reservado' check (status in ('reservado', 'pago', 'cancelado'))
);

-- Um e-mail por plano: repetir o envio não cria linhas duplicadas (a página trata o 409).
create unique index if not exists pre_venda_email_plano_idx on public.pre_venda (lower(email), plano);

alter table public.pre_venda enable row level security;

revoke all on public.pre_venda from anon, authenticated;
grant insert (nome, email, whatsapp, plano, origem) on public.pre_venda to anon, authenticated;

drop policy if exists "pre_venda: qualquer um pode reservar" on public.pre_venda;
create policy "pre_venda: qualquer um pode reservar"
  on public.pre_venda for insert
  to anon, authenticated
  with check (status = 'reservado');
