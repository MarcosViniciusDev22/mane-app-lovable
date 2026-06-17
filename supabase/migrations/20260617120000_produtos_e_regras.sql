-- =====================================================================
-- Maneapp — Fase 2B: catálogo de produtos + regras de ingredientes
-- Lista permitida que a IA usa para recomendar produtos no cronograma.
-- Editado pelo dono via Supabase Table Editor (sem CRUD no app).
-- Seed idempotente: só popula quando a tabela está vazia.
-- =====================================================================

-- ---------------------------------------------------------------------
-- produtos  (catálogo global; não pertence a um usuário)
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

-- Catálogo global: qualquer usuário autenticado lê os produtos ativos.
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
-- SEED (idempotente: só insere quando a tabela está vazia)
-- ---------------------------------------------------------------------
DO $seed$
BEGIN

IF (SELECT COUNT(*) FROM public.produtos) = 0 THEN
  INSERT INTO public.produtos
    (categoria, criterio_tecnico, nome_produto, descricao_produto, faixa_preco, preco_referencia, perfil_aplicavel)
  VALUES
  -- ===== PERFIL 01 — Fio Fino + Ressecamento + Frizz (fio_fino_ressecado) =====
  ('Shampoo', 'Sem sulfato agressivo (SLS/SLES). Fórmula hidratante, pH entre 4.5 e 5.5. Limpeza suave que não retira o óleo natural.',
     'Salon Line Meu Liso',     'Shampoo Nutritivo',     'custo-beneficio', 'até R$ 40',       ARRAY['fio_fino_ressecado']),
  ('Shampoo', 'Sem sulfato agressivo (SLS/SLES). Fórmula hidratante, pH entre 4.5 e 5.5. Limpeza suave que não retira o óleo natural.',
     'Lola Cosmetics Rapunzel', 'Shampoo Fortalecedor',  'custo-beneficio', 'até R$ 40',       ARRAY['fio_fino_ressecado']),
  ('Shampoo', 'Sem sulfato agressivo (SLS/SLES). Fórmula hidratante, pH entre 4.5 e 5.5. Limpeza suave que não retira o óleo natural.',
     'Wella Elements',          'Shampoo Renovador',     'intermediario',   'R$ 40 – R$ 120',  ARRAY['fio_fino_ressecado']),
  ('Shampoo', 'Sem sulfato agressivo (SLS/SLES). Fórmula hidratante, pH entre 4.5 e 5.5. Limpeza suave que não retira o óleo natural.',
     'Truss Equilibrium',       'Shampoo',               'intermediario',   'R$ 40 – R$ 120',  ARRAY['fio_fino_ressecado']),
  ('Shampoo', 'Sem sulfato agressivo (SLS/SLES). Fórmula hidratante, pH entre 4.5 e 5.5. Limpeza suave que não retira o óleo natural.',
     'Keune Care Satin Oil',    'Shampoo',               'premium',         'acima de R$ 120', ARRAY['fio_fino_ressecado']),
  ('Shampoo', 'Sem sulfato agressivo (SLS/SLES). Fórmula hidratante, pH entre 4.5 e 5.5. Limpeza suave que não retira o óleo natural.',
     'Kérastase Nutritive',     'Bain Satin',            'premium',         'acima de R$ 120', ARRAY['fio_fino_ressecado']),

  ('Condicionador', 'Rico em agentes umectantes (pantenol, glicerina, aloe vera). Leve o suficiente para não pesar o fio fino. Sela a cutícula sem silicone pesado.',
     'Aussie Miracle Moist',      'Condicionador',           'custo-beneficio', 'até R$ 40',       ARRAY['fio_fino_ressecado']),
  ('Condicionador', 'Rico em agentes umectantes (pantenol, glicerina, aloe vera). Leve o suficiente para não pesar o fio fino. Sela a cutícula sem silicone pesado.',
     'Lola Cosmetics Reparação',  'Condicionador',           'custo-beneficio', 'até R$ 40',       ARRAY['fio_fino_ressecado']),
  ('Condicionador', 'Rico em agentes umectantes (pantenol, glicerina, aloe vera). Leve o suficiente para não pesar o fio fino. Sela a cutícula sem silicone pesado.',
     'Wella Elements',            'Condicionador Renovador', 'intermediario',   'R$ 40 – R$ 120',  ARRAY['fio_fino_ressecado']),
  ('Condicionador', 'Rico em agentes umectantes (pantenol, glicerina, aloe vera). Leve o suficiente para não pesar o fio fino. Sela a cutícula sem silicone pesado.',
     'Truss Equilibrium',         'Condicionador',           'intermediario',   'R$ 40 – R$ 120',  ARRAY['fio_fino_ressecado']),
  ('Condicionador', 'Rico em agentes umectantes (pantenol, glicerina, aloe vera). Leve o suficiente para não pesar o fio fino. Sela a cutícula sem silicone pesado.',
     'Keune Care Satin Oil',      'Condicionador',           'premium',         'acima de R$ 120', ARRAY['fio_fino_ressecado']),
  ('Condicionador', 'Rico em agentes umectantes (pantenol, glicerina, aloe vera). Leve o suficiente para não pesar o fio fino. Sela a cutícula sem silicone pesado.',
     'Kérastase Nutritive',       'Fondant Magistral',       'premium',         'acima de R$ 120', ARRAY['fio_fino_ressecado']),

  ('Máscara de Hidratação', 'Alta concentração de agentes hidratantes. Sem proteína em excesso (evitar rigidez no fio fino). Tempo de ação mínimo de 10 minutos.',
     'Lola Morte Súbita',          'Máscara de Hidratação', 'custo-beneficio', 'até R$ 40',       ARRAY['fio_fino_ressecado']),
  ('Máscara de Hidratação', 'Alta concentração de agentes hidratantes. Sem proteína em excesso (evitar rigidez no fio fino). Tempo de ação mínimo de 10 minutos.',
     'Salon Line #todecacho',      'Máscara Hidratante',    'custo-beneficio', 'até R$ 40',       ARRAY['fio_fino_ressecado']),
  ('Máscara de Hidratação', 'Alta concentração de agentes hidratantes. Sem proteína em excesso (evitar rigidez no fio fino). Tempo de ação mínimo de 10 minutos.',
     'Wella Moisture Kick',        'Máscara Hidratante',    'intermediario',   'R$ 40 – R$ 120',  ARRAY['fio_fino_ressecado']),
  ('Máscara de Hidratação', 'Alta concentração de agentes hidratantes. Sem proteína em excesso (evitar rigidez no fio fino). Tempo de ação mínimo de 10 minutos.',
     'Truss Hydration',            'Máscara',               'intermediario',   'R$ 40 – R$ 120',  ARRAY['fio_fino_ressecado']),
  ('Máscara de Hidratação', 'Alta concentração de agentes hidratantes. Sem proteína em excesso (evitar rigidez no fio fino). Tempo de ação mínimo de 10 minutos.',
     'Keune Care Vital Nutrition', 'Máscara',               'premium',         'acima de R$ 120', ARRAY['fio_fino_ressecado']),
  ('Máscara de Hidratação', 'Alta concentração de agentes hidratantes. Sem proteína em excesso (evitar rigidez no fio fino). Tempo de ação mínimo de 10 minutos.',
     'Kérastase Nutritive',        'Masquintense',          'premium',         'acima de R$ 120', ARRAY['fio_fino_ressecado']),

  ('Leave-in', 'Sem álcool ressecante. Proteção térmica mínima de 150°C. Leve para não pesar. Vitamina E ou B5 como diferencial.',
     'Abduzido Leave-in',           'Proteção e Hidratação',     'custo-beneficio', 'até R$ 40',       ARRAY['fio_fino_ressecado']),
  ('Leave-in', 'Sem álcool ressecante. Proteção térmica mínima de 150°C. Leve para não pesar. Vitamina E ou B5 como diferencial.',
     'Salon Line S.O.S Cachos',     'Leave-in',                  'custo-beneficio', 'até R$ 40',       ARRAY['fio_fino_ressecado']),
  ('Leave-in', 'Sem álcool ressecante. Proteção térmica mínima de 150°C. Leve para não pesar. Vitamina E ou B5 como diferencial.',
     'B.URB Kendall',               'Leave-in Proteção Térmica', 'intermediario',   'R$ 40 – R$ 120',  ARRAY['fio_fino_ressecado']),
  ('Leave-in', 'Sem álcool ressecante. Proteção térmica mínima de 150°C. Leve para não pesar. Vitamina E ou B5 como diferencial.',
     'Truss Uso Obrigatório',       'Leave-in',                  'intermediario',   'R$ 40 – R$ 120',  ARRAY['fio_fino_ressecado']),
  ('Leave-in', 'Sem álcool ressecante. Proteção térmica mínima de 150°C. Leve para não pesar. Vitamina E ou B5 como diferencial.',
     'Keune Style Smooth Operator', 'Leave-in',                  'premium',         'acima de R$ 120', ARRAY['fio_fino_ressecado']),
  ('Leave-in', 'Sem álcool ressecante. Proteção térmica mínima de 150°C. Leve para não pesar. Vitamina E ou B5 como diferencial.',
     'Kérastase Nectar Thermique',  'Leave-in Térmico',          'premium',         'acima de R$ 120', ARRAY['fio_fino_ressecado']),

  ('Óleo Finalizador', 'Óleo leve, não comedogênico. Argan, jojoba ou rícino. Aplicar apenas nas pontas. Sem fragância artificial intensa.',
     'Don Alcides Óleo Barba Negra', 'Óleo Capilar',     'custo-beneficio', 'até R$ 40',       ARRAY['fio_fino_ressecado']),
  ('Óleo Finalizador', 'Óleo leve, não comedogênico. Argan, jojoba ou rícino. Aplicar apenas nas pontas. Sem fragância artificial intensa.',
     'Wella Oil Reflections Light',  'Óleo Capilar',     'intermediario',   'R$ 40 – R$ 120',  ARRAY['fio_fino_ressecado']),
  ('Óleo Finalizador', 'Óleo leve, não comedogênico. Argan, jojoba ou rícino. Aplicar apenas nas pontas. Sem fragância artificial intensa.',
     'Keune Care Satin Oil',         'Óleo Finalizador', 'premium',         'acima de R$ 120', ARRAY['fio_fino_ressecado']),
  ('Óleo Finalizador', 'Óleo leve, não comedogênico. Argan, jojoba ou rícino. Aplicar apenas nas pontas. Sem fragância artificial intensa.',
     'Kérastase Elixir Ultime',      'Óleo de Cabelo',   'premium',         'acima de R$ 120', ARRAY['fio_fino_ressecado']),

  -- ===== PERFIL 02 — Couro Oleoso + Anticaída (couro_oleoso_anticaida) =====
  ('Shampoo Regulador', 'Controle sebáceo sem ressecar. Ingredientes como zinco piritiona, ácido salicílico em baixa concentração ou chá verde. Sem sulfato agressivo. pH regulador.',
     'Dove Men+Care',              'Shampoo Controle de Oleosidade', 'custo-beneficio', 'até R$ 40',       ARRAY['couro_oleoso_anticaida']),
  ('Shampoo Regulador', 'Controle sebáceo sem ressecar. Ingredientes como zinco piritiona, ácido salicílico em baixa concentração ou chá verde. Sem sulfato agressivo. pH regulador.',
     'Lola Cosmetics Rapunzel',    'Shampoo sem sulfato',            'custo-beneficio', 'até R$ 40',       ARRAY['couro_oleoso_anticaida']),
  ('Shampoo Regulador', 'Controle sebáceo sem ressecar. Ingredientes como zinco piritiona, ácido salicílico em baixa concentração ou chá verde. Sem sulfato agressivo. pH regulador.',
     'Dercus Shampoo Anticaspa',   'Couro Cabeludo Oleoso',          'intermediario',   'R$ 40 – R$ 120',  ARRAY['couro_oleoso_anticaida']),
  ('Shampoo Regulador', 'Controle sebáceo sem ressecar. Ingredientes como zinco piritiona, ácido salicílico em baixa concentração ou chá verde. Sem sulfato agressivo. pH regulador.',
     'Schwarzkopf BC Scalp Genesis','Shampoo Oleosidade',            'intermediario',   'R$ 40 – R$ 120',  ARRAY['couro_oleoso_anticaida']),
  ('Shampoo Regulador', 'Controle sebáceo sem ressecar. Ingredientes como zinco piritiona, ácido salicílico em baixa concentração ou chá verde. Sem sulfato agressivo. pH regulador.',
     'Keune Care Derma Regulate',  'Shampoo',                        'premium',         'acima de R$ 120', ARRAY['couro_oleoso_anticaida']),
  ('Shampoo Regulador', 'Controle sebáceo sem ressecar. Ingredientes como zinco piritiona, ácido salicílico em baixa concentração ou chá verde. Sem sulfato agressivo. pH regulador.',
     'Kérastase Specifique',       'Bain Divalent',                  'premium',         'acima de R$ 120', ARRAY['couro_oleoso_anticaida']),

  ('Condicionador Leve', 'Fórmula leve, sem silicone pesado. Aplicar apenas no comprimento e pontas. Nunca na raiz. Hidratação sem pesar o fio.',
     'Dove Men+Care',              'Condicionador Hidratante', 'custo-beneficio', 'até R$ 40',       ARRAY['couro_oleoso_anticaida']),
  ('Condicionador Leve', 'Fórmula leve, sem silicone pesado. Aplicar apenas no comprimento e pontas. Nunca na raiz. Hidratação sem pesar o fio.',
     'Aussie Miracle Moist',       'Condicionador',            'custo-beneficio', 'até R$ 40',       ARRAY['couro_oleoso_anticaida']),
  ('Condicionador Leve', 'Fórmula leve, sem silicone pesado. Aplicar apenas no comprimento e pontas. Nunca na raiz. Hidratação sem pesar o fio.',
     'Wella Elements',             'Condicionador',            'intermediario',   'R$ 40 – R$ 120',  ARRAY['couro_oleoso_anticaida']),
  ('Condicionador Leve', 'Fórmula leve, sem silicone pesado. Aplicar apenas no comprimento e pontas. Nunca na raiz. Hidratação sem pesar o fio.',
     'Truss Equilibrium',          'Condicionador',            'intermediario',   'R$ 40 – R$ 120',  ARRAY['couro_oleoso_anticaida']),
  ('Condicionador Leve', 'Fórmula leve, sem silicone pesado. Aplicar apenas no comprimento e pontas. Nunca na raiz. Hidratação sem pesar o fio.',
     'Keune Care Vital Nutrition', 'Condicionador',            'premium',         'acima de R$ 120', ARRAY['couro_oleoso_anticaida']),
  ('Condicionador Leve', 'Fórmula leve, sem silicone pesado. Aplicar apenas no comprimento e pontas. Nunca na raiz. Hidratação sem pesar o fio.',
     'Kérastase Specifique',       'Condicionador Scalp',      'premium',         'acima de R$ 120', ARRAY['couro_oleoso_anticaida']),

  ('Minoxidil', 'Concentração 5% para homens. Solução ou espuma. Uso diário no couro cabeludo seco. Aguardar 4h antes de lavar. Não é cosmético — é medicamento de venda livre.',
     'Kirkland Minoxidil 5%',                 'Solução — importado', 'custo-beneficio', 'até R$ 60',       ARRAY['couro_oleoso_anticaida']),
  ('Minoxidil', 'Concentração 5% para homens. Solução ou espuma. Uso diário no couro cabeludo seco. Aguardar 4h antes de lavar. Não é cosmético — é medicamento de venda livre.',
     'Allovita Minoxidil 5%',                 'Solução Nacional',    'intermediario',   'R$ 60 – R$ 150',  ARRAY['couro_oleoso_anticaida']),
  ('Minoxidil', 'Concentração 5% para homens. Solução ou espuma. Uso diário no couro cabeludo seco. Aguardar 4h antes de lavar. Não é cosmético — é medicamento de venda livre.',
     'Regutop Minoxidil 5%',                  'Solução',             'intermediario',   'R$ 60 – R$ 150',  ARRAY['couro_oleoso_anticaida']),
  ('Minoxidil', 'Concentração 5% para homens. Solução ou espuma. Uso diário no couro cabeludo seco. Aguardar 4h antes de lavar. Não é cosmético — é medicamento de venda livre.',
     'Rogaine 5% Espuma',                     'Foam — importado',    'premium',         'acima de R$ 150', ARRAY['couro_oleoso_anticaida']),
  ('Minoxidil', 'Concentração 5% para homens. Solução ou espuma. Uso diário no couro cabeludo seco. Aguardar 4h antes de lavar. Não é cosmético — é medicamento de venda livre.',
     'Minoxidil Manipulado + Finasterida',    'Fórmula farmácia',    'premium',         'acima de R$ 150', ARRAY['couro_oleoso_anticaida']),

  ('Dermroller', 'Agulha entre 0.5mm e 1.0mm para uso doméstico. Titanio ou aço cirúrgico. Higienizar com álcool 70% antes e depois. Trocar a cada 3 meses.',
     'Dermroller 0.5mm',          'Farmácia — marca genérica',  'custo-beneficio', 'até R$ 30',      ARRAY['couro_oleoso_anticaida']),
  ('Dermroller', 'Agulha entre 0.5mm e 1.0mm para uso doméstico. Titanio ou aço cirúrgico. Higienizar com álcool 70% antes e depois. Trocar a cada 3 meses.',
     'Dr. Roller 0.5mm Titanio',  '192 agulhas',                'intermediario',   'R$ 30 – R$ 80',  ARRAY['couro_oleoso_anticaida']),
  ('Dermroller', 'Agulha entre 0.5mm e 1.0mm para uso doméstico. Titanio ou aço cirúrgico. Higienizar com álcool 70% antes e depois. Trocar a cada 3 meses.',
     'Dermaroller Médico 1.0mm',  'Aço cirúrgico certificado',  'premium',         'acima de R$ 80', ARRAY['couro_oleoso_anticaida']),

  ('Leave-in Leve', 'Fórmula ultra leve. Sem silicone pesado ou óleo na composição. Só no comprimento — nunca na raiz. Proteção básica sem acúmulo.',
     'Abduzido Leave-in',           'Fórmula Leve', 'custo-beneficio', 'até R$ 40',       ARRAY['couro_oleoso_anticaida']),
  ('Leave-in Leve', 'Fórmula ultra leve. Sem silicone pesado ou óleo na composição. Só no comprimento — nunca na raiz. Proteção básica sem acúmulo.',
     'B.URB Kendall',               'Leave-in',     'intermediario',   'R$ 40 – R$ 120',  ARRAY['couro_oleoso_anticaida']),
  ('Leave-in Leve', 'Fórmula ultra leve. Sem silicone pesado ou óleo na composição. Só no comprimento — nunca na raiz. Proteção básica sem acúmulo.',
     'Keune Style Smooth Operator', 'Leave-in',     'premium',         'acima de R$ 120', ARRAY['couro_oleoso_anticaida']),

  -- ===== PERFIL 03 — Cacheado (cacheado) =====
  ('Shampoo Sem Sulfato', 'Obrigatoriamente sem SLS e SLES. Fórmula co-wash ou shampoo suave. Preserva o óleo natural do cacho. pH entre 4.5 e 5.5.',
     'Salon Line #todecacho',         'Shampoo Sem Sulfato', 'custo-beneficio', 'até R$ 40',       ARRAY['cacheado']),
  ('Shampoo Sem Sulfato', 'Obrigatoriamente sem SLS e SLES. Fórmula co-wash ou shampoo suave. Preserva o óleo natural do cacho. pH entre 4.5 e 5.5.',
     'Lola Cosmetics Cachos Perfeitos','Shampoo',            'custo-beneficio', 'até R$ 40',       ARRAY['cacheado']),
  ('Shampoo Sem Sulfato', 'Obrigatoriamente sem SLS e SLES. Fórmula co-wash ou shampoo suave. Preserva o óleo natural do cacho. pH entre 4.5 e 5.5.',
     'Truss Cachos',                  'Shampoo',             'intermediario',   'R$ 40 – R$ 120',  ARRAY['cacheado']),
  ('Shampoo Sem Sulfato', 'Obrigatoriamente sem SLS e SLES. Fórmula co-wash ou shampoo suave. Preserva o óleo natural do cacho. pH entre 4.5 e 5.5.',
     'Wella NutriCurls',              'Shampoo',             'intermediario',   'R$ 40 – R$ 120',  ARRAY['cacheado']),
  ('Shampoo Sem Sulfato', 'Obrigatoriamente sem SLS e SLES. Fórmula co-wash ou shampoo suave. Preserva o óleo natural do cacho. pH entre 4.5 e 5.5.',
     'Keune Care Curl Control',       'Shampoo',             'premium',         'acima de R$ 120', ARRAY['cacheado']),
  ('Shampoo Sem Sulfato', 'Obrigatoriamente sem SLS e SLES. Fórmula co-wash ou shampoo suave. Preserva o óleo natural do cacho. pH entre 4.5 e 5.5.',
     'Kérastase Curl Manifesto',      'Shampoo',             'premium',         'acima de R$ 120', ARRAY['cacheado']),

  ('Condicionador para Cachos', 'Alta concentração de umectantes. Pode ser usado para co-wash nos dias sem shampoo. Detangling suave. Sem silicones não hidrossolúveis.',
     'Salon Line #todecacho',    'Condicionador', 'custo-beneficio', 'até R$ 40',       ARRAY['cacheado']),
  ('Condicionador para Cachos', 'Alta concentração de umectantes. Pode ser usado para co-wash nos dias sem shampoo. Detangling suave. Sem silicones não hidrossolúveis.',
     'Lola Minha Sereia',        'Condicionador', 'custo-beneficio', 'até R$ 40',       ARRAY['cacheado']),
  ('Condicionador para Cachos', 'Alta concentração de umectantes. Pode ser usado para co-wash nos dias sem shampoo. Detangling suave. Sem silicones não hidrossolúveis.',
     'Wella NutriCurls',         'Condicionador', 'intermediario',   'R$ 40 – R$ 120',  ARRAY['cacheado']),
  ('Condicionador para Cachos', 'Alta concentração de umectantes. Pode ser usado para co-wash nos dias sem shampoo. Detangling suave. Sem silicones não hidrossolúveis.',
     'Truss Cachos',             'Condicionador', 'intermediario',   'R$ 40 – R$ 120',  ARRAY['cacheado']),
  ('Condicionador para Cachos', 'Alta concentração de umectantes. Pode ser usado para co-wash nos dias sem shampoo. Detangling suave. Sem silicones não hidrossolúveis.',
     'Keune Care Curl Control',  'Condicionador', 'premium',         'acima de R$ 120', ARRAY['cacheado']),
  ('Condicionador para Cachos', 'Alta concentração de umectantes. Pode ser usado para co-wash nos dias sem shampoo. Detangling suave. Sem silicones não hidrossolúveis.',
     'Kérastase Curl Manifesto', 'Fondant',       'premium',         'acima de R$ 120', ARRAY['cacheado']),

  ('Máscara de Hidratação para Cachos', 'Hidratação intensa, sem proteína em excesso. Uso semanal. Mínimo 15 minutos de ação. Ingredientes umectantes em alta concentração.',
     'Lola Morte Súbita',        'Máscara',           'custo-beneficio', 'até R$ 40',       ARRAY['cacheado']),
  ('Máscara de Hidratação para Cachos', 'Hidratação intensa, sem proteína em excesso. Uso semanal. Mínimo 15 minutos de ação. Ingredientes umectantes em alta concentração.',
     'Salon Line #todecacho',    'Máscara Hidratante','custo-beneficio', 'até R$ 40',       ARRAY['cacheado']),
  ('Máscara de Hidratação para Cachos', 'Hidratação intensa, sem proteína em excesso. Uso semanal. Mínimo 15 minutos de ação. Ingredientes umectantes em alta concentração.',
     'Wella NutriCurls',         'Máscara',           'intermediario',   'R$ 40 – R$ 120',  ARRAY['cacheado']),
  ('Máscara de Hidratação para Cachos', 'Hidratação intensa, sem proteína em excesso. Uso semanal. Mínimo 15 minutos de ação. Ingredientes umectantes em alta concentração.',
     'Truss Cachos',             'Máscara',           'intermediario',   'R$ 40 – R$ 120',  ARRAY['cacheado']),
  ('Máscara de Hidratação para Cachos', 'Hidratação intensa, sem proteína em excesso. Uso semanal. Mínimo 15 minutos de ação. Ingredientes umectantes em alta concentração.',
     'Keune Care Curl Control',  'Máscara',           'premium',         'acima de R$ 120', ARRAY['cacheado']),
  ('Máscara de Hidratação para Cachos', 'Hidratação intensa, sem proteína em excesso. Uso semanal. Mínimo 15 minutos de ação. Ingredientes umectantes em alta concentração.',
     'Kérastase Curl Manifesto', 'Masque',            'premium',         'acima de R$ 120', ARRAY['cacheado']),

  ('Creme de Pentear', 'Define e sela o cacho. Sem álcool ressecante. Aplicar no cabelo molhado, mecha a mecha. Anti-frizz obrigatório. Sem fixação rígida.',
     'Lola Meu Cacho Minha Vida', 'Creme de Pentear',         'custo-beneficio', 'até R$ 40',       ARRAY['cacheado']),
  ('Creme de Pentear', 'Define e sela o cacho. Sem álcool ressecante. Aplicar no cabelo molhado, mecha a mecha. Anti-frizz obrigatório. Sem fixação rígida.',
     'Salon Line #todecacho',     'Creme de Pentear',         'custo-beneficio', 'até R$ 40',       ARRAY['cacheado']),
  ('Creme de Pentear', 'Define e sela o cacho. Sem álcool ressecante. Aplicar no cabelo molhado, mecha a mecha. Anti-frizz obrigatório. Sem fixação rígida.',
     'Wella NutriCurls',          'Creme Definidor',          'intermediario',   'R$ 40 – R$ 120',  ARRAY['cacheado']),
  ('Creme de Pentear', 'Define e sela o cacho. Sem álcool ressecante. Aplicar no cabelo molhado, mecha a mecha. Anti-frizz obrigatório. Sem fixação rígida.',
     'B.URB Kendall',             'Leave-in (dupla função)',  'intermediario',   'R$ 40 – R$ 120',  ARRAY['cacheado']),
  ('Creme de Pentear', 'Define e sela o cacho. Sem álcool ressecante. Aplicar no cabelo molhado, mecha a mecha. Anti-frizz obrigatório. Sem fixação rígida.',
     'Keune Care Curl Control',   'Creme',                    'premium',         'acima de R$ 120', ARRAY['cacheado']),
  ('Creme de Pentear', 'Define e sela o cacho. Sem álcool ressecante. Aplicar no cabelo molhado, mecha a mecha. Anti-frizz obrigatório. Sem fixação rígida.',
     'Kérastase Curl Manifesto',  'Crème de Jour',            'premium',         'acima de R$ 120', ARRAY['cacheado']),

  -- ===== PERFIL 04 — Cabelo com Química + Reconstrução (cabelo_com_quimica) =====
  ('Máscara de Reconstrução', 'Alta concentração de proteínas hidrolisadas (queratina, colágeno). Reposição de massa capilar. Uso máximo 1x por semana. Sem formol ou derivados.',
     'Lola Argan Oil',            'Máscara de Reconstrução', 'custo-beneficio', 'até R$ 40',       ARRAY['cabelo_com_quimica']),
  ('Máscara de Reconstrução', 'Alta concentração de proteínas hidrolisadas (queratina, colágeno). Reposição de massa capilar. Uso máximo 1x por semana. Sem formol ou derivados.',
     'Salon Line Sos Reconstrução','Máscara',                'custo-beneficio', 'até R$ 40',       ARRAY['cabelo_com_quimica']),
  ('Máscara de Reconstrução', 'Alta concentração de proteínas hidrolisadas (queratina, colágeno). Reposição de massa capilar. Uso máximo 1x por semana. Sem formol ou derivados.',
     'Truss Net Mask',            'Reconstrução',            'intermediario',   'R$ 40 – R$ 120',  ARRAY['cabelo_com_quimica']),
  ('Máscara de Reconstrução', 'Alta concentração de proteínas hidrolisadas (queratina, colágeno). Reposição de massa capilar. Uso máximo 1x por semana. Sem formol ou derivados.',
     'Wella Fusion',              'Máscara Intensa',         'intermediario',   'R$ 40 – R$ 120',  ARRAY['cabelo_com_quimica']),
  ('Máscara de Reconstrução', 'Alta concentração de proteínas hidrolisadas (queratina, colágeno). Reposição de massa capilar. Uso máximo 1x por semana. Sem formol ou derivados.',
     'Keune Care Keratin Smooth', 'Máscara',                 'premium',         'acima de R$ 120', ARRAY['cabelo_com_quimica']),
  ('Máscara de Reconstrução', 'Alta concentração de proteínas hidrolisadas (queratina, colágeno). Reposição de massa capilar. Uso máximo 1x por semana. Sem formol ou derivados.',
     'Joico K-Pak',               'Reconstructor',           'premium',         'acima de R$ 120', ARRAY['cabelo_com_quimica']);
END IF;

IF (SELECT COUNT(*) FROM public.regras_produto) = 0 THEN
  INSERT INTO public.regras_produto (tipo, regra, contexto) VALUES
  ('proibido', 'Sulfato (SLS, SLES)',                            'Shampoos para cabelo seco/cacheado'),
  ('proibido', 'Parabenos',                                      'Produtos leave-in'),
  ('proibido', 'Formol e derivados',                             NULL),
  ('proibido', 'Álcool ressecante (SD Alcohol, Alcohol Denat)',  'Leave-ins'),
  ('proibido', 'Silicones não hidrossolúveis',                   'Produtos de uso diário'),
  ('proibido', 'Petrolatum',                                     'Produtos de hidratação'),
  ('valorizado', 'Proteínas hidrolisadas (queratina, colágeno, seda)',     NULL),
  ('valorizado', 'Ácido hialurônico e pantenol',                            NULL),
  ('valorizado', 'Óleos vegetais certificados (argan, jojoba, coco, rícino)', NULL),
  ('valorizado', 'Aloe vera como base',                                     NULL),
  ('valorizado', 'Aminoácidos e betaína',                                   NULL),
  ('valorizado', 'Vitamina E e B5',                                         NULL);
END IF;

END $seed$;
