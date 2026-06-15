-- =====================================================================
-- Reversão para o fluxo original (pagamento → quiz → fotos → IA).
-- As fotos voltam a ficar só na memória do navegador, então não há mais
-- bucket temporário nem coluna de horário de upload.
--   - Remove a coluna analyses.foto_uploaded_at  (este SQL)
--   - O bucket 'fotos-temp' deve ser removido pela UI do Storage (o Supabase
--     bloqueia DELETE direto em storage.objects/buckets via SQL):
--     Dashboard → Storage → fotos-temp → esvaziar → Delete bucket.
-- (A constraint UNIQUE(analysis_id) em schedules é mantida.)
-- =====================================================================

ALTER TABLE public.analyses DROP COLUMN IF EXISTS foto_uploaded_at;
