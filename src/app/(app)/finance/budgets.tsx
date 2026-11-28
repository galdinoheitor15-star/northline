import { useState } from 'react';
import { View } from 'react-native';
import { PiggyBank, Plus } from 'lucide-react-native';
import { Button, IconButton } from '@/components/ui/Button';
import { TextField } from '@/components/ui/Input';
import { confirm, Sheet, toast } from '@/components/ui/Overlay';
import { Badge, Card, Chip, ChipRow, EmptyState, ProgressBar, Row } from '@/components/ui/primitives';
import { Header, Screen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { budgetStatus, EXPENSE_CATEGORIES, formatBRL, monthRange, parseMoneyToCents } from '@/domain/finance';
import { MONTHS_LONG, parseKey, startOfMonthKey } from '@/domain/time';
import type { Budget } from '@/domain/types';
import { useNow } from '@/hooks/useNow';
import { newId, nowIso } from '@/lib/id';
import { useData } from '@/state/data';
import { space } from '@/theme/tokens';

type Editing = { budget: Budget | null; category: string | null; amount: string; error?: string };

export default function Budgets() {
  const { today } = useNow();
  const budgets = useData((s) => s.budgets);
  const transactions = useData((s) => s.transactions);
  const month = startOfMonthKey(today);
  const { from, to } = monthRange(month);
  // o React Compiler memoriza estes cálculos
  const status = budgetStatus(budgets, transactions, from, to);
  const [editing, setEditing] = useState<Editing | null>(null);

  // categorias de despesa: as padrão mais as que já aparecem nas movimentações
  const categories = [...new Set([...EXPENSE_CATEGORIES, ...transactions.filter((t) => t.type === 'expense').map((t) => t.category)])];
  const taken = new Set(budgets.map((b) => b.category));

  const totalLimit = budgets.reduce((a, b) => a + b.monthlyLimitCents, 0);
  const totalSpent = status.reduce((a, s) => a + s.spentCents, 0);
  const { m } = parseKey(month);
  const startNew = () => setEditing({ budget: null, category: null, amount: '' });

  const save = async () => {
    if (!editing) return;
    const cents = parseMoneyToCents(editing.amount);
    if (!editing.category) return setEditing({ ...editing, error: 'Escolha uma categoria.' });
    if (!cents || cents <= 0) return setEditing({ ...editing, error: 'Informe um limite maior que zero.' });
    const ts = nowIso();
    const item: Budget = editing.budget ? { ...editing.budget, category: editing.category, monthlyLimitCents: cents, updatedAt: ts } : { id: newId(), category: editing.category, monthlyLimitCents: cents, createdAt: ts, updatedAt: ts };
    if (await useData.getState().save('budgets', item)) {
      setEditing(null);
      toast.success(`Orçamento de ${item.category}: ${formatBRL(cents)} por mês.`);
    }
  };

  return (
    <Screen header={<Header title="Orçamentos" subtitle={`${MONTHS_LONG[m - 1]} · limite por categoria`} back right={<IconButton icon={Plus} label="Novo orçamento" tone="filled" onPress={startNew} />} />}>
      {status.length === 0 ? (
        <EmptyState icon={PiggyBank} title="Nenhum orçamento ainda" description="Defina quanto quer gastar por mês em cada categoria. O Northline avisa quando passar de 80% e quando estourar." action="Criar orçamento" onAction={startNew} />
      ) : (
        <>
          <Card>
            <Text variant="caption" tone="muted">
              Total do mês
            </Text>
            <Text variant="title" style={{ fontVariant: ['tabular-nums'] }}>
              {formatBRL(totalSpent)} <Text tone="muted">de {formatBRL(totalLimit)}</Text>
            </Text>
            <View style={{ marginTop: space.sm }}>
              <ProgressBar value={totalLimit ? totalSpent / totalLimit : 0} tone={totalSpent > totalLimit ? 'negative' : 'accent'} />
            </View>
          </Card>
          {status.map((s) => (
            <Card key={s.budget.id} onPress={() => setEditing({ budget: s.budget, category: s.budget.category, amount: (s.budget.monthlyLimitCents / 100).toFixed(2).replace('.', ',') })} accessibilityLabel={`Orçamento de ${s.budget.category}`}>
              <Row style={{ justifyContent: 'space-between', alignItems: 'center' }}>
                <Text variant="bodyMedium">{s.budget.category}</Text>
                {s.state === 'over' ? <Badge label="Estourou" tone="negative" /> : s.state === 'warning' ? <Badge label="Perto do limite" tone="warning" /> : null}
              </Row>
              <Text variant="small" tone="muted" style={{ marginVertical: space.sm, fontVariant: ['tabular-nums'] }}>
                {formatBRL(s.spentCents)} de {formatBRL(s.budget.monthlyLimitCents)} · {s.remainingCents >= 0 ? `sobram ${formatBRL(s.remainingCents)}` : `passou ${formatBRL(-s.remainingCents)}`}
              </Text>
              <ProgressBar value={Math.min(1, s.ratio)} tone={s.state === 'over' ? 'negative' : s.state === 'ok' ? 'positive' : 'accent'} />
            </Card>
          ))}
        </>
      )}

      <Sheet visible={!!editing} onClose={() => setEditing(null)} title={editing?.budget ? 'Editar orçamento' : 'Novo orçamento'}>
        {editing && (
          <View style={{ gap: space.md }}>
            <Text variant="caption" tone="muted">
              Categoria
            </Text>
            <ChipRow>
              {categories
                .filter((c) => !taken.has(c) || c === editing.budget?.category)
                .map((c) => (
                  <Chip key={c} label={c} selected={editing.category === c} onPress={() => setEditing({ ...editing, category: c, error: undefined })} />
                ))}
            </ChipRow>
            <TextField label="Limite por mês (R$)" value={editing.amount} onChangeText={(amount) => setEditing({ ...editing, amount, error: undefined })} keyboardType="decimal-pad" placeholder="0,00" error={editing.error} />
            <Button label="Salvar" onPress={() => void save()} />
            {editing.budget && (
              <Button
                label="Excluir orçamento"
                variant="ghost"
                onPress={async () => {
                  const b = editing.budget!;
                  if (await confirm({ title: `Excluir o orçamento de ${b.category}?`, message: 'As movimentações não são apagadas.', destructive: true, confirmLabel: 'Excluir' })) {
                    if (await useData.getState().remove('budgets', b.id)) setEditing(null);
                  }
                }}
              />
            )}
          </View>
        )}
      </Sheet>
    </Screen>
  );
}
