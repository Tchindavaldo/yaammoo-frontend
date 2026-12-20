// Styles de CartStatusPanel (sortis du composant : plafond de 500 lignes, R4).
import { StyleSheet } from "react-native";
import { DS } from "@/src/theme/ds";
import { Theme } from "@/src/theme";

// ---------------------------------------------------------------------------
// Styles
// ---------------------------------------------------------------------------
export const styles = StyleSheet.create({
  // Bloc affiché à la place de la liste pendant un rafraîchissement de retour
  // dans l'app. Centré verticalement sur la zone libre sous l'en-tête.
  refreshingBlock: {
    gap: 12,
  },
  // Barre de filtres du bas : chips de statut + bouton du bottom sheet.
  bottomBar: {
    position: "absolute",
    left: 0,
    right: 0,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 6,
    // Voile clair par-dessus le blur : lisible sans masquer le scroll derrière.
    backgroundColor: "rgba(255,255,255,0.55)",
    overflow: "hidden",
    borderTopWidth: 1,
    borderTopColor: "#f0f0f0",
    gap: 10,
  },
  filterBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    // Soft (comme le marchand) : blanc + bordure grise, icône noire.
    backgroundColor: DS.bg,
    borderWidth: 1,
    borderColor: DS.line,
    alignItems: "center",
    justifyContent: "center",
  },
  centered: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 40,
    gap: 12,
  },
  emptyText: {
    marginTop: 10,
    color: Theme.colors.gray[400],
    fontSize: 16,
    textAlign: "center",
  },
});
