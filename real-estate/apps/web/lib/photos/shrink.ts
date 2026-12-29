/**
 * Makes a photo from a phone small enough for the web, before it is sent. Drawing it
 * again also leaves out hidden details such as the place where it was taken.
 */
export async function shrinkPhoto(file: File) {
  const url = URL.createObjectURL(file)
  try {
    const image = new Image()
    image.src = url
    await image.decode()
    const draw = (longest: number, quality: number) => {
      const scale = Math.min(1, longest / Math.max(image.naturalWidth, image.naturalHeight))
      const canvas = document.createElement('canvas')
      canvas.width = Math.max(1, Math.round(image.naturalWidth * scale))
      canvas.height = Math.max(1, Math.round(image.naturalHeight * scale))
      const context = canvas.getContext('2d')
      if (!context) throw new Error('No canvas')
      context.fillStyle = '#fff'
      context.fillRect(0, 0, canvas.width, canvas.height)
      context.drawImage(image, 0, 0, canvas.width, canvas.height)
      return new Promise<Blob>((resolve, reject) =>
        canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('No picture'))), 'image/jpeg', quality),
      )
    }
    return { large: await draw(1600, 0.8), small: await draw(800, 0.72) }
  } finally {
    URL.revokeObjectURL(url)
  }
}
