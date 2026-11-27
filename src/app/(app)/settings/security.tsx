import { useEffect, useState } from 'react';
import { Modal } from 'react-native';
import { KeyRound, Lock, LockOpen } from 'lucide-react-native';
import { LockScreen } from '@/components/LockScreen';
import { Divider, Group, ListRow, ToggleRow } from '@/components/ui/primitives';
import { confirm, toast } from '@/components/ui/Overlay';
import { Header, Screen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { biometricAvailable, useAppLock } from '@/services/appLock';

export default function Security() {
  const { enabled, biometric, disable, setBiometric } = useAppLock();
  const [setupOpen, setSetupOpen] = useState(false);
  const [bioAvailable, setBioAvailable] = useState(false);
  useEffect(() => {
    void biometricAvailable().then(setBioAvailable);
  }, []);

  return (
    <Screen header={<Header title="Senha do app" back />}>
      <Group>
        <ListRow
          icon={enabled ? Lock : LockOpen}
          title={enabled ? 'Senha ativada' : 'Senha desativada'}
          subtitle={enabled ? 'Pedida ao abrir e ao voltar depois de 30 segundos.' : 'Qualquer pessoa com o aparelho desbloqueado abre o app.'}
          chevron={false}
        />
        <Divider inset={64} />
        <ListRow icon={KeyRound} title={enabled ? 'Trocar senha' : 'Criar senha'} onPress={() => setSetupOpen(true)} />
        {enabled && bioAvailable && (
          <>
            <Divider inset={64} />
            <ToggleRow title="Desbloquear com biometria" subtitle="Digital ou reconhecimento facial" value={biometric} onChange={(v) => void setBiometric(v)} />
          </>
        )}
        {enabled && (
          <>
            <Divider inset={64} />
            <ListRow
              icon={LockOpen}
              title="Desativar senha"
              danger
              chevron={false}
              onPress={async () => {
                if (await confirm({ title: 'Desativar a senha do app?', message: 'O Northline passará a abrir sem pedir senha.', destructive: true, confirmLabel: 'Desativar' })) {
                  await disable();
                  toast.show('Senha desativada.');
                }
              }}
            />
          </>
        )}
      </Group>
      <Text variant="small" tone="faint">
        A senha fica só neste aparelho e é guardada cifrada (apenas o hash). Se esquecer, toque em “Esqueci a senha” na tela de bloqueio e entre de novo com o e-mail e a senha da conta.
      </Text>
      <Modal visible={setupOpen} animationType="fade" onRequestClose={() => setSetupOpen(false)}>
        <LockScreen
          mode="setup"
          onSkip={() => setSetupOpen(false)}
          onDone={() => {
            setSetupOpen(false);
            toast.success('Senha do app salva.');
          }}
        />
      </Modal>
    </Screen>
  );
}
