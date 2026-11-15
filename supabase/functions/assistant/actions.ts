// Ferramentas que EXECUTAM ações de baixo risco (criar e registrar) com o cliente do usuário (RLS).
// Cada execução fica em ai_actions para auditoria e para o botão "Desfazer" do app.
// Alterar ou cancelar o que já existe continua exigindo confirmação (propostas, em index.ts).
import type Anthropic from 'npm:@anthropic-ai/sdk@1.3.0';
import { z } from 'npm:zod@4.6.7';
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2.118.0';
import { localParts, zonedToUtc } from '../_shared/time.ts';

const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
const category = z.enum(['work', 'study', 'personal', 'meeting', 'health', 'other']);

export const ActionInputs = {
  create_task: z.object({ title: z.string().trim().min(1).max(200), due_date: date.nullable(), due_time: time.nullable(), priority: z.enum(['low', 'medium', 'high']), category }),
  create_event: z.object({ title: z.string().trim().min(1).max(200), date, start_time: time, duration_minutes: z.number().int().min(5).max(1440), category, reminder_minutes: z.number().int().min(0).max(10080).nullable(), location: z.string().max(300).nullable().optional() }),
  create_transaction: z.object({ type: z.enum(['income', 'expense']), amount_cents: z.number().int().min(1).max(10_000_000_000), category: z.string().trim().min(1).max(60), description: z.string().max(300).nullable(), date }),
  log_habit: z.object({ habit_id: z.string().uuid(), date }),
  create_habit: z.object({ name: z.string().trim().min(1).max(80), weekdays: z.array(z.number().int().min(0).max(6)).min(1).max(7), time: time.nullable() }),
  complete_task: z.object({ task_id: z.string().uuid() }),
  capture_idea: z.object({ content: z.string().trim().min(1).max(2000), kind: z.enum(['idea', 'note', 'task', 'event']) }),
};
export type ActionName = keyof typeof ActionInputs;

const S = (props: Record<string, unknown>, required: string[]) => ({ type: 'object' as const, properties: props, required, additionalProperties: false });
const CAT = { type: 'string', enum: ['work', 'study', 'personal', 'meeting', 'health', 'other'] };

export const ACTION_TOOLS: Anthropic.Tool[] = [
  { name: 'create_task', description: 'CRIA uma tarefa agora (executa de verdade). Use para pedidos como "adicione/anote tarefa".', input_schema: S({ title: { type: 'string' }, due_date: { type: ['string', 'null'] }, due_time: { type: ['string', 'null'] }, priority: { type: 'string', enum: ['low', 'medium', 'high'] }, category: CAT }, ['title', 'due_date', 'due_time', 'priority', 'category']) },
  { name: 'create_event', description: 'CRIA um compromisso agora. Se houver conflito de horário, o sistema transforma em prévia para o usuário confirmar. Exige data e horário exatos.', input_schema: S({ title: { type: 'string' }, date: { type: 'string' }, start_time: { type: 'string' }, duration_minutes: { type: 'integer' }, category: CAT, reminder_minutes: { type: ['integer', 'null'] }, location: { type: ['string', 'null'] } }, ['title', 'date', 'start_time', 'duration_minutes', 'category', 'reminder_minutes']) },
  { name: 'create_transaction', description: 'REGISTRA receita ou despesa agora. amount_cents em centavos inteiros (45 reais = 4500).', input_schema: S({ type: { type: 'string', enum: ['income', 'expense'] }, amount_cents: { type: 'integer' }, category: { type: 'string' }, description: { type: ['string', 'null'] }, date: { type: 'string' } }, ['type', 'amount_cents', 'category', 'description', 'date']) },
  { name: 'log_habit', description: 'MARCA um hábito como feito no dia (id de get_habits).', input_schema: S({ habit_id: { type: 'string' }, date: { type: 'string' } }, ['habit_id', 'date']) },
  { name: 'create_habit', description: 'CRIA um hábito diário nos dias da semana informados (0=domingo). Use para "crie uma meta de X todos os dias".', input_schema: S({ name: { type: 'string' }, weekdays: { type: 'array', items: { type: 'integer' } }, time: { type: ['string', 'null'] } }, ['name', 'weekdays', 'time']) },
  { name: 'complete_task', description: 'CONCLUI uma tarefa existente (id de get_tasks).', input_schema: S({ task_id: { type: 'string' } }, ['task_id']) },
  { name: 'capture_idea', description: 'GUARDA uma ideia, nota ou lembrete solto na captura rápida para organizar depois.', input_schema: S({ content: { type: 'string' }, kind: { type: 'string', enum: ['idea', 'note', 'task', 'event'] } }, ['content', 'kind']) },
];

