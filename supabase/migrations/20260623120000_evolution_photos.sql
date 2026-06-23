-- =====================================================================
-- Acompanhamento de evolução: fotos persistentes do usuário (linha do tempo).
--
-- IMPORTANTE — diferença para 'fotos-temp':
--   - 'fotos-temp' guarda a foto da ANÁLISE só durante o checkout e a apaga
--     depois (promessa de privacidade "fotos excluídas após análise").
--   - 'evolucao' (abaixo) guarda fotos que o PRÓPRIO usuário decide registrar
--     para acompanhar o progresso ao longo do tempo. Ficam até o usuário
--     excluí-las (ou apagar a conta). Bucket privado, acessado só via
--     service role (signed URLs geradas no servidor).
-- =====================================================================

CREATE TABLE public.evolution_photos (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  storage_path TEXT NOT NULL,
  angulo TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.evolution_photos TO authenticated;
GRANT ALL ON public.evolution_photos TO service_role;
ALTER TABLE public.evolution_photos ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users view own evolution photos" ON public.evolution_photos
  FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users insert own evolution photos" ON public.evolution_photos
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users delete own evolution photos" ON public.evolution_photos
  FOR DELETE TO authenticated USING (auth.uid() = user_id);

CREATE INDEX idx_evolution_photos_user
  ON public.evolution_photos(user_id, created_at);

-- Bucket privado para as fotos de evolução. Sem políticas para
-- anon/authenticated: manipulado apenas pelo service role (supabaseAdmin),
-- que ignora RLS. As imagens são servidas ao usuário via signed URL.
INSERT INTO storage.buckets (id, name, public)
VALUES ('evolucao', 'evolucao', false)
ON CONFLICT (id) DO UPDATE SET public = false;
