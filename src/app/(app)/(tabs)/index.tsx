import { useMemo, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { Bell, CalendarClock, CalendarDays, CalendarPlus, Check, Dumbbell, Flame, ListTodo, Newspaper, Plus, Repeat, Settings, Wallet } from 'lucide-react-native';
import { AssistantCard } from '@/components/AssistantCard';
import { LogoMark } from '@/components/brand/Logo';
import { HabitIcon } from '@/components/HabitIcon';
import { EventRow, occurrenceHref, TaskRow } from '@/components/rows';
import { IconButton } from '@/components/ui/Button';
import { Appear, Badge, Card, EmptyState, ProgressBar, ProgressRing, Row, SectionHeader, Stat } from '@/components/ui/primitives';
import { Screen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { categoryLabel } from '@/domain/events';
import { dayProgress, nextActivity, pendingHabits, priorityTasks, relativeStart, weekOverview } from '@/domain/dashboard';
import { formatBRL, goalProgress, monthRange, periodTotals, totalBalance } from '@/domain/finance';
import { computeStreak, logsByDate } from '@/domain/habits';
import { expandEvents } from '@/domain/recurrence';
import { capitalize, endOfDayUtc, formatLongDate, greeting, parseKey, relativeDayLabel, startOfDayUtc, toDateKey, toTimeOfDay, WEEKDAYS_SHORT, weekdayOfKey } from '@/domain/time';
import { lastSession, nextScheduledWorkout } from '@/domain/workouts';
import { dailyBriefing } from '@/domain/reports';
import { useIsDesktop } from '@/hooks/useLayout';
import { useNow } from '@/hooks/useNow';
import { checkHabit } from '@/state/actions';
import { useData } from '@/state/data';
import { useSession } from '@/state/session';
import { colors, radius, space } from '@/theme/tokens';

export default function Dashboard() {
  const { now, tz, today, time } = useNow();
  const d = useData();
  const mode = useSession((s) => s.mode);
  const isDesktop = useIsDesktop();
  const firstName = d.profile.displayName.split(' ')[0];

  const next = useMemo(() => nextActivity(d.events, d.tasks, now, tz), [d.events, d.tasks, now, tz]);
  const progress = useMemo(() => dayProgress(d.tasks, d.habits, d.habitLogs, today, (t) => (t.completedAt ? toDateKey(new Date(t.completedAt), tz) : null)), [d.tasks, d.habits, d.habitLogs, today, tz]);
  const priorities = useMemo(() => priorityTasks(d.tasks, today, time), [d.tasks, today, time]);
  const habitsLeft = useMemo(() => pendingHabits(d.habits, d.habitLogs, today), [d.habits, d.habitLogs, today]);
  const week = useMemo(() => weekOverview(d.events, d.tasks, today, tz), [d.events, d.tasks, today, tz]);
  const todayEvents = useMemo(() => expandEvents(d.events, startOfDayUtc(today, tz), endOfDayUtc(today, tz)), [d.events, today, tz]);
  const nextWorkout = useMemo(() => nextScheduledWorkout(d.routines, d.sessions, now, tz), [d.routines, d.sessions, now, tz]);
  const last = useMemo(() => lastSession(d.sessions), [d.sessions]);
  const month = monthRange(today);
  const totals = useMemo(() => periodTotals(d.transactions, month.from, month.to), [d.transactions, month.from, month.to]);
  const balance = useMemo(() => totalBalance(d.accounts, d.transactions, today), [d.accounts, d.transactions, today]);
  const goal = d.goals.find((g) => !g.archivedAt);
  const hasFinance = d.accounts.length > 0 || d.transactions.length > 0;

  const header = (
    <Row style={{ minHeight: 60, paddingTop: space.xs }}>
      {!isDesktop && <LogoMark size={30} />}
      <View style={{ flex: 1 }}>
        <Text variant={isDesktop ? 'title' : 'heading'}>
          {greeting(now, tz)}
          {firstName ? `, ${firstName}` : ''}
        </Text>
        <Text variant="small" tone="muted">
          {capitalize(formatLongDate(today))} ·{' '}
          <Text variant="small" tone="accent" accessibilityLabel={`Agora são ${time}`}>
            {time}
          </Text>
        </Text>
      </View>
      <IconButton icon={Bell} label="Lembretes" onPress={() => router.push('/notifications')} />
      {!isDesktop && (
        <Pressable accessibilityRole="button" accessibilityLabel="Perfil e configurações" onPress={() => router.push('/settings')} style={{ width: 34, height: 34, borderRadius: radius.pill, backgroundColor: colors.surface3, borderWidth: 1, borderColor: colors.borderStrong, alignItems: 'center', justifyContent: 'center' }}>
          {firstName ? (
            <Text variant="smallMedium" tone="accent">
              {firstName[0].toUpperCase()}
            </Text>
          ) : (
            <Settings size={16} color={colors.accent} />
          )}
        </Pressable>
      )}
    </Row>
  );

  const nextCard = (
    <Card
      onPress={next ? () => router.push((next.kind === 'event' ? occurrenceHref(next.occurrence) : `/task/${next.task.id}`) as never) : undefined}
      accessibilityLabel="Próxima atividade"
      style={{ borderColor: colors.borderStrong, backgroundColor: colors.surface3 }}
    >
      <SectionHeader title="Próxima atividade" icon={CalendarClock} />
      {!next ? (
        <View style={{ gap: space.sm }}>
          <Text tone="muted">Nada com horário nos próximos 7 dias.</Text>
          <Pressable accessibilityRole="button" onPress={() => router.push('/event/new')} style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
            <Plus size={16} color={colors.accent} />
            <Text variant="smallMedium" tone="accent">
              Criar compromisso
            </Text>
          </Pressable>
        </View>
      ) : (
        <View style={{ gap: 4 }}>
          <Row gap={space.sm}>
            <Badge label={next.kind === 'event' && next.inProgress ? 'Acontecendo agora' : relativeStart(next.start, now, tz, toTimeOfDay(next.start, tz))} tone={next.kind === 'event' && next.inProgress ? 'positive' : 'outline'} />
            <Text variant="small" tone="muted">
              {next.kind === 'event' ? categoryLabel(next.occurrence.event.category) : 'Tarefa'}
            </Text>
          </Row>
          <Text variant="title" numberOfLines={2}>
            {next.kind === 'event' ? next.occurrence.event.title : next.task.title}
          </Text>
          <Text tone="muted">
            {relativeDayLabel(toDateKey(next.start, tz), today)} ·{' '}
            {next.kind === 'event' ? `${toTimeOfDay(next.occurrence.start, tz)}–${toTimeOfDay(next.occurrence.end, tz)}` : toTimeOfDay(next.start, tz)}
            {next.kind === 'event' && next.occurrence.event.location ? ` · ${next.occurrence.event.location}` : ''}
          </Text>
        </View>
      )}
    </Card>
  );

  const briefing = dailyBriefing(d, now, tz);
  const briefingCard = (
    <Card onPress={() => router.push('/briefing')} accessibilityLabel="Briefing do dia">
      <SectionHeader title="Briefing do dia" icon={Newspaper} action="Abrir" onAction={() => router.push('/briefing')} />
      <Text variant="small" tone="muted" numberOfLines={3}>
        {briefing.lines.slice(0, 2).join(' ')}
      </Text>
    </Card>
  );

  const progressCard = (
    <Card accessibilityLabel="Progresso do dia">
      <SectionHeader title="Progresso do dia" />
      <Row gap={space.lg}>
        <ProgressRing value={progress.value} size={72} stroke={6}>
          <Text variant="bodyMedium">{Math.round(progress.value * 100)}%</Text>
        </ProgressRing>
        <View style={{ flex: 1, gap: 2 }}>
          <Text variant="heading">
            {progress.done} de {progress.total}
          </Text>
          <Text variant="small" tone="muted">
            {progress.total === 0 ? 'Nada programado para hoje.' : progress.done === progress.total ? 'Tudo feito por hoje.' : 'tarefas e hábitos de hoje concluídos'}
          </Text>
        </View>
      </Row>
    </Card>
  );

  const prioritiesCard = (
    <Card>
      <SectionHeader title="Tarefas prioritárias" icon={ListTodo} action="Ver tarefas" onAction={() => router.push('/tasks')} />
      {priorities.length === 0 ? (
        <Text variant="small" tone="muted">
          Nenhuma tarefa pendente para hoje.
        </Text>
      ) : (
        priorities.map((t) => <TaskRow key={t.id} task={t} today={today} nowTime={time} />)
      )}
    </Card>
  );

  const habitsCard = (
    <Card>
      <SectionHeader title="Hábitos pendentes" icon={Repeat} action="Ver hábitos" onAction={() => router.push('/habits')} />
      {d.habits.length === 0 ? (
        <Text variant="small" tone="muted">
          Nenhum hábito ainda. Crie o primeiro em Hábitos.
        </Text>
      ) : habitsLeft.length === 0 ? (
        <Row gap={space.sm}>
          <Check size={16} color={colors.positive} />
          <Text variant="small">Todos os hábitos de hoje concluídos.</Text>
        </Row>
      ) : (
        habitsLeft.map((h) => {
          const count = logsByDate(d.habitLogs, h.id).get(today) ?? 0;
          const streak = computeStreak(h, d.habitLogs, today, d.profile.weekStartsOn).current;
          return (
            <Row key={h.id} style={{ paddingVertical: 6 }}>
              <View style={{ width: 32, height: 32, borderRadius: radius.sm, backgroundColor: colors.surface3, alignItems: 'center', justifyContent: 'center' }}>
                <HabitIcon name={h.icon} size={16} />
              </View>
              <View style={{ flex: 1 }}>
                <Text variant="bodyMedium" numberOfLines={1}>
                  {h.name}
                </Text>
                <Row gap={4}>
                  <Flame size={11} color={streak ? colors.accent : colors.textFaint} />
                  <Text variant="small" tone="faint">
                    {streak} dias{h.dailyTarget > 1 ? ` · ${count}/${h.dailyTarget}` : ''}
                  </Text>
                </Row>
              </View>
              <Pressable accessibilityRole="button" accessibilityLabel={`Marcar ${h.name}`} onPress={() => void checkHabit(h, today)} style={({ pressed }) => ({ width: 36, height: 36, borderRadius: radius.pill, borderWidth: 1.5, borderColor: colors.borderStrong, backgroundColor: pressed ? colors.surface3 : 'transparent', alignItems: 'center', justifyContent: 'center' })}>
                <Check size={16} color={colors.textMuted} />
              </Pressable>
            </Row>
          );
        })
      )}
    </Card>
  );

  const agendaCard = (
    <Card>
      <SectionHeader title="Agenda de hoje" icon={CalendarDays} action="Ver agenda" onAction={() => router.push('/agenda')} />
      {todayEvents.length === 0 ? (
        <EmptyState icon={CalendarPlus} title="Nenhum compromisso hoje" description="Crie um evento ou peça ao assistente." action="Criar compromisso" onAction={() => router.push('/event/new')} />
      ) : (
        <View>
          {todayEvents.map((o) => (
            <EventRow key={o.key} o={o} now={now} tz={tz} />
          ))}
          <Pressable accessibilityRole="button" onPress={() => router.push(`/event/new?date=${today}`)} style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingTop: space.md }}>
            <Plus size={16} color={colors.textMuted} />
            <Text variant="smallMedium" tone="muted">
              Adicionar compromisso
            </Text>
          </Pressable>
        </View>
      )}
    </Card>
  );

  const maxLoad = Math.max(1, ...week.map((w) => w.events + w.tasks));
  const weekCard = (
    <Card>
      <SectionHeader title="Sua semana" action="Agenda" onAction={() => router.push('/agenda')} />
      <View style={{ flexDirection: 'row', gap: 6 }}>
        {week.map((w) => {
          const isToday = w.date === today;
          const load = w.events + w.tasks;
          return (
            <Pressable
              key={w.date}
              accessibilityRole="button"
              accessibilityLabel={`${relativeDayLabel(w.date, today)}: ${w.events} compromissos, ${w.tasks} tarefas`}
              onPress={() => router.push('/agenda')}
              style={({ pressed }) => ({ flex: 1, alignItems: 'center', gap: 6, paddingVertical: space.sm, borderRadius: radius.md, backgroundColor: isToday ? colors.surface3 : pressed ? colors.surface2 : 'transparent', borderWidth: isToday ? 1 : 0, borderColor: colors.borderStrong })}
            >
              <Text variant="small" tone={isToday ? 'accent' : 'faint'} style={{ fontSize: 11 }}>
                {WEEKDAYS_SHORT[weekdayOfKey(w.date)]}
              </Text>
              <Text variant="bodyMedium" tone={isToday ? 'default' : 'muted'}>
                {parseKey(w.date).d}
              </Text>
              <View style={{ height: 32, width: 6, borderRadius: 3, backgroundColor: colors.surface2, justifyContent: 'flex-end', overflow: 'hidden' }}>
                <View style={{ height: `${(load / maxLoad) * 100}%`, backgroundColor: isToday ? colors.accent : colors.accentDim, borderRadius: 3 }} />
              </View>
              <Text variant="small" tone="faint" style={{ fontSize: 11 }}>
                {load || '–'}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </Card>
  );

  const workoutCard = (
    <Card onPress={() => router.push('/workouts')} accessibilityLabel="Performance">
      <SectionHeader title="Performance" icon={Dumbbell} />
      <View style={{ gap: space.md }}>
        <View>
          <Text variant="small" tone="muted">
            Próximo treino
          </Text>
          <Text variant="bodyMedium" numberOfLines={1}>
            {nextWorkout ? nextWorkout.routine.name : 'Nada programado'}
          </Text>
          {nextWorkout && (
            <Text variant="small" tone="muted">
              {relativeDayLabel(nextWorkout.date, today)}
              {nextWorkout.time ? ` · ${nextWorkout.time}` : ''}
            </Text>
          )}
        </View>
        <View>
          <Text variant="small" tone="muted">
            Último treino
          </Text>
          <Text variant="bodyMedium" numberOfLines={1}>
            {last ? `${last.name} · ${relativeDayLabel(toDateKey(new Date(last.startedAt), tz), today)}` : 'Nenhum registro'}
          </Text>
        </View>
        <Pressable accessibilityRole="button" onPress={() => router.push(nextWorkout ? `/workouts/session?routineId=${nextWorkout.routine.id}` : '/workouts/session')} style={{ height: 38, borderRadius: radius.md, backgroundColor: colors.surface3, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.borderStrong }}>
          <Text variant="smallMedium">Registrar treino</Text>
        </Pressable>
      </View>
    </Card>
  );

  const financeCard = (
    <Card onPress={() => router.push('/finance')} accessibilityLabel="Finanças">
      <SectionHeader title="Finanças" icon={Wallet} />
      {!hasFinance ? (
        <Text variant="small" tone="muted">
          Sem lançamentos ainda. Toque para registrar o primeiro.
        </Text>
      ) : (
        <View style={{ gap: space.md }}>
          <View>
            <Text variant="small" tone="muted">
              Saldo calculado
            </Text>
            <Text variant="number" tone={balance < 0 ? 'negative' : 'default'}>
              {formatBRL(balance)}
            </Text>
          </View>
          <Row>
            <Stat label="Receitas do mês" value={formatBRL(totals.income)} tone="positive" />
            <Stat label="Despesas do mês" value={formatBRL(totals.expense)} tone={totals.expense > totals.income ? 'negative' : 'default'} />
          </Row>
          {goal && (
            <View style={{ gap: 6 }}>
              <Row style={{ justifyContent: 'space-between' }}>
                <Text variant="small" tone="muted" numberOfLines={1} style={{ flex: 1 }}>
                  Meta: {goal.name}
                </Text>
                <Text variant="small" tone="muted">
                  {Math.round(goalProgress(goal).progress * 100)}%
                </Text>
              </Row>
              <ProgressBar value={goalProgress(goal).progress} tone="positive" />
            </View>
          )}
        </View>
      )}
    </Card>
  );

  const demoNote =
    mode === 'demo' ? (
      <Text variant="small" tone="faint" center>
        Valores de demonstração. Saia do modo demonstração em Configurações › Dados.
      </Text>
    ) : null;

  if (isDesktop) {
    return (
      <Screen header={header}>
        <Columns
          left={[nextCard, briefingCard, <AssistantCard key="assistant" />, agendaCard, prioritiesCard].map((card, i) =>
            card ? (
              <Appear key={i} index={i}>
                {card}
              </Appear>
            ) : null,
          )}
          right={[progressCard, habitsCard, weekCard, financeCard, workoutCard].map((card, i) =>
            card ? (
              <Appear key={i} index={i + 1}>
                {card}
              </Appear>
            ) : null,
          )}
        />
        {demoNote}
      </Screen>
    );
  }

  return (
    <Screen tabBarSpace header={header}>
      {[nextCard, briefingCard, <AssistantCard key="assistant" />, progressCard, prioritiesCard, habitsCard, agendaCard, weekCard, financeCard, workoutCard].map((card, i) =>
        card ? (
          <Appear key={i} index={i}>
            {card}
          </Appear>
        ) : null,
      )}
      {demoNote}
    </Screen>
  );
}

function Columns({ left, right }: { left: ReactNode; right: ReactNode }) {
  return (
    <View style={{ flexDirection: 'row', gap: space.lg, alignItems: 'flex-start' }}>
      <View style={{ flex: 1.55, gap: space.lg }}>{left}</View>
      <View style={{ flex: 1, gap: space.lg }}>{right}</View>
    </View>
  );
}
