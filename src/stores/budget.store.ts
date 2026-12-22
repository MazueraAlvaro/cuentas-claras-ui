import { create } from "zustand";
import axios from "axios";
import { env } from "../config/env";
import { BudgetMonth, BudgetYear } from "../interfaces/budget.interface";

interface BudgetStore {
  year: BudgetYear | null;
  month: BudgetMonth | null;
  loading: boolean;
  error: string | null;
  loadYear: (year: number) => Promise<void>;
  loadMonth: (year: number, month: number) => Promise<void>;
}

const GENERIC_ERROR = "No se pudo cargar el presupuesto";

// The API answers 400 with { message } for a year or month out of range. Use
// it when it is there: "year must be between 2000 and 2100" tells the owner
// what to fix, and a generic string does not.
const messageOf = (error: unknown): string => {
  const data = (error as { response?: { data?: { message?: unknown } } })
    ?.response?.data?.message;
  if (typeof data === "string") return data;
  if (Array.isArray(data) && typeof data[0] === "string") return data[0];
  return GENERIC_ERROR;
};

// No cache: a year is twelve months of server work, but this is one owner
// opening one screen, and a cache that serves a stale figure for "how much is
// left" is worse than a spinner.
export const useBudgetStore = create<BudgetStore>((set) => ({
  year: null,
  month: null,
  loading: false,
  error: null,

  loadYear: async (year: number) => {
    set({ loading: true, error: null });
    try {
      const { data } = await axios.get<BudgetYear>(
        `${env?.REACT_APP_API_URL}/api/budget/${year}`
      );
      set({ year: data, loading: false, error: null });
    } catch (error) {
      set({ loading: false, error: messageOf(error) });
    }
  },

  loadMonth: async (year: number, month: number) => {
    set({ loading: true, error: null });
    try {
      const { data } = await axios.get<BudgetMonth>(
        `${env?.REACT_APP_API_URL}/api/budget/${year}/${month}`
      );
      set({ month: data, loading: false, error: null });
    } catch (error) {
      set({ loading: false, error: messageOf(error) });
    }
  },
}));
