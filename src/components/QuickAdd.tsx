import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { create } from 'zustand';
import { CalendarPlus, CheckSquare, Dumbbell, Repeat, Sparkles, Wallet, type LucideIcon } from 'lucide-react-native';
import { colors, radius, space } from '@/theme/tokens';
import { Sheet } from './ui/Overlay';
import { Text } from './ui/Text';

const QUICK: { icon: LucideIcon; label: string; href: string }[] = [
  { icon: CheckSquare, label: 'Tarefa', href: '/task/new' },
  { icon: CalendarPlus, label: 'Compromisso', href: '/event/new' },
  { icon: Repeat, label: 'Registrar hábito', href: '/habits' },
  { icon: Dumbbell, label: 'Registrar treino', href: '/workouts/session' },
  { icon: Wallet, label: 'Movimentação', href: '/finance/transaction' },
  { icon: Sparkles, label: 'Assistente', href: '/assistant' },
];

/** Estado da folha "Adicionar", aberta pelo botão central (celular) ou pela barra lateral (desktop). */
export const useQuickAdd = create<{ open: boolean; setOpen: (v: boolean) => void }>((set) => ({ open: false, setOpen: (open) => set({ open }) }));

export function QuickAddSheet() {
  const { open, setOpen } = useQuickAdd();
  return (
    <Sheet visible={open} onClose={() => setOpen(false)} title="Adicionar">
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
        {QUICK.map((q) => (
          <Pressable
            key={q.label}
            accessibilityRole="button"
            accessibilityLabel={q.label}
            onPress={() => {
              setOpen(false);
              router.push(q.href as never);
            }}
            style={({ pressed }) => ({ width: '31.5%', flexGrow: 1, minWidth: 100, aspectRatio: 1.25, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, backgroundColor: pressed ? colors.surface3 : colors.surface2, alignItems: 'center', justifyContent: 'center', gap: space.sm })}
          >
            <q.icon size={22} color={colors.accent} strokeWidth={1.7} />
            <Text variant="smallMedium" center>
              {q.label}
            </Text>
          </Pressable>
        ))}
      </View>
    </Sheet>
  );
}
