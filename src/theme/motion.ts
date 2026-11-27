// Curvas e durações de animação do app. Tudo respeita "reduzir movimento" do sistema.
import { Easing, FadeIn, FadeInDown, FadeOut, ReduceMotion } from 'react-native-reanimated';

/** ease-out forte: entradas, saídas e mudanças de estado */
export const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1);

export const timing = {
  press: { duration: 110, easing: EASE_OUT, reduceMotion: ReduceMotion.System },
  state: { duration: 180, easing: EASE_OUT, reduceMotion: ReduceMotion.System },
  progress: { duration: 520, easing: EASE_OUT, reduceMotion: ReduceMotion.System },
} as const;

/** mola sem quique para soltar o toque */
export const springSettle = { duration: 260, dampingRatio: 1, reduceMotion: ReduceMotion.System } as const;
/** mola com leve quique para confirmações (marcar tarefa) */
export const springPop = { duration: 320, dampingRatio: 0.55, reduceMotion: ReduceMotion.System } as const;

/** entrada escalonada dos blocos de uma tela (só na montagem) */
export const appear = (index: number) =>
  FadeInDown.duration(280)
    .delay(Math.min(index, 8) * 45)
    .easing(EASE_OUT)
    .withInitialValues({ opacity: 0, transform: [{ translateY: 10 }] })
    .reduceMotion(ReduceMotion.System);

/** aviso (toast) descendo do topo */
export const toastIn = FadeInDown.duration(240).easing(EASE_OUT).withInitialValues({ opacity: 0, transform: [{ translateY: -14 }] }).reduceMotion(ReduceMotion.System);
export const toastOut = FadeOut.duration(160).reduceMotion(ReduceMotion.System);

export const fadeIn = FadeIn.duration(160).easing(EASE_OUT).reduceMotion(ReduceMotion.System);
