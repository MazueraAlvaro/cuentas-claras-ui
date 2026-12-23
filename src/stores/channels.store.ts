import { create } from "zustand";
import axios from "axios";
import { env } from "../config/env";
import { LinkToken, UserChannel } from "../interfaces/channels.interface";

interface ChannelsStore {
  // null until the API has answered: "not linked" and "not known yet" must not
  // look the same, or the screen offers to connect a chat already connected.
  channels: UserChannel[] | null;
  error: string | null;
  loadChannels: () => Promise<void>;
  createLinkToken: () => Promise<LinkToken | null>;
  disconnect: (id: number) => Promise<void>;
  reset: () => void;
}

const url = () => `${env?.REACT_APP_API_URL}/api/transactions/channels`;

// A focus reload can overlap the one before it, or the one after a disconnect.
// Only the newest answer counts.
let latestLoad = 0;

export const useChannelsStore = create<ChannelsStore>((set, get) => ({
  channels: null,
  error: null,

  loadChannels: async () => {
    const load = ++latestLoad;
    try {
      const { data } = await axios.get<UserChannel[]>(url());
      if (load === latestLoad) set({ channels: data, error: null });
    } catch {
      if (load === latestLoad) {
        set({
          error:
            "No se pudo consultar tu conexión con Telegram. Puede que el servidor no esté disponible.",
        });
      }
    }
  },

  // The code is returned, not stored: this store outlives a logout, and a code
  // shown to the next person would link their chat to the previous account.
  createLinkToken: async () => {
    set({ error: null });
    try {
      const { data } = await axios.post<LinkToken>(`${url()}/link-tokens`, {
        channel: "TELEGRAM",
      });
      return data;
    } catch {
      set({
        error:
          "No se pudo generar el código. Inténtalo de nuevo en unos minutos.",
      });
      return null;
    }
  },

  disconnect: async (id: number) => {
    set({ error: null });
    try {
      await axios.delete(`${url()}/${id}`);
    } catch {
      set({
        error:
          "No se pudo desconectar Telegram. Inténtalo de nuevo en unos minutos.",
      });
      return;
    }
    await get().loadChannels();
  },

  // Forgets the channels when the screen closes, so whoever opens it next
  // never sees the previous account's state.
  reset: () => {
    latestLoad++;
    set({ channels: null, error: null });
  },
}));
