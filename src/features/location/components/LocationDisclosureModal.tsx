"use no memo"; // langue a chaud : le React Compiler figerait les textes t() (cf. architecture/i18n.md)
import { GlobalToastHost } from "@/src/components/GlobalToastHost";
import { Ionicons } from "@expo/vector-icons";
import { useCallback, useEffect, useRef, useState } from "react";
import { Modal, Platform, Pressable, StyleSheet, Text, View } from "react-native";

import { DS } from "@/src/theme/ds";

import {
  LocationPurpose,
  onLocationDisclosureRequest,
} from "../services/locationPermission";
import { t, useLanguage } from "@/src/i18n";

/**
 * Écran de divulgation affiché JUSTE AVANT la popup système de localisation
 * (Android, exigence Google Play « divulgation bien visible et
 * consentement » ; iOS : seulement au lancement d'une course, purpose
 * `delivery`, avant « Pendant l'utilisation » / « Toujours »).
 * COPIE DÉDIÉE (R16) du dialogue centré de `LogoutModal` : voile, carte
 * blanche, pastille d'icône, deux boutons (un seul sur iOS). Écarts :
 * couleurs `DS`, texte selon le contexte de la demande.
 *
 * `<Modal>` (et non une carte à la racine) : la demande peut venir d'une sheet
 * déjà ouverte en `<Modal>` (adresse de livraison), qu'une simple vue
 * resterait sous. Monté une seule fois à la racine (`app/_layout.tsx`), il
 * répond aux demandes de `requestForegroundLocation` et de
 * `confirmDeliveryLocation`.
 */

type Disclosure = {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  message: string;
};

/** Quelle donnée, pourquoi, avec qui : contenu exigé par Google Play. */
const DISCLOSURES: Record<LocationPurpose, Disclosure> = {
  nearby: {
    icon: "location",
    get title() {
      return t("Votre position, pour les boutiques proches");
    },
    get message() {
      return t("Yaammoo collecte la position de votre téléphone lorsque vous utilisez l'application, pour afficher les boutiques proches de vous et leur distance, et vous envoyer les offres des boutiques de votre ville. Elle est enregistrée sur nos serveurs et n'est pas collectée quand l'application est fermée.");
    },
  },
  address: {
    icon: "navigate",
    get title() { return t("Votre position, pour la livraison"); },
    get message() {
      return t("Yaammoo utilise la position actuelle de votre téléphone pour remplir l'adresse de livraison de cette commande. Elle est transmise à la boutique et au livreur pour vous livrer.");
    },
  },
  shop: {
    icon: "storefront",
    get title() { return t("Position de votre boutique"); },
    get message() {
      return t("Yaammoo utilise la position actuelle de votre téléphone pour enregistrer l'emplacement de votre boutique. Les clients voient la distance qui les sépare de votre boutique.");
    },
  },
  delivery: {
    icon: "bicycle",
    get title() {
      return t("Partage de votre position pendant la livraison");
    },
    get message() {
      // iOS : pas de notification permanente mais l'indicateur de position,
      // et une 2e question système possible (« Toujours »).
      return Platform.OS === "ios"
        ? t("Pendant vos courses, Yaammoo collecte votre position, y compris quand l'application est en arrière-plan ou l'écran éteint, et la partage en temps réel avec le client pour qu'il suive sa commande. L'indicateur de localisation reste affiché tant que le partage est actif ; il s'arrête à la fin de la course. iOS peut ensuite vous demander si Yaammoo peut utiliser votre position même quand vous ne l'utilisez pas : c'est ce qui garde le suivi actif pendant toute la course.")
        : t("Pendant vos courses, Yaammoo collecte votre position, y compris quand l'application est en arrière-plan ou l'écran éteint, et la partage en temps réel avec le client pour qu'il suive sa commande. Une notification reste affichée tant que le partage est actif ; il s'arrête à la fin de la course.");
    },
  },
};

const settingsNote = (): string =>
  t("Vous pourrez changer ce choix à tout moment dans les réglages du téléphone.");

