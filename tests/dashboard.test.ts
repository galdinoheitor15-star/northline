import { describe, expect, it } from 'vitest';
import { dayProgress, nextActivity, pendingHabits, priorityTasks, relativeStart, weekOverview } from '@/domain/dashboard';
import { normalizeTask, setTaskStatus, sortTasksBy } from '@/domain/tasks';
import { monthProgress } from '@/domain/habits';
import { zonedToUtc } from '@/domain/time';
import type { CalendarEvent, Habit, HabitLog, Task } from '@/domain/types';

const tz = 'America/Recife';
const now = zonedToUtc('2026-11-15', '10:00', tz); // domingo
const iso = now.toISOString();
let seq = 0;
const id = () => `x-${++seq}`;

const ev = (date: string, start: string, minutes = 60, p: Partial<CalendarEvent> = {}): CalendarEvent => {
  const s = zonedToUtc(date, start, tz);
  return {
    id: id(), title: 'Evento', description: null, startAt: s.toISOString(), endAt: new Date(s.getTime() + minutes * 60_000).toISOString(), allDay: false, timezone: tz, location: null, meetingUrl: null,
    category: 'work', color: null, reminderMinutes: null, recurrence: null, recurrenceExceptions: [], recurringEventId: null, originalStartAt: null, status: 'confirmed', source: 'northline',
    externalId: null, externalEtag: null, syncStatus: 'local', taskId: null, createdAt: iso, updatedAt: iso, ...p,
  };
};
const task = (p: Partial<Task>): Task => ({
  id: id(), title: 'T', description: null, dueDate: null, dueTime: null, priority: 'medium', category: 'personal', tags: [], listId: null, recurrence: null, reminderMinutes: null,
  completedAt: null, eventId: null, subtasks: [], status: 'pending', createdAt: iso, updatedAt: iso, ...p,
});
const habit = (p: Partial<Habit>): Habit => ({
  id: id(), name: 'H', description: null, icon: 'check', frequency: 'daily', weekdays: [0, 1, 2, 3, 4, 5, 6], dailyTarget: 1, weeklyTarget: null, time: null, reminderEnabled: false,
  startDate: '2026-11-01', archivedAt: null, monthlyTarget: null, createdAt: iso, updatedAt: iso, ...p,
});

