import { useEffect } from "react";
import { AppState } from "react-native";
import { useAuth } from "../features/auth/context/AuthContext";
import { useOnlineAccount } from "../hooks/useOnlineAccount";
import { useResetOnUserChange } from "../hooks/useResetOnUserChange";
import { socketService } from "./socket";
import { proveAccount } from "./socketProof";

/**
 * Compte de la connexion en direct : prouve en arriere-plan une fois l'app a l'ecran,
 * oublie des que le compte change.
 *
 * ⚠️ A appeler AVANT `useSocketEvents` : au changement de compte, la connexion se ferme
 * ici, puis se rouvre la-bas pour le nouveau compte.
 */
export function useSocketAccount(): void {
  const { userData } = useAuth();
  const onlineId = useOnlineAccount();

  // Sans cela, le telephone recevait encore les nouvelles du compte deconnecte.
  useResetOnUserChange(userData?.uid, () => {
    if (socketService.getSocket().active) socketService.disconnect();
  });

  useEffect(() => {
    if (!onlineId) return;
    const socket = socketService.getSocket();
    const prove = () => void proveAccount(onlineId);
    prove();
    socket.on("connect", prove);
    const app = AppState.addEventListener("change", (state) => {
      if (state === "active") prove();
    });
    return () => {
      socket.off("connect", prove);
      app.remove();
    };
  }, [onlineId]);
}