export interface ExecutedAction {
  id: string; // id em ai_actions ('' quando nada mudou)
  tool: ActionName;
  summary: string;
  entityTable: string;
  entityId: string;
  undoable: boolean;
}

export type ActionOutcome = { kind: 'done'; action: ExecutedAction; toolText: string } | { kind: 'needs_confirmation'; proposal: Record<string, unknown>; toolText: string };

async function log(db: SupabaseClient, tool: string, input: unknown, table: string, entityId: string, summary: string): Promise<string> {
  const { data, error } = await db.from('ai_actions').insert({ tool, input, entity_table: table, entity_id: entityId, result: { summary }, status: 'done' }).select('id').single();
  if (error) throw new Error(`registro da ação: ${error.message}`);
  return data.id;
}

const brl = (c: number) => `R$ ${(c / 100).toFixed(2).replace('.', ',')}`;

export async function runAction(name: ActionName, raw: unknown, db: SupabaseClient, tz: string): Promise<ActionOutcome> {
  switch (name) {
    case 'create_task': {
      const i = ActionInputs.create_task.parse(raw);
      const { data, error } = await db.from('tasks').insert({ title: i.title, due_date: i.due_date, due_time: i.due_date ? i.due_time : null, priority: i.priority, category: i.category, reminder_minutes: i.due_time ? 10 : null }).select('id').single();
      if (error) throw new Error(error.message);
      const summary = `Tarefa "${i.title}" criada${i.due_date ? ` para ${i.due_date}${i.due_time ? ` às ${i.due_time}` : ''}` : ''}.`;
      return { kind: 'done', action: { id: await log(db, name, i, 'tasks', data.id, summary), tool: name, summary, entityTable: 'tasks', entityId: data.id, undoable: true }, toolText: `FEITO: ${summary}` };
    }
    case 'create_event': {
      const i = ActionInputs.create_event.parse(raw);
      const start = zonedToUtc(i.date, i.start_time, tz);
      const end = new Date(start.getTime() + i.duration_minutes * 60_000);
      const { data: clash } = await db.from('events').select('title, start_at').neq('status', 'cancelled').eq('all_day', false).lt('start_at', end.toISOString()).gt('end_at', start.toISOString()).limit(3);
      if (clash && clash.length) {
        const names = clash.map((c) => `${c.title} (${localParts(new Date(c.start_at), tz).time})`).join(', ');
        const proposal = {
          id: crypto.randomUUID(), kind: 'create_event', summary: `${i.title} · ${i.date} ${i.start_time}`, warnings: [`Conflito com: ${names}.`], conflicts: [],
          draft: { title: i.title, date: i.date, startTime: i.start_time, endTime: null, durationMinutes: i.duration_minutes, timezone: tz, category: i.category, reminderMinutes: i.reminder_minutes, recurrence: null, location: i.location ?? null },
        };
        return { kind: 'needs_confirmation', proposal, toolText: `NÃO CRIADO: há conflito com ${names}. Uma prévia foi mostrada para o usuário decidir.` };
      }
      const { data, error } = await db.from('events').insert({ title: i.title, start_at: start.toISOString(), end_at: end.toISOString(), timezone: tz, category: i.category, reminder_minutes: i.reminder_minutes, location: i.location ?? null, source: 'assistant' }).select('id').single();
      if (error) throw new Error(error.message);
      const summary = `Compromisso "${i.title}" em ${i.date} às ${i.start_time}.`;
      return { kind: 'done', action: { id: await log(db, name, i, 'events', data.id, summary), tool: name, summary, entityTable: 'events', entityId: data.id, undoable: true }, toolText: `FEITO: ${summary}` };
    }
    case 'create_transaction': {
      const i = ActionInputs.create_transaction.parse(raw);
      const { data: acc } = await db.from('finance_accounts').select('id').is('archived_at', null).order('created_at').limit(1).maybeSingle();
      const { data, error } = await db.from('transactions').insert({ type: i.type, amount_cents: i.amount_cents, category: i.category, description: i.description, date: i.date, account_id: acc?.id ?? null }).select('id').single();
      if (error) throw new Error(error.message);
      const summary = `${i.type === 'income' ? 'Receita' : 'Despesa'} de ${brl(i.amount_cents)} (${i.category}) registrada.`;
      return { kind: 'done', action: { id: await log(db, name, i, 'transactions', data.id, summary), tool: name, summary, entityTable: 'transactions', entityId: data.id, undoable: true }, toolText: `FEITO: ${summary}` };
    }
    case 'log_habit': {
      const i = ActionInputs.log_habit.parse(raw);
      const { data: h } = await db.from('habits').select('id, name, daily_target').eq('id', i.habit_id).maybeSingle();
      if (!h) throw new Error('Hábito não encontrado.');
      const { data: existing } = await db.from('habit_logs').select('id, count').eq('habit_id', h.id).eq('date', i.date).maybeSingle();
      if (existing && existing.count >= h.daily_target) return { kind: 'done', action: { id: '', tool: name, summary: `"${h.name}" já estava concluído nesse dia.`, entityTable: 'habit_logs', entityId: existing.id, undoable: false }, toolText: 'JÁ ESTAVA FEITO.' };
      const row = existing
        ? await db.from('habit_logs').update({ count: existing.count + 1 }).eq('id', existing.id).select('id').single()
        : await db.from('habit_logs').insert({ habit_id: h.id, date: i.date, count: 1 }).select('id').single();
      if (row.error) throw new Error(row.error.message);
      const summary = `"${h.name}" marcado em ${i.date}.`;
      return { kind: 'done', action: { id: await log(db, name, i, 'habit_logs', row.data.id, summary), tool: name, summary, entityTable: 'habit_logs', entityId: row.data.id, undoable: !existing }, toolText: `FEITO: ${summary}` };
    }
    case 'create_habit': {
      const i = ActionInputs.create_habit.parse(raw);
      const { data, error } = await db.from('habits').insert({ name: i.name, weekdays: [...new Set(i.weekdays)].sort(), time: i.time, reminder_enabled: !!i.time, start_date: localParts(new Date(), tz).date }).select('id').single();
      if (error) throw new Error(error.message);
      const summary = `Hábito "${i.name}" criado.`;
      return { kind: 'done', action: { id: await log(db, name, i, 'habits', data.id, summary), tool: name, summary, entityTable: 'habits', entityId: data.id, undoable: true }, toolText: `FEITO: ${summary}` };
    }
    case 'complete_task': {
      const i = ActionInputs.complete_task.parse(raw);
      const { data: t } = await db.from('tasks').select('id, title, completed_at').eq('id', i.task_id).maybeSingle();
      if (!t) throw new Error('Tarefa não encontrada.');
      if (t.completed_at) return { kind: 'done', action: { id: '', tool: name, summary: `"${t.title}" já estava concluída.`, entityTable: 'tasks', entityId: t.id, undoable: false }, toolText: 'JÁ ESTAVA CONCLUÍDA.' };
      const { error } = await db.from('tasks').update({ completed_at: new Date().toISOString(), status: 'done' }).eq('id', t.id);
      if (error) throw new Error(error.message);
      const summary = `Tarefa "${t.title}" concluída.`;
      return { kind: 'done', action: { id: await log(db, name, i, 'tasks', t.id, summary), tool: name, summary, entityTable: 'tasks', entityId: t.id, undoable: true }, toolText: `FEITO: ${summary}` };
    }
    case 'capture_idea': {
      const i = ActionInputs.capture_idea.parse(raw);
      const { data, error } = await db.from('inbox_items').insert({ content: i.content, kind: i.kind, source: 'text' }).select('id').single();
      if (error) throw new Error(error.message);
      const summary = `Guardado na captura rápida: "${i.content.slice(0, 60)}".`;
      return { kind: 'done', action: { id: await log(db, name, i, 'inbox_items', data.id, summary), tool: name, summary, entityTable: 'inbox_items', entityId: data.id, undoable: true }, toolText: `FEITO: ${summary}` };
    }
  }
}
