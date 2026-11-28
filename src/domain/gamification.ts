// Metas pessoais, XP, níveis e conquistas. Funções puras, testadas em tests/gamification.test.ts.
// O XP é DERIVADO do que o usuário fez (tarefas, hábitos, treinos, bem-estar, metas): nada conta em dobro
// e o histórico anterior também vale. Só as conquistas desbloqueadas são gravadas (com a data).
import { addDaysKey, toDateKey } from './time';
import type { DateKey, HabitLog, PersonalGoal, Task, WellnessLog, WorkoutSession } from './types';

// ---------- metas pessoais ----------

export interface PersonalGoalProgress {
  total: number;
  remaining: number;
  /** 0–1 */
  progress: number;
  done: boolean;
  /** data em que a soma alcançou o alvo */
  doneOn: DateKey | null;
}

export function personalGoalProgress(g: PersonalGoal): PersonalGoalProgress {
  let total = 0;
  let doneOn: DateKey | null = null;
  for (const c of [...g.checkins].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))) {
    total += c.value;
    if (!doneOn && total >= g.targetValue) doneOn = c.date;
  }
  total = Math.round(total * 100) / 100;
  const done = total >= g.targetValue;
  return { total, remaining: Math.max(0, Math.round((g.targetValue - total) * 100) / 100), progress: Math.max(0, Math.min(1, total / g.targetValue)), done, doneOn: done ? doneOn : null };
}

// ---------- XP ----------

export const XP_RULES = { task: 10, habit: 5, workout: 20, water_goal: 5, sleep_goal: 5, goal_checkin: 5, goal_done: 50 } as const;
export type XpKind = keyof typeof XP_RULES;

export interface XpItem {
  kind: XpKind;
  refId: string;
  points: number;
  date: DateKey;
}

export interface GamificationInput {
  tasks: Task[];
  habitLogs: HabitLog[];
  sessions: WorkoutSession[];
  wellness: WellnessLog[];
  goals: PersonalGoal[];
  waterGoalMl: number;
  sleepGoalMinutes: number;
  tz: string;
}

export function xpItems(d: GamificationInput): XpItem[] {
  const out: XpItem[] = [];
  const push = (kind: XpKind, refId: string, date: DateKey) => out.push({ kind, refId, points: XP_RULES[kind], date });
  for (const t of d.tasks) if (t.completedAt) push('task', t.id, toDateKey(new Date(t.completedAt), d.tz));
  for (const l of d.habitLogs) if (l.count > 0) push('habit', l.id, l.date);
  for (const s of d.sessions) if (s.endedAt) push('workout', s.id, toDateKey(new Date(s.startedAt), d.tz));
  for (const w of d.wellness) {
    if (w.waterMl >= d.waterGoalMl) push('water_goal', w.id, w.date);
    if (w.sleepMinutes != null && w.sleepMinutes >= d.sleepGoalMinutes) push('sleep_goal', w.id, w.date);
  }
  for (const g of d.goals) {
    for (const c of g.checkins) push('goal_checkin', c.id, c.date);
    const p = personalGoalProgress(g);
    if (p.done && p.doneOn) push('goal_done', g.id, p.doneOn);
  }
  return out;
}

/** XP acumulado para chegar ao nível n: 0, 100, 300, 600, 1000, 1500... */
export const xpForLevel = (n: number) => 50 * (n - 1) * n;

export function levelFor(xp: number): { level: number; current: number; next: number; progress: number } {
  let level = 1;
  while (xpForLevel(level + 1) <= xp) level++;
  const current = xpForLevel(level);
  const next = xpForLevel(level + 1);
  return { level, current, next, progress: (xp - current) / (next - current) };
}

/** dias seguidos com alguma atividade, terminando hoje (ou ontem, se hoje ainda não teve nada) */
export function activityStreak(days: Set<DateKey>, today: DateKey): number {
  let day = days.has(today) ? today : addDaysKey(today, -1);
  let n = 0;
  while (days.has(day)) {
    n++;
    day = addDaysKey(day, -1);
  }
  return n;
}

// ---------- conquistas ----------

export interface AchievementDef {
  code: string;
  title: string;
  description: string;
}

export interface GamificationStats {
  tasks: number;
  habitLogs: number;
  workouts: number;
  waterDays: number;
  sleepNights: number;
  goalsDone: number;
  streak: number;
  level: number;
}

const DEFS: (AchievementDef & { test: (s: GamificationStats) => boolean })[] = [
  { code: 'first_task', title: 'Primeiro passo', description: 'Concluir 1 tarefa', test: (s) => s.tasks >= 1 },
  { code: 'tasks_25', title: 'Produtivo', description: 'Concluir 25 tarefas', test: (s) => s.tasks >= 25 },
  { code: 'tasks_100', title: 'Máquina de tarefas', description: 'Concluir 100 tarefas', test: (s) => s.tasks >= 100 },
  { code: 'habits_30', title: 'Constância', description: 'Registrar hábitos 30 vezes', test: (s) => s.habitLogs >= 30 },
  { code: 'first_workout', title: 'Primeiro treino', description: 'Registrar 1 treino', test: (s) => s.workouts >= 1 },
  { code: 'workouts_10', title: 'Ritmo de treino', description: 'Registrar 10 treinos', test: (s) => s.workouts >= 10 },
  { code: 'hydrated_7', title: 'Hidratado', description: 'Bater a meta de água em 7 dias', test: (s) => s.waterDays >= 7 },
  { code: 'sleep_7', title: 'Bem descansado', description: 'Bater a meta de sono em 7 noites', test: (s) => s.sleepNights >= 7 },
  { code: 'goal_done', title: 'Meta alcançada', description: 'Concluir 1 meta pessoal', test: (s) => s.goalsDone >= 1 },
  { code: 'streak_7', title: 'Uma semana sem parar', description: '7 dias seguidos com atividade', test: (s) => s.streak >= 7 },
  { code: 'streak_30', title: 'Mês de ouro', description: '30 dias seguidos com atividade', test: (s) => s.streak >= 30 },
  { code: 'level_5', title: 'Nível 5', description: 'Chegar ao nível 5', test: (s) => s.level >= 5 },
  { code: 'level_10', title: 'Nível 10', description: 'Chegar ao nível 10', test: (s) => s.level >= 10 },
];

export const ACHIEVEMENTS: AchievementDef[] = DEFS.map(({ code, title, description }) => ({ code, title, description }));

export interface GamificationSummary {
  xp: number;
  weekXp: number;
  level: ReturnType<typeof levelFor>;
  streak: number;
  stats: GamificationStats;
  /** conquistas cujo critério está cumprido agora */
  earned: string[];
}

export function summarizeGamification(d: GamificationInput, today: DateKey): GamificationSummary {
  const items = xpItems(d);
  const xp = items.reduce((a, i) => a + i.points, 0);
  const weekStart = addDaysKey(today, -6);
  const weekXp = items.filter((i) => i.date >= weekStart && i.date <= today).reduce((a, i) => a + i.points, 0);
  const streak = activityStreak(new Set(items.map((i) => i.date)), today);
  const count = (k: XpKind) => items.filter((i) => i.kind === k).length;
  const level = levelFor(xp);
  const stats: GamificationStats = { tasks: count('task'), habitLogs: count('habit'), workouts: count('workout'), waterDays: count('water_goal'), sleepNights: count('sleep_goal'), goalsDone: count('goal_done'), streak, level: level.level };
  return { xp, weekXp, level, streak, stats, earned: DEFS.filter((a) => a.test(stats)).map((a) => a.code) };
}
