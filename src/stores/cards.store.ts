import { create } from "zustand";
import axios from "axios";
import { env } from "../config/env";
import {
  CreateCreditCardDTO,
  CreditCard,
  UpdateCreditCardDTO,
} from "../interfaces/creditCard.interface";

interface CardsStore {
  // null until the API has answered: "no cards" and "not known yet" must not
  // look the same.
  cards: CreditCard[] | null;
  error: string | null;
  loadCards: (includeArchived: boolean) => Promise<void>;
  createCard: (dto: CreateCreditCardDTO) => Promise<boolean>;
  updateCard: (id: number, dto: UpdateCreditCardDTO) => Promise<boolean>;
  setArchived: (id: number, archived: boolean) => Promise<boolean>;
  reset: () => void;
}

const url = () => `${env?.REACT_APP_API_URL}/api/transactions/credit-cards`;

// A reload can overlap the one before it, or the one after a change. Only the
// newest answer counts.
let latestLoad = 0;

// The reload after a change must ask for the same list the screen is showing.
let showingArchived = false;

const LOAD_ERROR =
  "No se pudieron consultar tus tarjetas. Puede que el servidor no esté disponible.";

export const useCardsStore = create<CardsStore>((set, get) => {
  // True once the API has accepted the change, even if reading the list again
  // fails: answering false would invite a retry that creates the card twice.
  const save = async (
    request: () => Promise<unknown>,
    failure: string
  ): Promise<boolean> => {
    set({ error: null });
    try {
      await request();
    } catch {
      set({ error: failure });
      return false;
    }
    await get().loadCards(showingArchived);
    // "Could not read your cards" alone would read as "it was not saved".
    if (get().error === LOAD_ERROR) {
      set({ error: "Se guardó, pero no se pudo actualizar la lista." });
    }
    return true;
  };

  return {
    cards: null,
    error: null,

    loadCards: async (includeArchived) => {
      const load = ++latestLoad;
      showingArchived = includeArchived;
      try {
        // The API only understands the text "true"; anything else is false.
        const { data } = await axios.get<CreditCard[]>(
          url(),
          includeArchived ? { params: { includeArchived: "true" } } : undefined
        );
        if (load === latestLoad) set({ cards: data, error: null });
      } catch {
        if (load === latestLoad) {
          set({ error: LOAD_ERROR });
        }
      }
    },

    createCard: (dto) =>
      save(() => axios.post(url(), dto), "No se pudo crear la tarjeta."),

    updateCard: (id, dto) =>
      save(
        () => axios.patch(`${url()}/${id}`, dto),
        "No se pudo guardar la tarjeta."
      ),

    setArchived: (id, archived) =>
      save(
        () => axios.patch(`${url()}/${id}`, { archived }),
        archived
          ? "No se pudo ocultar la tarjeta."
          : "No se pudo restaurar la tarjeta."
      ),

    reset: () => {
      latestLoad++;
      showingArchived = false;
      set({ cards: null, error: null });
    },
  };
});
