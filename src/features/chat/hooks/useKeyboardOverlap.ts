import { useCallback, useEffect, useRef } from "react";
import {
  Animated,
  Keyboard,
  Platform,
  type KeyboardEvent,
  type LayoutChangeEvent,
} from "react-native";

/** Montee courte, comme les autres chats ; la fermeture est immediate. */
const OPEN_MS = 140;

/**
 * Hauteur de la page que le clavier recouvre, a reserver sous la saisie.
 *
 * MESUREE (bas de la page - haut du clavier) et non supposee : sur Android
 * l'app occupe tout l'ecran et le clavier ne redimensionne plus la fenetre ;
 * sur un systeme qui la redimensionne encore, le resultat vaut 0. La page doit
 * commencer en haut de l'ecran.
 */
export function useKeyboardOverlap() {
  const overlap = useRef(new Animated.Value(0)).current;
  const pageBottom = useRef(0);
  const keyboardTop = useRef<number | null>(null);

  const apply = useCallback(() => {
    const hidden =
      keyboardTop.current === null ? 0 : Math.max(0, pageBottom.current - keyboardTop.current);
    if (hidden === 0) {
      overlap.stopAnimation();
      overlap.setValue(0);
      return;
    }
    // `paddingBottom` n'est pas supporte par le driver natif.
    Animated.timing(overlap, { toValue: hidden, duration: OPEN_MS, useNativeDriver: false }).start();
  }, [overlap]);

  useEffect(() => {
    const move = (e: KeyboardEvent) => {
      const { screenY, height } = e.endCoordinates;
      // iOS, « fondu enchaine » : clavier ferme annonce en position 0.
      keyboardTop.current = height > 0 && screenY > 0 ? screenY : null;
      apply();
    };
    const close = () => {
      keyboardTop.current = null;
      apply();
    };
    const subs =
      Platform.OS === "ios"
        ? [
            Keyboard.addListener("keyboardWillChangeFrame", move),
            Keyboard.addListener("keyboardWillHide", close),
          ]
        : [
            Keyboard.addListener("keyboardDidShow", move),
            Keyboard.addListener("keyboardDidHide", close),
          ];
    return () => subs.forEach((sub) => sub.remove());
  }, [apply]);

  const onPageLayout = useCallback(
    (e: LayoutChangeEvent) => {
      pageBottom.current = e.nativeEvent.layout.height;
      if (keyboardTop.current !== null) apply();
    },
    [apply],
  );

  return { overlap, onPageLayout };
}
