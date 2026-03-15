import { create } from "zustand";
import axios from "axios";
import { env } from "../config/env";

interface AuthUser {
  id: number;
  email: string;
  name: string;
}

interface AuthStore {
  token: string | null;
  user: AuthUser | null;
  login: (email: string, password: string) => Promise<void>;
  logout: () => void;
}

const TOKEN_KEY = "cc_token";

const setAxiosAuthHeader = (token: string | null) => {
  if (token) {
    axios.defaults.headers.common["Authorization"] = `Bearer ${token}`;
  } else {
    delete axios.defaults.headers.common["Authorization"];
  }
};

// Rehydrate token from localStorage on app start
const storedToken = localStorage.getItem(TOKEN_KEY);
setAxiosAuthHeader(storedToken);

export const useAuthStore = create<AuthStore>((set) => ({
  token: storedToken,
  user: null,

  login: async (email: string, password: string) => {
    const { data } = await axios.post(
      `${env?.REACT_APP_API_URL}/api/auth/login`,
      { email, password }
    );
    localStorage.setItem(TOKEN_KEY, data.access_token);
    setAxiosAuthHeader(data.access_token);
    set({ token: data.access_token, user: data.user });
  },

  logout: () => {
    localStorage.removeItem(TOKEN_KEY);
    setAxiosAuthHeader(null);
    set({ token: null, user: null });
  },
}));
