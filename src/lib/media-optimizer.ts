export async function compressImage(file: File, maxWidth = 1600, maxHeight = 1600, quality = 0.75): Promise<string> {
  return new Promise((resolve, reject) => {
    if (typeof window === "undefined") {
      reject(new Error("Canvas compression is only available in the browser"))
      return
    }
    const img = new Image()
    img.src = URL.createObjectURL(file)
    img.onload = () => {
      let width = img.width
      let height = img.height

      if (width > maxWidth || height > maxHeight) {
        if (width > height) {
          height = Math.round((height * maxWidth) / width)
          width = maxWidth
        } else {
          width = Math.round((width * maxHeight) / height)
          height = maxHeight
        }
      }

      const canvas = document.createElement("canvas")
      canvas.width = width
      canvas.height = height
      const ctx = canvas.getContext("2d")
      if (!ctx) {
        reject(new Error("Could not get canvas context"))
        return
      }
      ctx.drawImage(img, 0, 0, width, height)
      
      const compressedDataUrl = canvas.toDataURL("image/jpeg", quality)
      URL.revokeObjectURL(img.src)
      resolve(compressedDataUrl)
    }
    img.onerror = (err) => {
      URL.revokeObjectURL(img.src)
      reject(err)
    }
  })
}

export async function extractVideoThumbnail(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (typeof window === "undefined") {
      reject(new Error("Video thumbnail extraction is only available in browser"))
      return
    }
    const video = document.createElement("video")
    video.src = URL.createObjectURL(file)
    video.currentTime = 0.5 // extract frame at 0.5s
    video.muted = true
    video.playsInline = true
    
    video.onseeked = () => {
      try {
        const canvas = document.createElement("canvas")
        canvas.width = video.videoWidth || 640
        canvas.height = video.videoHeight || 360
        const ctx = canvas.getContext("2d")
        if (!ctx) {
          reject(new Error("Could not get canvas context"))
          return
        }
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height)
        const dataUrl = canvas.toDataURL("image/jpeg", 0.7)
        URL.revokeObjectURL(video.src)
        resolve(dataUrl)
      } catch (err) {
        URL.revokeObjectURL(video.src)
        reject(err)
      }
    }
    video.onerror = (err) => {
      URL.revokeObjectURL(video.src)
      reject(err)
    }
  })
}

export function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.readAsDataURL(file)
    reader.onload = () => resolve(reader.result as string)
    reader.onerror = (err) => reject(err)
  })
}
