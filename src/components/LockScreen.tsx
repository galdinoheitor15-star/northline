import { useEffect, useState } from 'react';
import { Platform, Pressable, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import Animated, { FadeIn, FadeInDown, ReduceMotion, useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Delete, Fingerprint } from 'lucide-react-native';
import { biometricAvailable, PIN_LENGTH, useAppLock } from '@/services/appLock';
import { colors, space } from '@/theme/tokens';
import { LogoMark } from './brand/Logo';
import { confirm } from './ui/Overlay';
import { ToggleRow } from './ui/primitives';
import { Text } from './ui/Text';

const tap = () => {
  if (Platform.OS !== 'web') void Haptics.selectionAsync().catch(() => {});
};

function Dot({ filled, error }: { filled: boolean; error: boolean }) {
  const scale = useSharedValue(1);
  useEffect(() => {
    // pulso curto quando o dígito entra
    if (filled) scale.set(withSequence(withTiming(1.35, { duration: 90 }), withSpring(1, { damping: 12, stiffness: 260, reduceMotion: ReduceMotion.System })));
  }, [filled, scale]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  return (
    <Animated.View
      style={[
        { width: 14, height: 14, borderRadius: 7, borderWidth: 1.5, borderColor: error ? colors.negative : filled ? colors.accent : colors.borderStrong, backgroundColor: error ? colors.negative : filled ? colors.accent : 'transparent' },
        style,
      ]}
    />
  );
}

function Key({ label, onPress, children, accessibilityLabel }: { label?: string; onPress?: () => void; children?: React.ReactNode; accessibilityLabel?: string }) {
  const scale = useSharedValue(1);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  if (!onPress) return <View style={{ width: 72, height: 72 }} />;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      onPressIn={() => scale.set(withTiming(0.9, { duration: 80 }))}
      onPressOut={() => scale.set(withSpring(1, { damping: 14, stiffness: 300, reduceMotion: ReduceMotion.System }))}
      onPress={() => {
        tap();
        onPress();
      }}
    >
      {({ pressed }) => (
        <Animated.View style={[{ width: 72, height: 72, borderRadius: 36, alignItems: 'center', justifyContent: 'center', backgroundColor: label ? (pressed ? colors.surface3 : colors.surface2) : 'transparent', borderWidth: label ? 1 : 0, borderColor: colors.border }, style]}>
          {label ? <Text style={{ fontSize: 26, lineHeight: 30, color: colors.text }}>{label}</Text> : children}
        </Animated.View>
      )}
    </Pressable>
  );
}

/**
 * Tela da senha do app. mode="unlock" pede a senha; mode="setup" cria (digitar e confirmar).
 */
export function LockScreen({ mode, onDone, onSkip, onForgot }: { mode: 'unlock' | 'setup'; onDone?: () => void; onSkip?: () => void; onForgot?: () => void }) {
  const insets = useSafeAreaInsets();
  const { verify, setPin, unlockWithBiometrics, biometric, lockedUntil } = useAppLock();
  const [pin, setPinText] = useState('');
  const [first, setFirst] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [bioAvailable, setBioAvailable] = useState(false);
  const [useBio, setUseBio] = useState(true);
  const [now, setNow] = useState(0);
  const shake = useSharedValue(0);
  const shakeStyle = useAnimatedStyle(() => ({ transform: [{ translateX: shake.value }] }));
  const blockedFor = Math.max(0, Math.ceil((lockedUntil - now) / 1000));

  useEffect(() => {
    void biometricAvailable().then(setBioAvailable);
  }, []);
  useEffect(() => {
    if (mode === 'unlock' && biometric) void unlockWithBiometrics().then((ok) => ok && onDone?.());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, biometric]);
  // relógio da contagem regressiva do bloqueio por tentativas
  useEffect(() => {
    if (!lockedUntil) return;
    const t = setInterval(() => {
      setNow(Date.now());
      if (Date.now() > lockedUntil) clearInterval(t);
    }, 250);
    return () => clearInterval(t);
  }, [lockedUntil]);

  const fail = (msg: string) => {
    setError(msg);
    if (Platform.OS !== 'web') void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
    shake.set(
      withSequence(
      withTiming(-12, { duration: 50 }),
      withTiming(12, { duration: 50 }),
      withTiming(-8, { duration: 50 }),
      withTiming(8, { duration: 50 }),
      withTiming(0, { duration: 50, reduceMotion: ReduceMotion.System }),
      ),
    );
    setTimeout(() => {
      setPinText('');
    }, 260);
  };

  const complete = async (value: string) => {
    if (mode === 'unlock') {
      const r = await verify(value);
      if (r === 'ok') return onDone?.();
      return fail(r === 'blocked' ? 'Muitas tentativas. Aguarde 30 segundos.' : 'Senha incorreta.');
    }
    if (!first) {
      setFirst(value);
      setPinText('');
      setError(null);
      return;
    }
    if (value !== first) {
      setFirst(null);
      return fail('As senhas não conferem. Crie de novo.');
    }
    await setPin(value, bioAvailable && useBio);
    onDone?.();
  };

  const press = (d: string) => {
    if (blockedFor || pin.length >= PIN_LENGTH) return;
    setError(null);
    const next = pin + d;
    setPinText(next);
    if (next.length === PIN_LENGTH) setTimeout(() => void complete(next), 120);
  };

  const title = mode === 'unlock' ? 'Digite sua senha' : first ? 'Confirme a senha' : 'Crie uma senha para o app';
  const subtitle = mode === 'unlock' ? 'Para proteger seus dados no Northline.' : first ? 'Digite os mesmos 6 números.' : 'Ela será pedida ao abrir o app e ao voltar depois de 30 segundos.';

  return (
    <Animated.View entering={FadeIn.duration(200)} style={{ flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center', paddingTop: insets.top + space.lg, paddingBottom: insets.bottom + space.lg }}>
      <Animated.View entering={FadeInDown.duration(320).springify().damping(18)} style={{ alignItems: 'center', gap: space.md, width: '100%', maxWidth: 360, paddingHorizontal: space.xl }}>
        <LogoMark size={56} />
        <Text variant="title" center accessibilityRole="header">
          {title}
        </Text>
        <Text variant="small" tone="muted" center>
          {subtitle}
        </Text>
        <Animated.View style={[{ flexDirection: 'row', gap: 14, marginVertical: space.lg }, shakeStyle]} accessibilityLabel={`${pin.length} de ${PIN_LENGTH} dígitos`}>
          {Array.from({ length: PIN_LENGTH }, (_, i) => (
            <Dot key={i} filled={i < pin.length} error={!!error && pin.length === PIN_LENGTH} />
          ))}
        </Animated.View>
        <Text variant="small" tone={error || blockedFor ? 'negative' : 'muted'} center accessibilityLiveRegion="polite" style={{ minHeight: 18 }}>
          {blockedFor ? `Aguarde ${blockedFor}s para tentar de novo.` : error ?? ' '}
        </Text>

        <View style={{ gap: 14, marginTop: space.sm }}>
          {[['1', '2', '3'], ['4', '5', '6'], ['7', '8', '9']].map((row) => (
            <View key={row[0]} style={{ flexDirection: 'row', gap: 22 }}>
              {row.map((d) => (
                <Key key={d} label={d} onPress={() => press(d)} />
              ))}
            </View>
          ))}
          <View style={{ flexDirection: 'row', gap: 22 }}>
            {mode === 'unlock' && biometric ? (
              <Key accessibilityLabel="Usar biometria" onPress={() => void unlockWithBiometrics().then((ok) => ok && onDone?.())}>
                <Fingerprint size={26} color={colors.accent} />
              </Key>
            ) : (
              <Key />
            )}
            <Key label="0" onPress={() => press('0')} />
            <Key accessibilityLabel="Apagar" onPress={pin ? () => setPinText(pin.slice(0, -1)) : undefined}>
              <Delete size={24} color={colors.textMuted} />
            </Key>
          </View>
        </View>

        {mode === 'setup' && bioAvailable && (
          <View style={{ width: '100%', marginTop: space.md }}>
            <ToggleRow title="Desbloquear com biometria" subtitle="Digital ou reconhecimento facial" value={useBio} onChange={setUseBio} />
          </View>
        )}
        {mode === 'setup' && onSkip && (
          <Pressable accessibilityRole="button" onPress={onSkip} hitSlop={10} style={{ marginTop: space.md }}>
            <Text variant="smallMedium" tone="muted">
              Agora não
            </Text>
          </Pressable>
        )}
        {mode === 'unlock' && onForgot && (
          <Pressable
            accessibilityRole="button"
            hitSlop={10}
            style={{ marginTop: space.md }}
            onPress={async () => {
              if (await confirm({ title: 'Esqueceu a senha?', message: 'Você sairá da conta e precisará entrar de novo com e-mail e senha. Depois, crie uma nova senha do app.', confirmLabel: 'Sair e redefinir' })) onForgot();
            }}
          >
            <Text variant="smallMedium" tone="accent">
              Esqueci a senha
            </Text>
          </Pressable>
        )}
      </Animated.View>
    </Animated.View>
  );
}

