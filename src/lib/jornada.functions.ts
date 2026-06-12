import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

/**
 * Início da jornada (antes do quiz).
 *
 * No fluxo invertido, o cliente entra no quiz/fotos ANTES de pagar — e tudo
 * isso exige um usuário autenticado. Então coletamos nome/email/WhatsApp logo
 * no começo, criamos/achamos a conta e devolvemos uma credencial temporária
 * para o client logar (mesmo padrão usado no app). Captura o lead mesmo se ele
 * abandonar antes de pagar.
 *
 * NÃO marca nada como pago. O pagamento só acontece depois, na tela de
 * desbloqueio, e é o webhook que vira pago=true.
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

function gerarSenhaAleatoria(): string {
  // Senha aleatória de uso único, trafegada via HTTPS e usada só para o login.
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

export const iniciarJornada = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => {
    const result = inputSchema.safeParse(input);
    if (!result.success) {
      const msg = result.error.issues.map((i) => i.message).join(" • ");
      throw new Error(msg || "Dados inválidos");
    }
    return result.data;
  })
  .handler(async ({ data }) => {
    const { supabaseAdmin } =
      await import("@/integrations/supabase/client.server");

    // 1) Acha ou cria o usuário.
    const { data: existing, error: listErr } =
      await supabaseAdmin.auth.admin.listUsers();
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

    // 2) Garante o perfil.
    await supabaseAdmin.from("profiles").upsert(
      {
        id: userId,
        nome: data.nome,
        email: data.email,
        whatsapp: data.whatsapp,
      },
      { onConflict: "id" },
    );

    // 3) Reaproveita uma análise não-paga em aberto ou cria uma nova.
    const { data: emAberto } = await supabaseAdmin
      .from("analyses")
      .select("id, pago, status")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    const precisaNova =
      !emAberto || emAberto.pago || emAberto.status === "pronto";
    if (precisaNova) {
      const { error: insErr } = await supabaseAdmin.from("analyses").insert({
        user_id: userId,
        status: "aguardando_questionario",
        pago: false,
      });
      if (insErr) throw insErr;
    }

    // 4) Define senha temporária e devolve para o client logar via password.
    const password = gerarSenhaAleatoria();
    const { error: pwErr } = await supabaseAdmin.auth.admin.updateUserById(
      userId,
      {
        password,
        email_confirm: true,
      },
    );
    if (pwErr) throw pwErr;

    return { email: data.email, password };
  });
