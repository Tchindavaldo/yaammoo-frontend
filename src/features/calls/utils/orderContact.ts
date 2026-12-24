import type { Commande } from "@/src/types";

/** Commande encore en route : livreur et client ont une raison de se parler. */
const OPEN = ["pending", "processing", "finished", "delivering"];

/** Un livreur est designe. Sans lui, la boutique livre elle-meme : personne a joindre ici. */
const hasDriver = (order: Commande): boolean =>
  !!order.driverId && order.driverId !== order.fastFoodId;

/** Memes regles que le serveur (chat et appels) : l'app ne propose que ce qu'il acceptera. */
export const canWriteAbout = (order: Commande): boolean =>
  hasDriver(order) && OPEN.includes(order.status);

export const canCallAbout = (order: Commande): boolean =>
  hasDriver(order) && order.status === "delivering";
