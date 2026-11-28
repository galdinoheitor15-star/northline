// Bem-estar: água e sono do dia. Funções puras (sem I/O), testadas em tests/wellness.test.ts.
import { addDaysKey } from './time';
import type { DateKey, WellnessLog } from './types';

export const WATER_MAX_ML = 20_000;
export const WATER_STEPS_ML = [250, 500] as const;
export const SLEEP_STEP_MIN = 15;

export function logFor(logs: WellnessLog[], date: DateKey): WellnessLog | undefined {
  return logs.find((l) => l.date === date);
}

const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

/** novo total de água após somar (ou tirar) ml; nunca negativo nem acima do limite do banco */
export function addWaterMl(current: number, deltaMl: number): number {
  return clamp(Math.round(current + deltaMl), 0, WATER_MAX_ML);
}

/** minutos de sono válidos (0–24 h), arredondados para 15 min; null limpa o registro */
export function normalizeSleep(minutes: number | null): number | null {
  if (minutes == null || !Number.isFinite(minutes)) return null;
  return clamp(Math.round(minutes / SLEEP_STEP_MIN) * SLEEP_STEP_MIN, 0, 1440);
}

export function formatLiters(ml: number): string {
  return `${(ml / 1000).toLocaleString('pt-BR', { minimumFractionDigits: ml % 1000 === 0 ? 0 : 1, maximumFractionDigits: 2 })} L`;
}

export function formatSleep(minutes: number | null): string {
  if (minutes == null) return '—';
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m ? `${h}h${String(m).padStart(2, '0')}` : `${h}h`;
}

export interface WellnessDay {
  date: DateKey;
  waterMl: number;
  sleepMinutes: number | null;
}

/** os últimos `days` dias terminando em `today` (mais antigo primeiro), com zeros onde não há registro */
export function lastDays(logs: WellnessLog[], today: DateKey, days = 7): WellnessDay[] {
  const out: WellnessDay[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const date = addDaysKey(today, -i);
    const l = logFor(logs, date);
    out.push({ date, waterMl: l?.waterMl ?? 0, sleepMinutes: l?.sleepMinutes ?? null });
  }
  return out;
}

export interface WellnessSummary {
  /** média de água só dos dias com algum registro de água */
  avgWaterMl: number | null;
  /** média de sono só das noites registradas */
  avgSleepMinutes: number | null;
  waterGoalDays: number;
  sleepGoalDays: number;
  daysWithWater: number;
  nightsLogged: number;
}

export function summarize(days: WellnessDay[], waterGoalMl: number, sleepGoalMinutes: number): WellnessSummary {
  const water = days.filter((d) => d.waterMl > 0);
  const sleep = days.filter((d) => d.sleepMinutes != null) as (WellnessDay & { sleepMinutes: number })[];
  const avg = (xs: number[]) => (xs.length ? Math.round(xs.reduce((a, b) => a + b, 0) / xs.length) : null);
  return {
    avgWaterMl: avg(water.map((d) => d.waterMl)),
    avgSleepMinutes: avg(sleep.map((d) => d.sleepMinutes)),
    waterGoalDays: days.filter((d) => d.waterMl >= waterGoalMl).length,
    sleepGoalDays: sleep.filter((d) => d.sleepMinutes >= sleepGoalMinutes).length,
    daysWithWater: water.length,
    nightsLogged: sleep.length,
  };
}
