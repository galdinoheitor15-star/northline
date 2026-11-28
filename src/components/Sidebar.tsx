import { Pressable, ScrollView, View } from 'react-native';
import { router, usePathname } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Bell, CalendarDays, Dumbbell, Home, Inbox as InboxIcon, ListTodo, Newspaper, Plus, Repeat, Settings, Sparkles, Trophy, Wallet, type LucideIcon } from 'lucide-react-native';
import { useData } from '@/state/data';
import { useSession } from '@/state/session';
import { colors, radius, space } from '@/theme/tokens';
import { LogoMark } from './brand/Logo';
import { useQuickAdd } from './QuickAdd';
import { Text } from './ui/Text';

interface NavItem {
  icon: LucideIcon;
  label: string;
  href: string;
  /** prefixos de rota que também marcam o item como ativo */
  match: string[];
}

const MAIN: NavItem[] = [
  { icon: Home, label: 'Início', href: '/', match: [] },
  { icon: CalendarDays, label: 'Agenda', href: '/agenda', match: ['/agenda', '/event'] },
  { icon: ListTodo, label: 'Tarefas', href: '/tasks', match: ['/tasks', '/task'] },
  { icon: Repeat, label: 'Hábitos', href: '/habits', match: ['/habits', '/habit'] },
  { icon: Wallet, label: 'Finanças', href: '/finance', match: ['/finance'] },
  { icon: Dumbbell, label: 'Performance', href: '/workouts', match: ['/workouts', '/wellness'] },
  { icon: Trophy, label: 'Metas e conquistas', href: '/goals', match: ['/goals'] },
  { icon: Sparkles, label: 'Northline AI', href: '/assistant', match: ['/assistant'] },
  { icon: Newspaper, label: 'Briefing', href: '/briefing', match: ['/briefing'] },
  { icon: InboxIcon, label: 'Captura rápida', href: '/inbox', match: ['/inbox'] },
];

const FOOT: NavItem[] = [
  { icon: Bell, label: 'Lembretes', href: '/notifications', match: ['/notifications'] },
  { icon: Settings, label: 'Configurações', href: '/settings', match: ['/settings'] },
];

function isActive(item: NavItem, path: string) {
  if (item.href === '/') return path === '/';
  return item.match.some((m) => path === m || path.startsWith(`${m}/`) || path.startsWith(`${m}-`));
}

function Item({ item, path }: { item: NavItem; path: string }) {
  const active = isActive(item, path);
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={item.label}
      accessibilityState={{ selected: active }}
      onPress={() => router.navigate(item.href as never)}
      style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: space.md,
        height: 40,
        paddingHorizontal: space.md,
        borderRadius: radius.md,
        backgroundColor: active ? colors.surface3 : pressed || hovered ? colors.surface2 : 'transparent',
      })}
    >
      <item.icon size={18} color={active ? colors.lavender : colors.textMuted} strokeWidth={active ? 2 : 1.7} />
      <Text variant="smallMedium" style={{ color: active ? colors.text : colors.textMuted, fontSize: 14 }}>
        {item.label}
      </Text>
      {active && <View style={{ marginLeft: 'auto', width: 6, height: 6, borderRadius: 3, backgroundColor: colors.accent }} />}
    </Pressable>
  );
}

/** Navegação lateral do desktop: todas as áreas sempre visíveis, sem a barra inferior do celular. */
export function Sidebar() {
  const path = usePathname();
  const insets = useSafeAreaInsets();
  const name = useData((s) => s.profile.displayName);
  const email = useSession((s) => s.user?.email);
  const mode = useSession((s) => s.mode);
  const setOpen = useQuickAdd((s) => s.setOpen);
  return (
    <View accessibilityRole="navigation" style={{ width: 248, backgroundColor: colors.bg, borderRightWidth: 1, borderRightColor: colors.border, paddingTop: insets.top + space.lg, paddingBottom: space.lg }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: space.xl, marginBottom: space.xl }}>
        <LogoMark size={30} />
        <Text variant="smallMedium" style={{ letterSpacing: 3.5, fontSize: 13 }}>
          NORTHLINE
        </Text>
      </View>
      <View style={{ paddingHorizontal: space.md, marginBottom: space.lg }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Adicionar"
          onPress={() => setOpen(true)}
          style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.sm, height: 42, borderRadius: radius.md, backgroundColor: pressed ? colors.primaryPressed : colors.primary })}
        >
          <Plus size={18} color={colors.onPrimary} strokeWidth={2.2} />
          <Text variant="smallMedium" tone="onPrimary">
            Adicionar
          </Text>
        </Pressable>
      </View>
      <ScrollView contentContainerStyle={{ paddingHorizontal: space.md, gap: 2 }}>
        {MAIN.map((i) => (
          <Item key={i.href} item={i} path={path} />
        ))}
      </ScrollView>
      <View style={{ paddingHorizontal: space.md, gap: 2, borderTopWidth: 1, borderTopColor: colors.border, paddingTop: space.md }}>
        {FOOT.map((i) => (
          <Item key={i.href} item={i} path={path} />
        ))}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.md, paddingTop: space.md }}>
          <View style={{ width: 30, height: 30, borderRadius: radius.pill, backgroundColor: colors.surface3, borderWidth: 1, borderColor: colors.borderStrong, alignItems: 'center', justifyContent: 'center' }}>
            <Text variant="smallMedium" tone="accent">
              {(name || email || 'N').charAt(0).toUpperCase()}
            </Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text variant="smallMedium" numberOfLines={1}>
              {name || 'Sem nome'}
            </Text>
            <Text variant="small" tone="faint" numberOfLines={1} style={{ fontSize: 11 }}>
              {email ?? (mode === 'demo' ? 'Demonstração' : 'Modo local')}
            </Text>
          </View>
        </View>
      </View>
    </View>
  );
}
