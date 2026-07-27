"use client"

import React, { useState, useEffect, useRef } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  DatabaseIcon,
  Download02Icon,
  Upload02Icon,
  AlertCircleIcon,
  CheckmarkCircle02Icon,
  ArrowLeft02Icon,
  Settings02Icon,
} from "@hugeicons/core-free-icons";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { api } from "@/lib/api";
import { useAuthStore } from "@/features/auth/store/useAuthStore";
import { useRouter } from "next/navigation";

export default function ConfiguracionPage() {
  const user = useAuthStore((state) => state.user);
  const router = useRouter();

  // Route security guard: only system administrators
  useEffect(() => {
    if (user && user.role?.toUpperCase() !== "ADMIN") {
      router.replace("/dashboard");
    }
  }, [user, router]);

  // Export State
  const [isExporting, setIsExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const [exportSuccess, setExportSuccess] = useState(false);

  // Restore State
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isRestoring, setIsRestoring] = useState(false);
  const [restoreError, setRestoreError] = useState<string | null>(null);
  const [restoreSuccess, setRestoreSuccess] = useState(false);
  const [dragActive, setDragActive] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  // --- Export (Backup) Handler ---
  const handleExportBackup = async () => {
    setIsExporting(true);
    setExportError(null);
    setExportSuccess(false);

    try {
      const response = await api.get("/database/backup", {
        responseType: "blob",
      });

      const blob = new Blob([response.data], { type: "application/zip" });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;

      const dateStr = new Date().toISOString()
        .slice(0, 19)
        .replace(/T/, "-")
        .replace(/:/g, "");

      link.setAttribute("download", `backup-idealo-${dateStr}.zip`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);

      setExportSuccess(true);
      setTimeout(() => setExportSuccess(false), 5000);
    } catch (error: any) {
      console.log("Error al exportar respaldo:", error);
      setExportError(
        error.response?.data?.message || 
        "Ocurrió un error al intentar generar la copia de seguridad. Verifique la conexión con el servidor."
      );
    } finally {
      setIsExporting(false);
    }
  };

  // --- Restore Handler ---
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setSelectedFile(e.target.files[0]);
      setRestoreError(null);
      setRestoreSuccess(false);
    }
  };

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const file = e.dataTransfer.files[0];
      if (file.name.endsWith(".zip")) {
        setSelectedFile(file);
        setRestoreError(null);
        setRestoreSuccess(false);
      } else {
        setRestoreError("Únicamente se permiten archivos comprimidos en formato .zip");
      }
    }
  };

  const triggerFileInput = () => {
    fileInputRef.current?.click();
  };

  const handleRestoreBackup = async () => {
    if (!selectedFile) return;

    const confirmAction = window.confirm(
      "¡ATENCIÓN! La restauración es destructiva. Se vaciarán todas las tablas actuales y se reemplazarán con los datos del respaldo. ¿Desea continuar?"
    );

    if (!confirmAction) return;

    setIsRestoring(true);
    setRestoreError(null);
    setRestoreSuccess(false);

    const formData = new FormData();
    formData.append("file", selectedFile);

    try {
      await api.post("/database/restore", formData, {
        headers: {
          "Content-Type": "multipart/form-data",
        },
      });

      setRestoreSuccess(true);
      setSelectedFile(null);
      
      // Delay to show success state, then do a hard reload to dashboard to refresh all front-end state
      setTimeout(() => {
        window.location.href = "/dashboard";
      }, 3000);
    } catch (error: any) {
      console.log("Error al restaurar respaldo:", error);
      setRestoreError(
        error.response?.data?.message || 
        "Fallo en la descompresión o la integridad de la base de datos al procesar el archivo. Verifique el archivo de respaldo."
      );
    } finally {
      setIsRestoring(false);
    }
  };

  const formatBytes = (bytes: number): string => {
    if (bytes === 0) return "0 Bytes";
    const k = 1024;
    const sizes = ["Bytes", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i];
  };

  if (!user || user.role?.toUpperCase() !== "ADMIN") {
    return (
      <div className="flex h-[50vh] items-center justify-center">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    );
  }

  return (
    <div className="flex-1 space-y-6 pb-12">
      {/* Header Info */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <button
            onClick={() => router.push("/dashboard")}
            className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors mb-2 group font-medium"
          >
            <HugeiconsIcon icon={ArrowLeft02Icon} className="h-4 w-4 group-hover:-translate-x-0.5 transition-transform" />
            Volver al Dashboard
          </button>
          <h1 className="text-3xl font-bold tracking-tight text-foreground flex items-center gap-2">
            <HugeiconsIcon icon={Settings02Icon} className="h-8 w-8 text-primary" />
            Administración de Base de Datos
          </h1>
          <p className="text-muted-foreground mt-1 text-sm md:text-base">
            Gestiona la copia de seguridad, descarga registros en formato ZIP con imágenes multimedia y restaura el estado del sistema.
          </p>
        </div>
      </div>

      {/* Main Grid */}
      <div className="grid gap-6 md:grid-cols-2">
        {/* Card 1: Backup */}
        <Card className="border border-border bg-card shadow-sm hover:shadow transition-all duration-300 flex flex-col">
          <CardHeader className="pb-4 border-b border-border/40">
            <CardTitle className="text-lg font-bold flex items-center gap-2 text-foreground">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <HugeiconsIcon icon={Download02Icon} className="h-4.5 w-4.5" />
              </div>
              Copia de Seguridad (Backup)
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-6 flex-1 flex flex-col justify-between space-y-6">
            <div className="space-y-4">
              <p className="text-sm text-muted-foreground leading-relaxed">
                Descarga un paquete comprimido **.zip** autocontenido que preserva el estado completo de tu sistema:
              </p>
              <ul className="text-xs text-muted-foreground space-y-2 pl-4 list-disc leading-relaxed">
                <li>Todos los registros relacionales de usuarios, artículos, categorías, pedidos, almacenes e inventarios en <code className="bg-muted px-1.5 py-0.5 rounded font-mono text-[11px] text-foreground">database.json</code>.</li>
                <li>Únicamente las imágenes activas y en uso (avatares de usuarios, imágenes de catálogo y categorías) en el directorio <code className="bg-muted px-1.5 py-0.5 rounded font-mono text-[11px] text-foreground">uploads/</code>.</li>
                <li>Exclusión automática de archivos multimedia huérfanos/basura para optimizar espacio.</li>
              </ul>
              <div className="rounded-xl border border-blue-500/10 bg-blue-500/5 p-3.5 flex items-start gap-2.5">
                <HugeiconsIcon icon={AlertCircleIcon} className="h-5 w-5 text-blue-500 shrink-0 mt-0.5" />
                <p className="text-xs text-blue-700 dark:text-blue-400 leading-normal">
                  **Sugerencia:** Se recomienda descargar una copia de seguridad antes de realizar cualquier cambio masivo en el catálogo o restauraciones del sistema.
                </p>
              </div>
            </div>

            <div className="pt-4 space-y-3">
              {exportError && (
                <div className="rounded-xl border border-rose-500/20 bg-rose-500/5 p-3.5 flex items-start gap-2.5">
                  <HugeiconsIcon icon={AlertCircleIcon} className="h-5 w-5 text-rose-500 shrink-0 mt-0.5" />
                  <span className="text-xs text-rose-600 dark:text-rose-400 font-medium leading-normal">{exportError}</span>
                </div>
              )}

              {exportSuccess && (
                <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-3.5 flex items-start gap-2.5 animate-fadeIn">
                  <HugeiconsIcon icon={CheckmarkCircle02Icon} className="h-5 w-5 text-emerald-500 shrink-0 mt-0.5" />
                  <span className="text-xs text-emerald-600 dark:text-emerald-400 font-medium leading-normal">
                    ¡Copia de seguridad generada y descargada correctamente!
                  </span>
                </div>
              )}

              <Button
                onClick={handleExportBackup}
                disabled={isExporting}
                className="w-full gap-2 rounded-xl h-11 px-4 font-semibold text-sm transition-all duration-300"
              >
                {isExporting ? (
                  <>
                    <div className="h-4 w-4 animate-spin rounded-full border-2 border-background border-t-transparent mr-1" />
                    Generando Respaldo...
                  </>
                ) : (
                  <>
                    <HugeiconsIcon icon={Download02Icon} className="h-5 w-5" />
                    Descargar Respaldo (.zip)
                  </>
                )}
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Card 2: Restore */}
        <Card className="border border-border bg-card shadow-sm hover:shadow transition-all duration-300 flex flex-col">
          <CardHeader className="pb-4 border-b border-border/40">
            <CardTitle className="text-lg font-bold flex items-center gap-2 text-foreground">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-500/10 text-amber-500">
                <HugeiconsIcon icon={Upload02Icon} className="h-4.5 w-4.5" />
              </div>
              Restaurar Copia de Seguridad
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-6 flex-1 flex flex-col justify-between space-y-6">
            <div className="space-y-4">
              <p className="text-sm text-muted-foreground leading-relaxed">
                Carga un archivo de respaldo **.zip** previamente descargado para sobrescribir el estado de la aplicación.
              </p>

              {/* Drag and Drop Zone */}
              <div
                onDragEnter={handleDrag}
                onDragOver={handleDrag}
                onDragLeave={handleDrag}
                onDrop={handleDrop}
                onClick={triggerFileInput}
                className={`border-2 border-dashed rounded-2xl p-6 text-center cursor-pointer transition-all duration-300 flex flex-col items-center justify-center min-h-[140px] ${
                  dragActive 
                    ? "border-primary bg-primary/5 scale-[0.99]" 
                    : selectedFile
                    ? "border-emerald-500/40 bg-emerald-500/5"
                    : "border-border hover:border-primary/50 bg-muted/20 hover:bg-muted/40"
                }`}
              >
                <input
                  type="file"
                  ref={fileInputRef}
                  onChange={handleFileChange}
                  accept=".zip"
                  className="hidden"
                />

                {selectedFile ? (
                  <div className="space-y-2">
                    <div className="h-10 w-10 rounded-xl bg-emerald-500/15 text-emerald-600 flex items-center justify-center mx-auto">
                      <HugeiconsIcon icon={DatabaseIcon} className="h-5 w-5" />
                    </div>
                    <p className="text-xs font-semibold text-foreground truncate max-w-[280px] mx-auto">
                      {selectedFile.name}
                    </p>
                    <p className="text-[10px] text-muted-foreground">
                      Tamaño: {formatBytes(selectedFile.size)}
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <div className="h-10 w-10 rounded-xl bg-muted border text-muted-foreground flex items-center justify-center mx-auto">
                      <HugeiconsIcon icon={Upload02Icon} className="h-5 w-5" />
                    </div>
                    <p className="text-xs font-semibold text-muted-foreground">
                      Arrastra tu archivo .zip aquí o haz clic para explorar
                    </p>
                    <p className="text-[10px] text-muted-foreground/60">
                      Soporta únicamente archivos de respaldo válidos en formato .zip
                    </p>
                  </div>
                )}
              </div>

              <div className="rounded-xl border border-amber-500/15 bg-amber-500/5 p-3.5 flex items-start gap-2.5">
                <HugeiconsIcon icon={AlertCircleIcon} className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
                <p className="text-xs text-amber-800 dark:text-amber-400 leading-normal font-medium">
                  **Advertencia Destructiva:** Este proceso eliminará de forma irreversible toda la información actual y las imágenes que no estén en uso.
                </p>
              </div>
            </div>

            <div className="pt-4 space-y-3">
              {restoreError && (
                <div className="rounded-xl border border-rose-500/20 bg-rose-500/5 p-3.5 flex items-start gap-2.5">
                  <HugeiconsIcon icon={AlertCircleIcon} className="h-5 w-5 text-rose-500 shrink-0 mt-0.5" />
                  <span className="text-xs text-rose-600 dark:text-rose-400 font-medium leading-normal">{restoreError}</span>
                </div>
              )}

              {restoreSuccess && (
                <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-3.5 flex items-start gap-2.5 animate-fadeIn">
                  <HugeiconsIcon icon={CheckmarkCircle02Icon} className="h-5 w-5 text-emerald-500 shrink-0 mt-0.5" />
                  <span className="text-xs text-emerald-600 dark:text-emerald-400 font-medium leading-normal">
                    ¡Base de datos restaurada correctamente! Redireccionando al dashboard...
                  </span>
                </div>
              )}

              <Button
                onClick={handleRestoreBackup}
                disabled={!selectedFile || isRestoring}
                variant={selectedFile ? "default" : "secondary"}
                className={`w-full gap-2 rounded-xl h-11 px-4 font-semibold text-sm transition-all duration-300 ${
                  selectedFile && !isRestoring ? "bg-emerald-600 hover:bg-emerald-500 text-white" : ""
                }`}
              >
                {isRestoring ? (
                  <>
                    <div className="h-4 w-4 animate-spin rounded-full border-2 border-background border-t-transparent mr-1" />
                    Procesando Restauración...
                  </>
                ) : (
                  <>
                    <HugeiconsIcon icon={Upload02Icon} className="h-5 w-5" />
                    Iniciar Restauración
                  </>
                )}
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
