// Daily Briefing e Weekly Intelligence: números calculados dos dados reais.
// A IA (quando configurada) só escreve o texto por cima destes números; sem IA, o app usa as frases abaixo.
import { pendingHabits, priorityTasks } from './dashboard';
import { freeSlots } from './events';
import { expensesByCategory, formatBRL, periodTotals } from './finance';
import { completionRate } from './habits';
import { expandEvents } from './recurrence';
import { isDone, isOverdue } from './tasks';
import { addDaysKey, endOfDayUtc, startOfDayUtc, toDateKey, toTimeOfDay, zonedToUtc } from './time';
import type { CalendarEvent, DateKey, Habit, HabitLog, Task, Transaction, WorkoutSession } from './types';

export interface ReportData {
  events: CalendarEvent[];
  tasks: Task[];
  habits: Habit[];
  habitLogs: HabitLog[];
  transactions: Transaction[];
  sessions: WorkoutSession[];
}

export interface DailyBriefing {
  date: DateKey;
  agenda: { title: string; start: string; end: string }[];
  priorities: { id: string; title: string; overdue: boolean }[];
  habits: { id: string; name: string }[];
  overdueCount: number;
  freeTime: { start: string; end: string } | null;
  lines: string[];
}

export function dailyBriefing(d: ReportData, now: Date, tz: string): DailyBriefing {
  const today = toDateKey(now, tz);
  const time = toTimeOfDay(now, tz);
  const occ = expandEvents(d.events, startOfDayUtc(today, tz), endOfDayUtc(today, tz)).filter((o) => !o.event.allDay);
  const prios = priorityTasks(d.tasks, today, time, 5);
  const habits = pendingHabits(d.habits, d.habitLogs, today);
  const overdueCount = d.tasks.filter((t) => isOverdue(t, today)).length;
  const from = new Date(Math.max(now.getTime(), zonedToUtc(today, '08:00', tz).getTime()));
  const to = zonedToUtc(today, '22:00', tz);
  const slot = from < to ? freeSlots(occ, from, to, 60)[0] : undefined;

  const lines: string[] = [];
  lines.push(occ.length ? `Você tem ${occ.length} compromisso${occ.length > 1 ? 's' : ''} hoje, o primeiro às ${toTimeOfDay(occ[0].start, tz)}.` : 'Sua agenda está livre hoje.');
  if (prios.length) lines.push(`Prioridade: ${prios[0].title}${prios.length > 1 ? ` e mais ${prios.length - 1}` : ''}.`);
  if (overdueCount) lines.push(`${overdueCount} tarefa${overdueCount > 1 ? 's' : ''} atrasada${overdueCount > 1 ? 's' : ''}: vale resolver ou remarcar.`);
  if (habits.length) lines.push(`Hábitos para hoje: ${habits.map((h) => h.name).join(', ')}.`);
  if (slot) lines.push(`Primeiro bloco livre de 1 hora: ${toTimeOfDay(slot.start, tz)}–${toTimeOfDay(slot.end, tz)}.`);

  return {
    date: today,
    agenda: occ.map((o) => ({ title: o.event.title, start: toTimeOfDay(o.start, tz), end: toTimeOfDay(o.end, tz) })),
    priorities: prios.map((t) => ({ id: t.id, title: t.title, overdue: isOverdue(t, today, time) })),
    habits: habits.map((h) => ({ id: h.id, name: h.name })),
    overdueCount,
    freeTime: slot ? { start: toTimeOfDay(slot.start, tz), end: toTimeOfDay(slot.end, tz) } : null,
    lines,
  };
}

export interface WeeklyReport {
  from: DateKey;
  to: DateKey;
  tasksDone: number;
  tasksDue: number;
  tasksOverdue: number;
  habitRate: number;
  habitDone: number;
  habitScheduled: number;
  bestHabit: string | null;
  weakestHabit: string | null;
  workouts: number;
  events: number;
  expenseCents: number;
  incomeCents: number;
  topExpense: { category: string; cents: number } | null;
  recommendations: string[];
}

