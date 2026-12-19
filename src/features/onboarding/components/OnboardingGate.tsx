// Porte d'onboarding, posee PAR-DESSUS toute l'app dans `app/_layout.tsx`
// (apres le <Stack>), connecte ou non.
//
// A CHAQUE ouverture de l'app, les etapes des autorisations non accordees
// (conditions pour un visiteur, notifications, localisation) couvrent l'ecran ;
// a la fin, elles s'effacent en fondu et l'app apparait dessous, deja peinte
// (accueil, ou home d'un compte connecte). Rien a demander : la porte ne
// s'affiche pas. Tant que la decision n'est pas prise (`loading`, sous le
// splash), un fond plein du meme degrade la masque, pour que rien ne clignote.
import {
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
  PlusJakartaSans_800ExtraBold,
  useFonts,
} from "@expo-google-fonts/plus-jakarta-sans";
import React, { useCallback, useRef, useState } from "react";
import { Animated, Easing, StatusBar, StyleSheet, View } from "react-native";
import { DS } from "@/src/theme/ds";
import { useOnboardingGate } from "../hooks/useOnboardingGate";
import { OnboardingFlow } from "./OnboardingFlow";

export function OnboardingGate() {
  const { status, steps, finish } = useOnboardingGate();
  const [fontsLoaded] = useFonts({
    PlusJakartaSans_500Medium,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
    PlusJakartaSans_800ExtraBold,
  });
  const fade = useRef(new Animated.Value(1)).current;
  const [leaving, setLeaving] = useState(false);

  // Derniere etape validee : fondu vers l'accueil, puis porte retiree.
  const onDone = useCallback(() => {
    if (leaving) return;
    setLeaving(true);
    Animated.timing(fade, {
      toValue: 0,
      duration: 360,
      easing: Easing.out(Easing.quad),
      useNativeDriver: true,
    }).start(() => finish());
  }, [leaving, fade, finish]);

  if (status === "done") return null;

  if (status === "loading" || !fontsLoaded) {
    return <View style={[StyleSheet.absoluteFill, styles.cover]} />;
  }

  return (
    <Animated.View
      style={[StyleSheet.absoluteFill, styles.layer, { opacity: fade }]}
      pointerEvents={leaving ? "none" : "auto"}
    >
      <StatusBar barStyle="dark-content" />
      <OnboardingFlow steps={steps} onDone={onDone} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  cover: { backgroundColor: DS.welcomeTop, zIndex: 20 },
  layer: { zIndex: 20 },
});
