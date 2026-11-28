import { useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { Button } from '@/components/ui/Button';
import { TextField } from '@/components/ui/Input';
import { toast } from '@/components/ui/Overlay';
import { Card } from '@/components/ui/primitives';
import { Header, Screen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { useSession } from '@/state/session';
import { space } from '@/theme/tokens';

/**
 * Recuperar senha em 2 passos: pede o e-mail e depois o código numérico que chega nele.
 * O código evita depender do link abrir o app (que falha em vários celulares e no computador).
 */
export default function ForgotPassword() {
  const request = useSession((s) => s.requestPasswordReset);
  const resetWithCode = useSession((s) => s.resetPasswordWithCode);
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  const sendCode = async () => {
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setError('Informe um e-mail válido.');
    setError(null);
    setLoading(true);
    const err = await request(email);
    setLoading(false);
    if (err) setError(err);
    else setSent(true);
  };

  const confirm = async () => {
    if (!/^\d{6,10}$/.test(code.trim())) return setError('Digite o código de números que chegou no e-mail.');
    if (password.length < 8) return setError('A nova senha precisa ter pelo menos 8 caracteres.');
    if (password !== confirmPassword) return setError('As senhas não conferem.');
    setError(null);
    setLoading(true);
    const err = await resetWithCode(email, code, password);
    setLoading(false);
    if (err) return setError(err);
    toast.success('Senha alterada. Você já está dentro.');
    router.replace('/');
  };

  return (
    <Screen header={<Header title="Recuperar senha" back />}>
      {!sent ? (
        <>
          <Text tone="muted">Enviaremos um código para o seu e-mail. Você digita aqui e cria uma senha nova.</Text>
          <TextField label="E-mail" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" autoComplete="email" error={error ?? undefined} />
          <Button label="Enviar código" onPress={sendCode} loading={loading} />
          <Button
            label="Já tenho um código"
            variant="ghost"
            onPress={() => {
              if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setError('Informe o e-mail da conta.');
              setError(null);
              setSent(true);
            }}
          />
        </>
      ) : (
        <>
          <Card>
            <Text>
              Se houver uma conta para {email.trim()}, chegou um e-mail com um código. Olhe também o spam. Use sempre o e-mail mais recente: um pedido novo cancela o código anterior.
            </Text>
          </Card>
          <View style={{ gap: space.md }}>
            <TextField label="Código do e-mail" value={code} onChangeText={(t) => setCode(t.replace(/\D/g, '').slice(0, 10))} keyboardType="number-pad" autoComplete="one-time-code" textContentType="oneTimeCode" placeholder="123456" />
            <TextField label="Nova senha" value={password} onChangeText={setPassword} secureTextEntry autoComplete="new-password" textContentType="newPassword" />
            <TextField label="Repita a nova senha" value={confirmPassword} onChangeText={setConfirmPassword} secureTextEntry autoComplete="new-password" textContentType="newPassword" />
            {!!error && (
              <Text variant="small" tone="negative">
                {error}
              </Text>
            )}
            <Button label="Trocar senha" onPress={confirm} loading={loading} />
            <Button label="Reenviar código" variant="ghost" onPress={sendCode} disabled={loading} />
          </View>
        </>
      )}
    </Screen>
  );
}