describe('painel', () => {
  it('próxima atividade: compromisso em andamento vem antes', () => {
    const r = nextActivity([ev('2026-11-15', '09:30', 60, { title: 'Reunião' }), ev('2026-11-15', '14:00')], [], now, tz);
    expect(r).toMatchObject({ kind: 'event', inProgress: true });
  });

  it('próxima atividade: tarefa com horário quando vem antes do próximo compromisso', () => {
    const r = nextActivity([ev('2026-11-15', '16:00')], [task({ title: 'Ligar', dueDate: '2026-11-15', dueTime: '11:00' })], now, tz);
    expect(r?.kind).toBe('task');
  });

  it('sem nada com horário nos próximos 7 dias', () => {
    expect(nextActivity([ev('2026-12-01', '10:00')], [task({ dueDate: '2026-11-15' })], now, tz)).toBeNull();
  });

  it('prioridades: alta primeiro, atrasadas antes, ignora futuras e concluídas', () => {
    const list = [
      task({ title: 'futura', dueDate: '2026-11-20', priority: 'high' }),
      task({ title: 'media hoje', dueDate: '2026-11-15' }),
      task({ title: 'alta atrasada', dueDate: '2026-11-13', priority: 'high' }),
      task({ title: 'alta hoje', dueDate: '2026-11-15', priority: 'high' }),
      task({ title: 'feita', dueDate: '2026-11-15', priority: 'high', completedAt: iso, status: 'done' }),
    ];
    expect(priorityTasks(list, '2026-11-15', '10:00').map((t) => t.title)).toEqual(['alta atrasada', 'alta hoje', 'media hoje']);
  });

  it('hábitos pendentes e progresso combinado do dia', () => {
    const a = habit({ name: 'Ler' });
    const b = habit({ name: 'Água', dailyTarget: 2 });
    const off = habit({ name: 'Só segunda', weekdays: [1] });
    const logs: HabitLog[] = [{ id: 'l', habitId: a.id, date: '2026-11-15', count: 1, createdAt: iso, updatedAt: iso }, { id: 'm', habitId: b.id, date: '2026-11-15', count: 1, createdAt: iso, updatedAt: iso }];
    expect(pendingHabits([a, b, off], logs, '2026-11-15').map((h) => h.name)).toEqual(['Água']);
    const tasks = [task({ dueDate: '2026-11-15', completedAt: iso, status: 'done' }), task({ dueDate: '2026-11-15' })];
    expect(dayProgress(tasks, [a, b, off], logs, '2026-11-15', (t) => (t.completedAt ? '2026-11-15' : null))).toEqual({ done: 2, total: 4, value: 0.5 });
  });

  it('visão da semana conta compromissos e tarefas por dia', () => {
    const w = weekOverview([ev('2026-11-15', '14:00'), ev('2026-11-17', '09:00', 30, { recurrence: { freq: 'daily', interval: 1, count: 2 } })], [task({ dueDate: '2026-11-16' })], '2026-11-15', tz);
    expect(w.map((d) => d.events)).toEqual([1, 0, 1, 1, 0, 0, 0]);
    expect(w[1]).toMatchObject({ tasks: 1, tasksDone: 0 });
  });

  it('texto relativo do início', () => {
    expect(relativeStart(new Date(now.getTime() + 25 * 60_000), now, tz, '10:25')).toBe('em 25 min');
    expect(relativeStart(zonedToUtc('2026-11-16', '09:00', tz), now, tz, '09:00')).toBe('amanhã às 09:00');
  });
});


describe('tarefas: status e ordenação', () => {
  it('em andamento e normalização de registros antigos', () => {
    const t = task({ title: 'A' });
    const started = setTaskStatus(t, 'in_progress', iso);
    expect(started).toMatchObject({ status: 'in_progress', completedAt: null });
    expect(normalizeTask({ ...t, completedAt: iso, status: undefined as never }).status).toBe('done');
    expect(normalizeTask({ ...t, status: undefined as never }).status).toBe('pending');
  });

  it('ordena por prioridade, recentes e alfabética, com concluídas no fim', () => {
    const list = [
      task({ title: 'beta', priority: 'low', createdAt: '2026-11-01T00:00:00Z' }),
      task({ title: 'Alfa', priority: 'high', createdAt: '2026-11-03T00:00:00Z' }),
      task({ title: 'gama', priority: 'medium', createdAt: '2026-11-02T00:00:00Z', completedAt: iso, status: 'done' }),
      task({ title: 'delta', priority: 'medium', createdAt: '2026-11-04T00:00:00Z' }),
    ];
    expect(sortTasksBy(list, 'priority').map((t) => t.title)).toEqual(['Alfa', 'delta', 'beta', 'gama']);
    expect(sortTasksBy(list, 'recent').map((t) => t.title)).toEqual(['delta', 'Alfa', 'beta', 'gama']);
    expect(sortTasksBy(list, 'title').map((t) => t.title)).toEqual(['Alfa', 'beta', 'delta', 'gama']);
  });
});


describe('hábitos: meta mensal', () => {
  it('conta dias concluídos no mês até hoje', () => {
    const h = habit({ monthlyTarget: 20, dailyTarget: 2 });
    const log = (date: string, count: number): HabitLog => ({ id: date, habitId: h.id, date, count, createdAt: iso, updatedAt: iso });
    const logs = [log('2026-10-31', 2), log('2026-11-01', 2), log('2026-11-02', 1), log('2026-11-10', 2)];
    expect(monthProgress(h, logs, '2026-11-15')).toEqual({ done: 2, target: 20, progress: 0.1 });
    expect(monthProgress({ ...h, monthlyTarget: null }, logs, '2026-11-15').target).toBeNull();
  });
});
