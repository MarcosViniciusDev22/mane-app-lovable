-- =====================================================================
-- Maneapp — setup completo do banco (rodar no SQL Editor do Supabase)
-- 4 tabelas + RLS por usuário + trigger de perfil automático no signup.
-- Fotos NÃO são armazenadas (nem tabela, nem storage).
-- Baseado nas migrations originais do Lovable.
-- =====================================================================

-- ---------------------------------------------------------------------
-- profiles  (1 linha por usuário; id = auth.users.id)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID NOT NULL PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  nome TEXT,
  email TEXT,
  whatsapp TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users view own profile"   ON public.profiles;
DROP POLICY IF EXISTS "Users insert own profile" ON public.profiles;
DROP POLICY IF EXISTS "Users update own profile" ON public.profiles;
DROP POLICY IF EXISTS "Users delete own profile" ON public.profiles;
CREATE POLICY "Users view own profile"   ON public.profiles FOR SELECT TO authenticated USING (auth.uid() = id);
CREATE POLICY "Users insert own profile" ON public.profiles FOR INSERT TO authenticated WITH CHECK (auth.uid() = id);
CREATE POLICY "Users update own profile" ON public.profiles FOR UPDATE TO authenticated USING (auth.uid() = id) WITH CHECK (auth.uid() = id);
CREATE POLICY "Users delete own profile" ON public.profiles FOR DELETE TO authenticated USING (auth.uid() = id);

