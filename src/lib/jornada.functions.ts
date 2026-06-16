import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

/**
 * Cadastro (antes do funil).
 *
 * O cliente cria a conta com email + senha próprios. Criamos o usuário JÁ
 * confirmado (email_confirm) para manter o fluxo sem etapa de verificação por
 * email — em seguida o client faz signInWithPassword com a mesma senha.
 *
 * NÃO marca nada como pago. O pagamento acontece depois (tela de pagamento),
 * e é o webhook que vira pago=true. A criação/limpeza da jornada fica em
 * garantirNovaJornada (autenticada), chamada após o login.
 */
const cadastroSchema = z.object({
  email: z.string().trim().email("Email inválido").max(255).toLowerCase(),
  password: z
    .string()
    .min(8, "A senha precisa ter ao menos 8 caracteres")
    .max(72),
});

export const iniciarJornada = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => {
    const result = cadastroSchema.safeParse(input);
    if (!result.success) {
      const msg = result.error.issues.map((i) => i.message).join(" • ");
      throw new Error(msg || "Dados inválidos");
    }
    return result.data;
  })
  .handler(async ({ data }) => {
    const { supabaseAdmin } =
      await import("@/integrations/supabase/client.server");

    // Procura um usuário com esse email.
    const { data: existing, error: listErr } =
      await supabaseAdmin.auth.admin.listUsers();
    if (listErr) throw listErr;
    const existente = existing.users.find(
      (u: { email?: string | null }) => u.email?.toLowerCase() === data.email,
    );

    if (!existente) {
      // Novo cliente: cria a conta já confirmada (sem verificação por email).
      const { error: createErr } = await supabaseAdmin.auth.admin.createUser({
        email: data.email,
        password: data.password,
        email_confirm: true,
      });
      if (createErr) throw createErr;
    }
    // Se já existe, NÃO alteramos a senha (segurança). O client tentará logar
    // com a senha digitada; se estiver errada, a tela orienta a recuperar.

    return { email: data.email };
  });

/**
 * Inicia uma nova jornada para o usuário AUTENTICADO. Ponto único de "começar
 * (ou recomeçar) o cronograma": apaga o cronograma anterior e garante uma
 * análise em aberto para o funil (pagamento → quiz → fotos → processamento).
 *
 * Chamado no cadastro (logo após o login) e no botão "Refazer meu cronograma".
 */
export const garantirNovaJornada = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;

    // 1) Refazer: apaga os cronogramas (schedules) anteriores do usuário. A IA
    //    nunca lê schedules antigos — isso só limpa o cronograma já gerado para
    //    que a nova jornada comece do zero. analyses/payments ficam preservados.
    const { error: delErr } = await supabase
      .from("schedules")
      .delete()
      .eq("user_id", userId);
    if (delErr) throw delErr;

    // 2) Reaproveita uma análise não-paga em aberto ou cria uma nova.
    const { data: emAberto, error: selErr } = await supabase
      .from("analyses")
      .select("id, pago, status")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (selErr) throw selErr;

    const precisaNova =
      !emAberto || emAberto.pago || emAberto.status === "pronto";
    if (precisaNova) {
      const { error: insErr } = await supabase.from("analyses").insert({
        user_id: userId,
        status: "aguardando_questionario",
        pago: false,
      });
      if (insErr) throw insErr;
    }

    return { ok: true };
  });
