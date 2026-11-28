import { useState } from 'react';
import { View } from 'react-native';
import { Flame, Lock, Plus, Target, Trophy } from 'lucide-react-native';
import { Button, IconButton } from '@/components/ui/Button';
import { DateField, TextField } from '@/components/ui/Input';
import { confirm, Sheet, toast } from '@/components/ui/Overlay';
import { Badge, Card, Chip, ChipRow, EmptyState, ProgressBar, ProgressRing, Row, Segmented, Stat } from '@/components/ui/primitives';
import { Header, Screen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { ACHIEVEMENTS, personalGoalProgress, summarizeGamification } from '@/domain/gamification';
import { formatShortDate } from '@/domain/time';
import type { GoalArea, PersonalGoal } from '@/domain/types';
import { useNow } from '@/hooks/useNow';
import { newId, nowIso } from '@/lib/id';
import { addGoalCheckin, savePersonalGoal } from '@/state/actions';
import { useData } from '@/state/data';
import { colors, radius, space } from '@/theme/tokens';

const AREAS: { value: GoalArea; label: string }[] = [
  { value: 'performance', label: 'Performance' },
  { value: 'health', label: 'Saúde' },
  { value: 'study', label: 'Estudos' },
  { value: 'finance', label: 'Finanças' },
  { value: 'career', label: 'Carreira' },
  { value: 'personal', label: 'Pessoal' },
  { value: 'other', label: 'Outra' },
];
const areaLabel = (a: GoalArea) => AREAS.find((x) => x.value === a)?.label ?? 'Outra';
const parseNumber = (s: string) => {
  const n = Number(s.replace(/\./g, '').replace(',', '.').trim());
  return s.trim() && Number.isFinite(n) ? n : null;
};
const fmt = (n: number) => n.toLocaleString('pt-BR', { maximumFractionDigits: 2 });

type NewGoal = { title: string; area: GoalArea; target: string; unit: string; due: string | null; error?: string };
type Checkin = { goal: PersonalGoal; value: string; note: string; error?: string };

export default function Goals() {
  const { today, tz } = useNow();
  const d = useData();
  const [tab, setTab] = useState<'goals' | 'achievements'>('goals');
  const [creating, setCreating] = useState<NewGoal | null>(null);
  const [checkin, setCheckin] = useState<Checkin | null>(null);

  const summary = summarizeGamification({ tasks: d.tasks, habitLogs: d.habitLogs, sessions: d.sessions, wellness: d.wellness, goals: d.personalGoals, waterGoalMl: d.profile.waterGoalMl, sleepGoalMinutes: d.profile.sleepGoalMinutes, tz }, today);
  const unlocked = new Map(d.achievements.map((a) => [a.code, a.unlockedAt]));
  const active = d.personalGoals.filter((g) => !g.archivedAt).sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  const { level } = summary;

  const createGoal = async () => {
    if (!creating) return;
    const target = parseNumber(creating.target);
    if (!creating.title.trim()) return setCreating({ ...creating, error: 'Dê um nome para a meta.' });
    if (target == null || target <= 0) return setCreating({ ...creating, error: 'O alvo precisa ser um número maior que zero.' });
    if (creating.due && creating.due < today) return setCreating({ ...creating, error: 'O prazo não pode ser no passado.' });
    const ts = nowIso();
    const goal: PersonalGoal = { id: newId(), title: creating.title, area: creating.area, targetValue: target, unit: creating.unit, startDate: today, dueDate: creating.due, archivedAt: null, checkins: [], createdAt: ts, updatedAt: ts };
    if (await savePersonalGoal(goal)) {
      setCreating(null);
      toast.success('Meta criada.');
    }
  };

  const saveCheckin = async () => {
    if (!checkin) return;
    const value = parseNumber(checkin.value);
    if (value == null || value === 0) return setCheckin({ ...checkin, error: 'Informe quanto avançou (pode ser negativo para corrigir).' });
    const before = personalGoalProgress(checkin.goal).done;
    if (await addGoalCheckin(checkin.goal, today, value, checkin.note)) {
      const after = personalGoalProgress({ ...checkin.goal, checkins: [...checkin.goal.checkins, { id: 'x', date: today, value, note: null }] }).done;
      setCheckin(null);
      if (!before && after) toast.success(`Meta concluída: ${checkin.goal.title}! +50 XP`);
      else toast.success('Progresso registrado. +5 XP');
    }
  };

  return (
    <Screen header={<Header title="Metas e conquistas" back right={tab === 'goals' ? <IconButton icon={Plus} label="Nova meta" tone="filled" onPress={() => setCreating({ title: '', area: 'personal', target: '', unit: '', due: null })} /> : undefined} />}>
      <Card accessibilityLabel={`Nível ${level.level}, ${summary.xp} XP`}>
        <Row style={{ alignItems: 'center' }}>
          <ProgressRing value={level.progress} size={84} stroke={7}>
            <Text variant="caption" tone="muted">
              nível
            </Text>
            <Text variant="title">{level.level}</Text>
          </ProgressRing>
          <View style={{ flex: 1, gap: 4 }}>
            <Text variant="bodyMedium">{fmt(summary.xp)} XP</Text>
            <Text variant="small" tone="muted">
              Faltam {fmt(level.next - summary.xp)} XP para o nível {level.level + 1}
            </Text>
            <Row gap={space.lg} style={{ marginTop: space.sm }}>
              <Stat label="Sequência" value={`${summary.streak} dia${summary.streak === 1 ? '' : 's'}`} />
              <Stat label="Últimos 7 dias" value={`+${fmt(summary.weekXp)} XP`} />
            </Row>
          </View>
        </Row>
        <Text variant="small" tone="faint" style={{ marginTop: space.md }}>
          XP vem do que você faz: tarefa concluída 10, hábito 5, treino 20, meta de água ou sono 5, progresso em meta 5, meta concluída 50.
        </Text>
      </Card>

      <Segmented
        options={[
          { value: 'goals', label: 'Metas' },
          { value: 'achievements', label: `Conquistas ${unlocked.size}/${ACHIEVEMENTS.length}` },
        ]}
        value={tab}
        onChange={setTab}
      />

      {tab === 'goals' &&
        (active.length === 0 ? (
          <EmptyState icon={Target} title="Nenhuma meta pessoal" description="Ex.: ler 12 livros, correr 100 km, estudar 50 horas. Registre o avanço e acompanhe até chegar lá." action="Criar meta" onAction={() => setCreating({ title: '', area: 'personal', target: '', unit: '', due: null })} />
        ) : (
          active.map((g) => {
            const p = personalGoalProgress(g);
            return (
              <Card key={g.id} onPress={() => setCheckin({ goal: g, value: '', note: '' })} accessibilityLabel={`Meta ${g.title}`}>
                <Row style={{ justifyContent: 'space-between', alignItems: 'center' }}>
                  <Text variant="bodyMedium" style={{ flex: 1 }}>
                    {g.title}
                  </Text>
                  {p.done ? <Badge label="Concluída" tone="positive" /> : <Badge label={areaLabel(g.area)} />}
                </Row>
                <Text variant="small" tone="muted" style={{ marginVertical: space.sm, fontVariant: ['tabular-nums'] }}>
                  {fmt(p.total)} de {fmt(g.targetValue)} {g.unit}
                  {g.dueDate ? ` · até ${formatShortDate(g.dueDate)}` : ''}
                </Text>
                <ProgressBar value={p.progress} tone={p.done ? 'positive' : 'accent'} />
              </Card>
            );
          })
        ))}

      {tab === 'achievements' && (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.md }}>
          {ACHIEVEMENTS.map((a) => {
            const at = unlocked.get(a.code);
            return (
              <View key={a.code} accessibilityLabel={`${a.title}: ${at ? 'desbloqueada' : 'bloqueada'}. ${a.description}`} style={{ flexBasis: '47%', flexGrow: 1, padding: space.md, borderRadius: radius.lg, borderWidth: 1, borderColor: at ? colors.accentDim : colors.border, backgroundColor: at ? colors.surface2 : colors.surface, gap: 4, opacity: at ? 1 : 0.6 }}>
                {at ? <Trophy size={20} color={colors.accent} /> : <Lock size={18} color={colors.textFaint} />}
                <Text variant="bodyMedium">{a.title}</Text>
                <Text variant="small" tone="muted">
                  {a.description}
                </Text>
                {at && (
                  <Text variant="small" tone="accent">
                    {formatShortDate(at.slice(0, 10))}
                  </Text>
                )}
              </View>
            );
          })}
        </View>
      )}

      <Sheet visible={!!creating} onClose={() => setCreating(null)} title="Nova meta">
        {creating && (
          <View style={{ gap: space.md }}>
            <TextField label="Meta" value={creating.title} onChangeText={(title) => setCreating({ ...creating, title, error: undefined })} placeholder="Ex.: Ler 12 livros" maxLength={120} />
            <Text variant="caption" tone="muted">
              Área
            </Text>
            <ChipRow>
              {AREAS.map((a) => (
                <Chip key={a.value} label={a.label} selected={creating.area === a.value} onPress={() => setCreating({ ...creating, area: a.value })} />
              ))}
            </ChipRow>
            <Row>
              <View style={{ flex: 1 }}>
                <TextField label="Alvo" value={creating.target} onChangeText={(target) => setCreating({ ...creating, target, error: undefined })} keyboardType="decimal-pad" placeholder="12" />
              </View>
              <View style={{ flex: 1 }}>
                <TextField label="Unidade" value={creating.unit} onChangeText={(unit) => setCreating({ ...creating, unit })} placeholder="livros" maxLength={20} />
              </View>
            </Row>
            <DateField label="Prazo (opcional)" value={creating.due} onChange={(due) => setCreating({ ...creating, due, error: undefined })} today={today} allowEmpty />
            {!!creating.error && (
              <Text variant="small" tone="negative">
                {creating.error}
              </Text>
            )}
            <Button label="Criar meta" onPress={() => void createGoal()} />
          </View>
        )}
      </Sheet>

      <Sheet visible={!!checkin} onClose={() => setCheckin(null)} title={checkin ? checkin.goal.title : undefined}>
        {checkin && (
          <View style={{ gap: space.md }}>
            <Text variant="small" tone="muted">
              {fmt(personalGoalProgress(checkin.goal).total)} de {fmt(checkin.goal.targetValue)} {checkin.goal.unit} até agora
            </Text>
            <TextField label={`Quanto avançou hoje${checkin.goal.unit ? ` (${checkin.goal.unit})` : ''}`} value={checkin.value} onChangeText={(value) => setCheckin({ ...checkin, value, error: undefined })} keyboardType="decimal-pad" placeholder="1" autoFocus error={checkin.error} />
            <TextField label="Nota (opcional)" value={checkin.note} onChangeText={(note) => setCheckin({ ...checkin, note })} maxLength={300} />
            <Button label="Registrar progresso" icon={Flame} onPress={() => void saveCheckin()} />
            <Button
              label="Arquivar meta"
              variant="ghost"
              onPress={async () => {
                const g = checkin.goal;
                if (await confirm({ title: `Arquivar "${g.title}"?`, message: 'Ela sai da lista. O progresso e o XP continuam contando.', confirmLabel: 'Arquivar' })) {
                  if (await savePersonalGoal({ ...g, archivedAt: nowIso() })) setCheckin(null);
                }
              }}
            />
          </View>
        )}
      </Sheet>
    </Screen>
  );
}
