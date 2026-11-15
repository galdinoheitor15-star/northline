import { useWindowDimensions } from 'react-native';

/** A partir desta largura o app usa barra lateral e conteúdo mais largo (notebook e desktop). */
export const DESKTOP_MIN_WIDTH = 1024;

export function useIsDesktop(): boolean {
  const { width } = useWindowDimensions();
  return width >= DESKTOP_MIN_WIDTH;
}
