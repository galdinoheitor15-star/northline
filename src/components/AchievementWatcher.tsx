import { useEffect } from 'react';
import { ACHIEVEMENTS, summarizeGamification } from '@/domain/gamification';
import { useNow } from '@/hooks/useNow';
import { syncAchievements } from '@/state/actions';
import { useData } from '@/state/data';
import { toast } from './ui/Overlay';

/** Observa os dados e grava (uma vez) cada conquista cumprida, avisando o usuário. Não renderiza nada. */
export function AchievementWatcher() {
  const { today, tz } = useNow();
  const revision = useData((s) => s.revision);
  const ready = useData((s) => s.status === 'ready');

  useEffect(() => {
    if (!ready) return;
    const d = useData.getState();
    const { earned } = summarizeGamification({ tasks: d.tasks, habitLogs: d.habitLogs, sessions: d.sessions, wellness: d.wellness, goals: d.personalGoals, waterGoalMl: d.profile.waterGoalMl, sleepGoalMinutes: d.profile.sleepGoalMinutes, tz }, today);
    void syncAchievements(earned).then((fresh) => {
      if (fresh.length === 1) toast.success(`Conquista desbloqueada: ${ACHIEVEMENTS.find((a) => a.code === fresh[0])?.title ?? fresh[0]}`);
      else if (fresh.length > 1) toast.success(`${fresh.length} conquistas desbloqueadas. Veja em Metas e conquistas.`);
    });
  }, [ready, revision, today, tz]);

  return null;
}
