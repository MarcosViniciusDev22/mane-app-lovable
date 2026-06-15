-- =====================================================================
-- Reversão para o fluxo original (pagamento → quiz → fotos → IA).
-- As fotos voltam a ficar só na memória do navegador, então não há mais
-- bucket temporário nem coluna de horário de upload.
--   - Remove a coluna analyses.foto_uploaded_at
--   - Esvazia e remove o bucket privado 'fotos-temp'
-- (A constraint UNIQUE(analysis_id) em schedules é mantida.)
-- =====================================================================

ALTER TABLE public.analyses DROP COLUMN IF EXISTS foto_uploaded_at;

DELETE FROM storage.objects WHERE bucket_id = 'fotos-temp';
DELETE FROM storage.buckets  WHERE id = 'fotos-temp';
