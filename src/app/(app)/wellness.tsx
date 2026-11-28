import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { Droplets, Minus, Moon, Plus } from 'lucide-react-native';
import { Button, IconButton } from '@/components/ui/Button';
import { Card, Chip, ChipRow, ProgressRing, Row, SectionHeader, Stat } from '@/components/ui/primitives';
import { toast } from '@/components/ui/Overlay';
import { Header, Screen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { weekdayOfKey, WEEKDAYS_SHORT } from '@/domain/time';
import { formatLiters, formatSleep, lastDays, logFor, SLEEP_STEP_MIN, summarize, WATER_STEPS_ML } from '@/domain/wellness';
import { useNow } from '@/hooks/useNow';
import { addWater, setSleep } from '@/state/actions';
import { useData } from '@/state/data';
import { colors, radius, space } from '@/theme/tokens';

const WATER_GOALS = [1500, 2000, 2500, 3000, 3500];
const SLEEP_GOALS = [360, 420, 480, 540];
const QUALITY = ['Péssimo', 'Ruim', 'Ok', 'Bom', 'Ótimo'];

export default function Wellness() {
  const { today } = useNow();
  const logs = useData((s) => s.wellness);
  const profile = useData((s) => s.profile);
  const updateProfile = useData((s) => s.updateProfile);
  const todayLog = logFor(logs, today);
  const water = todayLog?.waterMl ?? 0;
  const week = useMemo(() => lastDays(logs, today, 7), [logs, today]);
  const sum = summarize(week, profile.waterGoalMl, profile.sleepGoalMinutes);
  const maxWater = Math.max(profile.waterGoalMl, ...week.map((d) => d.waterMl));

  // rascunho do sono: começa no registrado (ou na meta) e só grava ao tocar em Salvar
  const [sleepDraft, setSleepDraft] = useState<number | null>(null);
  const [qualityDraft, setQualityDraft] = useState<number | null>(null);
  const sleepValue = sleepDraft ?? todayLog?.sleepMinutes ?? profile.sleepGoalMinutes;
  const qualityValue = qualityDraft ?? todayLog?.sleepQuality ?? null;
  const sleepDirty = sleepDraft != null || qualityDraft != null;

  return (
    <Screen header={<Header title="Bem-estar" subtitle="Água e sono de hoje" back />}>
      <Card accessibilityLabel="Água de hoje">
        <SectionHeader title="Água" icon={Droplets} />
        <Row style={{ alignItems: 'center' }}>
          <ProgressRing value={water / profile.waterGoalMl} size={96} stroke={8}>
            <Text variant="bodyMedium">{formatLiters(water)}</Text>
          </ProgressRing>
          <View style={{ flex: 1, gap: space.sm }}>
            <Text variant="small" tone="muted">
              Meta: {formatLiters(profile.waterGoalMl)}
              {water >= profile.waterGoalMl ? ' · batida!' : ` · faltam ${formatLiters(profile.waterGoalMl - water)}`}
            </Text>
            <Row gap={space.sm}>
              {WATER_STEPS_ML.map((ml) => (
                <Button key={ml} label={`+${ml} ml`} icon={Plus} size="sm" variant={ml === 250 ? 'primary' : 'secondary'} onPress={() => void addWater(today, ml)} />
              ))}
              <IconButton icon={Minus} label="Tirar 250 ml" onPress={() => void addWater(today, -250)} />
            </Row>
          </View>
        </Row>
        <Text variant="caption" tone="muted" style={{ marginTop: space.lg }}>
          Meta diária
        </Text>
        <ChipRow>
          {WATER_GOALS.map((g) => (
            <Chip key={g} label={formatLiters(g)} selected={profile.waterGoalMl === g} onPress={() => void updateProfile({ waterGoalMl: g })} />
          ))}
        </ChipRow>
      </Card>

      <Card accessibilityLabel="Sono da última noite">
        <SectionHeader title="Sono da última noite" icon={Moon} />
        <Row style={{ alignItems: 'center', justifyContent: 'center' }} gap={space.xl}>
          <IconButton icon={Minus} label={`Menos ${SLEEP_STEP_MIN} minutos`} onPress={() => setSleepDraft(Math.max(0, sleepValue - SLEEP_STEP_MIN))} />
          <View style={{ alignItems: 'center', minWidth: 110 }}>
            <Text variant="title" accessibilityLiveRegion="polite">
              {formatSleep(sleepValue)}
            </Text>
            <Text variant="small" tone="muted">
              meta {formatSleep(profile.sleepGoalMinutes)}
            </Text>
          </View>
          <IconButton icon={Plus} label={`Mais ${SLEEP_STEP_MIN} minutos`} onPress={() => setSleepDraft(Math.min(1440, sleepValue + SLEEP_STEP_MIN))} />
        </Row>
        <Text variant="caption" tone="muted" style={{ marginTop: space.lg }}>
          Como foi a noite?
        </Text>
        <ChipRow>
          {QUALITY.map((q, i) => (
            <Chip key={q} label={q} selected={qualityValue === i + 1} onPress={() => setQualityDraft(i + 1)} />
          ))}
        </ChipRow>
        <Row style={{ marginTop: space.md }}>
          <Button
            label={todayLog?.sleepMinutes != null && !sleepDirty ? 'Sono registrado' : 'Salvar sono'}
            disabled={todayLog?.sleepMinutes != null && !sleepDirty}
            style={{ flex: 1 }}
            onPress={async () => {
              if (await setSleep(today, sleepValue, qualityValue)) {
                setSleepDraft(null);
                setQualityDraft(null);
                toast.success(`Sono registrado: ${formatSleep(sleepValue)}.`);
              }
            }}
          />
        </Row>
        <Text variant="caption" tone="muted" style={{ marginTop: space.lg }}>
          Meta de sono
        </Text>
        <ChipRow>
          {SLEEP_GOALS.map((g) => (
            <Chip key={g} label={formatSleep(g)} selected={profile.sleepGoalMinutes === g} onPress={() => void updateProfile({ sleepGoalMinutes: g })} />
          ))}
        </ChipRow>
      </Card>

      <Card accessibilityLabel="Últimos 7 dias">
        <SectionHeader title="Últimos 7 dias" />
        <Row>
          <Stat label="Água (média)" value={sum.avgWaterMl != null ? formatLiters(sum.avgWaterMl) : '—'} hint={`meta em ${sum.waterGoalDays} de 7 dias`} />
          <Stat label="Sono (média)" value={formatSleep(sum.avgSleepMinutes)} hint={sum.nightsLogged ? `meta em ${sum.sleepGoalDays} de ${sum.nightsLogged} noites` : 'nenhuma noite registrada'} />
        </Row>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', height: 96, marginTop: space.lg }} accessibilityLabel="Água por dia">
          {week.map((d) => {
            const h = Math.max(4, Math.round((d.waterMl / maxWater) * 72));
            const hit = d.waterMl >= profile.waterGoalMl;
            return (
              <View key={d.date} style={{ alignItems: 'center', gap: 6, flex: 1 }}>
                <View style={{ width: 18, height: h, borderRadius: radius.sm, backgroundColor: hit ? colors.positive : d.waterMl ? colors.accent : colors.surface3 }} />
                <Text variant="small" tone={d.date === today ? 'accent' : 'faint'} style={{ fontSize: 11 }}>
                  {WEEKDAYS_SHORT[weekdayOfKey(d.date)]}
                </Text>
              </View>
            );
          })}
        </View>
      </Card>
      <Text variant="small" tone="faint" center>
        Registros manuais. O Northline não lê dados de relógios ou apps de saúde.
      </Text>
    </Screen>
  );
}
