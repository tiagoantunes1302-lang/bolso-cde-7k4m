export async function comprimirFoto(arq: Blob, lado = 1280): Promise<Blob> {
  const url = URL.createObjectURL(arq)
  try {
    const img = new Image()
    img.src = url
    await img.decode()
    const k = Math.min(1, lado / Math.max(img.naturalWidth, img.naturalHeight))
    const c = document.createElement('canvas')
    c.width = Math.max(1, Math.round(img.naturalWidth * k))
    c.height = Math.max(1, Math.round(img.naturalHeight * k))
    c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height)
    return await new Promise((ok, erro) => c.toBlob((b) => (b ? ok(b) : erro(new Error('foto vazia'))), 'image/jpeg', 0.8))
  } finally {
    URL.revokeObjectURL(url)
  }
}
