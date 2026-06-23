-- =====================================================================
-- Métrica de uso: carimbo de "visto por último" por usuário.
-- Atualizado pelo app cliente quando o usuário abre o app; o painel admin
-- conta quem teve atividade nas últimas 24h (e o total geral de usuários).
--
-- A policy "Users update own profile" já permite o usuário atualizar a
-- própria linha (incluindo esta coluna). A contagem no admin roda com
-- service_role.
-- =====================================================================

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS last_seen_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_profiles_last_seen
  ON public.profiles (last_seen_at);
