import { describe, expect, it } from 'vitest';
import type { WellnessLog } from '@/domain/types';
import { addWaterMl, formatLiters, formatSleep, lastDays, normalizeSleep, summarize, WATER_MAX_ML } from '@/domain/wellness';

const log = (date: string, waterMl: number, sleepMinutes: number | null = null): WellnessLog => ({
  id: date,
  date,
  waterMl,
  sleepMinutes,
  sleepQuality: null,
  createdAt: '2026-11-27T00:00:00Z',
  updatedAt: '2026-11-27T00:00:00Z',
});

describe('bem-estar', () => {
  it('soma e tira água sem passar dos limites', () => {
    expect(addWaterMl(0, 250)).toBe(250);
    expect(addWaterMl(200, -250)).toBe(0);
    expect(addWaterMl(WATER_MAX_ML - 100, 500)).toBe(WATER_MAX_ML);
  });

  it('normaliza o sono em passos de 15 min dentro de 0–24 h', () => {
    expect(normalizeSleep(452)).toBe(450);
    expect(normalizeSleep(-30)).toBe(0);
    expect(normalizeSleep(2000)).toBe(1440);
    expect(normalizeSleep(null)).toBeNull();
    expect(normalizeSleep(Number.NaN)).toBeNull();
  });

  it('formata litros e horas em pt-BR', () => {
    expect(formatLiters(2000)).toBe('2 L');
    expect(formatLiters(1750)).toBe('1,75 L');
    expect(formatSleep(450)).toBe('7h30');
    expect(formatSleep(480)).toBe('8h');
    expect(formatSleep(null)).toBe('—');
  });

  it('monta os últimos 7 dias com zeros onde não há registro', () => {
    const days = lastDays([log('2026-11-27', 1500, 420), log('2026-11-25', 2500)], '2026-11-27');
    expect(days.map((d) => d.date)).toEqual(['2026-11-21', '2026-11-22', '2026-11-23', '2026-11-24', '2026-11-25', '2026-11-26', '2026-11-27']);
    expect(days[6]).toEqual({ date: '2026-11-27', waterMl: 1500, sleepMinutes: 420 });
    expect(days[0].waterMl).toBe(0);
  });

  it('médias ignoram dias sem registro e contam metas batidas', () => {
    const days = lastDays([log('2026-11-27', 1500, 420), log('2026-11-25', 2500, 500), log('2026-11-24', 0, null)], '2026-11-27');
    const s = summarize(days, 2000, 480);
    expect(s.avgWaterMl).toBe(2000);
    expect(s.avgSleepMinutes).toBe(460);
    expect(s.waterGoalDays).toBe(1);
    expect(s.sleepGoalDays).toBe(1);
    expect(s.nightsLogged).toBe(2);
    expect(summarize(lastDays([], '2026-11-27'), 2000, 480).avgWaterMl).toBeNull();
  });
});
