import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { CalendarClock, ListTodo, Repeat, Sparkles, TrendingUp } from 'lucide-react-native';
import { Button } from '@/components/ui/Button';
import { Card, Row, SectionHeader, Segmented, Stat } from '@/components/ui/primitives';
import { toast } from '@/components/ui/Overlay';
import { Header, Screen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { formatBRL } from '@/domain/finance';
import { dailyBriefing, weekBounds, weeklyReport } from '@/domain/reports';
import { capitalize, formatLongDate, formatShortDate } from '@/domain/time';
import { useNow } from '@/hooks/useNow';
import { aiAvailable, writeReport } from '@/services/assistant';
import { useData } from '@/state/data';
import { colors, space } from '@/theme/tokens';

/** Daily Briefing e Weekly Intelligence: números dos seus dados; texto da IA opcional (guardado no servidor). */
export default function Briefing() {
  const { now, tz, today } = useNow();
  const d = useData();
  const [tab, setTab] = useState<'day' | 'week'>('day');
  const [aiText, setAiText] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const day = useMemo(() => dailyBriefing(d, now, tz), [d, now, tz]);
  const { from, to } = weekBounds(today, d.profile.weekStartsOn);
  const week = useMemo(() => weeklyReport(d, from, to, today, tz), [d, from, to, today, tz]);
  const key = tab === 'day' ? `d:${today}` : `w:${from}`;

  const askAi = async () => {
    setLoading(true);
    try {
      const text = await writeReport(tab === 'day' ? 'briefing' : 'weekly', tab === 'day' ? day : week, tab === 'day' ? today : from);
      setAiText((s) => ({ ...s, [key]: text }));
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Screen header={<Header title="Briefing" subtitle={tab === 'day' ? capitalize(formatLongDate(today)) : `Semana ${formatShortDate(from)} a ${formatShortDate(to)}`} back />}>
      <Segmented options={[{ value: 'day', label: 'Hoje' }, { value: 'week', label: 'Semana' }]} value={tab} onChange={setTab} />

      <Card style={{ backgroundColor: colors.surface3, borderColor: colors.borderStrong }}>
        <SectionHeader title={tab === 'day' ? 'Resumo do dia' : 'Resumo da semana'} icon={Sparkles} />
        {aiText[key] ? (
          <Text>{aiText[key]}</Text>
        ) : (
          <View style={{ gap: 6 }}>
            {(tab === 'day' ? day.lines : week.recommendations).map((l) => (
              <Text key={l}>{l}</Text>
            ))}
          </View>
        )}
        {aiAvailable() && !aiText[key] && <Button label="Escrever com a IA" icon={Sparkles} size="sm" variant="secondary" loading={loading} onPress={askAi} style={{ marginTop: space.md, alignSelf: 'flex-start' }} />}
        {!aiAvailable() && (
          <Text variant="small" tone="faint" style={{ marginTop: space.sm }}>
            Resumo automático a partir dos seus dados. O texto com IA fica disponível com a conta conectada.
          </Text>
        )}
      </Card>

      {tab === 'day' ? (
        <>
          <Card>
            <SectionHeader title="Compromissos" icon={CalendarClock} action="Agenda" onAction={() => router.push('/agenda')} />
            {day.agenda.length ? day.agenda.map((a) => <Text key={a.title + a.start}>{`${a.start}–${a.end}  ${a.title}`}</Text>) : <Text tone="muted">Nenhum compromisso hoje.</Text>}
            {day.freeTime && (
              <Text variant="small" tone="accent" style={{ marginTop: space.sm }}>
                Primeiro bloco livre: {day.freeTime.start}–{day.freeTime.end}
              </Text>
            )}
          </Card>
          <Card>
            <SectionHeader title="Prioridades" icon={ListTodo} action="Tarefas" onAction={() => router.push('/tasks')} />
            {day.priorities.length ? day.priorities.map((p) => <Text key={p.id} tone={p.overdue ? 'negative' : 'default'}>{`• ${p.title}${p.overdue ? ' (atrasada)' : ''}`}</Text>) : <Text tone="muted">Nada pendente para hoje.</Text>}
          </Card>
          <Card>
            <SectionHeader title="Hábitos pendentes" icon={Repeat} />
            {day.habits.length ? <Text>{day.habits.map((h) => h.name).join(' · ')}</Text> : <Text tone="muted">Todos os hábitos de hoje feitos.</Text>}
          </Card>
        </>
      ) : (
        <Card>
          <SectionHeader title="Números da semana" icon={TrendingUp} />
          <Row style={{ flexWrap: 'wrap', rowGap: space.md }}>
            <Stat label="Tarefas concluídas" value={String(week.tasksDone)} hint={`${week.tasksDue} com prazo`} />
            <Stat label="Atrasadas" value={String(week.tasksOverdue)} tone={week.tasksOverdue ? 'negative' : 'default'} />
          </Row>
          <Row style={{ marginTop: space.md }}>
            <Stat label="Hábitos" value={week.habitScheduled ? `${Math.round(week.habitRate * 100)}%` : '—'} hint={week.bestHabit ? `Destaque: ${week.bestHabit}` : undefined} />
            <Stat label="Treinos" value={String(week.workouts)} />
          </Row>
          <Row style={{ marginTop: space.md }}>
            <Stat label="Gastos" value={formatBRL(week.expenseCents)} hint={week.topExpense ? `Maior: ${week.topExpense.category}` : undefined} />
            <Stat label="Compromissos" value={String(week.events)} />
          </Row>
        </Card>
      )}
      <Button label='Pedir "organize minha semana"' variant="ghost" onPress={() => router.push({ pathname: '/assistant', params: { q: 'Organize minha semana' } } as never)} />
    </Screen>
  );
}
