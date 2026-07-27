"use client"

import React, { useRef, useState, useEffect } from "react"
import { toast } from "sonner"
import { HugeiconsIcon } from "@hugeicons/react"
import { Delete02Icon, Camera01Icon, Image01Icon } from "@hugeicons/core-free-icons"
import { Button } from "./ui/button"
import { getAvatarUrl } from "@/lib/api"

interface ImageUploadOptimizerProps {
  width: number
  height: number
  quality?: number
  value?: string | null
  onChange: (file: Blob | null, previewUrl: string | null, isCleared: boolean) => void
  className?: string
}

export function ImageUploadOptimizer({
  width,
  height,
  quality = 0.85,
  value,
  onChange,
  className = "",
}: ImageUploadOptimizerProps) {
  const fileInputRef = useRef<HTMLInputElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)

  // Stable refs for props to avoid React effect dependency loops
  const onChangeRef = useRef(onChange)
  const qualityRef = useRef(quality)
  const widthRef = useRef(width)
  const heightRef = useRef(height)

  useEffect(() => {
    onChangeRef.current = onChange
  }, [onChange])

  useEffect(() => {
    qualityRef.current = quality
    widthRef.current = width
    heightRef.current = height
  }, [quality, width, height])

  // Previews & local files
  const [localPreview, setLocalPreview] = useState<string | null>(null)
  const [rawImageSrc, setRawImageSrc] = useState<string | null>(null)
  const [rawImage, setRawImage] = useState<HTMLImageElement | null>(null)
  const [isImageWider, setIsImageWider] = useState(false)

  // Drag-and-drop files state
  const [isFileDragging, setIsFileDragging] = useState(false)

  // Interactive Zoom & Pan (Panning) state
  const [zoom, setZoom] = useState(1)
  const [offset, setOffset] = useState({ x: 0, y: 0 })
  const [isPanning, setIsPanning] = useState(false)
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 })

  // Calculate aspect ratio dynamically
  const aspectRatio = width / height

  // Clean up object URLs to prevent memory leaks
  useEffect(() => {
    return () => {
      if (rawImageSrc) {
        URL.revokeObjectURL(rawImageSrc)
      }
    }
  }, [rawImageSrc])

  useEffect(() => {
    return () => {
      setLocalPreview((prev) => {
        if (prev) {
          URL.revokeObjectURL(prev)
        }
        return null
      })
    }
  }, [])

  // Helper: Aspect ratio & cover size calculation
  const getImageCoverSize = (img: HTMLImageElement, containerW: number, containerH: number) => {
    const srcRatio = img.naturalWidth / img.naturalHeight
    const targetRatio = containerW / containerH

    let baseW = containerW
    let baseH = containerH

    if (srcRatio > targetRatio) {
      baseW = containerH * srcRatio
      baseH = containerH
    } else {
      baseW = containerW
      baseH = containerW / srcRatio
    }

    return { width: baseW, height: baseH }
  }

  // Helper: Clamp offsets to prevent showing empty margins (gaps)
  const getClampedOffset = (
    x: number,
    y: number,
    zoomVal: number,
    img: HTMLImageElement,
    containerW: number,
    containerH: number
  ) => {
    const { width: baseW, height: baseH } = getImageCoverSize(img, containerW, containerH)
    const drawW = baseW * zoomVal
    const drawH = baseH * zoomVal

    const maxOffsetX = Math.max(0, (drawW - containerW) / 2)
    const minOffsetX = -maxOffsetX
    const maxOffsetY = Math.max(0, (drawH - containerH) / 2)
    const minOffsetY = -maxOffsetY

    return {
      x: Math.min(Math.max(x, minOffsetX), maxOffsetX),
      y: Math.min(Math.max(y, minOffsetY), maxOffsetY),
    }
  }

  // Canvas Optimizer draw & export
  const updateExportedBlob = (
    img: HTMLImageElement,
    zoomVal: number,
    offsetVal: { x: number; y: number }
  ) => {
    const container = containerRef.current
    if (!container) return

    const containerW = container.clientWidth
    const containerH = container.clientHeight
    const exportW = widthRef.current
    const exportH = heightRef.current

    const canvas = document.createElement("canvas")
    canvas.width = exportW
    canvas.height = exportH
    const ctx = canvas.getContext("2d")
    if (!ctx) return

    const scale = exportW / containerW
    const srcRatio = img.naturalWidth / img.naturalHeight
    const targetRatio = exportW / exportH

    let baseCanvasW = exportW
    let baseCanvasH = exportH

    if (srcRatio > targetRatio) {
      baseCanvasW = exportH * srcRatio
      baseCanvasH = exportH
    } else {
      baseCanvasW = exportW
      baseCanvasH = exportW / srcRatio
    }

    const drawCanvasW = baseCanvasW * zoomVal
    const drawCanvasH = baseCanvasH * zoomVal

    const canvasOffsetX = offsetVal.x * scale
    const canvasOffsetY = offsetVal.y * scale

    const dx = exportW / 2 - drawCanvasW / 2 + canvasOffsetX
    const dy = exportH / 2 - drawCanvasH / 2 + canvasOffsetY

    ctx.fillStyle = "#ffffff"
    ctx.fillRect(0, 0, exportW, exportH)
    ctx.drawImage(img, dx, dy, drawCanvasW, drawCanvasH)

    canvas.toBlob(
      (blob) => {
        if (blob) {
          const previewUrl = URL.createObjectURL(blob)
          setLocalPreview((prev) => {
            if (prev) {
              URL.revokeObjectURL(prev)
            }
            return previewUrl
          })
          onChangeRef.current(blob, previewUrl, false)
        }
      },
      "image/jpeg",
      qualityRef.current
    )
  }

  // Initial export on raw image load
  useEffect(() => {
    if (rawImage && containerRef.current) {
      updateExportedBlob(rawImage, zoom, offset)
    }
  }, [rawImage])

  // Mouse wheel scroll zoom
  useEffect(() => {
    const container = containerRef.current
    if (!container || !rawImage) return

    const handleWheel = (e: WheelEvent) => {
      e.preventDefault()
      const zoomStep = 0.05
      const direction = e.deltaY < 0 ? 1 : -1
      const nextZoom = Math.min(Math.max(zoom + direction * zoomStep, 1), 3)

      const clamped = getClampedOffset(
        offset.x,
        offset.y,
        nextZoom,
        rawImage,
        container.clientWidth,
        container.clientHeight
      )

      setZoom(nextZoom)
      setOffset(clamped)
      updateExportedBlob(rawImage, nextZoom, clamped)
    }

    container.addEventListener("wheel", handleWheel, { passive: false })
    return () => {
      container.removeEventListener("wheel", handleWheel)
    }
  }, [rawImage, zoom, offset])

  const processAndOptimizeImage = (file: File) => {
    if (!file.type.startsWith("image/")) {
      toast.error("Por favor, selecciona un archivo de imagen válido.")
      return
    }

    const objectUrl = URL.createObjectURL(file)
    setRawImageSrc(objectUrl)

    const img = new Image()
    img.onload = () => {
      setRawImage(img)
      const srcRatio = img.naturalWidth / img.naturalHeight
      const targetRatio = width / height
      setIsImageWider(srcRatio > targetRatio)
      setZoom(1)
      setOffset({ x: 0, y: 0 })
    }
    img.src = objectUrl
  }

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) {
      processAndOptimizeImage(file)
    }
  }

  const handleContainerClick = () => {
    fileInputRef.current?.click()
  }

  // Drag & drop files handlers
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault()
    setIsFileDragging(true)
  }

  const handleDragLeave = () => {
    setIsFileDragging(false)
  }

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    setIsFileDragging(false)
    const file = e.dataTransfer.files?.[0]
    if (file) {
      processAndOptimizeImage(file)
    }
  }

  const handleClearImage = (e: React.MouseEvent) => {
    e.stopPropagation()
    if (rawImageSrc) {
      URL.revokeObjectURL(rawImageSrc)
      setRawImageSrc(null)
    }
    setRawImage(null)
    setZoom(1)
    setOffset({ x: 0, y: 0 })

    if (localPreview) {
      URL.revokeObjectURL(localPreview)
      setLocalPreview(null)
    }
    if (fileInputRef.current) {
      fileInputRef.current.value = ""
    }
    onChange(null, null, true)
  }

  // Panning handlers
  const handleMouseDown = (e: React.MouseEvent) => {
    if (!rawImage) return
    e.preventDefault()
    setIsPanning(true)
    setDragStart({ x: e.clientX - offset.x, y: e.clientY - offset.y })
  }

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isPanning || !rawImage) return
    e.preventDefault()

    const container = containerRef.current
    if (!container) return

    const newX = e.clientX - dragStart.x
    const newY = e.clientY - dragStart.y

    const clamped = getClampedOffset(
      newX,
      newY,
      zoom,
      rawImage,
      container.clientWidth,
      container.clientHeight
    )

    setOffset(clamped)
  }

  const handleMouseUpOrLeave = () => {
    if (isPanning) {
      setIsPanning(false)
      if (rawImage) {
        updateExportedBlob(rawImage, zoom, offset)
      }
    }
  }

  // Touch Panning handlers
  const handleTouchStart = (e: React.TouchEvent) => {
    if (!rawImage || e.touches.length !== 1) return
    const touch = e.touches[0]
    setIsPanning(true)
    setDragStart({ x: touch.clientX - offset.x, y: touch.clientY - offset.y })
  }

  const handleTouchMove = (e: React.TouchEvent) => {
    if (!isPanning || !rawImage || e.touches.length !== 1) return
    const touch = e.touches[0]
    const container = containerRef.current
    if (!container) return

    const newX = touch.clientX - dragStart.x
    const newY = touch.clientY - dragStart.y

    const clamped = getClampedOffset(
      newX,
      newY,
      zoom,
      rawImage,
      container.clientWidth,
      container.clientHeight
    )

    setOffset(clamped)
  }

  const handleTouchEnd = () => {
    if (isPanning) {
      setIsPanning(false)
      if (rawImage) {
        updateExportedBlob(rawImage, zoom, offset)
      }
    }
  }

  // Zoom Slider controls
  const handleSliderChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!rawImage) return
    const newZoom = parseFloat(e.target.value)

    const container = containerRef.current
    if (container) {
      const clamped = getClampedOffset(
        offset.x,
        offset.y,
        newZoom,
        rawImage,
        container.clientWidth,
        container.clientHeight
      )
      setOffset(clamped)
      setZoom(newZoom)
    }
  }

  const handleSliderChangeEnd = () => {
    if (rawImage) {
      updateExportedBlob(rawImage, zoom, offset)
    }
  }

  const handleResetCrop = () => {
    if (!rawImage) return
    setZoom(1)
    setOffset({ x: 0, y: 0 })
    updateExportedBlob(rawImage, 1, { x: 0, y: 0 })
  }

  const displayImage = localPreview || value

  return (
    <div className={`flex flex-col items-center gap-3 w-full ${className}`}>
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleFileChange}
        accept="image/*"
        className="hidden"
      />

      <div
        ref={containerRef}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        style={{ aspectRatio: `${aspectRatio}` }}
        className={`relative w-full rounded-2xl overflow-hidden border-2 transition-all duration-300 group shadow-inner flex items-center justify-center bg-muted/20 select-none
          ${isFileDragging ? "border-primary bg-primary/5 scale-98 ring-4 ring-primary/10" : "border-dashed border-border hover:border-primary hover:bg-muted/40"}
        `}
      >
        {rawImageSrc ? (
          <div
            className="absolute inset-0 overflow-hidden cursor-grab active:cursor-grabbing"
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUpOrLeave}
            onMouseLeave={handleMouseUpOrLeave}
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={handleTouchEnd}
            onClick={(e) => e.stopPropagation()}
          >
            {/* GPU accelerated visual crop preview */}
            <img
              src={rawImageSrc}
              alt="Crop Viewport"
              draggable={false}
              className="absolute pointer-events-none select-none max-w-none max-h-none"
              style={{
                left: "50%",
                top: "50%",
                width: isImageWider ? "auto" : "100%",
                height: isImageWider ? "100%" : "auto",
                transform: `translate(-50%, -50%) translate(${offset.x}px, ${offset.y}px) scale(${zoom})`,
              }}
            />

            {/* Circular framing guide (Premium mask effect) */}
            <div className="absolute inset-0 rounded-full border border-white/40 pointer-events-none z-10 shadow-[0_0_0_9999px_rgba(0,0,0,0.4)]" />

            {/* Remove button inside crop mode */}
            <Button
              type="button"
              onClick={handleClearImage}
              variant="destructive"
              size="icon"
              className="absolute top-2 right-2 h-7 w-7 rounded-xl shadow-md opacity-85 hover:opacity-100 transition-opacity z-20"
              title="Eliminar imagen"
            >
              <HugeiconsIcon icon={Delete02Icon} className="h-4 w-4" />
            </Button>
          </div>
        ) : displayImage ? (
          <>
            <img
              onClick={handleContainerClick}
              src={getAvatarUrl(displayImage)}
              alt="Preview"
              className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105 cursor-pointer"
            />
            {/* Hover change overlay */}
            <div
              onClick={handleContainerClick}
              className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex flex-col items-center justify-center gap-2 text-white font-medium text-xs cursor-pointer"
            >
              <HugeiconsIcon icon={Camera01Icon} className="h-6 w-6 animate-bounce" />
              <span>Cambiar imagen</span>
            </div>

            {/* Remove button */}
            <Button
              type="button"
              onClick={handleClearImage}
              variant="destructive"
              size="icon"
              className="absolute top-2 right-2 h-7 w-7 rounded-xl shadow-md opacity-85 hover:opacity-100 transition-opacity z-10"
              title="Eliminar imagen"
            >
              <HugeiconsIcon icon={Delete02Icon} className="h-4 w-4" />
            </Button>
          </>
        ) : (
          <div
            onClick={handleContainerClick}
            className="flex flex-col items-center text-center p-4 gap-2 text-muted-foreground transition-colors group-hover:text-primary w-full h-full justify-center cursor-pointer"
          >
            <div className="h-10 w-10 rounded-xl bg-muted flex items-center justify-center group-hover:bg-primary/10 transition-colors">
              <HugeiconsIcon icon={Image01Icon} className="h-5 w-5" />
            </div>
            <div className="space-y-0.5">
              <p className="text-xs font-bold">Subir Imagen</p>
              <p className="text-[10px] text-muted-foreground/80">Arrastra o haz clic</p>
            </div>
            <span className="text-[8px] font-semibold tracking-wider text-muted-foreground/60 uppercase">
              {width}x{height} PX (Aspect {width === height ? "1:1" : `${width}:${height}`})
            </span>
          </div>
        )}
      </div>

      {rawImage && (
        <div className="w-full flex flex-col gap-2 mt-1 px-1 select-none animate-in fade-in slide-in-from-top-1 duration-200">
          <div className="flex items-center gap-2">
            <span className="text-muted-foreground">
              {/* Zoom Out SVG */}
              <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0zM13 10H7" />
              </svg>
            </span>
            <input
              type="range"
              min={1}
              max={3}
              step={0.01}
              value={zoom}
              onChange={handleSliderChange}
              onMouseUp={handleSliderChangeEnd}
              onTouchEnd={handleSliderChangeEnd}
              onKeyUp={handleSliderChangeEnd}
              className="flex-1 h-1.5 bg-muted rounded-lg appearance-none cursor-pointer accent-primary focus:outline-none focus:ring-1 focus:ring-primary/30"
            />
            <span className="text-muted-foreground">
              {/* Zoom In SVG */}
              <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0zM10 7v6m3-3H7" />
              </svg>
            </span>
          </div>
          <div className="flex justify-between items-center text-[10px] text-muted-foreground/80 font-medium">
            <button
              type="button"
              onClick={handleContainerClick}
              className="hover:text-primary transition-colors hover:underline"
            >
              Cambiar imagen
            </button>
            <span>Zoom: {zoom.toFixed(2)}x</span>
            <button
              type="button"
              onClick={handleResetCrop}
              className="hover:text-primary transition-colors hover:underline"
            >
              Reestablecer
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
