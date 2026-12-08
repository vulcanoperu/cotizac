/**
 * Valida y comprime un logotipo en el navegador antes de guardarlo.
 * Objetivo: ≈100 KB. Formatos de salida compatibles con jsPDF (PNG o JPEG).
 */
export const LOGO_TARGET_BYTES = 100 * 1024
const MAX_INPUT_BYTES = 8 * 1024 * 1024
const MAX_SIDE = 480
const ACCEPTED = ['image/png', 'image/jpeg', 'image/webp']

export class LogoError extends Error {}

function dataUrlBytes(dataUrl: string): number {
  const base64 = dataUrl.split(',')[1] ?? ''
  return Math.ceil((base64.length * 3) / 4)
}

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      URL.revokeObjectURL(url)
      resolve(img)
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new LogoError('No pudimos abrir esta imagen. Prueba con otra en formato PNG o JPG.'))
    }
    img.src = url
  })
}

export async function compressLogo(file: File): Promise<string> {
  if (!ACCEPTED.includes(file.type)) throw new LogoError('Usa una imagen PNG, JPG o WEBP.')
  if (file.size > MAX_INPUT_BYTES) throw new LogoError('La imagen es muy pesada. Elige una de menos de 8 MB.')

  const img = await loadImage(file)
  const scale = Math.min(1, MAX_SIDE / Math.max(img.width, img.height))
  const w = Math.max(1, Math.round(img.width * scale))
  const h = Math.max(1, Math.round(img.height * scale))
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new LogoError('Tu navegador no permitió procesar la imagen.')

  ctx.drawImage(img, 0, 0, w, h)
  const png = canvas.toDataURL('image/png')
  if (dataUrlBytes(png) <= LOGO_TARGET_BYTES) return png

  // Sin transparencia: fondo blanco + JPEG con calidad descendente
  ctx.globalCompositeOperation = 'destination-over'
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, w, h)
  for (const q of [0.9, 0.8, 0.7, 0.6, 0.5]) {
    const jpg = canvas.toDataURL('image/jpeg', q)
    if (dataUrlBytes(jpg) <= LOGO_TARGET_BYTES) return jpg
  }
  return canvas.toDataURL('image/jpeg', 0.45)
}
