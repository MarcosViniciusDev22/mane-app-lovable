import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

/**
 * MODO DE TESTE — REMOVER ANTES DO LANÇAMENTO.
 *
 * Atalho para liberar acesso ao app sem passar pelo Mercado Pago.
 * Cria/encontra o usuário, marca a análise como paga e devolve credenciais
 * temporárias para o cliente logar direto durante o desenvolvimento.
 */

const inputSchema = z.object({
  nome: z.string().trim().min(2, "Nome muito curto").max(120),
  email: z.string().trim().email("Email inválido").max(255).toLowerCase(),
  whatsapp: z
    .string()
    .trim()
    .min(8, "WhatsApp inválido")
    .max(20)
    .regex(/^[0-9+\-\s()]+$/, "WhatsApp contém caracteres inválidos"),
});

const VALOR_CRONOGRAMA = 19.9;

export const liberarAcessoTeste = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => {
    const result = inputSchema.safeParse(input);
    if (!result.success) {
      const msg = result.error.issues.map((i) => i.message).join(" • ");
      throw new Error(msg || "Dados inválidos");
    }
    return result.data;
  })
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    // 1) Acha ou cria o usuário.
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data: existing, error: listErr } = await supabaseAdmin.auth.admin.listUsers();
    if (listErr) throw listErr;
    let userId = existing.users.find(
      (u: { email?: string | null }) => u.email?.toLowerCase() === data.email,
    )?.id as string | undefined;

    if (!userId) {
      const { data: created, error: createErr } =
        await supabaseAdmin.auth.admin.createUser({
          email: data.email,
          email_confirm: true,
          user_metadata: { nome: data.nome, whatsapp: data.whatsapp },
        });
      if (createErr) throw createErr;
      if (!created.user) throw new Error("Falha ao criar usuário");
      userId = created.user.id;
    }

    // 2) Garante profile.
    await supabaseAdmin
      .from("profiles")
      .upsert(
        { id: userId, nome: data.nome, email: data.email, whatsapp: data.whatsapp },
        { onConflict: "id" },
      );

    // 3) Reaproveita analysis existente ou cria uma marcada como paga.
    const { data: existingAnalysis } = await supabaseAdmin
      .from("analyses")
      .select("id")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    let analysisId = existingAnalysis?.id as string | undefined;
    if (analysisId) {
      await supabaseAdmin
        .from("analyses")
        .update({ pago: true, status: "aguardando_questionario" })
        .eq("id", analysisId);
    } else {
      const { data: created, error: insErr } = await supabaseAdmin
        .from("analyses")
        .insert({
          user_id: userId,
          pago: true,
          status: "aguardando_questionario",
        })
        .select("id")
        .single();
      if (insErr || !created) throw insErr ?? new Error("Falha ao criar análise");
      analysisId = created.id;
    }

    // Evita que uma tentativa pendente mais nova bloqueie o quiz no modo de teste.
    await supabaseAdmin
      .from("analyses")
      .update({ pago: true, status: "aguardando_questionario" })
      .eq("user_id", userId)
      .is("pago", false);

    // 4) Registra um payment marcado como aprovado (auditoria).
    await supabaseAdmin.from("payments").insert({
      user_id: userId,
      analysis_id: analysisId,
      valor: VALOR_CRONOGRAMA,
      status: "aprovado",
      metodo: "dev_bypass",
    });

    // 5) Define uma senha temporária conhecida para login direto via password.
    const tempPassword = `dev-bypass-${userId}`;
    const { error: pwErr } = await supabaseAdmin.auth.admin.updateUserById(userId, {
      password: tempPassword,
      email_confirm: true,
    });
    if (pwErr) throw pwErr;

    return {
      email: data.email,
      password: tempPassword,
    };
  });
