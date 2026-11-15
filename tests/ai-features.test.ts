import { describe, expect, it } from 'vitest';
import { planWeek } from '@/domain/planner';
import { dailyBriefing, weeklyReport, weekBounds } from '@/domain/reports';
import { zonedToUtc } from '@/domain/time';
import type { CalendarEvent, Habit, Task } from '@/domain/types';

const tz = 'America/Recife';
const now = zonedToUtc('2026-11-16', '09:00', tz); // segunda
const iso = now.toISOString();
let n = 0;
const id = () => `i-${++n}`;
const task = (p: Partial<Task>): Task => ({
  id: id(), title: 'T', description: null, dueDate: null, dueTime: null, priority: 'medium', category: 'personal', tags: [], listId: null, recurrence: null, reminderMinutes: null,
  completedAt: null, eventId: null, subtasks: [], status: 'pending', createdAt: iso, updatedAt: iso, ...p,
});
const ev = (date: string, start: string, end: string, title = 'Ocupado'): CalendarEvent => ({
  id: id(), title, description: null, startAt: zonedToUtc(date, start, tz).toISOString(), endAt: zonedToUtc(date, end, tz).toISOString(), allDay: false, timezone: tz, location: null,
  meetingUrl: null, category: 'work', color: null, reminderMinutes: null, recurrence: null, recurrenceExceptions: [], recurringEventId: null, originalStartAt: null, status: 'confirmed',
  source: 'northline', externalId: null, externalEtag: null, syncStatus: 'local', taskId: null, createdAt: iso, updatedAt: iso,
});

describe('Smart Planning', () => {
  it('encaixa tarefas por atraso e prioridade nos horários livres, sem conflitar com a agenda', () => {
    const busy = ev('2026-11-16', '09:00', '12:30');
    const tasks = [
      task({ title: 'baixa', priority: 'low' }),
      task({ title: 'atrasada', dueDate: '2026-11-14' }),
      task({ title: 'alta', priority: 'high', dueDate: '2026-11-18' }),
      task({ title: 'feita', completedAt: iso, status: 'done' }),
      task({ title: 'com horário', dueDate: '2026-11-16', dueTime: '15:00' }),
    ];
    const { blocks } = planWeek({ events: [busy], tasks, now, tz });
    expect(blocks.map((b) => b.title)).toEqual(['atrasada', 'alta', 'baixa']);
    expect(blocks[0]).toMatchObject({ date: '2026-11-16', startTime: '12:30', reason: 'Atrasada' });
    expect(blocks[1]).toMatchObject({ startTime: '13:30', durationMinutes: 90 });
  });

  it('respeita o limite por dia e o prazo da tarefa', () => {
    const tasks = Array.from({ length: 4 }, (_, i) => task({ title: `t${i}`, dueDate: '2026-11-16' }));
    const { blocks, unplanned } = planWeek({ events: [], tasks, now, tz, maxPerDay: 3 });
    expect(blocks).toHaveLength(3);
    expect(unplanned.map((t) => t.title)).toEqual(['t3']);
  });
});

describe('Daily Briefing e Weekly Intelligence', () => {
  const habit: Habit = { id: 'h', name: 'Ler', description: null, icon: 'book', frequency: 'daily', weekdays: [0, 1, 2, 3, 4, 5, 6], dailyTarget: 1, weeklyTarget: null, time: null, reminderEnabled: false, startDate: '2026-11-01', archivedAt: null, monthlyTarget: null, createdAt: iso, updatedAt: iso };

  it('briefing do dia com agenda, prioridades, atrasos, hábitos e primeiro bloco livre', () => {
    const b = dailyBriefing({ events: [ev('2026-11-16', '10:00', '11:00', 'Reunião')], tasks: [task({ title: 'Relatório', dueDate: '2026-11-15', priority: 'high' })], habits: [habit], habitLogs: [], transactions: [], sessions: [] }, now, tz);
    expect(b.agenda).toEqual([{ title: 'Reunião', start: '10:00', end: '11:00' }]);
    expect(b.priorities[0]).toMatchObject({ title: 'Relatório', overdue: true });
    expect(b.overdueCount).toBe(1);
    expect(b.habits.map((h) => h.name)).toEqual(['Ler']);
    expect(b.freeTime).toEqual({ start: '09:00', end: '10:00' });
    expect(b.lines[0]).toContain('1 compromisso');
  });

  it('relatório semanal só conta dias até hoje e gera recomendações', () => {
    const { from, to } = weekBounds('2026-11-18', 1);
    expect([from, to]).toEqual(['2026-11-16', '2026-11-22']);
    const logs = [{ id: 'l', habitId: 'h', date: '2026-11-16', count: 1, createdAt: iso, updatedAt: iso }];
    const tasks = [task({ dueDate: '2026-11-16', completedAt: zonedToUtc('2026-11-16', '18:00', tz).toISOString(), status: 'done' }), ...Array.from({ length: 3 }, () => task({ dueDate: '2026-11-10' }))];
    const r = weeklyReport({ events: [], tasks, habits: [habit], habitLogs: logs, transactions: [], sessions: [] }, from, to, '2026-11-18', tz);
    expect(r).toMatchObject({ tasksDone: 1, tasksOverdue: 3, habitDone: 1, habitScheduled: 3 });
    expect(r.recommendations[0]).toContain('3 tarefas atrasadas');
  });
});
