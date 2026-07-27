import axios from "axios";
import { useAuthStore } from "@/features/auth/store/useAuthStore";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4500/api/v1";
export const SERVER_URL = process.env.NEXT_PUBLIC_SERVER_URL || "http://localhost:4500";

export const api = axios.create({
  baseURL: API_URL,
  headers: {
    "Content-Type": "application/json",
  },
});

export function getAvatarUrl(avatar: string | null | undefined): string {
  if (!avatar) return "";
  if (
    avatar.startsWith("http://") ||
    avatar.startsWith("https://") ||
    avatar.startsWith("data:") ||
    avatar.startsWith("blob:")
  ) {
    return avatar;
  }
  const cleanPath = avatar.startsWith("/") ? avatar : `/${avatar}`;
  return `${SERVER_URL}${cleanPath}`;
}

// Decodifica y verifica si el token está próximo a expirar en puro JS
function isTokenExpired(token: string | null): boolean {
  if (!token) return true;
  try {
    const base64Url = token.split(".")[1];
    const base64 = base64Url.replace(/-/g, "+").replace(/_/g, "/");
    const jsonPayload = decodeURIComponent(
      atob(base64)
        .split("")
        .map((c) => "%" + ("00" + c.charCodeAt(0).toString(16)).slice(-2))
        .join("")
    );
    const payload = JSON.parse(jsonPayload);
    if (!payload.exp) return false;
    // Refresca si expira en menos de 30 segundos
    return Date.now() >= payload.exp * 1000 - 30000;
  } catch {
    return true;
  }
}

let isRefreshing = false;
let failedQueue: any[] = [];

const processQueue = (error: any, token: string | null = null) => {
  failedQueue.forEach((prom) => {
    if (error) {
      prom.reject(error);
    } else {
      prom.resolve(token);
    }
  });
  failedQueue = [];
};

const performTokenRefresh = async (): Promise<string | null> => {
  const refreshToken = useAuthStore.getState().refreshToken;
  if (!refreshToken) return null;

  try {
    const response = await axios.post(`${API_URL}/auth/refresh`, {
      refreshToken,
    });
    const { access_token, refresh_token } = response.data;
    useAuthStore.getState().setTokens(access_token, refresh_token);
    return access_token;
  } catch (error) {
    useAuthStore.getState().logout();
    return null;
  }
};

// Interceptor de peticiones salientes (refresco preventivo)
api.interceptors.request.use(
  async (config) => {
    const state = useAuthStore.getState();
    let token = state.accessToken;

    if (token && isTokenExpired(token)) {
      if (!isRefreshing) {
        isRefreshing = true;
        try {
          const newToken = await performTokenRefresh();
          isRefreshing = false;
          processQueue(null, newToken);
          token = newToken;
        } catch (err) {
          isRefreshing = false;
          processQueue(err, null);
          token = null;
        }
      } else {
        // Espera a que termine el refresco que ya está en curso
        try {
          token = await new Promise((resolve, reject) => {
            failedQueue.push({ resolve, reject });
          });
        } catch (err) {
          token = null;
        }
      }
    }

    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Interceptor de respuestas (recuperación de 401)
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;

      if (!isRefreshing) {
        isRefreshing = true;
        try {
          const newToken = await performTokenRefresh();
          isRefreshing = false;
          processQueue(null, newToken);
          if (newToken) {
            originalRequest.headers.Authorization = `Bearer ${newToken}`;
            return api(originalRequest);
          }
        } catch (err) {
          isRefreshing = false;
          processQueue(err, null);
        }
      } else {
        try {
          const token = await new Promise((resolve, reject) => {
            failedQueue.push({ resolve, reject });
          });
          originalRequest.headers.Authorization = `Bearer ${token}`;
          return api(originalRequest);
        } catch (err) {
          return Promise.reject(err);
        }
      }
    }

    return Promise.reject(error);
  }
);
