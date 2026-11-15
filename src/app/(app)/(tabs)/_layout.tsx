import { Pressable, View } from 'react-native';
import { Tabs } from 'expo-router/js-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Grid2x2, Home, ListTodo, Plus, Repeat, type LucideIcon } from 'lucide-react-native';
import { useQuickAdd } from '@/components/QuickAdd';
import { Text } from '@/components/ui/Text';
import { useIsDesktop } from '@/hooks/useLayout';
import { colors, layout, radius, space } from '@/theme/tokens';

const ICONS: Record<string, { icon: LucideIcon; label: string }> = {
  index: { icon: Home, label: 'Início' },
  tasks: { icon: ListTodo, label: 'Tarefas' },
  habits: { icon: Repeat, label: 'Hábitos' },
  more: { icon: Grid2x2, label: 'Mais' },
};

export default function TabsLayout() {
  const setOpen = useQuickAdd((s) => s.setOpen);
  const insets = useSafeAreaInsets();
  // no desktop a navegação fica na barra lateral do layout (app)
  const isDesktop = useIsDesktop();

  return (
    <Tabs
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: colors.bg } }}
      tabBar={({ state, navigateToTab }) =>
        isDesktop ? null : (
          <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, alignItems: 'center', paddingBottom: Math.max(insets.bottom, space.sm), paddingTop: space.sm, backgroundColor: colors.bg, borderTopWidth: 1, borderTopColor: colors.border }}>
            <View style={{ flexDirection: 'row', width: '100%', maxWidth: layout.maxWidth, alignItems: 'center', paddingHorizontal: space.sm }}>
              {state.routes.map((route, index) => {
                if (route.name === 'add') {
                  return (
                    <View key={route.key} style={{ flex: 1, alignItems: 'center' }}>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="Adicionar"
                        onPress={() => setOpen(true)}
                        style={({ pressed }) => ({ width: 52, height: 52, borderRadius: radius.pill, backgroundColor: pressed ? colors.primaryPressed : colors.primary, alignItems: 'center', justifyContent: 'center', transform: [{ scale: pressed ? 0.94 : 1 }] })}
                      >
                        <Plus size={26} color={colors.onPrimary} strokeWidth={2.2} />
                      </Pressable>
                    </View>
                  );
                }
                const meta = ICONS[route.name];
                if (!meta) return null;
                const focused = state.index === index;
                const Icon = meta.icon;
                return (
                  <Pressable
                    key={route.key}
                    accessibilityRole="tab"
                    accessibilityState={{ selected: focused }}
                    accessibilityLabel={meta.label}
                    onPress={() => {
                      if (!focused) navigateToTab(route.key);
                    }}
                    style={{ flex: 1, alignItems: 'center', gap: 3, paddingVertical: 4 }}
                  >
                    <Icon size={22} color={focused ? colors.lavender : colors.textFaint} strokeWidth={focused ? 2 : 1.7} />
                    <Text variant="small" style={{ fontSize: 11, color: focused ? colors.text : colors.textFaint }}>
                      {meta.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        )
      }
    >
      <Tabs.Screen name="index" />
      <Tabs.Screen name="tasks" />
      <Tabs.Screen name="add" />
      <Tabs.Screen name="habits" />
      <Tabs.Screen name="more" />
    </Tabs>
  );
}
