import { useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { ArrowUpRight, CheckSquare, Inbox as InboxIcon, Mic, Square, Trash2 } from 'lucide-react-native';
import { Button, IconButton } from '@/components/ui/Button';
import { TextField } from '@/components/ui/Input';
import { Badge, Card, EmptyState, Row } from '@/components/ui/primitives';
import { confirm, toast } from '@/components/ui/Overlay';
import { Header, Screen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import type { InboxItem, Task } from '@/domain/types';
import { useNow } from '@/hooks/useNow';
import { newId, nowIso } from '@/lib/id';
import { useVoiceInput, voiceAvailability } from '@/services/voice';
import { useData } from '@/state/data';
import { space } from '@/theme/tokens';

/** Quick Capture: registre ideias, tarefas e compromissos de passagem (texto ou voz) e organize depois. */
export default function Inbox() {
  const { today } = useNow();
  const items = useData((s) => s.inbox);
  const [text, setText] = useState('');
  const open = [...items].filter((i) => !i.processedAt).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const done = items.filter((i) => i.processedAt).length;

  const capture = async (content: string, source: InboxItem['source']) => {
    const c = content.trim();
    if (!c) return;
    const ts = nowIso();
    if (await useData.getState().save('inbox', { id: newId(), content: c.slice(0, 2000), kind: 'idea', source, processedAt: null, convertedTo: null, convertedId: null, createdAt: ts, updatedAt: ts })) {
      setText('');
      toast.success('Guardado.');
    }
  };
  const voice = useVoiceInput((t) => void capture(t, 'voice'));

  const toTask = async (item: InboxItem) => {
    const ts = nowIso();
    const task: Task = { id: newId(), title: item.content.slice(0, 200), description: null, dueDate: today, dueTime: null, priority: 'medium', category: 'personal', tags: [], listId: null, recurrence: null, reminderMinutes: null, completedAt: null, eventId: null, subtasks: [], status: 'pending', createdAt: ts, updatedAt: ts };
    if (await useData.getState().save('tasks', task)) {
      await useData.getState().save('inbox', { ...item, processedAt: ts, convertedTo: 'task', convertedId: task.id, updatedAt: ts });
      toast.success('Virou tarefa para hoje.');
    }
  };
  const toAssistant = async (item: InboxItem) => {
    await useData.getState().save('inbox', { ...item, processedAt: nowIso(), updatedAt: nowIso() });
    router.push({ pathname: '/assistant', params: { q: item.content } } as never);
  };
  const remove = async (item: InboxItem) => {
    if (await confirm({ title: 'Apagar item?', message: item.content.slice(0, 120), destructive: true, confirmLabel: 'Apagar' })) await useData.getState().remove('inbox', item.id);
  };

  const recording = voice.state === 'recording' || voice.state === 'transcribing' || voice.state === 'requesting';

  return (
    <Screen header={<Header title="Captura rápida" subtitle={`${open.length} para organizar${done ? ` · ${done} organizados` : ''}`} back />}>
      <Card>
        <View style={{ gap: space.sm }}>
          <TextField value={text} onChangeText={setText} placeholder="Ideia, tarefa ou lembrete…" onSubmitEditing={() => void capture(text, 'text')} returnKeyType="done" maxLength={2000} />
          <Row>
            <Button label="Guardar" size="sm" onPress={() => void capture(text, 'text')} disabled={!text.trim()} style={{ flex: 1 }} />
            <Button
              label={voice.state === 'recording' ? `Parar (${voice.seconds}s)` : voice.state === 'transcribing' ? 'Transcrevendo…' : 'Falar'}
              icon={voice.state === 'recording' ? Square : Mic}
              size="sm"
              variant="secondary"
              disabled={!voiceAvailability().ok || voice.state === 'transcribing'}
              onPress={() => void (recording ? voice.stop() : voice.start())}
              style={{ flex: 1 }}
            />
          </Row>
          {!!voice.error && (
            <Text variant="small" tone="negative">
              {voice.error}
            </Text>
          )}
          {!voiceAvailability().ok && (
            <Text variant="small" tone="faint">
              {voiceAvailability().reason}
            </Text>
          )}
        </View>
      </Card>

      {open.length === 0 ? (
        <Card>
          <EmptyState icon={InboxIcon} title="Nada para organizar" description="Tudo o que você guardar aqui fica esperando até virar tarefa, compromisso ou pedido ao assistente." />
        </Card>
      ) : (
        open.map((i) => (
          <Card key={i.id}>
            <Row style={{ alignItems: 'flex-start' }}>
              <View style={{ flex: 1, gap: 4 }}>
                <Text>{i.content}</Text>
                <Row gap={space.sm}>
                  <Badge label={i.source === 'voice' ? 'Voz' : 'Texto'} tone="outline" />
                  <Text variant="small" tone="faint">
                    {new Date(i.createdAt).toLocaleDateString('pt-BR')}
                  </Text>
                </Row>
              </View>
              <IconButton icon={Trash2} label="Apagar" size={34} onPress={() => void remove(i)} />
            </Row>
            <Row style={{ marginTop: space.md }}>
              <Button label="Virar tarefa" icon={CheckSquare} size="sm" variant="secondary" onPress={() => void toTask(i)} style={{ flex: 1 }} />
              <Button label="Pedir ao assistente" icon={ArrowUpRight} size="sm" variant="ghost" onPress={() => void toAssistant(i)} style={{ flex: 1 }} />
            </Row>
          </Card>
        ))
      )}
    </Screen>
  );
}
