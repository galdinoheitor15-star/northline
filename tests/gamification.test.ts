import { describe, expect, it } from 'vitest';
import { activityStreak, levelFor, personalGoalProgress, summarizeGamification, xpForLevel } from '@/domain/gamification';
import type { HabitLog, PersonalGoal, Task, WellnessLog, WorkoutSession } from '@/domain/types';

const ts = '2026-11-01T00:00:00Z';
const tz = 'America/Recife';

const goal = (target: number, values: [string, number][]): PersonalGoal => ({
  id: 'g1',
  title: 'Ler livros',
  area: 'study',
  targetValue: target,
  unit: 'livros',
  startDate: '2026-11-01',
  dueDate: null,
  archivedAt: null,
  checkins: values.map(([date, value], i) => ({ id: `c${i}`, date, value, note: null })),
  createdAt: ts,
  updatedAt: ts,
});

describe('metas pessoais', () => {
  it('soma os registros e marca a data em que bateu o alvo', () => {
    const p = personalGoalProgress(goal(3, [['2026-11-03', 2], ['2026-11-01', 1], ['2026-11-05', 1]]));
    expect(p).toMatchObject({ total: 4, remaining: 0, progress: 1, done: true, doneOn: '2026-11-03' });
  });

  it('registros negativos corrigem o total', () => {
    const p = personalGoalProgress(goal(10, [['2026-11-01', 4], ['2026-11-02', -1]]));
    expect(p).toMatchObject({ total: 3, remaining: 7, done: false, doneOn: null });
  });
});

describe('níveis e sequência', () => {
  it('limiares crescentes de nível', () => {
    expect([1, 2, 3, 4, 5].map(xpForLevel)).toEqual([0, 100, 300, 600, 1000]);
    expect(levelFor(0)).toMatchObject({ level: 1, next: 100, progress: 0 });
    expect(levelFor(450)).toMatchObject({ level: 3, current: 300, next: 600, progress: 0.5 });
  });

  it('sequência conta até hoje, ou até ontem se hoje ainda está vazio', () => {
    expect(activityStreak(new Set(['2026-11-25', '2026-11-26', '2026-11-27']), '2026-11-27')).toBe(3);
    expect(activityStreak(new Set(['2026-11-25', '2026-11-26']), '2026-11-27')).toBe(2);
    expect(activityStreak(new Set(['2026-11-24']), '2026-11-27')).toBe(0);
  });
});

describe('XP e conquistas', () => {
  const task = (id: string, completedAt: string | null) => ({ id, completedAt }) as Task;
  const habitLog = (id: string, date: string): HabitLog => ({ id, habitId: 'h', date, count: 1, createdAt: ts, updatedAt: ts });
  const session = (id: string, endedAt: string | null) => ({ id, startedAt: '2026-11-27T12:00:00Z', endedAt }) as WorkoutSession;
  const wellness = (date: string, waterMl: number, sleepMinutes: number | null): WellnessLog => ({ id: date, date, waterMl, sleepMinutes, sleepQuality: null, createdAt: ts, updatedAt: ts });

  const s = summarizeGamification(
    {
      tasks: [task('t1', '2026-11-27T13:00:00Z'), task('t2', null)],
      habitLogs: [habitLog('l1', '2026-11-26')],
      sessions: [session('s1', '2026-11-27T13:00:00Z'), session('s2', null)],
      wellness: [wellness('2026-11-27', 2000, 480), wellness('2026-11-26', 500, 300)],
      goals: [goal(1, [['2026-11-27', 1]])],
      waterGoalMl: 2000,
      sleepGoalMinutes: 480,
      tz,
    },
    '2026-11-27',
  );

  it('soma XP só do que foi feito (tarefa, hábito, treino terminado, metas de água/sono, meta)', () => {
    // 10 + 5 + 20 + 5 + 5 + 5 (registro) + 50 (meta concluída)
    expect(s.xp).toBe(100);
    expect(s.level.level).toBe(2);
    expect(s.streak).toBe(2);
  });

  it('libera as conquistas cumpridas', () => {
    expect(s.earned).toEqual(expect.arrayContaining(['first_task', 'first_workout', 'goal_done']));
    expect(s.earned).not.toContain('tasks_25');
  });
});
