import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

const BUCKET = "evolucao";
const SIGNED_TTL = 60 * 60; // 1h — tempo de vida da URL assinada

const registrarSchema = z.object({
  fotoBase64: z.string().min(50), // data URL base64 (foto já redimensionada no client)
  angulo: z.string().max(40).optional(),
});

const excluirSchema = z.object({
  id: z.string().uuid(),
});

// data URL -> { mime, bytes } para subir ao storage.
function decodificar(dataUrl: string): { mime: string; bytes: Buffer } {
  const m = dataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/s);
  if (!m) throw new Error("Imagem inválida.");
  return { mime: m[1], bytes: Buffer.from(m[2], "base64") };
}

// Estatísticas honestas a partir das datas dos registros.
function calcularStats(datas: string[]) {
  const registros = datas.length;
  if (registros === 0) return { registros: 0, dias: 0, sequencia: 0 };

  const ts = datas.map((d) => new Date(d).getTime()).sort((a, b) => a - b);
  const umDia = 86_400_000;
  const dias = Math.floor((Date.now() - ts[0]) / umDia) + 1;

  // Sequência = maior corrida de dias-calendário consecutivos com registro.
  const diasUnicos = Array.from(
    new Set(datas.map((d) => new Date(d).toISOString().slice(0, 10))),
  ).sort();
  let sequencia = 1;
  let melhor = 1;
  for (let i = 1; i < diasUnicos.length; i++) {
    const ant = new Date(diasUnicos[i - 1]).getTime();
    const cur = new Date(diasUnicos[i]).getTime();
    if (Math.round((cur - ant) / umDia) === 1) {
      sequencia += 1;
      melhor = Math.max(melhor, sequencia);
    } else {
      sequencia = 1;
    }
  }
  return { registros, dias, sequencia: melhor };
}

// Registra uma nova foto de evolução. A imagem viaja como base64 (igual ao
// fluxo da análise) e é gravada num bucket privado pelo service role.
export const registrarFotoEvolucao = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => registrarSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { supabaseAdmin } = await import(
      "@/integrations/supabase/client.server"
    );

    const { mime, bytes } = decodificar(data.fotoBase64);
    const ext = mime === "image/png" ? "png" : "jpg";
    const path = `${userId}/${crypto.randomUUID()}.${ext}`;

    const { error: upErr } = await supabaseAdmin.storage
      .from(BUCKET)
      .upload(path, bytes, { contentType: mime, upsert: false });
    if (upErr) throw upErr;

    // Linha via cliente do usuário (RLS garante user_id = dono).
    const { data: row, error: insErr } = await supabase
      .from("evolution_photos")
      .insert({ user_id: userId, storage_path: path, angulo: data.angulo })
      .select("id")
      .single();
    if (insErr) {
      // Limpa o objeto órfão se a linha falhou.
      await supabaseAdmin.storage.from(BUCKET).remove([path]);
      throw insErr;
    }

    return { id: row.id };
  });

// Lista as fotos do usuário (mais recentes primeiro), com URLs assinadas e
// estatísticas para a linha do tempo.
export const listarFotosEvolucao = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;

    const { data: rows, error } = await supabase
      .from("evolution_photos")
      .select("id, storage_path, angulo, created_at")
      .eq("user_id", userId)
      .order("created_at", { ascending: false });
    if (error) throw error;
    if (!rows || rows.length === 0) {
      return { fotos: [], stats: { registros: 0, dias: 0, sequencia: 0 } };
    }

    const { supabaseAdmin } = await import(
      "@/integrations/supabase/client.server"
    );
    const { data: signed } = await supabaseAdmin.storage
      .from(BUCKET)
      .createSignedUrls(
        rows.map((r) => r.storage_path),
        SIGNED_TTL,
      );

    const urlPorPath = new Map(
      (signed ?? []).map((s) => [s.path, s.signedUrl]),
    );

    const fotos = rows.map((r) => ({
      id: r.id,
      angulo: r.angulo,
      created_at: r.created_at,
      url: urlPorPath.get(r.storage_path) ?? null,
    }));

    const stats = calcularStats(rows.map((r) => r.created_at));
    return { fotos, stats };
  });

// Exclui uma foto de evolução (linha + objeto no storage).
export const excluirFotoEvolucao = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => excluirSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;

    // RLS garante que só enxergamos/excluímos a própria linha.
    const { data: row, error } = await supabase
      .from("evolution_photos")
      .select("id, storage_path")
      .eq("id", data.id)
      .eq("user_id", userId)
      .maybeSingle();
    if (error) throw error;
    if (!row) return { ok: true }; // já não existe

    const { supabaseAdmin } = await import(
      "@/integrations/supabase/client.server"
    );
    await supabaseAdmin.storage.from(BUCKET).remove([row.storage_path]);
    const { error: delErr } = await supabase
      .from("evolution_photos")
      .delete()
      .eq("id", row.id)
      .eq("user_id", userId);
    if (delErr) throw delErr;

    return { ok: true };
  });
