import { Platform, StyleSheet } from "react-native";
import { DS } from "@/src/theme/ds";

/** Meme hauteur que la fiche marchand : la sheet ne change pas de taille d'un onglet a l'autre. */
export const SHEET_HEIGHT = Platform.OS === "android" ? 490 : 450;

/** Largeur moyenne d'une puce et de son ecart : sert au compteur « +N ». */
export const CHIP_STEP = 58;

export const styles = StyleSheet.create({
  overlay: { ...StyleSheet.absoluteFill, backgroundColor: DS.backdrop },
  sheet: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: DS.bg,
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    shadowColor: DS.ink,
    shadowOffset: { width: 0, height: -10 },
    shadowOpacity: 0.12,
    shadowRadius: 15,
    elevation: 20,
  },

  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 16,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 2,
    borderColor: DS.bg,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { fontSize: 14, fontWeight: "700" },
  avatarBadge: {
    position: "absolute",
    bottom: -2,
    right: -4,
    borderRadius: 8,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderWidth: 2,
    borderColor: DS.bg,
  },
  avatarBadgeText: { fontSize: 9, fontWeight: "800", color: DS.bg },
  headerTexts: { flex: 1 },
  title: { fontSize: 16, fontWeight: "700", color: DS.ink },
  subtitle: { fontSize: 12, color: DS.muted, marginTop: 2 },

  chipsRow: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 4 },
  chips: { flexGrow: 0, flexShrink: 1 },
  chipsContent: { flexDirection: "row", gap: 6 },
  chip: {
    minWidth: 28,
    height: 24,
    paddingHorizontal: 8,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: DS.gray100,
  },
  chipActive: { backgroundColor: DS.accent },
  chipText: { fontSize: 11, fontWeight: "700", color: DS.muted },
  chipTextActive: { color: DS.bg },
  chipMore: {
    height: 24,
    paddingHorizontal: 7,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: DS.accentTint,
  },
  chipMoreText: { fontSize: 10, fontWeight: "800", color: DS.accent },

  tabs: { flexGrow: 0, borderBottomWidth: 1, borderColor: DS.gray100 },
  tabsContent: { flexDirection: "row", paddingHorizontal: 20 },
  tab: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginRight: 24,
    paddingVertical: 12,
    borderBottomWidth: 2,
    borderBottomColor: "transparent",
  },
  tabActive: { borderBottomColor: DS.ink },
  tabText: { fontSize: 14, fontWeight: "600", color: DS.faint },
  tabTextActive: { color: DS.ink },
  tabDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: DS.accent },

  content: { flex: 1, paddingHorizontal: 20, paddingTop: 16 },
});
