"use client";

import * as React from "react";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { useAuthStore } from "@/features/auth/store/useAuthStore";
import { api } from "@/lib/api";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import Image from "next/image";
import { ViewIcon, ViewOffSlashIcon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

// Zod validation schema
const loginSchema = z.object({
  docType: z.enum(["V", "E"]),
  cedula: z
    .string()
    .min(5, "La cédula debe tener al menos 5 dígitos")
    .max(10, "La cédula no puede exceder los 10 dígitos")
    .regex(/^\d+$/, "La cédula solo debe contener números"),
  password: z
    .string()
    .min(6, "La contraseña debe tener al menos 6 caracteres"),
});

type LoginFormValues = z.infer<typeof loginSchema>;

export default function LoginPage() {
  const router = useRouter();
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);

  const accessToken = useAuthStore((state) => state.accessToken);
  const [isHydrated, setIsHydrated] = useState(false);

  // Monitor store hydration on the client
  useEffect(() => {
    setIsHydrated(true);
  }, []);

  // Pre-emptively redirect if there's already an active session
  useEffect(() => {
    if (isHydrated && accessToken) {
      router.replace("/dashboard");
    }
  }, [accessToken, isHydrated, router]);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      docType: "V",
      cedula: "",
      password: "",
    },
  });

  const { onChange: handleCedulaChange, ...cedulaProps } = register("cedula");

  const onSubmit = async (data: LoginFormValues) => {
    setIsLoading(true);
    setApiError(null);

    try {
      // Clear any previous stale session tokens before performing a new login
      useAuthStore.getState().logout();

      // Cast the document identity string into an integer required by the NestJS DTO validator
      const identityNum = parseInt(data.cedula, 10);

      // Perform standard login request
      const response = await api.post("/auth/login", {
        identityType: data.docType,
        identity: identityNum,
        password: data.password,
        origin: "WEB",
      });

      const { access_token, refresh_token } = response.data;

      // Persist the tokens in the Zustand store
      useAuthStore.getState().setTokens(access_token, refresh_token);

      // Fetch user details for current session
      const profileResponse = await api.get("/auth/profile");
      useAuthStore.getState().setUser(profileResponse.data);

      setIsLoading(false);
      setIsSuccess(true);
      toast.success("¡Bienvenido al sistema!");

      await new Promise((resolve) => setTimeout(resolve, 1000));
      router.push("/dashboard");
    } catch (err: any) {
      setIsLoading(false);
      console.log("Error en login:", err);

      const errMsg =
        err.response?.data?.message === "Credenciales incorrectas"
          ? "Cédula o contraseña incorrectas"
          : Array.isArray(err.response?.data?.message)
            ? err.response.data.message[0]
            : err.response?.data?.message || "Error al conectar con el servidor.";

      setApiError(errMsg);
      toast.error(errMsg);
    }
  };

  // Block rendering of login layout if we are already authenticated or still loading hydration
  if (!isHydrated || accessToken) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-zinc-50 dark:bg-zinc-950">
        <div className="flex flex-col items-center gap-3">
          <svg className="animate-spin h-8 w-8 text-zinc-900 dark:text-zinc-100" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
          </svg>
          <span className="text-xs text-muted-foreground font-medium animate-pulse">Verificando sesión...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center bg-zinc-50/40 px-4 py-12 transition-colors duration-300 dark:bg-zinc-950/40 bg-grid-pattern">
      {/* Subtle ambient light behind card */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 h-[350px] w-[350px] rounded-full bg-blue-500/5 blur-[80px] dark:bg-blue-600/10 pointer-events-none" />

      <div className="relative z-10 w-full max-w-[380px] flex flex-col items-center">
        {/* Brand logo positioned outside (above) the card */}
        <div className="mb-6 animate-in fade-in slide-in-from-top-3 duration-500">
          <Image
            src="/images/logo-with-name.png"
            alt="Idealo Logo"
            width={120}
            height={40}
            priority
            className="object-contain"
          />
        </div>

        {/* Login Card */}
        <Card className="w-full border-border bg-white/80 dark:bg-zinc-900/80 backdrop-blur-xs shadow-md">
          <CardHeader className="space-y-1 text-center pb-2">
            <CardTitle className="text-lg font-bold tracking-tight">
              Iniciar Sesión
            </CardTitle>
            <CardDescription className="text-xs text-muted-foreground">
              Accede al sistema administrativo idealo
            </CardDescription>
          </CardHeader>

          <CardContent className="pt-4">
            {isSuccess ? (
              <div className="flex flex-col items-center justify-center py-6 text-center animate-in fade-in zoom-in-95 duration-300">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-green-100 dark:bg-green-950/30 text-green-600 dark:text-green-400 mb-3 shadow-xs">
                  <svg
                    className="h-5 w-5"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth="2.5"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M5 13l4 4L19 7"
                    />
                  </svg>
                </div>
                <h3 className="text-base font-semibold">
                  Acceso Concedido
                </h3>
                <p className="text-xs text-muted-foreground mt-1">
                  Cargando panel de control...
                </p>
                <div className="w-20 bg-muted h-1 rounded-full overflow-hidden mt-3.5">
                  <div className="bg-green-500 h-full w-full rounded-full origin-left animate-loading-bar" />
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
                {apiError && (
                  <div className="p-3 text-xs bg-red-500/10 border border-red-500/20 text-red-600 dark:text-red-400 rounded-lg flex items-center gap-2 animate-in fade-in slide-in-from-top-1">
                    <svg className="h-4 w-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                    </svg>
                    <span>{apiError}</span>
                  </div>
                )}

                {/* Cédula de Identidad Input Group */}
                <div className="space-y-1.5">
                  <label
                    htmlFor="cedula"
                    className="text-xs font-semibold uppercase tracking-wider text-muted-foreground/80"
                  >
                    Cédula de Identidad
                  </label>
                  <div className="flex gap-2 items-start">
                    <div className="relative">
                      <select
                        id="docType"
                        {...register("docType")}
                        className="h-9 w-18 rounded-4xl border border-input bg-input/30 pl-3.5 pr-6 py-1 text-sm transition-colors outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 cursor-pointer text-zinc-900 dark:text-white appearance-none bg-[url('data:image/svg+xml;charset=utf-8,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 fill=%22none%22 viewBox=%220 0 24 24%22 stroke=%22currentColor%22 stroke-width=%222%22%3E%3Cpath stroke-linecap=%22round%22 stroke-linejoin=%22round%22 d=%22M19 9l-7 7-7-7%22/%3E%3C/svg%3E')] bg-[length:10px] bg-[right_8px_center] bg-no-repeat dark:bg-zinc-800/30"
                      >
                        <option value="V" className="bg-background text-foreground">V</option>
                        <option value="E" className="bg-background text-foreground">E</option>
                      </select>
                    </div>

                    <div className="flex-1">
                      <Input
                        id="cedula"
                        type="text"
                        placeholder="Número de cédula"
                        autoComplete="username"
                        {...cedulaProps}
                        onChange={(e) => {
                          e.target.value = e.target.value.replace(/\D/g, "");
                          handleCedulaChange(e);
                        }}
                        className={errors.cedula ? "border-destructive focus-visible:ring-destructive/20" : ""}
                      />
                    </div>
                  </div>
                  {errors.cedula && (
                    <p className="flex items-center gap-1.5 text-xs font-medium text-destructive mt-1 animate-in fade-in slide-in-from-top-1">
                      <svg className="h-3.5 w-3.5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                      </svg>
                      <span>{errors.cedula.message}</span>
                    </p>
                  )}
                </div>

                {/* Password field */}
                <div className="space-y-1.5">
                  <label
                    htmlFor="password"
                    className="text-xs font-semibold uppercase tracking-wider text-muted-foreground/80"
                  >
                    Contraseña
                  </label>
                  <div className="relative flex items-center">
                    <Input
                      id="password"
                      type={showPassword ? "text" : "password"}
                      placeholder="••••••••"
                      autoComplete="current-password"
                      {...register("password")}
                      className={`pr-10 ${errors.password ? "border-destructive focus-visible:ring-destructive/20" : ""
                        }`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 text-muted-foreground hover:text-foreground focus:outline-none transition-colors"
                      tabIndex={-1}
                    >
                      <HugeiconsIcon
                        icon={showPassword ? ViewOffSlashIcon : ViewIcon}
                        size={16}
                      />
                    </button>
                  </div>
                  {errors.password && (
                    <p className="flex items-center gap-1.5 text-xs font-medium text-destructive mt-1 animate-in fade-in slide-in-from-top-1">
                      <svg className="h-3.5 w-3.5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                      </svg>
                      <span>{errors.password.message}</span>
                    </p>
                  )}
                </div>

                {/* Submit button */}
                <Button
                  type="submit"
                  disabled={isLoading}
                  className="w-full h-9 mt-1 transition-transform active:scale-[0.985]"
                >
                  {isLoading ? (
                    <div className="flex items-center gap-2">
                      <svg
                        className="animate-spin h-4 w-4 text-primary-foreground"
                        fill="none"
                        viewBox="0 0 24 24"
                      >
                        <circle
                          className="opacity-25"
                          cx="12"
                          cy="12"
                          r="10"
                          stroke="currentColor"
                          strokeWidth="4"
                        />
                        <path
                          className="opacity-75"
                          fill="currentColor"
                          d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                        />
                      </svg>
                      <span>Verificando...</span>
                    </div>
                  ) : (
                    "Ingresar"
                  )}
                </Button>
              </form>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
