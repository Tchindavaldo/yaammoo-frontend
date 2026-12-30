"use no memo"; // langue a chaud : le React Compiler figerait les textes t() (cf. architecture/i18n.md)
import {
  HomeListView,
  type HomeListBanner,
  type HomeListBlurMode,
  type HomeListFonts,
  type HomeListHandle,
  type HomeListIcons,
  type HomeListNativeHandle,
  type HomeListRow,
} from "@/modules/home-list";
import { AppBanner, FastFood, Menu } from "@/src/types";
import Ionicons from "@expo/vector-icons/Ionicons";
import React, {
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from "react";
import { AppState, Dimensions, Image, StyleSheet } from "react-native";
import { HOME_DESIGN, SHOP_AVATAR_SIZE, V4_BACKGROUNDS, V5_BACKGROUNDS } from "./designs/item/config";
import { FEE_FREE, shopDeliveryFeeLabel } from "../utils/shopDeliveryFee";
import {
  DELIVERY_ETA,
  feeText,
  isStockLow,
  ratingTextV7,
  stockParts,
  stockPartsV7,
  stockRatio,
} from "./designs/item/aere/labels";
import { fontFor } from "@/src/theme/fonts";
import { designNumberFor } from "../utils/designCycle";
import { getNextDeliveryTime, getShopDeliveryLabel } from "../utils/deliveryUtils";
import { afterPaint } from "@/src/utils/afterPaint";
import { formatDistanceKm } from "@/src/utils/formatDistance";
import { parseShortcutId, shortcutIdOf, shortcutQuantities, shortcutTargetFor } from "../utils/quantityShortcuts";
import {
  announceNativeList,
  reportNativeDiagnostics,
  trackHome,
} from "../utils/nativeListDiagnostics";
import { setVisibleShops } from "@/src/services/analytics/shopImpressions";
import { homePageOf } from "@/src/services/analytics/homePages";
import { getLanguage, t as tr, useLanguage } from "@/src/i18n";

/**
 * Pont JS de la liste NATIVE du home (`modules/home-list`, iOS et Android).
 *
 * Prepare des donnees deja pretes a afficher (prix formates, heure de
 * livraison, frais, images de secours resolues en URL) : ni le Swift ni le
 * Kotlin n'embarquent de regle metier. Recoit en retour les evenements (appui menu/banniere,
 * fin de liste, rafraichissement, bords) et les traduit pour le home.
 */

/**
 * Barres floutees des cartes 4 et 5. `"baked"` : photo floutee une fois,
 * affichee comme une image (aucun flou a l'ecran). `"live"` : flou systeme,
 * recalcule par iOS a chaque image. Basculable par OTA pour comparer sur le
 * meme telephone : le journal `[HL]` (`dropped`, `mainBusy`) tranche.
 */
const CARD_BLUR_MODE: HomeListBlurMode = "baked";

/**
 * Defilement auto de la banniere : COUPE, seul le doigt la fait defiler.
 * Suspect des micro-pauses des premiers scrolls (banniere encore a l'ecran au
 * passage des premieres boutiques) ; reactivable par OTA. Rapports : tag
 * `bannerAutoplay`, evenement `banner` dans `events`.
 */
const BANNER_AUTOPLAY = false;

/**
 * Prechauffage : les rangees jusqu'a `PREHEAT_SCREENS` ecrans sous le bas de
 * l'ecran sont creees au repos, avant le premier scroll (`HLPreheater`).
 * Une rangee neuve coute 10-16 ms a son premier affichage (micro-pause des
 * boutiques 2 a 5), une rangee recyclee 1-2 ms. `0` coupe, par OTA.
 */
const PREHEAT_SCREENS = 2;

// `resolveAssetSource` n'existe pas sur web : ce module y est chargé (import
// du home) sans jamais être rendu, il ne doit donc pas planter au chargement.
const uri = (asset: number) => Image.resolveAssetSource?.(asset)?.uri ?? null;

// Images locales de secours, resolues UNE fois (URL du bundle ou de Metro).
const FALLBACK_V7 = uri(require("@/assets/images/burger1-nobackground1.webp"));
const FALLBACK_V4 = V4_BACKGROUNDS.map(uri);
const FALLBACK_V5 = V5_BACKGROUNDS.map(uri);
const AVATAR_FALLBACK = uri(require("@/assets/blur3.jpg"));

/**
 * Icones de la liste native : role (cle lue par le Swift) -> nom Ionicons.
 * Changer le nom a droite change l'icone affichee, par OTA, sans build.
 */
const ICON_ROLES: Record<string, keyof typeof Ionicons.glyphMap> = {
  flash: "flash",
  star: "star",
  "receipt-outline": "receipt-outline",
  "people-outline": "people-outline",
};

const ICONS: HomeListIcons = {
  fontFamily: Ionicons.getFontFamily?.() ?? null,
  glyphs: Object.fromEntries(
    Object.entries(ICON_ROLES).map(([role, name]) => [
      role,
      String.fromCodePoint(Ionicons.glyphMap[name] as number),
    ]),
  ),
};

/**
 * Polices du texte de la liste native, par graisse : nom PostScript d'une
 * police deja chargee (expo-font), `null` = police systeme. Changeable par OTA.
 */
/** Police du theme (`src/theme/fonts.ts`), noms PostScript ; `null` = systeme. */
const FONTS: HomeListFonts = {
  w600: fontFor(600),
  w700: fontFor(700),
  w800: fontFor(800),
  w900: fontFor(900),
};

/** Rangee grille de la liste native (`HL_GRID` / `HLGrid`). */
const GRID_DESIGN = 8;

const menuIdOf = (ff: FastFood, m: any, i: number) => String(m?.id ?? `${ff.id}_${i}`);

const fallbackFor = (design: number, i: number) =>
  design === 4 ? FALLBACK_V4[i % FALLBACK_V4.length]
    : design === 5 ? FALLBACK_V5[i % FALLBACK_V5.length]
      : FALLBACK_V7;

const toRow = (
  ff: FastFood,
  deliveryTime: string,
  deliveryLabel: string,
): HomeListRow => {
  const f = ff as any;
  // Rangee grille (home filtre par categorie) : 2 plats de boutiques
  // differentes, design natif `HL_GRID` (8), cartes V7.
  const design = f?.gridRow ? GRID_DESIGN : designNumberFor(ff.designIndex);
  const isV7 = design === 7 || design === GRID_DESIGN;
  // Livraison reelle de la boutique : offerte, ou son tarif le moins cher.
  const fee = shopDeliveryFeeLabel(ff);
  const feeOf = (m: any) => (f?.gridRow && m?.__shop ? shopDeliveryFeeLabel(m.__shop) : fee);
  // Carte native d'un plat ; `qty > 1` = raccourci de quantité (`quantityShortcuts`).
  const cardOf = (m: any, i: number, id: string, qty: number) => {
    const fee = feeOf(m);
    const stock = Math.round(m?.stock ?? 0);
    const votes = Math.round(m?.votes ?? 0);
    // Carte 7 : « Nouveau » passe sur la ligne de stock, etoile seule en haut.
    const { value, unit } = isV7 ? stockPartsV7(stock, votes) : stockParts(stock);
    return {
      id,
      // Raccourci : « Plat x2 », prix indicatif × quantité (le checkout recalcule).
      title: qty > 1 ? `${m?.titre ?? ""} x${qty}` : m?.titre ?? "",
      image: m?.image || null,
      fallbackImage: fallbackFor(isV7 ? 7 : design, i),
      price: `${(m?.prix1 ?? 0) * qty} F`,
      stock,
      rating: isV7 ? ratingTextV7(m?.rating ?? 0, votes) : votes > 0 ? String(m?.rating ?? 0) : tr("Nouveau"),
      votes,
      feeLabel: fee,
      metaFeeLabel: fee === FEE_FREE ? tr("gratuite") : fee,
      // Design aere : memes libelles que la liste JS (`aere/labels.ts`).
      stockValue: value,
      stockUnit: unit,
      stockLow: isStockLow(stock),
      stockRatio: stockRatio(stock),
      feeText: feeText(fee),
      feeFree: fee === FEE_FREE,
      eta: DELIVERY_ETA,
    };
  };
  return {
    id: String(ff.id),
    design,
    name: ff.nom ?? "",
    avatar: ff.image || null,
    avatarFallback: AVATAR_FALLBACK,
    orders: Math.round(f?.stats?.orders ?? 0),
    votes: Math.round(f?.stats?.votes ?? 0),
    deliveryTime,
    // « 1,2 km » apres « Ouvert » ; vide = position inconnue (rien d'affiche).
    // Boutique relais : « Ouvert · Restaurant partenaire · 1,2 km » (texte JS,
    // aucune build : le natif affiche ce champ tel quel apres « Ouvert »).
    distance: [f?.relayShop === true ? tr("Restaurant partenaire") : "", formatDistanceKm(f?.distanceKm) ?? ""]
      .filter(Boolean)
      .join(" · "),
    // Sans avis : « Nouveau » (la vue native masque alors le nombre d'avis).
    ratingText: (f?.stats?.votes ?? 0) > 0 ? `${Number(f?.stats?.rating ?? 0).toFixed(1)}/5` : tr("Nouveau"),
    deliveryLabel,
    menus: [
      ...(ff.menu ?? []).map((m: any, i: number) => cardOf(m, i, menuIdOf(ff, m, i), 1)),
      // Raccourcis x2, x3… du premier plat (rangée incomplète, hors grille).
      ...(f?.gridRow || !ff.menu?.length
        ? []
        : shortcutQuantities(ff.menu.length, ff.menu[0]?.stock, shortcutTargetFor(Dimensions.get("window").width))
            .map((qty) => cardOf(ff.menu[0], 0, shortcutIdOf(menuIdOf(ff, ff.menu[0], 0), qty), qty))),
    ],
  };
};

/**
 * Une rangee par boutique, RE-UTILISEE tant que la boutique (meme objet) et son
 * heure de livraison n'ont pas change. Une rangee inchangee garde donc la meme
 * reference, et `updateRows` n'envoie au natif que ce qui a reellement bouge.
 */
// `lang` : une ligne en cache ne sert que dans la langue ou elle a ete faite.
const rowCache = new WeakMap<FastFood, { row: HomeListRow; lang: string }>();

const rowFor = (ff: FastFood): HomeListRow => {
  const f = ff as any;
  const deliveryTime = getNextDeliveryTime(f?.deliveryHours, f?.orderLeadTime ?? 0);
  // En-tete : prochain creneau periodique / express / rien (MerchantHeader).
  const deliveryLabel =
    getShopDeliveryLabel(f?.deliveryHours, f?.orderLeadTime ?? 0, f?.expressZones) ?? "";
  const lang = getLanguage();
  const cached = rowCache.get(ff);
  if (
    cached &&
    cached.lang === lang &&
    cached.row.deliveryTime === deliveryTime &&
    cached.row.deliveryLabel === deliveryLabel
  ) {
    return cached.row;
  }
  const row = toRow(ff, deliveryTime, deliveryLabel);
  rowCache.set(ff, { row, lang });
  return row;
};

type SentState = {
  rows: HomeListRow[];
  ghostCount: number;
  hasMore: boolean;
  footerText: string | null;
  footerIsEmpty: boolean;
  loading: boolean;
};

interface Props {
  listRef: React.Ref<HomeListHandle>;
  fastFoods: FastFood[];
  banners: AppBanner[];
  loading: boolean;
  hasMore: boolean;
  refreshing: boolean;
  bottomInset: number;
  sidePadding: number;
  footerText: string | null;
  footerIsEmpty: boolean;
  /** Squelettes de la page suivante : taille de page courante (`homeSettings`). */
  ghostCount: number;
  /** Avance du chargement (`homeSettings.prefetchDistance`). */
  prefetchDistance: number;
  onRefresh: () => void;
  onEndReached: () => void;
  onMenuPress: (menu: Menu) => void;
  onBannerPress: (banner: AppBanner) => void;
  onEdgeChange: (atTop: boolean, nearBottom: boolean) => void;
}

export const NativeHomeList: React.FC<Props> = ({
  listRef,
  fastFoods,
  banners,
  loading,
  hasMore,
  refreshing,
  bottomInset,
  sidePadding,
  footerText,
  footerIsEmpty,
  ghostCount,
  prefetchDistance,
  onRefresh,
  onEndReached,
  onMenuPress,
  onBannerPress,
  onEdgeChange,
}) => {
  const i18nLang = useLanguage();
  // L'heure de prochaine livraison avance avec le temps : recalcul chaque
  // minute et au retour au premier plan (comme `useNextDeliveryTime`).
  const [minute, setMinute] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setMinute((n) => n + 1), 60_000);
    const sub = AppState.addEventListener("change", (s) => {
      if (s === "active") setMinute((n) => n + 1);
    });
    return () => {
      clearInterval(t);
      sub.remove();
    };
  }, []);

  // Police Ionicons : deja chargee par l'app en general ; au cas ou, on la
  // charge (le natif retombe sinon sur des SF Symbols).
  useEffect(() => {
    Ionicons.loadFont?.().catch(() => {});
    announceNativeList();
  }, []);

  const rows = useMemo(
    () => fastFoods.map(rowFor),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [fastFoods, minute, i18nLang],
  );

  // Vue native : `updateRows` en interne, `scrollToTop` et `resetReveal`
  // exposes au home. Build sans `resetReveal` : simple retour en haut.
  const viewRef = useRef<HomeListNativeHandle>(null);
  useImperativeHandle(
    listRef,
    () => ({
      scrollToTop: () => viewRef.current?.scrollToTop() ?? Promise.resolve(),
      resetReveal: () => {
        const view = viewRef.current;
        if (!view) return Promise.resolve();
        return view.resetReveal ? view.resetReveal() : view.scrollToTop();
      },
    }),
    [],
  );

  // Envoi PARTIEL des boutiques : a partir de la premiere rangee qui differe
  // de ce que le natif a deja (reference, cf. `rowFor`). Une page ajoutee
  // n'envoie que ses boutiques, jamais toute la liste.
  const sentRef = useRef<SentState | null>(null);
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    const prev = sentRef.current;
    let start = 0;
    if (prev) {
      const n = Math.min(prev.rows.length, rows.length);
      while (start < n && prev.rows[start] === rows[start]) start++;
    }
    const sameRows = !!prev && start === rows.length && prev.rows.length === rows.length;
    const sameEnd =
      !!prev &&
      prev.ghostCount === ghostCount &&
      prev.hasMore === hasMore &&
      prev.footerText === footerText &&
      prev.footerIsEmpty === footerIsEmpty &&
      prev.loading === loading;
    if (sameRows && sameEnd) return;
    const send = () => {
      sentRef.current = { rows, ghostCount, hasMore, footerText, footerIsEmpty, loading };
      trackHome("updateRows", {
        start,
        sent: rows.length - start,
        total: rows.length,
        hasMore,
        ghostCount,
        loading,
        banners: (banners ?? []).length,
        firstReplaced: start === 0 && !!prev,
      });
      view
        .updateRows({
          start,
          rows: rows.slice(start),
          total: rows.length,
          hasMore,
          ghostCount,
          footerText,
          footerIsEmpty,
          loading,
        })
        .catch((error) => {
          // Etat natif inconnu : le prochain envoi repartira de zero (liste entiere).
          sentRef.current = null;
          console.warn("[NATIVE] updateRows a echoue", error);
        });
    };
    // Passage en squelettes (liste vide en chargement) : toujours sous un
    // loader, rendu dans le MEME commit. Envoye une fois ce loader a l'ecran,
    // sinon le natif montre les squelettes une image avant lui (flash).
    if (loading && rows.length === 0) return afterPaint(send);
    send();
  }, [rows, ghostCount, hasMore, footerText, footerIsEmpty, loading]);

  const nativeBanners = useMemo<HomeListBanner[]>(
    () =>
      (banners ?? []).map((b) => ({
        id: String(b.id),
        imageUrl: b.imageUrl,
        title: (b as any).title ?? null,
        tappable: b.type === "bonus",
      })),
    [banners],
  );

  // Refs : les handlers natifs restent stables, les donnees sont lues a l'appel.
  const dataRef = useRef({ fastFoods, banners });
  dataRef.current = { fastFoods, banners };

  const handleMenuPress = useCallback(
    (e: { nativeEvent: { shopId: string; menuId: string } }) => {
      const { shopId } = e.nativeEvent;
      // Carte raccourci « x2 » : meme plat, quantite reglee dans la sheet.
      const { menuId, qty } = parseShortcutId(e.nativeEvent.menuId);
      let ff: any = dataRef.current.fastFoods.find((f) => String(f.id) === shopId);
      if (!ff) return;
      let idx = (ff.menu ?? []).findIndex((m: any, i: number) => menuIdOf(ff, m, i) === menuId);
      if (idx < 0) return;
      // Rangee grille : chaque plat porte SA boutique (`__shop`).
      if (ff.gridRow && ff.menu[idx].__shop) {
        const { __shop, ...menu } = ff.menu[idx];
        ff = { ...__shop, menu: [menu] };
        idx = 0;
      }
      // Meme enrichissement que `DesignRouter.handleMenuClick` : infos de
      // livraison du fastfood parent, deja presentes dans `GET /fastFood/all`.
      onMenuPress({
        ...ff.menu[idx],
        deliveryHours: ff.deliveryHours,
        expressZones: ff.expressZones ?? [],
        orderLeadTime: ff.orderLeadTime,
        advanceDays: ff.advanceDays,
        deliveryOffer: ff.deliveryOffer ?? null,
        pickupAllowed: ff.pickupAllowed,
        openTime: ff.openTime,
        closeTime: ff.closeTime,
        ...(qty > 1 ? { presetQuantity: qty } : {}),
      } as Menu);
    },
    [onMenuPress],
  );

  const handleBannerPress = useCallback(
    (e: { nativeEvent: { id: string } }) => {
      const b = dataRef.current.banners.find((x) => String(x.id) === e.nativeEvent.id);
      if (b) onBannerPress(b);
    },
    [onBannerPress],
  );

  if (!HomeListView) return null;

  return (
    <HomeListView
      ref={viewRef}
      style={styles.list}
      banners={nativeBanners}
      bannerLoading={loading && nativeBanners.length === 0}
      prefetchDistance={prefetchDistance}
      bottomInset={bottomInset}
      sidePadding={sidePadding}
      refreshing={refreshing}
      icons={ICONS}
      fonts={FONTS}
      cardBlurMode={CARD_BLUR_MODE}
      bannerAutoplay={BANNER_AUTOPLAY}
      homeDesign={HOME_DESIGN === "aere" ? "aere" : "actuel"}
      shopAvatarSize={SHOP_AVATAR_SIZE}
      preheatScreens={PREHEAT_SCREENS}
      onMenuPress={handleMenuPress}
      onBannerPress={handleBannerPress}
      onEndReached={() => onEndReached()}
      onRefresh={() => onRefresh()}
      onEdgeChange={(e) => onEdgeChange(e.nativeEvent.atTop, e.nativeEvent.nearBottom)}
      onDiagnostics={(e) => reportNativeDiagnostics(e.nativeEvent)}
      onVisibleShops={(e) =>
        setVisibleShops(e.nativeEvent.ids, e.nativeEvent.positions, (p) =>
          homePageOf(p, ghostCount),
        )
      }
    />
  );
};

const styles = StyleSheet.create({
  list: { flex: 1 },
});
