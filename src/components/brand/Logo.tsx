import { Image, View } from 'react-native';
import { colors, font } from '@/theme/tokens';
import { Text } from '@/components/ui/Text';

// Logo oficial do Northline (a mesma da página de pré-venda): o "N" de três faixas sobre fundo azul-noite.
// A imagem já tem os cantos arredondados; `framed` fica por compatibilidade com quem a usa.
const MARK = require('../../../assets/brand/logo-mark.png');

export function LogoMark({ size = 32 }: { size?: number; framed?: boolean }) {
  return <Image source={MARK} accessibilityLabel="Northline" style={{ width: size, height: size }} resizeMode="contain" />;
}

export function Wordmark({ size = 15 }: { size?: number }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <LogoMark size={size * 1.9} />
      <Text style={{ fontFamily: font.semibold, fontSize: size, letterSpacing: size * 0.28, color: colors.text }}>NORTHLINE</Text>
    </View>
  );
}