/** Relatório da semana [from, to] (inclusive), considerando só dias até hoje. */
export function weeklyReport(d: ReportData, from: DateKey, to: DateKey, today: DateKey, tz: string): WeeklyReport {
  const end = to < today ? to : today;
  const inRange = (k: DateKey | null) => !!k && k >= from && k <= end;
  const tasksDone = d.tasks.filter((t) => t.completedAt && inRange(toDateKey(new Date(t.completedAt), tz))).length;
  const tasksDue = d.tasks.filter((t) => inRange(t.dueDate)).length;
  const tasksOverdue = d.tasks.filter((t) => !isDone(t) && t.dueDate && t.dueDate < today).length;
  const active = d.habits.filter((h) => !h.archivedAt);
  const rates = active.map((h) => ({ h, r: completionRate(h, d.habitLogs, from, end, today) }));
  const habitScheduled = rates.reduce((a, x) => a + x.r.scheduled, 0);
  const habitDone = rates.reduce((a, x) => a + Math.min(x.r.done, x.r.scheduled), 0);
  const ranked = rates.filter((x) => x.r.scheduled > 0).sort((a, b) => b.r.rate - a.r.rate);
  const workouts = d.sessions.filter((s) => s.endedAt && inRange(toDateKey(new Date(s.startedAt), tz))).length;
  const events = expandEvents(d.events, startOfDayUtc(from, tz), endOfDayUtc(end, tz)).length;
  const totals = periodTotals(d.transactions, from, end);
  const top = expensesByCategory(d.transactions, from, end)[0];

  const report: WeeklyReport = {
    from,
    to,
    tasksDone,
    tasksDue,
    tasksOverdue,
    habitRate: habitScheduled ? habitDone / habitScheduled : 0,
    habitDone,
    habitScheduled,
    bestHabit: ranked[0]?.h.name ?? null,
    weakestHabit: ranked.length > 1 ? ranked[ranked.length - 1].h.name : null,
    workouts,
    events,
    expenseCents: totals.expense,
    incomeCents: totals.income,
    topExpense: top ? { category: top.category, cents: top.cents } : null,
    recommendations: [],
  };
  report.recommendations = recommendations(report);
  return report;
}

/** Sugestões objetivas a partir dos números (sem conselhos médicos ou financeiros individualizados). */
export function recommendations(r: WeeklyReport): string[] {
  const out: string[] = [];
  if (r.tasksOverdue >= 3) out.push(`Há ${r.tasksOverdue} tarefas atrasadas. Peça "organize minha semana" para encaixá-las nos horários livres.`);
  if (r.habitScheduled > 0 && r.habitRate < 0.5 && r.weakestHabit) out.push(`"${r.weakestHabit}" foi o hábito mais difícil. Tente um horário fixo com lembrete.`);
  if (r.habitScheduled > 0 && r.habitRate >= 0.8) out.push(`Consistência de ${Math.round(r.habitRate * 100)}% nos hábitos. Mantenha o ritmo.`);
  if (r.tasksDue > 0 && r.tasksDone === 0) out.push('Nenhuma tarefa concluída na semana. Comece pela menor da lista.');
  if (r.topExpense && r.expenseCents > 0 && r.topExpense.cents / r.expenseCents > 0.5) out.push(`${r.topExpense.category} concentrou mais da metade dos gastos (${formatBRL(r.topExpense.cents)}).`);
  if (!out.length) out.push('Semana equilibrada. Revise as prioridades da próxima segunda.');
  return out;
}

export const weekBounds = (today: DateKey, weekStartsOn: 0 | 1): { from: DateKey; to: DateKey } => {
  const wd = new Date(`${today}T12:00:00Z`).getUTCDay();
  const from = addDaysKey(today, -((wd - weekStartsOn + 7) % 7));
  return { from, to: addDaysKey(from, 6) };
};
