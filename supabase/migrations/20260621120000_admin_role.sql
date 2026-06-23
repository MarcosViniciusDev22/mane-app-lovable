-- =====================================================================
-- Admin: papel (role) por usuário em profiles.
-- 'user' (padrão) | 'admin'. Usado pelo guard da rota /admin.
--
-- A coluna é legível pelo próprio usuário (policy "Users view own profile"
-- já existente cobre SELECT de role). As queries da área admin rodam com
-- service_role no servidor; este role serve apenas para o guard decidir se
-- o usuário logado pode acessar /admin.
--
-- Para promover um usuário a admin (rodar no SQL Editor):
--   UPDATE public.profiles SET role = 'admin' WHERE email = 'voce@exemplo.com';
-- =====================================================================

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS role TEXT NOT NULL DEFAULT 'user';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'profiles_role_check'
  ) THEN
    ALTER TABLE public.profiles
      ADD CONSTRAINT profiles_role_check CHECK (role IN ('user', 'admin'));
  END IF;
END $$;
