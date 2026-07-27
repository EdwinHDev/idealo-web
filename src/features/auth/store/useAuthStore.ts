import { create } from "zustand";
import { persist } from "zustand/middleware";

// ─── Permission IDs (debe coincidir con los IDs del backend) ───────────────
export type PermissionId = string; // e.g. "users:read", "orders:create"

// ─── User profile stored after login ──────────────────────────────────────
export interface User {
  id: string;
  firstName: string;
  lastName: string;
  identityType: "V" | "E";
  identity: number;
  /** System-level role enum: "admin" | "user" */
  role: string;
  address?: string;
  phone?: number | null;
  avatar?: string | null;
  createdAt: string;
  updatedAt: string;
  /** CustomRole assigned to the user */
  customRole?: {
    id: string;
    name: string;
    isSystem: boolean;
    permissions: { id: string; name: string; module: string }[];
  } | null;
}

interface AuthState {
  accessToken: string | null;
  refreshToken: string | null;
  user: User | null;
  /** Flat list of permission IDs extracted from customRole.permissions */
  permissions: PermissionId[];
  setTokens: (accessToken: string | null, refreshToken: string | null) => void;
  setUser: (user: User | null) => void;
  logout: () => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      accessToken: null,
      refreshToken: null,
      user: null,
      permissions: [],
      setTokens: (accessToken, refreshToken) => set({ accessToken, refreshToken }),
      setUser: (user) => {
        // Extract permission IDs from the user's customRole when saving
        const permissions: PermissionId[] =
          user?.customRole?.permissions?.map((p) => p.id) ?? [];
        set({ user, permissions });
      },
      logout: () => set({ accessToken: null, refreshToken: null, user: null, permissions: [] }),
    }),
    {
      name: "idealo-auth-storage",
    }
  )
);
