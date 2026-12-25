"use no memo"; // langue a chaud : le React Compiler figerait les textes t() (cf. architecture/i18n.md)
import { useState, useCallback, useMemo, useEffect, useRef } from "react";
import { transactionErrorMessage } from "@/src/features/payment/utils/transactionErrorMessage";
import { Menu, Commande, Embalage, Boisson, Livraison } from "../../../types";
import { useAuth } from "../../auth/context/AuthContext";
import axios from "axios";
import { Config } from "../../../api/config";
import { socketService } from "../../../services/socket";
import { REVIEW_STEP_MS } from "../../payment/constants/reviewPayment";
import { track } from "../../../services/analytics/analytics";
import { menuPriceOptions } from "../utils/menuPrices";
import { useCheckoutOptions } from "./useCheckoutOptions";
import { computeCheckoutPrices } from "../utils/checkoutPrices";
import { useDeliveryGrouping } from "./useDeliveryGrouping";
import { checkStock, checkDelivery } from "../utils/checkoutValidation";
import { t, useLanguage } from "@/src/i18n";
import { useFastFoodContext } from "../../restaurants/context/FastFoodContext";

export const useCheckout =(menu: Menu | null, initialOrder?: any | null, onChange?: (order: any) => void) => {
  useLanguage();
  const { userData, user } = useAuth();
  const homeCityName = useFastFoodContext().homeCity.city;
  const registerPaymentHandler = useCallback(
    (handler: (data: any) => void) => socketService.registerPaymentHandler(handler),
    [],
  );
  const unregisterPaymentHandler = useCallback(
    () => socketService.unregisterPaymentHandler(),
    [],
  );
  const [quantity, setQuantity] = useState(initialOrder?.quantity || 1);
  const [selectedPriceIndex, setSelectedPriceIndex] = useState(initialOrder?.selectedPriceIndex || 1);
  const [selectedPackaging, setSelectedPackaging] = useState<Embalage[]>([]);
  const [selectedDrinks, setSelectedDrinks] = useState<Boisson[]>([]);
  const [drinkQuantities, setDrinkQuantities] = useState<Record<string, number>>(() => {
    if (!initialOrder?.drink) return {};
    const qtys: Record<string, number> = {};
    initialOrder.drink.forEach((d: any) => {
      if (d.status === true && d.quantite > 1) qtys[d.name] = d.quantite;
    });
    return qtys;
  });
  // Défaut = livrée À L'HEURE (créneau à choisir), pas « aucune » : le retrait
  // en boutique est un choix explicite du user, pas l'état initial.
  const [delivery, setDelivery] = useState<Livraison>(
    new Livraison(true, 0, "standard"),
  );
  const [paymentPhone, setPaymentPhone] = useState('');
  const [lastOrderId, setLastOrderId] = useState<string | null>(null);
  const [isInitialized, setIsInitialized] = useState(!initialOrder);
  const [paymentNetwork, setPaymentNetwork] = useState<'orange' | 'mtn'>('orange');
  const [paymentState, setPaymentState] = useState<'network_select' | 'input' | 'waiting' | 'ussd_sent' | 'success' | 'success_created' | 'failed'>('network_select');
  const [paymentError, setPaymentError] = useState<string | null>(null);
  const [ussdMessage, setUssdMessage] = useState<string | null>(null);
  // Timers des étapes simulées en review — annulés au démontage / reset.
  const reviewTimers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const clearReviewTimers = useCallback(() => {
    reviewTimers.current.forEach(clearTimeout);
    reviewTimers.current = [];
  }, []);
  useEffect(() => clearReviewTimers, [clearReviewTimers]);

  const { availablePackaging, availableDrinks } = useCheckoutOptions(menu, selectedPriceIndex, setSelectedPackaging);

  // Emballage coché d'avance (`auto`) tant que le client n'a pas touché aux extras.
  // Commande du panier : sa propre sélection, jamais remplacée.
  const packagingTouched = useRef(false);
  const [resetCount, setResetCount] = useState(0);
  const chooseMode = !initialOrder;
  useEffect(() => {
    if (!chooseMode || packagingTouched.current) return;
    const auto = availablePackaging.filter((p: Embalage) => p.auto);
    setSelectedPackaging((prev) => (auto.length === 0 && prev.length === 0 ? prev : auto));
  }, [availablePackaging, chooseMode, resetCount]);
  const choosePackaging = useCallback<typeof setSelectedPackaging>((next) => {
    packagingTouched.current = true;
    setSelectedPackaging(next);
  }, []);

  // Heures par défaut si la boutique n'en a pas configuré
  const defaultHours = ["12:00", "13:00", "14:00", "18:00", "19:00", "20:00"];

  // Récupérer les heures de livraison depuis le menu/boutique si disponibles
  const availableHours = useMemo(() => {
    if (menu && (menu as any).deliveryHours && Array.isArray((menu as any).deliveryHours)) {
      return (menu as any).deliveryHours;
    }
    return defaultHours;
  }, [menu]);

  const resetCheckout = useCallback(() => {
    clearReviewTimers();
    setQuantity(1);
    setSelectedPriceIndex(1);
    setSelectedPackaging([]);
    packagingTouched.current = false;
    setResetCount((n) => n + 1);
    setSelectedDrinks([]);
    setDrinkQuantities({});
    setDelivery(new Livraison(true, 0, "standard"));
    setPaymentPhone('');
    setPaymentState('network_select');
    setLastOrderId(null);
    setIsInitialized(!initialOrder);
  }, [initialOrder, clearReviewTimers]);

  useEffect(() => {
    const currentId = initialOrder?.id;
    if (currentId && currentId !== lastOrderId) {
      setQuantity(initialOrder.quantity || 1);
      if (initialOrder.selectedPriceIndex) {
        setSelectedPriceIndex(initialOrder.selectedPriceIndex);
      }
      if (initialOrder.drink) {
        const initialD = availableDrinks.filter(d => initialOrder.drink.some((idr: any) => idr.name === d.type && idr.status === true));
        setSelectedDrinks(initialD);
      }
      if (initialOrder.extra) {
        const initialP = availablePackaging.filter(p => initialOrder.extra.some((ex: any) => ex.name === p.type && ex.status === true));
        setSelectedPackaging(initialP);
      }
      if (initialOrder.delivery || initialOrder.livraison) {
        const dData = initialOrder.delivery || initialOrder.livraison;
        const hasDelivery = !!dData.status && dData.type && dData.type !== 'aucune';
        const d = new Livraison(!!dData.status, 0);
        if (hasDelivery) {
          if (dData.type === 'time') d.type = 'standard';
          else if (dData.type === 'express') d.type = 'express';
          // La commande persiste `time` ("HH:mm") + `zone` séparément, alors que
          // `d.hour` attend "YYYY-MM-DD|HH:mm|lieu" (format lu par l'overlay
          // Période). On recompose donc, sinon la période/zone déjà choisie
          // n'apparaît pas sélectionnée à la réouverture.
          const rawHour = dData.time || dData.hour;
          if (rawHour) {
            d.hour = String(rawHour).includes("|")
              ? rawHour
              : [dData.date, rawHour, dData.zone].filter(Boolean).join("|");
          }
          if (dData.date) d.date = dData.date;
          if (dData.location || dData.address) d.address = dData.location || dData.address;
          if (dData.phone) d.phone = dData.phone;
          if (dData.voiceNoteUri) d.voiceNoteUri = dData.voiceNoteUri;
          if (dData.note) d.note = dData.note;
          // Express : la zone est persistée sous `zone` (cf. createOrder) ;
          // `expressLieu` n'existe que dans l'état local, d'où le fallback.
          const lieu = dData.expressLieu || (dData.type === "express" ? dData.zone : null);
          if (lieu) d.expressLieu = lieu;
          // Idem pour le prix : `expressPrix` est local, la commande ne porte
          // que `prix`. On le restaure dans le champ correspondant au type,
          // sinon le prix de livraison retombe à 0 à la réouverture.
          const savedPrix = Number(dData.expressPrix ?? dData.prix) || 0;
          if (savedPrix > 0) {
            if (d.type === "express") d.expressPrix = savedPrix;
            else d.prix = savedPrix;
          }
          // Le code bonus n'est JAMAIS restauré : il est à usage unique et déjà
          // consommé par la commande d'origine. Le réappliquer offrirait la
          // livraison indéfiniment à chaque réédition. Pour en bénéficier de
          // nouveau, le user resaisit un code → POST /bonus/verify tranche.
        } else {
          // Sur place : jour, heure de retrait et contact restaurés à la réouverture.
          d.type = 'aucune';
          if (dData.date) d.date = dData.date;
          if (dData.time) d.pickupTime = dData.time;
          if (dData.phone) d.phone = dData.phone;
        }
        setDelivery(d);
      }
      setLastOrderId(currentId);
      setIsInitialized(true);
    }
  }, [initialOrder, lastOrderId, availableDrinks, availablePackaging]);

  // Raccourci « x2 / x3 » du home (`restaurants/utils/quantityShortcuts.ts`) :
  // le menu arrive avec sa quantité. Seule la quantité change ; extras et
  // boissons restent comptés une fois (computeCheckoutPrices, inchangé).
  useEffect(() => {
    const preset = Number((menu as any)?.presetQuantity);
    if (!initialOrder && Number.isInteger(preset) && preset > 1) setQuantity(preset);
  }, [menu, initialOrder]);

  // Groupage : départ déjà payé → course offerte (loader sur la carte).
  useDeliveryGrouping(delivery, setDelivery, (menu as any)?.fastFoodId, userData?.uid);

  const prices = useMemo(
    () => computeCheckoutPrices({ menu, quantity, selectedPriceIndex, selectedPackaging, selectedDrinks, drinkQuantities, delivery }),
    [menu, quantity, selectedPriceIndex, selectedPackaging, selectedDrinks, drinkQuantities, delivery],
  );

  const createOrder = useCallback((status: string = "pendingToBuy"): any | null => {
    if (!menu || !userData) return null;

    // Sauvegarder TOUS les extras/drinks du menu avec leur statut
    // (true = sélectionné, false = non sélectionné) pour pouvoir les réafficher à l'édition
    const selectedExtraNames = new Set(selectedPackaging.map(p => p.type));
    const selectedDrinkNames = new Set(selectedDrinks.map(d => d.type));

    const extraData = availablePackaging.map((pkg) => ({
      name: pkg.type,
      status: selectedExtraNames.has(pkg.type),
      prix: pkg.prix,
      ...(pkg.rawPrice != null && { rawPrice: pkg.rawPrice }),
    }));

    const drinkData = availableDrinks.map((drink) => ({
      name: drink.type,
      status: selectedDrinkNames.has(drink.type),
      prix: drink.prix,
      ...(drink.rawPrice != null && { rawPrice: drink.rawPrice }),
      quantite: drinkQuantities[drink.type] || 1,
    }));
    if (drinkData.length === 0)
      drinkData.push({ name: "Aucune", status: false, prix: 0, quantite: 0 });


    const mappedMenu = {
      id: (menu as any).id || (menu as any)._id || "unknown",
      fastFoodId: (menu as any).fastFoodId || (menu as any).idFastFood || "1",
      name: menu.titre,
      coverImage: menu.image,
      coverImageHasBackground: true,
      images: menu.images || [menu.image],
      // `rawPrice` (prix brut hors marge) accompagne chaque taille quand le
      // backend l'a fourni sur le menu. `menu.extra`/`menu.drink` ne sont plus
      // envoyés : le backend les a rendus optionnels et détient déjà le menu.
      // N prix (prices[]) : l'ordre est conservé, `selectedPriceIndex` y renvoie.
      prices: menuPriceOptions(menu).map(({ price, description, rawPrice, feePayer }) => ({
        price,
        description,
        ...(rawPrice != null && { rawPrice }),
        ...(feePayer && { feePayer }),
      })),
      status: menu.disponibilite === "active" || menu.disponibilite === "Disponible" ? "available" : "unavailable",
    };

    const hasDelivery = delivery.statut === true && delivery.type !== "aucune";

    let finalDeliveryType: string | undefined;
    if (hasDelivery) {
      finalDeliveryType = delivery.type === "standard" ? "time" : delivery.type;
    }

    let deliveryData: any = {
      status: hasDelivery,
      date: delivery.date || new Date().toISOString().split("T")[0],
    };

    // Numero de contact envoye aussi en RETRAIT : exige par le backend
    // (validateOrder : `delivery.phone` requis pour une commande en retrait).
    if (delivery.phone) deliveryData.phone = delivery.phone;
    // Sur place : heure de retrait (backend : `delivery.time` facultative en retrait).
    if (!hasDelivery && delivery.pickupTime) deliveryData.time = delivery.pickupTime;

    if (hasDelivery && finalDeliveryType) {
      deliveryData.type = finalDeliveryType;
      // Prix de livraison unique (le backend connaît le type via `type`).
      deliveryData.prix = prices.deliveryPrice;
      if (delivery.address) deliveryData.location = delivery.address;
      // Ville de livraison (ville du home) : code ville du numéro de commande (backend, migration 107).
      if (homeCityName) deliveryData.city = homeCityName;
      if (delivery.voiceNoteUri) deliveryData.voiceNoteUri = delivery.voiceNoteUri;
      if (delivery.note) deliveryData.note = delivery.note;

      // `delivery.hour` (standard) est au format "YYYY-MM-DD|HH:mm|lieu".
      // On en extrait l'heure (time) et le lieu (zone).
      if (finalDeliveryType === "time" && delivery.hour) {
        const parts = delivery.hour.split("|");
        const isDate = /^\d{4}-\d{2}-\d{2}$/.test(parts[0]);
        const heure = (isDate ? parts[1] : parts[0]) || "";
        const lieu = isDate ? parts[2] : parts[1];
        deliveryData.time = heure.replace("h", ":");
        if (lieu) deliveryData.zone = lieu;
      }
      // Express : la zone choisie (checkbox lieu/zone).
      if (finalDeliveryType === "express" && delivery.expressLieu) {
        deliveryData.zone = delivery.expressLieu;
      }
    }

    const clientData = {
      firstName: userData?.infos?.prenom || user?.displayName?.split(" ")[0] || user?.email?.split("@")[0] || "Client",
      lastName: userData?.infos?.nom || user?.displayName?.split(" ").slice(1).join(" ") || "",
      email: userData?.infos?.email || user?.email || "inconnu@email.com",
      phoneNumber: Number(userData?.infos?.numero) || 0,
    };

    const returnedOrder: any = {
      userId: userData?.uid || "unknown_user",
      fastFoodId: (menu as any).fastFoodId || (menu as any).idFastFood || "1",
      menu: mappedMenu,
      quantity,
      selectedPriceIndex,
      // Montant dû pour CETTE commande. La livraison y est incluse au tarif
      // normal, SAUF si un bonus s'applique : dans ce cas elle est exclue du
      // total (le vrai prix reste envoyé dans `delivery.prix` ci-dessus, le
      // livreur devant être payé). `amount` = Σ des `total` du panier.
      total: prices.displayTotal,
      userData: clientData,
      extra: extraData.length > 0 ? extraData : [{ name: "Aucun", status: false }],
      drink: drinkData,
      delivery: deliveryData,
      status,
    };

    // Code bonus livraison (saisi par le user ou issu de l'offre détectée) →
    // racine du payload, en clé plate `bonusCode`. Toujours envoyé si présent,
    // indépendamment de la gratuité (le prix de livraison sélectionné reste
    // dans deliveryData.prix dans tous les cas).
    if (hasDelivery && delivery.bonusCode) {
      returnedOrder.bonusCode = delivery.bonusCode;
    }
    // Regime de livraison vu (home) : refus `delivery_mode_changed` s'il a
    // bascule avant le paiement. Une commande du panier garde le sien.
    const seenDeliveryBy = (menu as any).deliveryBy ?? initialOrder?.deliveryBy;
    if (seenDeliveryBy) returnedOrder.deliveryBy = seenDeliveryBy;

    if (initialOrder) {
      if (initialOrder.id) {
        returnedOrder.id = initialOrder.id;
      }
      if (initialOrder.createdAt) {
        returnedOrder.createdAt = initialOrder.createdAt;
      }
    }

    return returnedOrder;
  }, [menu, userData, selectedPackaging, selectedDrinks, drinkQuantities, delivery, quantity, selectedPriceIndex, initialOrder, homeCityName]);

  useEffect(() => {
    if (onChange && menu && userData && isInitialized) {
      const order = createOrder();
      if (order) onChange(order);
    }
  }, [createOrder, onChange, menu, userData, drinkQuantities, isInitialized]);

  const validateStock = useCallback((): string | null => checkStock(menu, quantity), [menu, quantity]);
  const validateDelivery = useCallback((): string | null => checkDelivery(delivery, menu), [delivery, menu]);

  const ussdCode = paymentNetwork === 'orange' ? '#150#' : '*126#';

  const handlePaymentConfirm = useCallback(async (phone: string) => {
    if (!userData || !phone) {
      setPaymentError(t("Numéro de paiement requis"));
      return;
    }

    setPaymentError(null);
    setPaymentPhone(phone);
    // Source de vérité unique : on passe en "waiting" ici (et non en local dans
    // la capsule) pour que le resync vers "input" sur erreur fonctionne toujours.
    setPaymentState('waiting');

    // Commande complète à payer (le backend déduit le fastFoodId des items).
    const order = createOrder('pending');
    track('checkout_start', {
      ...((menu as any)?.fastFoodId ? { fastFoodId: String((menu as any).fastFoodId) } : {}),
      ...((menu as any)?.id ? { menuId: String((menu as any).id) } : {}),
      data: { total: prices.displayTotal },
    });

    try {
      const response = await axios.post(`${Config.apiUrl}/transaction`, {
        payBy: 'mobilemoney',
        amount: prices.displayTotal,
        phone: phone.replace(/\s/g, ''),
        network: paymentNetwork === 'orange' ? 'Orangemoney' : 'MTN',
        email: userData?.infos?.email || user?.email || 'user@yaammoo.com',
        userId: userData.uid,
        items: order ? [order] : [],
      });

      console.log('Transaction response:', response.data);

      // Version en review Apple : le backend l'annonce dans SA réponse
      // (`appleReviewMode: true`). Il a déjà créé la commande de façon
      // synchrone — aucun paiement réel, aucun verdict socket à attendre. On
      // déroule donc les étapes nous-mêmes pour montrer le parcours complet.
      if (response.data.appleReviewMode === true) {
        setUssdMessage(t("Vérification du paiement..."));
        setPaymentState('ussd_sent');
        reviewTimers.current.push(
          setTimeout(() => setPaymentState('success'), REVIEW_STEP_MS),
          setTimeout(() => setPaymentState('success_created'), REVIEW_STEP_MS * 2),
        );
        return;
      }

      // Cas A — USSD envoyé : afficher le message du backend, écouter le socket
      if (response.data.status === 'ussd_sent' || response.data.success === true) {
        // Verdict déjà reçu par socket pendant la requête (refus immédiat) : ne pas
        // remettre l'écran en attente USSD.
        if (paymentStateRef.current !== 'waiting') return;
        setUssdMessage(response.data.message);
        setPaymentState('ussd_sent');
        // Le socket commence à écouter directement dans cet état
      } else {
        // Cas C — validation backend échouée : message est un tableau [{ field, message }]
        const raw = response.data.message;
        const message = Array.isArray(raw)
          ? raw.map((e: any) => e?.message).filter(Boolean).join(' • ') || t("Erreur paiement")
          : raw || t("Erreur paiement");
        // Le délai d'attente est déjà inclus dans le message du backend.
        setPaymentError(message);
        setPaymentState('input');
      }
    } catch (error: any) {
      // Refus 422 du pre-check : les boutiques du panier sont rechargees.
      const message = transactionErrorMessage(error);
      console.log('Payment error details:', error.response?.data);
      setPaymentError(message);
      setPaymentState('input');
    }
  }, [userData, paymentNetwork, prices.displayTotal, createOrder]);

  // Verdict pris en compte SEULEMENT si un paiement est en attente : un verdict
  // tardif (paiement précédent annulé, rejeu au reconnect) affichait un toast
  // « Paiement échoué » parasite avant le vrai message.
  const paymentStateRef = useRef(paymentState);
  paymentStateRef.current = paymentState;
  const handlePaymentVerdict = useCallback((data: any) => {
    if (paymentStateRef.current !== 'waiting' && paymentStateRef.current !== 'ussd_sent') return;
    if (data.status === 'successful') {
      // Paiement réussi → afficher "Création commande en cours" pendant 5s
      setPaymentState('success');
      setTimeout(() => {
        // Après 5s, afficher "Commande créée avec succès".
        // La fermeture des overlays + du checkout est gérée par le parent
        // (effet sur paymentState === 'success_created').
        // Ignoré si le paiement a été remis à zéro entre-temps (verdict reçu sheet fermé).
        if (paymentStateRef.current === 'success') setPaymentState('success_created');
      }, 5000);
    } else {
      // Échec : pas d'état "failed" dans l'overlay → retour direct à l'input.
      // Seul le toast top affiche l'erreur.
      setPaymentError(data.message || t("Paiement échoué"));
      setPaymentState('input');
    }
  }, []);

  return {
    quantity,
    setQuantity,
    selectedPriceIndex,
    setSelectedPriceIndex,
    selectedPackaging,
    setSelectedPackaging: choosePackaging,
    selectedDrinks,
    setSelectedDrinks,
    drinkQuantities,
    setDrinkQuantity: (type: string, qty: number) => {
      setDrinkQuantities(prev => ({ ...prev, [type]: qty }));
    },
    delivery,
    setDelivery,
    paymentPhone,
    setPaymentPhone,
    paymentNetwork,
    setPaymentNetwork,
    paymentState,
    setPaymentState,
    paymentError,
    setPaymentError,
    ussdCode,
    ussdMessage,
    setUssdMessage,
    handlePaymentConfirm,
    handlePaymentVerdict,
    registerPaymentHandler,
    unregisterPaymentHandler,
    availablePackaging,
    availableDrinks,
    availableHours,
    total: prices.total,
    menuPrice: prices.menuPrice,
    extrasPrice: prices.extrasPrice,
    drinksPrice: prices.drinksPrice,
    deliveryPrice: prices.deliveryPrice,
    // Affichage récap uniquement (livraison offerte). Requête inchangée.
    isDeliveryFree: prices.isDeliveryFree,
    displayDeliveryPrice: prices.displayDeliveryPrice,
    displayTotal: prices.displayTotal,
    createOrder,
    resetCheckout,
    validateDelivery,
    validateStock,
  };
};
