import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

// Retorna a análise mais recente do usuário + cronograma associado.
export const getMeuCronograma = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;

    const { data: analise, error: errA } = await supabase
      .from("analyses")
      .select("id, status, pago, perfil_capilar, diagnostico, created_at")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (errA) throw errA;
    if (!analise) return { analise: null, cronograma: null };

    const { data: cronograma, error: errC } = await supabase
      .from("schedules")
      .select("id, conteudo, created_at")
      .eq("analysis_id", analise.id)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (errC) throw errC;

    return { analise, cronograma };
  });
