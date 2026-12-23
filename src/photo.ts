/** Assez pour reconnaître un emballage. La photo voyage avec le produit : elle doit rester très légère. */
const SIDE = 280
const QUALITY = 0.65

/** Réduit une photo. La redessiner retire aussi le lieu et la date que l'appareil y inscrit. */
export async function shrinkPhoto(file: Blob): Promise<string> {
  const image = await createImageBitmap(file)
  const scale = Math.min(1, SIDE / Math.max(image.width, image.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(image.width * scale))
  canvas.height = Math.max(1, Math.round(image.height * scale))
  const context = canvas.getContext('2d')!
  context.fillStyle = '#fff'
  context.fillRect(0, 0, canvas.width, canvas.height)
  context.drawImage(image, 0, 0, canvas.width, canvas.height)
  image.close()
  return canvas.toDataURL('image/jpeg', QUALITY)
}
