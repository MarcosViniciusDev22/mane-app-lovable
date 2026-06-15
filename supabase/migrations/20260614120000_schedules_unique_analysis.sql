-- =====================================================================
-- Idempotência atômica do cronograma: UNIQUE(analysis_id) em schedules.
-- Impede que webhook + poller (ou reenvios do Mercado Pago) criem dois
-- cronogramas para a mesma análise. gerarCronograma trata a violação como
-- "já gerado".
-- =====================================================================

-- 1) Remove duplicatas pré-existentes (mantém uma linha por analysis_id),
--    senão a criação da constraint falharia.
DELETE FROM public.schedules a
USING public.schedules b
WHERE a.analysis_id = b.analysis_id
  AND a.ctid < b.ctid;

-- 2) Cria a constraint de unicidade (idempotente).
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'schedules_analysis_id_unique'
  ) THEN
    ALTER TABLE public.schedules
      ADD CONSTRAINT schedules_analysis_id_unique UNIQUE (analysis_id);
  END IF;
END $$;
