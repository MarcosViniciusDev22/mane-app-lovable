// Helpers server-only para a foto temporária do checkout.
// A foto vive num bucket PRIVADO ('fotos-temp'), manipulado apenas pelo
// service role (supabaseAdmin) — nunca exposta publicamente.
//
// Caminho determinístico: fotos-temp/{analysisId}/topo.jpg
//
// Top-level import de client.server é seguro: este arquivo é .server.ts e
// nunca vai para o bundle do cliente.
import { supabaseAdmin } from "@/integrations/supabase/client.server";

const BUCKET = "fotos-temp";
const TTL_MS = 30 * 60 * 1000; // 30 minutos

function caminhoFoto(analysisId: string) {
  return `${analysisId}/topo.jpg`;
}

function extrairBase64(dataUrl: string): {
  contentType: string;
  bytes: Uint8Array;
} {
  const m = dataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/s);
  const contentType = m ? m[1] : "image/jpeg";
  const b64 = m ? m[2] : dataUrl;
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return { contentType, bytes };
}

/** Sobe a foto (data URL base64) para o bucket privado, sobrescrevendo. */
export async function uploadFotoTemp(
  analysisId: string,
  dataUrl: string,
): Promise<void> {
  const { contentType, bytes } = extrairBase64(dataUrl);
  const { error } = await supabaseAdmin.storage
    .from(BUCKET)
    .upload(caminhoFoto(analysisId), bytes, { contentType, upsert: true });
  if (error) throw error;
}

/** Lê a foto do bucket privado e devolve como data URL base64 (ou null se não existir). */
export async function baixarFotoTempDataUrl(
  analysisId: string,
): Promise<string | null> {
  const { data, error } = await supabaseAdmin.storage
    .from(BUCKET)
    .download(caminhoFoto(analysisId));
  if (error || !data) return null;
  const buf = new Uint8Array(await data.arrayBuffer());
  let binary = "";
  for (let i = 0; i < buf.length; i++) binary += String.fromCharCode(buf[i]);
  const b64 = btoa(binary);
  const contentType = data.type || "image/jpeg";
  return `data:${contentType};base64,${b64}`;
}

/** Apaga a foto de uma análise (idempotente). */
export async function apagarFotoTemp(analysisId: string): Promise<void> {
  await supabaseAdmin.storage.from(BUCKET).remove([caminhoFoto(analysisId)]);
}

/**
 * Varredura oportunista: apaga fotos órfãs com mais de 30 min.
 * Chamada em todo upload novo e em todo POST do webhook — não depende de cron.
 * Cada análise é uma "pasta" no bucket; listamos a raiz e checamos created_at.
 */
export async function varrerFotosOrfas(): Promise<number> {
  const limite = Date.now() - TTL_MS;
  let removidas = 0;
  try {
    const { data: pastas, error } = await supabaseAdmin.storage
      .from(BUCKET)
      .list("", { limit: 1000 });
    if (error || !pastas) return 0;

    for (const pasta of pastas) {
      // Lista o conteúdo da "pasta" (analysisId) para ler o created_at do arquivo.
      const { data: arquivos } = await supabaseAdmin.storage
        .from(BUCKET)
        .list(pasta.name, { limit: 10 });
      if (!arquivos || arquivos.length === 0) continue;

      const velhos = arquivos.filter((a) => {
        const criado = a.created_at ? new Date(a.created_at).getTime() : 0;
        return criado > 0 && criado < limite;
      });
      if (velhos.length === 0) continue;

      const paths = velhos.map((a) => `${pasta.name}/${a.name}`);
      const { error: rmErr } = await supabaseAdmin.storage
        .from(BUCKET)
        .remove(paths);
      if (!rmErr) removidas += paths.length;
    }
  } catch (err) {
    console.error("[fotos] varredura de órfãs falhou:", err);
  }
  return removidas;
}
