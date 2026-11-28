import { useEffect } from 'react';
import { Stack } from 'expo-router';
import { ActivityIndicator, AppState, View } from 'react-native';
import { AchievementWatcher } from '@/components/AchievementWatcher';
import { LockScreen } from '@/components/LockScreen';
import { toast } from '@/components/ui/Overlay';
import { RELOCK_AFTER_MS, useAppLock } from '@/services/appLock';
import { QuickAddSheet } from '@/components/QuickAdd';
import { Sidebar } from '@/components/Sidebar';
import { Button } from '@/components/ui/Button';
import { useIsDesktop } from '@/hooks/useLayout';
import { Text } from '@/components/ui/Text';
import { useData } from '@/state/data';
import { useIntegrations } from '@/state/integrations';
import { useSession } from '@/state/session';
import { colors, space } from '@/theme/tokens';

export default function AppLayout() {
  const status = useData((s) => s.status);
  const error = useData((s) => s.error);
  const mode = useSession((s) => s.mode);
  const isDesktop = useIsDesktop();

  const userId = useSession((s) => s.user?.id);
  const lock = useAppLock();

  useEffect(() => {
    if (mode === 'supabase') void useIntegrations.getState().refresh().catch(() => {});
  }, [mode]);

  // senha do app: só existe para quem tem conta criada (modo supabase); pede para criar logo após o login.
  // no modo local (sem conta) e na demonstração não há senha.
  useEffect(() => {
    if (userId && mode === 'supabase') void useAppLock.getState().load(userId, true);
    else useAppLock.getState().reset();
  }, [userId, mode]);

  // bloqueia de novo quando o app volta depois de 30 s em segundo plano
  useEffect(() => {
    let leftAt = 0;
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'background' || s === 'inactive') leftAt = leftAt || Date.now();
      else if (s === 'active') {
        if (leftAt && Date.now() - leftAt > RELOCK_AFTER_MS) useAppLock.getState().lock();
        leftAt = 0;
      }
    });
    return () => sub.remove();
  }, []);

  if (status === 'ready' && lock.promptSetup) {
    return <LockScreen mode="setup" onDone={() => toast.success('Senha do app criada.')} onSkip={() => lock.dismissSetup()} />;
  }
  if (status === 'ready' && lock.locked) {
    return (
      <LockScreen
        mode="unlock"
        onForgot={async () => {
          await useAppLock.getState().disable();
          await useSession.getState().signOut();
        }}
      />
    );
  }

  if (status === 'error') {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center', padding: space.xl, gap: space.md }}>
        <Text variant="heading">Não foi possível carregar seus dados</Text>
        <Text tone="muted" center>
          {error}
        </Text>
        <Button label="Tentar novamente" onPress={() => useData.getState().repo && useData.getState().hydrate(useData.getState().repo!)} />
        <Button label="Sair" variant="ghost" onPress={() => useSession.getState().signOut()} />
      </View>
    );
  }
  if (status !== 'ready') {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator color={colors.accent} />
      </View>
    );
  }
  const stack = <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg }, animation: isDesktop ? 'fade' : 'slide_from_right' }} />;
  return (
    <>
      {isDesktop ? (
        <View style={{ flex: 1, flexDirection: 'row', backgroundColor: colors.bg }}>
          <Sidebar />
          <View style={{ flex: 1 }}>{stack}</View>
        </View>
      ) : (
        stack
      )}
      <QuickAddSheet />
      <AchievementWatcher />
    </>
  );
}