-- ---------------------------------------------------------------------
-- analyses
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.analyses (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  respostas_quiz JSONB,
  perfil_capilar TEXT,
  diagnostico TEXT,
  status TEXT NOT NULL DEFAULT 'aguardando_pagamento'
    CHECK (status IN (
      'aguardando_pagamento',
      'aguardando_questionario',
      'quiz_concluido',
      'processando',
      'pronto',
      'erro'
    )),
  pago BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.analyses TO authenticated;
GRANT ALL ON public.analyses TO service_role;
ALTER TABLE public.analyses ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users view own analyses"   ON public.analyses;
DROP POLICY IF EXISTS "Users insert own analyses" ON public.analyses;
DROP POLICY IF EXISTS "Users update own analyses" ON public.analyses;
DROP POLICY IF EXISTS "Users delete own analyses" ON public.analyses;
CREATE POLICY "Users view own analyses"   ON public.analyses FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users insert own analyses" ON public.analyses FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users update own analyses" ON public.analyses FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users delete own analyses" ON public.analyses FOR DELETE TO authenticated USING (auth.uid() = user_id);
CREATE INDEX IF NOT EXISTS idx_analyses_user ON public.analyses(user_id);

-- ---------------------------------------------------------------------
-- payments
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.payments (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  analysis_id UUID NOT NULL REFERENCES public.analyses(id) ON DELETE CASCADE,
  valor NUMERIC(10,2) NOT NULL,
  metodo TEXT,
  status TEXT NOT NULL DEFAULT 'pendente'
    CHECK (status IN ('pendente','aprovado','recusado')),
  mp_payment_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.payments TO authenticated;
GRANT ALL ON public.payments TO service_role;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users view own payments"   ON public.payments;
DROP POLICY IF EXISTS "Users insert own payments" ON public.payments;
DROP POLICY IF EXISTS "Users update own payments" ON public.payments;
DROP POLICY IF EXISTS "Users delete own payments" ON public.payments;
CREATE POLICY "Users view own payments"   ON public.payments FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users insert own payments" ON public.payments FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users update own payments" ON public.payments FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users delete own payments" ON public.payments FOR DELETE TO authenticated USING (auth.uid() = user_id);
CREATE INDEX IF NOT EXISTS idx_payments_user     ON public.payments(user_id);
CREATE INDEX IF NOT EXISTS idx_payments_analysis ON public.payments(analysis_id);

-- ---------------------------------------------------------------------
-- schedules
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.schedules (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  analysis_id UUID NOT NULL REFERENCES public.analyses(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  conteudo JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
-- Um cronograma por análise (idempotência atômica entre webhook e poller).
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'schedules_analysis_id_unique'
  ) THEN
    ALTER TABLE public.schedules
      ADD CONSTRAINT schedules_analysis_id_unique UNIQUE (analysis_id);
  END IF;
END $$;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.schedules TO authenticated;
GRANT ALL ON public.schedules TO service_role;
ALTER TABLE public.schedules ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users view own schedules"   ON public.schedules;
DROP POLICY IF EXISTS "Users insert own schedules" ON public.schedules;
DROP POLICY IF EXISTS "Users update own schedules" ON public.schedules;
DROP POLICY IF EXISTS "Users delete own schedules" ON public.schedules;
CREATE POLICY "Users view own schedules"   ON public.schedules FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users insert own schedules" ON public.schedules FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users update own schedules" ON public.schedules FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users delete own schedules" ON public.schedules FOR DELETE TO authenticated USING (auth.uid() = user_id);
CREATE INDEX IF NOT EXISTS idx_schedules_user     ON public.schedules(user_id);
CREATE INDEX IF NOT EXISTS idx_schedules_analysis ON public.schedules(analysis_id);

-- ---------------------------------------------------------------------
-- produtos  (catálogo global da IA; não pertence a um usuário)
-- Lista permitida que a IA usa para recomendar produtos no cronograma.
-- Editado pelo dono via Supabase Table Editor (sem CRUD no app).
-- Dados de seed: ver supabase/migrations/20260617120000_produtos_e_regras.sql
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.produtos (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  categoria TEXT NOT NULL,
  criterio_tecnico TEXT NOT NULL,
  nome_produto TEXT NOT NULL,
  descricao_produto TEXT,
  faixa_preco TEXT NOT NULL
    CHECK (faixa_preco IN ('custo-beneficio','intermediario','premium')),
  preco_referencia TEXT,
  perfil_aplicavel TEXT[] NOT NULL,
  link_afiliado TEXT,
  ativo BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_produtos_perfil    ON public.produtos USING gin (perfil_aplicavel);
CREATE INDEX IF NOT EXISTS idx_produtos_categoria ON public.produtos (categoria);
GRANT SELECT ON public.produtos TO authenticated;
GRANT ALL    ON public.produtos TO service_role;
ALTER TABLE public.produtos ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Authenticated read active produtos" ON public.produtos;
CREATE POLICY "Authenticated read active produtos"
  ON public.produtos FOR SELECT TO authenticated USING (ativo = true);

-- ---------------------------------------------------------------------
-- regras_produto  (ingredientes proibidos / valorizados — regras gerais)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.regras_produto (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  tipo TEXT NOT NULL CHECK (tipo IN ('proibido','valorizado')),
  regra TEXT NOT NULL,
  contexto TEXT
);
GRANT SELECT ON public.regras_produto TO authenticated;
GRANT ALL    ON public.regras_produto TO service_role;
ALTER TABLE public.regras_produto ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Authenticated read regras_produto" ON public.regras_produto;
CREATE POLICY "Authenticated read regras_produto"
  ON public.regras_produto FOR SELECT TO authenticated USING (true);

-- ---------------------------------------------------------------------
-- Trigger: cria perfil automaticamente quando um usuário faz signup.
-- SECURITY DEFINER para inserir mesmo com RLS ativo; lê metadados do signup.
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, nome, email, whatsapp)
  VALUES (
    NEW.id,
    NEW.raw_user_meta_data ->> 'nome',
    NEW.email,
    NEW.raw_user_meta_data ->> 'whatsapp'
  );
  RETURN NEW;
END;
$$;

-- Ninguém pode chamar a função diretamente; só o trigger a executa.
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
AFTER INSERT ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Fotos NÃO são armazenadas (sem tabela, sem storage): trafegam só na memória
-- do navegador até a IA e são descartadas.
