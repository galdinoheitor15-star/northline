// Regras do painel (central de comando): tudo derivado dos dados reais do usuário.
import { isCompletedOn, isScheduledOn, logsByDate } from './habits';
import { expandEvents } from './recurrence';
import { isDone, isOverdue } from './tasks';
import { addDaysKey, endOfDayUtc, startOfDayUtc, toDateKey, zonedToUtc } from './time';
import type { CalendarEvent, DateKey, EventOccurrence, Habit, HabitLog, Task } from './types';

export type NextActivity =
  | { kind: 'event'; occurrence: EventOccurrence; start: Date; inProgress: boolean }
  | { kind: 'task'; task: Task; start: Date };

/**
 * Próxima atividade com horário: o compromisso em andamento ou o próximo a começar
 * (até 7 dias), ou a próxima tarefa com horário, o que vier primeiro.
 */
export function nextActivity(events: CalendarEvent[], tasks: Task[], now: Date, tz: string): NextActivity | null {
  const horizon = new Date(now.getTime() + 7 * 86_400_000);
  const occ = expandEvents(events, now, horizon).filter((o) => !o.event.allDay && o.end > now);
  const ev = occ[0] ?? null;
  const timedTasks = tasks
    .filter((t) => !isDone(t) && t.dueDate && t.dueTime)
    .map((t) => ({ t, start: zonedToUtc(t.dueDate!, t.dueTime!, tz) }))
    .filter((x) => x.start >= now && x.start <= horizon)
    .sort((a, b) => a.start.getTime() - b.start.getTime());
  const task = timedTasks[0] ?? null;
  if (ev && (!task || ev.start <= task.start)) return { kind: 'event', occurrence: ev, start: ev.start, inProgress: ev.start <= now };
  if (task) return { kind: 'task', task: task.t, start: task.start };
  return null;
}

const PRIORITY_RANK = { high: 0, medium: 1, low: 2 } as const;

/** Tarefas que merecem atenção hoje: atrasadas e de hoje, por prioridade e depois por horário. */
export function priorityTasks(tasks: Task[], today: DateKey, nowTime: string, limit = 3): Task[] {
  return tasks
    .filter((t) => !isDone(t) && t.dueDate != null && t.dueDate <= today)
    .sort((a, b) => {
      const p = PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
      if (p) return p;
      const oa = isOverdue(a, today, nowTime) ? 0 : 1;
      const ob = isOverdue(b, today, nowTime) ? 0 : 1;
      if (oa !== ob) return oa - ob;
      return `${a.dueDate}${a.dueTime ?? '99:99'}`.localeCompare(`${b.dueDate}${b.dueTime ?? '99:99'}`);
    })
    .slice(0, limit);
}

/** Hábitos diários programados para hoje que ainda não atingiram a meta. */
export function pendingHabits(habits: Habit[], logs: HabitLog[], today: DateKey): Habit[] {
  return habits.filter((h) => !h.archivedAt && h.frequency === 'daily' && isScheduledOn(h, today) && !isCompletedOn(h, logsByDate(logs, h.id), today));
}

export interface DayOverview {
  date: DateKey;
  events: number;
  tasks: number;
  tasksDone: number;
}

/** Visão da semana: quantos compromissos e tarefas há em cada um dos 7 dias a partir de `from`. */
export function weekOverview(events: CalendarEvent[], tasks: Task[], from: DateKey, tz: string): DayOverview[] {
  const to = addDaysKey(from, 6);
  const occ = expandEvents(events, startOfDayUtc(from, tz), endOfDayUtc(to, tz));
  return Array.from({ length: 7 }, (_, i) => {
    const date = addDaysKey(from, i);
    const dayTasks = tasks.filter((t) => t.dueDate === date);
    return { date, events: occ.filter((o) => toDateKey(o.start, tz) === date).length, tasks: dayTasks.length, tasksDone: dayTasks.filter(isDone).length };
  });
}

export interface DayProgress {
  done: number;
  total: number;
  value: number; // 0..1
}

/** Progresso do dia: tarefas de hoje (incluindo atrasadas pendentes) + hábitos programados hoje. */
export function dayProgress(tasks: Task[], habits: Habit[], logs: HabitLog[], today: DateKey, completedOn: (t: Task) => DateKey | null): DayProgress {
  const relevant = tasks.filter((t) => t.dueDate === today || (isDone(t) && completedOn(t) === today) || (!isDone(t) && t.dueDate != null && t.dueDate < today));
  const tDone = relevant.filter(isDone).length;
  const scheduled = habits.filter((h) => !h.archivedAt && h.frequency === 'daily' && isScheduledOn(h, today));
  const hDone = scheduled.filter((h) => isCompletedOn(h, logsByDate(logs, h.id), today)).length;
  const total = relevant.length + scheduled.length;
  const done = tDone + hDone;
  return { done, total, value: total ? done / total : 0 };
}

/** "agora", "em 25 min", "em 2 h", "amanhã às 09:00" */
export function relativeStart(start: Date, now: Date, tz: string, time: string): string {
  const min = Math.round((start.getTime() - now.getTime()) / 60_000);
  if (min <= 0) return 'agora';
  if (min < 60) return `em ${min} min`;
  const sameDay = toDateKey(start, tz) === toDateKey(now, tz);
  if (sameDay) return `em ${Math.floor(min / 60)} h${min % 60 ? ` ${min % 60} min` : ''}`;
  const tomorrow = toDateKey(start, tz) === addDaysKey(toDateKey(now, tz), 1);
  return tomorrow ? `amanhã às ${time}` : `às ${time}`;
}
