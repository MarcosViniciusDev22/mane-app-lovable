// Compressão de imagem no client antes do upload.
// (A foto não trafega mais em memória — vai para o storage privado via
// salvarFotoTemp, pois precisa sobreviver à ida ao Mercado Pago.)

/**
 * Redimensiona e comprime uma imagem no client.
 * - máximo 1024px no lado maior
 * - JPEG qualidade ~0.8
 * Retorna data URL (base64).
 */
export async function processarImagem(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const maxLado = 1024;
  let { width, height } = bitmap;
  if (width > height && width > maxLado) {
    height = Math.round((height * maxLado) / width);
    width = maxLado;
  } else if (height >= width && height > maxLado) {
    width = Math.round((width * maxLado) / height);
    height = maxLado;
  }
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas não suportado neste dispositivo.");
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close?.();
  return canvas.toDataURL("image/jpeg", 0.8);
}
