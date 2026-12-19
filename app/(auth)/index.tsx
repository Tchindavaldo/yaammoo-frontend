"use no memo"; // langue a chaud : le React Compiler figerait les textes t() (cf. architecture/i18n.md)
import { AppBlurView as BlurView } from "@/src/components/AppBlurView";
import { BlurScope, BlurTarget } from "@/src/components/BlurTarget";
import AuthSheetContent from "@/src/features/auth/components/AuthSheetContent";
import { AUTH_SHEET_HEIGHT } from "@/src/features/auth/constants";
import {
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
  PlusJakartaSans_800ExtraBold,
  useFonts,
} from "@expo-google-fonts/plus-jakarta-sans";
import { Ionicons } from "@expo/vector-icons";
import { useAppVersion } from "@/src/features/appVersion/context/AppVersionContext";
import { GoogleIcon, WhatsAppIcon } from "@/src/features/auth/components/AuthProviderIcons";
import { useAuth } from "@/src/features/auth/context/AuthContext";
import { useAuthGate } from "@/src/features/auth/context/AuthGateContext";
import { trackQr } from "@/src/features/search/utils/qrLinkTelemetry";
import { isSplashHidden, useHideSplash } from "@/src/hooks/useHideSplash";
import { DS } from "@/src/theme/ds";
import { useBottomSafeArea } from "@/src/hooks/usePageBottomInset";
import { SafeAreaDebugBand } from "@/src/components/SafeAreaDebugBand";
import { WelcomeDecor } from "@/src/features/auth/components/WelcomeDecor";
import React, { useEffect, useRef, useState } from "react";
import {
  Animated,
  Dimensions,
  Image,
  Pressable,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { t, useLanguage } from "@/src/i18n";

const { width: SCREEN_W, height: SCREEN_H } = Dimensions.get("window");

export default function WelcomeScreen() {
  useLanguage();
  const { loading, isSignedIn } = useAuth();
  const { checked: versionChecked } = useAppVersion();
  const { browseAsGuest } = useAuthGate();

  // Non connecte, cet ecran EST la destination apres le splash, a chaque
  // lancement : c'est lui qui leve le splash. Mais SEULEMENT une fois l'auth
  // tranchee (`!loading`) et la version verifiee : avant, un utilisateur
  // connecte le verrait passer en attendant la home, ou l'ecran de mise a jour
  // le remplacerait sous ses yeux. Connecte, il reste sous le splash et c'est
  // la home qui le leve.
  const isDestination = versionChecked && !loading && !isSignedIn;
  const hideSplash = useHideSplash();
  const [fontsLoaded] = useFonts({
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
    PlusJakartaSans_800ExtraBold,
  });
  const [sheetOpen, setSheetOpen] = useState(false);
  // Gouttiere basse de la sheet = bande safe-area, ajoutee a la hauteur (R19).
  const band = useBottomSafeArea();
  const slide = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.spring(slide, {
      toValue: sheetOpen ? 1 : 0,
      useNativeDriver: true,
      damping: 18,
      stiffness: 140,
      mass: 0.9,
    }).start();
  }, [sheetOpen, slide]);

  // Apres le premier rendu peint (polices chargees) : `useHideSplash` laisse
  // encore une frame avant de cacher le splash.
  useEffect(() => {
    trackQr("auth-screen", { loading, isSignedIn, versionChecked, isDestination, splashHidden: isSplashHidden() });
  }, [loading, isSignedIn, versionChecked, isDestination]);

  useEffect(() => {
    if (fontsLoaded && isDestination) hideSplash();
  }, [fontsLoaded, isDestination, hideSplash]);

  if (!fontsLoaded) return null;

  const onGetStarted = () => setSheetOpen(true);
  const closeSheet = () => setSheetOpen(false);

  // ⚠️ La sheet NE REMONTE PAS avec le clavier — elle reste FIXE, comme celle
  // du panier groupe. La saisie se fait dans une capsule flottante
  // (`AuthFieldCapsule`), qui s'ancre elle-meme au clavier.
  const sheetTranslateY = slide.interpolate({
    inputRange: [0, 1],
    outputRange: [SCREEN_H, 0],
  });
  const backdropOpacity = slide.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 1],
  });

  return (
    <View style={styles.stage}>
      <StatusBar barStyle="dark-content" />

      <View style={styles.phone}>
        {/* Decor (tous ses enfants sont en position absolue). `BlurTarget` est
            inerte : Android ne floute plus, iOS floute sans cible. */}
        <BlurScope>
        <BlurTarget style={StyleSheet.absoluteFill}>
        <WelcomeDecor />

        {/* Content: headline + button */}
        <View style={styles.content}>
          <Text style={styles.headline}>
            {t("Vite\ncommandé,\nvite livré !")}
          </Text>

          {/* Les modes de connexion A LA PLACE du texte : un seul bouton, qui
              ouvre la sheet de connexion telle quelle. */}
          <TouchableOpacity
            style={styles.btnGetStarted}
            activeOpacity={0.85}
            onPress={onGetStarted}
            accessibilityRole="button"
            accessibilityLabel={t("Se connecter")}
          >
            <Ionicons name="logo-apple" size={20} color={DS.onInk} />
            <GoogleIcon />
            <WhatsAppIcon size={20} />
            <Ionicons name="mail-outline" size={20} color={DS.onInk} />
          </TouchableOpacity>

          {/* Acces invite (Apple 5.1.1(v)) : parcourir sans compte. */}
          <TouchableOpacity
            onPress={browseAsGuest}
            activeOpacity={0.6}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            accessibilityRole="button"
          >
            <Text style={styles.guestLink}>{t("Explorer sans compte")}</Text>
          </TouchableOpacity>
        </View>

        {/* Rider */}
        <Image
          source={require("@/assets/images/delivery-rider.png")}
          style={styles.rider}
          resizeMode="contain"
        />
        </BlurTarget>

        {/* Bottom sheet backdrop */}
        {sheetOpen && (
          <Animated.View
            style={[
              StyleSheet.absoluteFill,
              { opacity: backdropOpacity, zIndex: 9 },
            ]}
            pointerEvents="auto"
          >
            <Pressable style={StyleSheet.absoluteFill} onPress={closeSheet}>
              {/* Android : aucun flou, voile blanc (meme rendu que la sheet
                  d'auth de `AuthGateContext`). */}
              <BlurView
                intensity={30}
                tint="light"
                style={StyleSheet.absoluteFill}
                fallbackStyle={styles.backdropWhite}
              />
              <View style={styles.backdropDim} />
            </Pressable>
          </Animated.View>
        )}

        {/* Bottom sheet */}
        <Animated.View
          style={[
            styles.sheet,
            // ⚠️ `AUTH_SHEET_HEIGHT`, jamais une valeur locale : le voile de
            // la capsule (`AuthFieldCapsule`) a cette hauteur. L'ancien
            // `0.59` en dur valait 0.57 sur iPhone : bande blanche au-dessus.
            { height: AUTH_SHEET_HEIGHT + band, paddingBottom: band },
            { transform: [{ translateY: sheetTranslateY }] },
          ]}
          pointerEvents={sheetOpen ? "auto" : "none"}
        >
          {/* ⚠️ PAS de `ScrollView` — meme raison que dans AuthGateContext :
              hauteur fixe, contenu calibre pour y tenir. */}
          <View style={styles.sheetBody}>
            <AuthSheetContent />
          </View>
          <SafeAreaDebugBand />
        </Animated.View>
        </BlurScope>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  stage: {
    flex: 1,
    backgroundColor: DS.welcomeStage,
    justifyContent: "center",
    alignItems: "center",
  },
  phone: {
    flex: 1,
    width: "100%",
    overflow: "hidden",
    position: "relative",
  },
  content: {
    position: "absolute",
    top: 96,
    // Bord gauche cale sur l'heure de la barre d'etat (mesure iPhone : heure
    // a ~36 pt). 34 l'alignait exactement ; 31 a la demande, un cran plus a
    // gauche.
    left: 31,
    right: 36,
    zIndex: 4,
    alignItems: "flex-start",
  },
  headline: {
    fontFamily: "PlusJakartaSans_800ExtraBold",
    fontSize: 44,
    lineHeight: 52,
    letterSpacing: -0.6,
    color: DS.welcomeInk,
    marginBottom: 32,
  },
  btnGetStarted: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 18,
    backgroundColor: DS.welcomeInk,
    paddingHorizontal: 24,
    paddingVertical: 13,
    borderRadius: 999,
    shadowColor: DS.ink,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.35,
    shadowRadius: 12,
    elevation: 6,
  },
  guestLink: {
    fontFamily: "PlusJakartaSans_600SemiBold",
    fontSize: 13,
    color: DS.slate600,
    textDecorationLine: "underline",
    marginTop: 18,
  },
  rider: {
    position: "absolute",
    bottom: 0,
    right: 10,
    width: SCREEN_W * 0.85,
    height: SCREEN_W * 0.95,
    zIndex: 3,
  },

  backdropWhite: { backgroundColor: DS.frost },
  backdropDim: {
    ...StyleSheet.absoluteFill,
    backgroundColor: DS.welcomeDim,
  },
  sheetBody: { flex: 1 },
  sheet: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    // ⚠️ Hauteur FIXE (pas `maxHeight`), identique a celle de la sheet de
    // `AuthGateContext` : la taille ne doit changer ni entre les deux points
    // d'entree, ni entre les etapes du flux WhatsApp.
    // Hauteur et gouttiere basse portees au rendu (bande safe-area, R19).
    backgroundColor: DS.bg,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingTop: 0,
    zIndex: 10,
    shadowColor: DS.ink,
    shadowOffset: { width: 0, height: -8 },
    shadowOpacity: 0.18,
    shadowRadius: 24,
    elevation: 20,
  },
});
