// Smart Planning: encaixa tarefas pendentes nos horários livres da semana.
// Determinístico (sem IA): respeita compromissos, prioridade, atraso e prazo de cada tarefa.
import { freeSlots } from './events';
import { expandEvents } from './recurrence';
import { isDone } from './tasks';
import { addDaysKey, endOfDayUtc, minutesToTime, startOfDayUtc, timeToMinutes, toDateKey, toTimeOfDay, zonedToUtc } from './time';
import type { CalendarEvent, DateKey, Task, TimeOfDay } from './types';

export interface PlanBlock {
  taskId: string;
  title: string;
  date: DateKey;
  startTime: TimeOfDay;
  durationMinutes: number;
  reason: string;
}

export interface PlanOptions {
  events: CalendarEvent[];
  tasks: Task[];
  now: Date;
  tz: string;
  days?: number;
  dayStart?: TimeOfDay;
  dayEnd?: TimeOfDay;
  maxPerDay?: number;
}

const RANK = { high: 0, medium: 1, low: 2 } as const;

export function planWeek(o: PlanOptions): { blocks: PlanBlock[]; unplanned: Task[] } {
  const { tz, now } = o;
  const days = o.days ?? 7;
  const dayStart = o.dayStart ?? '08:00';
  const dayEnd = o.dayEnd ?? '21:00';
  const maxPerDay = o.maxPerDay ?? 3;
  const today = toDateKey(now, tz);
  const lastDay = addDaysKey(today, days - 1);

  // tarefas que ainda não têm horário na agenda
  const candidates = o.tasks
    .filter((t) => !isDone(t) && !t.eventId && !t.dueTime && (!t.dueDate || t.dueDate <= lastDay))
    .sort((a, b) => {
      const oa = a.dueDate && a.dueDate < today ? 0 : 1;
      const ob = b.dueDate && b.dueDate < today ? 0 : 1;
      if (oa !== ob) return oa - ob;
      if (RANK[a.priority] !== RANK[b.priority]) return RANK[a.priority] - RANK[b.priority];
      return (a.dueDate ?? '9999').localeCompare(b.dueDate ?? '9999');
    });

  const occ = expandEvents(o.events, startOfDayUtc(today, tz), endOfDayUtc(lastDay, tz));
  const planned: { start: Date; end: Date; date: DateKey }[] = [];
  const blocks: PlanBlock[] = [];
  const unplanned: Task[] = [];

  for (const t of candidates) {
    const duration = t.subtasks.length > 3 || t.priority === 'high' ? 90 : 60;
    const deadline = t.dueDate && t.dueDate >= today ? t.dueDate : lastDay;
    let placed = false;
    for (let date = today; date <= deadline && !placed; date = addDaysKey(date, 1)) {
      if (planned.filter((p) => p.date === date).length >= maxPerDay) continue;
      let from = zonedToUtc(date, dayStart, tz);
      if (date === today) {
        // começa no próximo horário cheio ou meia hora, a partir de agora
        const nowMin = timeToMinutes(toTimeOfDay(now, tz));
        const rounded = Math.ceil((nowMin + 15) / 30) * 30;
        if (rounded >= timeToMinutes(dayEnd)) continue;
        from = new Date(Math.max(from.getTime(), zonedToUtc(date, minutesToTime(rounded), tz).getTime()));
      }
      const to = zonedToUtc(date, dayEnd, tz);
      const busy = [...occ, ...planned.map((p) => ({ start: p.start, end: p.end, event: { allDay: false } }))] as Parameters<typeof freeSlots>[0];
      const slot = freeSlots(busy, from, to, duration)[0];
      if (!slot) continue;
      const start = slot.start;
      const end = new Date(start.getTime() + duration * 60_000);
      planned.push({ start, end, date });
      const reason = t.dueDate && t.dueDate < today ? 'Atrasada' : t.priority === 'high' ? 'Prioridade alta' : t.dueDate ? `Prazo ${t.dueDate.split('-').reverse().slice(0, 2).join('/')}` : 'Sem prazo';
      blocks.push({ taskId: t.id, title: t.title, date, startTime: toTimeOfDay(start, tz), durationMinutes: duration, reason });
      placed = true;
    }
    if (!placed) unplanned.push(t);
  }
  return { blocks: blocks.sort((a, b) => (a.date + a.startTime).localeCompare(b.date + b.startTime)), unplanned };
}
