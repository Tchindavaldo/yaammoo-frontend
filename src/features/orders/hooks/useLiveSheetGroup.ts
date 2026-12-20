// Groupe d'une fiche commande ouverte (CartStatusPanel), relu EN DIRECT dans la liste :
// une commande qui change de liste (ex. livrée, passe dans « Terminé ») sort des puces tout
// de suite, et la fiche se ferme quand plus aucune commande du groupe n'est dans la liste.
import { useEffect, useMemo } from "react";
import { Commande } from "@/src/types";
import { FlatItem } from "../components/CartStatusPanel.parts";

export const useLiveSheetGroup = (
  items: FlatItem[],
  opened: Commande[],
  visible: boolean,
  close: () => void,
): Commande[] | null => {
  const ids = useMemo(() => opened.map((o) => o.id), [opened]);
  const live = useMemo(() => {
    if (!ids.length) return null;
    for (const it of items) {
      if (it.type === "order-card" && it.group.some((o) => ids.includes(o.id))) return it.group;
    }
    return null;
  }, [items, ids]);
  useEffect(() => {
    if (visible && ids.length > 0 && !live) close();
  }, [visible, ids.length, live]); // eslint-disable-line react-hooks/exhaustive-deps
  return live;
};
