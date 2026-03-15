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
const USER_KEY = "cc_user";

const setAxiosAuthHeader = (token: string | null) => {
  if (token) {
    axios.defaults.headers.common["Authorization"] = `Bearer ${token}`;
  } else {
    delete axios.defaults.headers.common["Authorization"];
  }
};

const clearAuth = () => {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
  setAxiosAuthHeader(null);
};

// Rehydrate token and user from localStorage on app start
const storedToken = localStorage.getItem(TOKEN_KEY);
const storedUser = localStorage.getItem(USER_KEY);
setAxiosAuthHeader(storedToken);

// Global 401 interceptor — clears auth and redirects to login on expired/invalid token
axios.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      clearAuth();
      useAuthStore.setState({ token: null, user: null });
      window.location.href = "/login";
    }
    return Promise.reject(error);
  }
);

export const useAuthStore = create<AuthStore>((set) => ({
  token: storedToken,
  user: storedUser ? JSON.parse(storedUser) : null,

  login: async (email: string, password: string) => {
    const { data } = await axios.post(
      `${env?.REACT_APP_API_URL}/api/auth/login`,
      { email, password }
    );
    localStorage.setItem(TOKEN_KEY, data.access_token);
    localStorage.setItem(USER_KEY, JSON.stringify(data.user));
    setAxiosAuthHeader(data.access_token);
    set({ token: data.access_token, user: data.user });
  },

  logout: () => {
    clearAuth();
    set({ token: null, user: null });
  },
}));