/**
 * iOS (App Review 5.1.1(iv)) : après un message d'information, l'utilisateur
 * doit TOUJOURS arriver à la popup système, qui porte elle-même le refus.
 * Pas de « Non merci » sur iOS ; Android (Google Play) le garde.
 */
const CAN_DECLINE = Platform.OS === "android";

export const LocationDisclosureModal = () => {
  useLanguage();
  const [purpose, setPurpose] = useState<LocationPurpose | null>(null);
  const answerRef = useRef<((accepted: boolean) => void) | null>(null);

  /** Ferme l'écran puis transmet le choix (la popup système suit). */
  const answer = useCallback((accepted: boolean) => {
    const reply = answerRef.current;
    answerRef.current = null;
    setPurpose(null);
    reply?.(accepted);
  }, []);

  useEffect(() => {
    const unsubscribe = onLocationDisclosureRequest((next, reply) => {
      answerRef.current = reply;
      setPurpose(next);
    });
    return () => {
      unsubscribe();
      // Démonté en attente : on ne bloque pas l'appelant.
      answerRef.current?.(false);
      answerRef.current = null;
    };
  }, []);

  const content = purpose ? DISCLOSURES[purpose] : null;

  return (
    <Modal
      visible={!!content}
      transparent
      animationType="fade"
      // Retour Android = pas de consentement.
      onRequestClose={() => answer(false)}
      statusBarTranslucent
      navigationBarTranslucent
    >
      <View style={styles.backdrop}>
        {content && (
          <View style={styles.card} accessibilityRole="alert">
            <View style={styles.iconWrap}>
              <Ionicons name={content.icon} size={28} color={DS.accent} />
            </View>
            <Text style={styles.title}>{content.title}</Text>
            <Text style={styles.message}>{content.message}</Text>
            <Text style={styles.note}>{settingsNote()}</Text>

            <View style={styles.actions}>
              {CAN_DECLINE && (
                <Pressable
                  onPress={() => answer(false)}
                  accessibilityRole="button"
                  style={({ pressed }) => [
                    styles.btn,
                    styles.btnLater,
                    pressed && styles.pressed,
                  ]}
                >
                  <Text style={styles.btnLaterText}>{t("Non merci")}</Text>
                </Pressable>
              )}
              <Pressable
                onPress={() => answer(true)}
                accessibilityRole="button"
                style={({ pressed }) => [
                  styles.btn,
                  styles.btnContinue,
                  pressed && styles.pressed,
                ]}
              >
                <Text style={styles.btnContinueText}>{t("Continuer")}</Text>
              </Pressable>
            </View>
          </View>
        )}
      </View>
      {/* Toast global au premier plan (Android). */}
      <GlobalToastHost modal />
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: DS.backdrop,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 28,
  },
  card: {
    width: "100%",
    maxWidth: 380,
    backgroundColor: DS.bg,
    borderRadius: 22,
    paddingTop: 24,
    paddingHorizontal: 22,
    paddingBottom: 16,
    shadowColor: DS.ink,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.18,
    shadowRadius: 24,
    elevation: 10,
  },
  iconWrap: {
    alignSelf: "center",
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: DS.accentWash,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 14,
  },
  title: {
    fontSize: 18,
    fontWeight: "700",
    color: DS.ink,
    textAlign: "center",
    letterSpacing: -0.2,
    marginBottom: 10,
  },
  message: {
    fontSize: 14,
    lineHeight: 21,
    color: DS.text2,
    marginBottom: 10,
  },
  note: {
    fontSize: 12.5,
    lineHeight: 18,
    color: DS.muted,
    marginBottom: 18,
  },
  actions: {
    flexDirection: "row",
    gap: 10,
  },
  btn: {
    flex: 1,
    height: 48,
    borderRadius: 14,
    justifyContent: "center",
    alignItems: "center",
  },
  btnLater: {
    backgroundColor: DS.surface,
  },
  btnLaterText: {
    fontSize: 15,
    fontWeight: "600",
    color: DS.text2,
  },
  btnContinue: {
    backgroundColor: DS.accent,
  },
  btnContinueText: {
    fontSize: 15,
    fontWeight: "700",
    color: DS.onInk,
  },
  pressed: {
    opacity: 0.7,
  },
});
