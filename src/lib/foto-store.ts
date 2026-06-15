// Armazenamento em memória (módulo) da foto enviada.
// A foto NUNCA é persistida em banco ou storage — só trafega da tela de upload
// até a função de análise (IA) e é descartada. Some em reload.

export type FotoAnalise = {
  topo: string; // base64 data URL
  analysisId: string;
  criadoEm: number;
};

let memoria: FotoAnalise | null = null;

export function setFoto(f: FotoAnalise) {
  memoria = f;
}

export function getFoto(): FotoAnalise | null {
  return memoria;
}

export function limparFoto() {
  memoria = null;
}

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
