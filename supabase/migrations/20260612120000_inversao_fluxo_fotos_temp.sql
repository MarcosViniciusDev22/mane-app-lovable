-- =====================================================================
-- Inversão do fluxo: quiz/fotos antes do pagamento.
-- - analyses.foto_uploaded_at: marca quando a foto temporária foi enviada
--   (usado para detectar/varrer fotos órfãs).
-- - bucket privado 'fotos-temp': guarda a foto SÓ durante o checkout,
--   apagada após a IA processar ou varrida se órfã (>30 min).
--   NUNCA público. Acesso apenas via service role (server).
-- =====================================================================

ALTER TABLE public.analyses
  ADD COLUMN IF NOT EXISTS foto_uploaded_at TIMESTAMPTZ;

-- Bucket privado para as fotos temporárias.
INSERT INTO storage.buckets (id, name, public)
VALUES ('fotos-temp', 'fotos-temp', false)
ON CONFLICT (id) DO UPDATE SET public = false;

-- Sem políticas para anon/authenticated: o bucket é manipulado apenas pelo
-- service role (supabaseAdmin), que ignora RLS. Assim nenhuma foto fica
-- acessível publicamente nem por outros usuários.
