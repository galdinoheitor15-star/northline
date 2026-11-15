-- Northline · 0006 · Evolução: status de tarefas, metas mensais de hábitos, categorias,
-- orçamentos, metas pessoais, bem-estar (água e sono), captura rápida, central de
-- notificações, registro de ações da IA, relatórios da IA e gamificação.
-- Todas as tabelas novas usam nl_apply_owner_policies (RLS: cada usuário só vê o que é seu).

-- ---------- Tarefas: status explícito, coerente com completed_at ----------
alter table public.tasks add column if not exists status text not null default 'pending';
update public.tasks set status = 'done' where completed_at is not null and status <> 'done';
update public.tasks set status = 'pending' where completed_at is null and status = 'done';
alter table public.tasks drop constraint if exists tasks_status_valid;
alter table public.tasks add constraint tasks_status_valid check (status in ('pending', 'in_progress', 'done'));
alter table public.tasks drop constraint if exists tasks_status_matches_completion;
alter table public.tasks add constraint tasks_status_matches_completion check ((status = 'done') = (completed_at is not null));

-- ---------- Hábitos: meta mensal (dias concluídos no mês) ----------
alter table public.habits add column if not exists monthly_target integer check (monthly_target is null or monthly_target between 1 and 31);

-- ---------- Perfil: metas de bem-estar ----------
alter table public.profiles add column if not exists water_goal_ml integer not null default 2000 check (water_goal_ml between 250 and 10000);
alter table public.profiles add column if not exists sleep_goal_minutes integer not null default 480 check (sleep_goal_minutes between 180 and 840);

-- ---------- Categorias personalizadas (finanças e tarefas) ----------
create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind text not null check (kind in ('expense', 'income', 'task')),
  name text not null check (char_length(btrim(name)) between 1 and 40),
  color text check (color is null or color ~ '^#[0-9A-Fa-f]{6}$'),
  icon text check (char_length(icon) <= 30),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists categories_unique_name on public.categories (user_id, kind, lower(name));
select public.nl_apply_owner_policies('public.categories');

-- ---------- Orçamento mensal por categoria de despesa ----------
create table if not exists public.budgets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  category text not null check (char_length(btrim(category)) between 1 and 60),
  monthly_limit_cents bigint not null check (monthly_limit_cents > 0 and monthly_limit_cents <= 10000000000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint budgets_one_per_category unique (user_id, category)
);
select public.nl_apply_owner_policies('public.budgets');

-- ---------- Metas pessoais (performance, estudo, saúde...) com registros de progresso ----------
create table if not exists public.personal_goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 120),
  area text not null default 'personal' check (area in ('performance', 'health', 'study', 'finance', 'career', 'personal', 'other')),
  target_value numeric(12, 2) not null check (target_value > 0),
  unit text not null default '' check (char_length(unit) <= 20),
  start_date date not null default current_date,
  due_date date,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint personal_goals_id_user unique (id, user_id),
  constraint personal_goals_dates check (due_date is null or due_date >= start_date)
);
select public.nl_apply_owner_policies('public.personal_goals');

create table if not exists public.goal_checkins (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  goal_id uuid not null,
  date date not null,
  value numeric(12, 2) not null check (value between -1000000 and 1000000),
  note text check (char_length(note) <= 300),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint goal_checkins_same_user foreign key (goal_id, user_id) references public.personal_goals (id, user_id) on delete cascade
);
create index if not exists goal_checkins_goal on public.goal_checkins (goal_id, date);
select public.nl_apply_owner_policies('public.goal_checkins');

-- ---------- Bem-estar: água e sono, um registro por dia ----------
create table if not exists public.wellness_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  date date not null,
  water_ml integer not null default 0 check (water_ml between 0 and 20000),
  sleep_minutes integer check (sleep_minutes is null or sleep_minutes between 0 and 1440),
  sleep_quality smallint check (sleep_quality is null or sleep_quality between 1 and 5),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint wellness_one_per_day unique (user_id, date)
);
select public.nl_apply_owner_policies('public.wellness_logs');

-- ---------- Captura rápida (ideias, tarefas e compromissos ditos de passagem) ----------
create table if not exists public.inbox_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  content text not null check (char_length(btrim(content)) between 1 and 2000),
  kind text not null default 'note' check (kind in ('note', 'idea', 'task', 'event')),
  source text not null default 'text' check (source in ('text', 'voice')),
  processed_at timestamptz,
  converted_to text check (converted_to is null or converted_to in ('task', 'event', 'habit', 'transaction')),
  converted_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists inbox_items_open on public.inbox_items (user_id, created_at desc) where processed_at is null;
select public.nl_apply_owner_policies('public.inbox_items');

-- ---------- Central de notificações dentro do app ----------
create table if not exists public.app_notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind text not null check (kind in ('briefing', 'weekly_report', 'achievement', 'reminder', 'system')),
  title text not null check (char_length(btrim(title)) between 1 and 120),
  body text check (char_length(body) <= 1000),
  link text check (char_length(link) <= 200),
  read_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists app_notifications_unread on public.app_notifications (user_id, created_at desc) where read_at is null;
select public.nl_apply_owner_policies('public.app_notifications');

-- ---------- Registro das ações executadas pela IA (auditoria e "desfazer") ----------
create table if not exists public.ai_actions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  tool text not null check (char_length(tool) between 1 and 60),
  input jsonb not null default '{}'::jsonb,
  result jsonb,
  entity_table text check (char_length(entity_table) <= 60),
  entity_id uuid,
  status text not null default 'done' check (status in ('done', 'undone', 'failed', 'pending_confirmation')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists ai_actions_user_created on public.ai_actions (user_id, created_at desc);
select public.nl_apply_owner_policies('public.ai_actions');

-- ---------- Relatórios da IA guardados (evita gerar e pagar de novo) ----------
create table if not exists public.ai_reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind text not null check (kind in ('daily_briefing', 'weekly_report', 'week_plan')),
  period_start date not null,
  content jsonb not null,
  model text check (char_length(model) <= 60),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint ai_reports_one_per_period unique (user_id, kind, period_start)
);
select public.nl_apply_owner_policies('public.ai_reports');

-- ---------- Northline Evolution: pontos e conquistas ----------
-- Cada evento pontuável tem uma referência única: concluir a mesma tarefa duas vezes não pontua duas vezes.
create table if not exists public.xp_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind text not null check (char_length(kind) between 1 and 40),
  points integer not null check (points between -1000 and 1000),
  ref_id text not null check (char_length(ref_id) between 1 and 120),
  occurred_on date not null default current_date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint xp_events_once unique (user_id, kind, ref_id)
);
create index if not exists xp_events_user_date on public.xp_events (user_id, occurred_on);
select public.nl_apply_owner_policies('public.xp_events');

create table if not exists public.achievements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  code text not null check (char_length(code) between 1 and 60),
  unlocked_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint achievements_once unique (user_id, code)
);
select public.nl_apply_owner_policies('public.achievements');

-- ---------- Retenção: inclui ações da IA e notificações lidas ----------
create or replace function public.purge_old_assistant_data()
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.assistant_messages where created_at < now() - interval '90 days';
  delete from public.assistant_usage where day < current_date - 30;
  delete from public.sync_conflicts where resolved_at < now() - interval '30 days';
  delete from public.ai_actions where created_at < now() - interval '90 days';
  delete from public.app_notifications where read_at < now() - interval '60 days';
$$;
revoke execute on function public.purge_old_assistant_data() from public, anon, authenticated;
