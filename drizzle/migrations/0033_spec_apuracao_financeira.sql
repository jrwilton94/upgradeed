-- Especificação algorítmica, parte 2: apuração financeira (seção 10 e invariantes da seção 14).
-- Aditiva: nenhuma tabela ou coluna é removida; fund_settings (pesos 55/25/20) fica no banco,
-- sem uso, como registro do modelo anterior. Fechamentos já feitos (author_scores) não mudam.
--
-- Modelo do documento, no lugar do anterior:
--   fundo_desempenho = receita × PCT_DESEMPENHO (17%)  → V[c] = S[c] × fundo, S = minutos do criador ÷ minutos totais
--   fundo_igual      = receita × PCT_IGUAL (4%)        → Pi[c] = fundo ÷ elegíveis (≥300 min e publicação nos últimos 12 meses)
--   fundo_bonus      = receita × PCT_BONUS (4%)        → B[c] por cotas de produção aprovada (60 min = 1 cota; acima de 180 min, 0,25)
-- O fundo das IES é PCT_FUNDO_IES (10%), repartido nas três linhas na mesma proporção 17:4:4.
-- Esta proporção é uma decisão desta implementação: o documento fixa o total de 10% e não o detalha.
-- Receita = pagamentos de consumo recebidos no mês (plano anual apropriado 1/12 ao mês)
--           − estornos e contestações do mês anterior; serviços (matching, relatórios, integrações) ficam fora.

-- ============================================================ 1. parâmetros (seção 15), congelados no fechamento
CREATE TABLE IF NOT EXISTS public.fund_params (
  id boolean PRIMARY KEY DEFAULT true CHECK (id),
  pct_desempenho numeric NOT NULL DEFAULT 0.17 CHECK (pct_desempenho >= 0),
  pct_igual numeric NOT NULL DEFAULT 0.04 CHECK (pct_igual >= 0),
  pct_bonus numeric NOT NULL DEFAULT 0.04 CHECK (pct_bonus >= 0),
  pct_fundo_ies numeric NOT NULL DEFAULT 0.10 CHECK (pct_fundo_ies >= 0),
  min_minutos_elegivel integer NOT NULL DEFAULT 300 CHECK (min_minutos_elegivel >= 0),
  janela_publicacao_meses integer NOT NULL DEFAULT 12 CHECK (janela_publicacao_meses >= 1),
  cota_cheia_ate integer NOT NULL DEFAULT 180 CHECK (cota_cheia_ate >= 0),
  bloco_cota integer NOT NULL DEFAULT 60 CHECK (bloco_cota > 0),
  cota_reduzida numeric NOT NULL DEFAULT 0.25 CHECK (cota_reduzida >= 0),
  limite_concentracao numeric NOT NULL DEFAULT 0.15 CHECK (limite_concentracao > 0),
  fator_crescimento numeric NOT NULL DEFAULT 4 CHECK (fator_crescimento > 0),
  pct_contas_novas numeric NOT NULL DEFAULT 0.50 CHECK (pct_contas_novas > 0),
  dias_conta_nova integer NOT NULL DEFAULT 30 CHECK (dias_conta_nova >= 0),
  pct_retencao_max numeric NOT NULL DEFAULT 0.50 CHECK (pct_retencao_max BETWEEN 0 AND 1),
  valor_minimo_pagamento_cents bigint NOT NULL DEFAULT 0 CHECK (valor_minimo_pagamento_cents >= 0),
  -- a soma dos fundos nunca passa de 25% da receita (10% no das IES): invariante da seção 14 também no parâmetro
  CHECK (pct_desempenho + pct_igual + pct_bonus <= 0.25),
  CHECK (pct_fundo_ies <= 0.10)
);
INSERT INTO public.fund_params DEFAULT VALUES ON CONFLICT DO NOTHING;
ALTER TABLE public.fund_params ENABLE ROW LEVEL SECURITY;
GRANT SELECT, UPDATE ON public.fund_params TO authenticated;
GRANT ALL ON public.fund_params TO service_role;
DROP POLICY IF EXISTS fund_params_staff_read ON public.fund_params;
DROP POLICY IF EXISTS fund_params_staff_update ON public.fund_params;
CREATE POLICY fund_params_staff_read ON public.fund_params FOR SELECT TO authenticated USING (public.is_upgrade_staff());
CREATE POLICY fund_params_staff_update ON public.fund_params FOR UPDATE TO authenticated
  USING (public.is_upgrade_staff()) WITH CHECK (public.is_upgrade_staff());

-- ============================================================ 2. dados que o cálculo exige
-- Pagamentos: tipo (consumo ou serviço), apropriação em meses (plano anual = 12) e data do estorno/contestação.
ALTER TABLE public.payments
  ADD COLUMN IF NOT EXISTS kind text NOT NULL DEFAULT 'consumo' CHECK (kind IN ('consumo', 'servico')),
  ADD COLUMN IF NOT EXISTS appropriation_months integer NOT NULL DEFAULT 1 CHECK (appropriation_months >= 1),
  ADD COLUMN IF NOT EXISTS refunded_at timestamptz;

-- Aprovação pela curadoria: P[c] soma os minutos de vídeo aprovados no período.
ALTER TABLE public.courses ADD COLUMN IF NOT EXISTS approved_at timestamptz;
UPDATE public.courses SET approved_at = created_at WHERE approved_at IS NULL AND status = 'publicado';
CREATE OR REPLACE FUNCTION public.stamp_course_approval() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF NEW.status = 'publicado' AND (TG_OP = 'INSERT' OR OLD.status IS DISTINCT FROM 'publicado') THEN
    NEW.approved_at := now();
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS courses_stamp_approval ON public.courses;
CREATE TRIGGER courses_stamp_approval BEFORE INSERT OR UPDATE OF status ON public.courses
  FOR EACH ROW EXECUTE FUNCTION public.stamp_course_approval();

-- Extrato por criador e fechamento do período.
ALTER TABLE public.monthly_funds
  ADD COLUMN IF NOT EXISTS params jsonb,
  ADD COLUMN IF NOT EXISTS received_cents bigint,
  ADD COLUMN IF NOT EXISTS refunds_cents bigint,
  ADD COLUMN IF NOT EXISTS details jsonb,
  ADD COLUMN IF NOT EXISTS integrity_check boolean NOT NULL DEFAULT false;
ALTER TABLE public.author_scores
  ADD COLUMN IF NOT EXISTS minutes numeric,
  ADD COLUMN IF NOT EXISTS students integer,
  ADD COLUMN IF NOT EXISTS certificates integer,
  ADD COLUMN IF NOT EXISTS approved_minutes numeric,
  ADD COLUMN IF NOT EXISTS performance_cents bigint,
  ADD COLUMN IF NOT EXISTS equal_cents bigint,
  ADD COLUMN IF NOT EXISTS bonus_cents bigint,
  ADD COLUMN IF NOT EXISTS gross_cents bigint,
  ADD COLUMN IF NOT EXISTS compensation_cents bigint,
  ADD COLUMN IF NOT EXISTS alerts text[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS verification_status text NOT NULL DEFAULT 'liberado'
    CHECK (verification_status IN ('liberado', 'em_verificacao'));

-- Sobra de fundo que não teve a quem distribuir passa para o período seguinte.
CREATE TABLE IF NOT EXISTS public.fund_carryover (
  month date NOT NULL,
  fund_type text NOT NULL CHECK (fund_type IN ('professor', 'ies')),
  performance_cents bigint NOT NULL DEFAULT 0,
  equal_cents bigint NOT NULL DEFAULT 0,
  bonus_cents bigint NOT NULL DEFAULT 0,
  PRIMARY KEY (month, fund_type)
);
ALTER TABLE public.fund_carryover ENABLE ROW LEVEL SECURITY;
GRANT ALL ON public.fund_carryover TO service_role;
GRANT SELECT ON public.fund_carryover TO authenticated;
DROP POLICY IF EXISTS fund_carryover_staff_read ON public.fund_carryover;
CREATE POLICY fund_carryover_staff_read ON public.fund_carryover FOR SELECT TO authenticated USING (public.is_upgrade_staff());

-- Saldo individual: negativo = recebeu a mais; positivo = a receber (inclui valor abaixo do mínimo, acumulado).
CREATE TABLE IF NOT EXISTS public.author_balances (
  owner_id uuid NOT NULL,
  fund_type text NOT NULL CHECK (fund_type IN ('professor', 'ies')),
  balance_cents bigint NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (owner_id, fund_type)
);
ALTER TABLE public.author_balances ENABLE ROW LEVEL SECURITY;
GRANT ALL ON public.author_balances TO service_role;
GRANT SELECT ON public.author_balances TO authenticated;
DROP POLICY IF EXISTS author_balances_guard ON public.author_balances;
CREATE POLICY author_balances_guard ON public.author_balances FOR SELECT TO authenticated USING (
  (fund_type = 'professor' AND owner_id = auth.uid() AND public.current_profile_role() = 'professor')
  OR (fund_type = 'ies' AND public.organization_permission(owner_id, 'ies', 'financeiro'))
  OR public.is_upgrade_staff());

-- ============================================================ 3. receita do período (10.1)
CREATE OR REPLACE FUNCTION public.fund_revenue_parts(_month date)
RETURNS TABLE(received_cents bigint, refunds_cents bigint, revenue_cents bigint)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  WITH recebido AS (
    -- apropriação por competência: pagamento de N meses rende 1/N ao mês, a partir do mês do pagamento
    SELECT coalesce(sum(
             p.amount_cents / p.appropriation_months
             + CASE WHEN date_trunc('month', p.paid_at)::date = _month THEN p.amount_cents % p.appropriation_months ELSE 0 END
           ), 0)::bigint AS v
      FROM public.payments p
     WHERE p.kind = 'consumo' AND p.paid_at IS NOT NULL
       AND p.status IN ('pago', 'estornado', 'contestado')
       AND date_trunc('month', p.paid_at)::date <= _month
       AND date_trunc('month', p.paid_at)::date + (p.appropriation_months - 1) * interval '1 month' >= _month),
  estornos AS (
    SELECT coalesce(sum(p.amount_cents), 0)::bigint AS v
      FROM public.payments p
     WHERE p.kind = 'consumo' AND p.status IN ('estornado', 'contestado')
       AND p.refunded_at >= (_month - interval '1 month') AND p.refunded_at < _month)
  SELECT r.v, e.v, greatest(r.v - e.v, 0)::bigint FROM recebido r, estornos e
$$;
REVOKE ALL ON FUNCTION public.fund_revenue_parts(date) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.fund_revenue_parts(date) TO service_role;

-- Percentuais por fundo. IES: o total de 10% repartido na proporção das três linhas do fundo de professores.
CREATE OR REPLACE FUNCTION public.fund_rates(_kind text)
RETURNS TABLE(performance numeric, equal numeric, bonus numeric)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT CASE WHEN _kind = 'professor' THEN p.pct_desempenho ELSE p.pct_fundo_ies * p.pct_desempenho / nullif(p.pct_desempenho + p.pct_igual + p.pct_bonus, 0) END,
         CASE WHEN _kind = 'professor' THEN p.pct_igual ELSE p.pct_fundo_ies * p.pct_igual / nullif(p.pct_desempenho + p.pct_igual + p.pct_bonus, 0) END,
         CASE WHEN _kind = 'professor' THEN p.pct_bonus ELSE p.pct_fundo_ies * p.pct_bonus / nullif(p.pct_desempenho + p.pct_igual + p.pct_bonus, 0) END
    FROM public.fund_params p
$$;
REVOKE ALL ON FUNCTION public.fund_rates(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.fund_rates(text) TO service_role;

-- ============================================================ 4. base por criador (10.2)
-- M: minutos do período (sessão ≥ 20 s, teto de uma duração do vídeo por aluno/dia, como em lesson_minutes);
-- A: alunos distintos; F: certificados de módulo emitidos; P: minutos de vídeo aprovados pela curadoria no período.
CREATE OR REPLACE FUNCTION public.fund_creators(_month date)
RETURNS TABLE(fund_type text, owner_id uuid, minutes numeric, students integer, certificates integer,
              approved_minutes numeric, new_minutes numeric, eligible_equal boolean)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  WITH p AS (SELECT * FROM public.fund_params),
  fim AS (SELECT (_month + interval '1 month')::date AS d),
  daily AS (
    SELECT v.user_id, v.lesson_id, v.viewed_on,
           least(coalesce(sum(v.seconds_watched) FILTER (WHERE v.seconds_watched >= 20), 0),
                 max(coalesce(l.duration_seconds, l.duration_min * 60))) AS secs
      FROM public.lesson_views v JOIN public.lessons l ON l.id = v.lesson_id
     WHERE v.viewed_on >= _month AND v.viewed_on < (SELECT d FROM fim)
     GROUP BY v.user_id, v.lesson_id, v.viewed_on),
  dono AS (
    SELECT l.id AS lesson_id, c.id AS course_id,
           CASE WHEN c.institution_id IS NULL THEN 'professor' ELSE 'ies' END AS kind,
           coalesce(c.institution_id, c.instructor_id) AS owner
      FROM public.lessons l JOIN public.courses c ON c.id = l.course_id
     WHERE c.status = 'publicado' AND c.published AND (c.institution_id IS NOT NULL OR c.instructor_id IS NOT NULL)),
  mins AS (
    SELECT o.kind, o.owner,
           sum(d.secs) / 60.0 AS m,
           count(DISTINCT d.user_id)::integer AS a,
           coalesce(sum(d.secs) FILTER (WHERE d.viewed_on - u.created_at::date < (SELECT dias_conta_nova FROM p)), 0) / 60.0 AS nm
      FROM daily d JOIN dono o ON o.lesson_id = d.lesson_id LEFT JOIN auth.users u ON u.id = d.user_id
     GROUP BY o.kind, o.owner HAVING sum(d.secs) > 0),
  certs AS (
    SELECT CASE WHEN c.institution_id IS NULL THEN 'professor' ELSE 'ies' END AS kind,
           coalesce(c.institution_id, c.instructor_id) AS owner, count(*)::integer AS f
      FROM public.certificates ct JOIN public.courses c ON c.id = ct.course_id
     WHERE ct.kind = 'modulo' AND ct.issued_at >= _month AND ct.issued_at < (SELECT d FROM fim)
       AND (c.institution_id IS NOT NULL OR c.instructor_id IS NOT NULL)
     GROUP BY 1, 2),
  prod AS (
    SELECT CASE WHEN c.institution_id IS NULL THEN 'professor' ELSE 'ies' END AS kind,
           coalesce(c.institution_id, c.instructor_id) AS owner,
           sum(coalesce(l.duration_seconds, l.duration_min * 60)) / 60.0 AS pm
      FROM public.courses c JOIN public.lessons l ON l.course_id = c.id
     WHERE c.status = 'publicado' AND c.published AND c.approved_at >= _month AND c.approved_at < (SELECT d FROM fim)
       AND (c.institution_id IS NOT NULL OR c.instructor_id IS NOT NULL)
     GROUP BY 1, 2),
  ativo AS (
    -- publicou ou atualizou (nova aprovação) dentro da janela, com ao menos um módulo publicado e ativo
    SELECT CASE WHEN c.institution_id IS NULL THEN 'professor' ELSE 'ies' END AS kind,
           coalesce(c.institution_id, c.instructor_id) AS owner, max(c.approved_at) AS ultima
      FROM public.courses c
     WHERE c.status = 'publicado' AND c.published AND (c.institution_id IS NOT NULL OR c.instructor_id IS NOT NULL)
       AND EXISTS (SELECT 1 FROM public.course_modules cm WHERE cm.course_id = c.id)
     GROUP BY 1, 2),
  chaves AS (SELECT kind, owner FROM mins UNION SELECT kind, owner FROM prod)
  SELECT k.kind, k.owner, coalesce(m.m, 0), coalesce(m.a, 0), coalesce(c.f, 0), coalesce(pr.pm, 0), coalesce(m.nm, 0),
         (a.owner IS NOT NULL AND coalesce(m.m, 0) >= (SELECT min_minutos_elegivel FROM p)
          AND a.ultima >= (SELECT d FROM fim) - make_interval(months => (SELECT janela_publicacao_meses FROM p)))
    FROM chaves k
    LEFT JOIN mins m ON m.kind = k.kind AND m.owner = k.owner
    LEFT JOIN certs c ON c.kind = k.kind AND c.owner = k.owner
    LEFT JOIN prod pr ON pr.kind = k.kind AND pr.owner = k.owner
    LEFT JOIN ativo a ON a.kind = k.kind AND a.owner = k.owner
$$;
REVOKE ALL ON FUNCTION public.fund_creators(date) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.fund_creators(date) TO service_role;

-- ============================================================ 5. fundos do período, com o que sobrou do anterior
CREATE OR REPLACE FUNCTION public.fund_pools(_month date)
RETURNS TABLE(fund_type text, revenue_cents bigint, performance_cents bigint, equal_cents bigint, bonus_cents bigint,
              total_minutes numeric, eligible_count integer, total_quotas numeric,
              carry_performance_cents bigint, carry_equal_cents bigint, carry_bonus_cents bigint)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  WITH rev AS (SELECT revenue_cents FROM public.fund_revenue_parts(_month)),
  tipos AS (SELECT unnest(ARRAY['professor', 'ies']) AS kind),
  entrada AS (
    -- sobra do último fechamento anterior a este mês
    SELECT t.kind, coalesce(co.performance_cents, 0) AS cp, coalesce(co.equal_cents, 0) AS ce, coalesce(co.bonus_cents, 0) AS cb
      FROM tipos t LEFT JOIN public.fund_carryover co ON co.fund_type = t.kind
       AND co.month = (SELECT max(month) FROM public.fund_carryover WHERE month < _month)),
  cria AS (SELECT * FROM public.fund_creators(_month)),
  cotas AS (
    SELECT c.fund_type AS kind,
           sum(least(c.approved_minutes, p.cota_cheia_ate) / p.bloco_cota
               + greatest(c.approved_minutes - p.cota_cheia_ate, 0) / p.bloco_cota * p.cota_reduzida) AS q
      FROM cria c CROSS JOIN public.fund_params p GROUP BY c.fund_type)
  SELECT t.kind, (SELECT revenue_cents FROM rev),
         round((SELECT revenue_cents FROM rev) * r.performance)::bigint + e.cp,
         round((SELECT revenue_cents FROM rev) * r.equal)::bigint + e.ce,
         round((SELECT revenue_cents FROM rev) * r.bonus)::bigint + e.cb,
         coalesce((SELECT sum(minutes) FROM cria WHERE cria.fund_type = t.kind), 0),
         coalesce((SELECT count(*) FROM cria WHERE cria.fund_type = t.kind AND eligible_equal), 0)::integer,
         coalesce((SELECT q FROM cotas WHERE cotas.kind = t.kind), 0),
         e.cp, e.ce, e.cb
    FROM tipos t CROSS JOIN LATERAL public.fund_rates(t.kind) r JOIN entrada e ON e.kind = t.kind
$$;
REVOKE ALL ON FUNCTION public.fund_pools(date) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.fund_pools(date) TO service_role;

-- ============================================================ 6. extrato por criador (10.2 a 10.4)
-- Cada linha de fundo é repartida pelo maior resto: a soma dos valores é exatamente o fundo.
CREATE OR REPLACE FUNCTION public.fund_statement(_month date)
RETURNS TABLE(fund_type text, owner_id uuid, minutes numeric, students integer, certificates integer,
              approved_minutes numeric, share numeric, quotas numeric,
              performance_cents bigint, equal_cents bigint, bonus_cents bigint, gross_cents bigint, alerts text[])
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  WITH p AS (SELECT * FROM public.fund_params),
  pools AS (SELECT * FROM public.fund_pools(_month)),
  base AS (
    SELECT c.*, po.performance_cents AS f_perf, po.equal_cents AS f_equal, po.bonus_cents AS f_bonus,
           po.total_minutes AS m_total, po.eligible_count AS n_elig, po.total_quotas AS q_total,
           least(c.approved_minutes, p.cota_cheia_ate) / p.bloco_cota
             + greatest(c.approved_minutes - p.cota_cheia_ate, 0) / p.bloco_cota * p.cota_reduzida AS cotas
      FROM public.fund_creators(_month) c JOIN pools po ON po.fund_type = c.fund_type CROSS JOIN p),
  parte AS (
    SELECT b.*,
           CASE WHEN b.m_total > 0 THEN b.minutes / b.m_total ELSE 0 END AS s,
           CASE WHEN b.m_total > 0 THEN b.f_perf * b.minutes / b.m_total ELSE 0 END AS v_exato,
           CASE WHEN b.eligible_equal AND b.n_elig > 0 THEN b.f_equal::numeric / b.n_elig ELSE 0 END AS pi_exato,
           CASE WHEN b.q_total > 0 THEN b.f_bonus * b.cotas / b.q_total ELSE 0 END AS b_exato
      FROM base b),
  -- maior resto por linha de fundo (empate decide pelo identificador)
  rv AS (SELECT x.*, floor(v_exato)::bigint AS v_piso,
                row_number() OVER (PARTITION BY fund_type ORDER BY v_exato - floor(v_exato) DESC, owner_id) AS rk,
                CASE WHEN m_total > 0 THEN f_perf - sum(floor(v_exato)::bigint) OVER (PARTITION BY fund_type) ELSE 0 END AS faltam
           FROM parte x),
  rp AS (SELECT x.*, floor(pi_exato)::bigint AS p_piso,
                row_number() OVER (PARTITION BY fund_type ORDER BY eligible_equal DESC, owner_id) AS rk2,
                CASE WHEN n_elig > 0 THEN f_equal - sum(floor(pi_exato)::bigint) OVER (PARTITION BY fund_type) ELSE 0 END AS faltam2
           FROM rv x),
  rb AS (SELECT x.*, floor(b_exato)::bigint AS b_piso,
                row_number() OVER (PARTITION BY fund_type ORDER BY b_exato - floor(b_exato) DESC, owner_id) AS rk3,
                CASE WHEN q_total > 0 THEN f_bonus - sum(floor(b_exato)::bigint) OVER (PARTITION BY fund_type) ELSE 0 END AS faltam3
           FROM rp x),
  hist AS (
    -- média de M dos três períodos anteriores
    SELECT s.fund_type, s.owner_id, avg(s.minutes) AS media
      FROM (SELECT a.*, row_number() OVER (PARTITION BY a.fund_type, a.owner_id ORDER BY a.month DESC) AS n
              FROM public.author_scores a WHERE a.month < _month AND a.minutes IS NOT NULL) s
     WHERE s.n <= 3 GROUP BY s.fund_type, s.owner_id)
  SELECT r.fund_type, r.owner_id, r.minutes, r.students, r.certificates, r.approved_minutes, r.s, r.cotas,
         (r.v_piso + CASE WHEN r.m_total > 0 AND r.rk <= r.faltam THEN 1 ELSE 0 END)::bigint,
         (r.p_piso + CASE WHEN r.eligible_equal AND r.n_elig > 0 AND r.rk2 <= r.faltam2 THEN 1 ELSE 0 END)::bigint,
         (r.b_piso + CASE WHEN r.q_total > 0 AND r.rk3 <= r.faltam3 THEN 1 ELSE 0 END)::bigint,
         ((r.v_piso + CASE WHEN r.m_total > 0 AND r.rk <= r.faltam THEN 1 ELSE 0 END)
          + (r.p_piso + CASE WHEN r.eligible_equal AND r.n_elig > 0 AND r.rk2 <= r.faltam2 THEN 1 ELSE 0 END)
          + (r.b_piso + CASE WHEN r.q_total > 0 AND r.rk3 <= r.faltam3 THEN 1 ELSE 0 END))::bigint,
         -- 10.3: alertas; nenhum bloqueia sozinho, todos abrem verificação manual
         array_remove(ARRAY[
           CASE WHEN r.s > (SELECT limite_concentracao FROM p) THEN 'concentracao' END,
           CASE WHEN h.media > 0 AND r.minutes > h.media * (SELECT fator_crescimento FROM p) THEN 'crescimento_atipico' END,
           CASE WHEN r.minutes > 0 AND r.new_minutes / r.minutes > (SELECT pct_contas_novas FROM p) THEN 'contas_recentes' END
         ], NULL)
    FROM rb r LEFT JOIN hist h ON h.fund_type = r.fund_type AND h.owner_id = r.owner_id
$$;
REVOKE ALL ON FUNCTION public.fund_statement(date) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.fund_statement(date) TO service_role;

-- ============================================================ 7. visão por curso (mantém a assinatura usada por painéis e carteira)
-- O valor do criador (V + Pi + B) é repartido entre os cursos dele pelo peso em minutos
-- (ou, sem minutos, pela produção aprovada), pelo maior resto: a soma por criador não muda.
CREATE OR REPLACE FUNCTION public.calculate_author_fund(_month date)
 RETURNS TABLE(fund_type text, owner_id uuid, course_id uuid, title text, eligible_minutes numeric, approved_minutes numeric, completion numeric, audience numeric, production numeric, score numeric, estimated_cents bigint)
 LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
WITH st AS (SELECT * FROM public.fund_statement(_month)),
lm AS (SELECT * FROM public.lesson_minutes(_month, (_month + interval '1 month')::date)),
curso AS (
  SELECT CASE WHEN c.institution_id IS NULL THEN 'professor' ELSE 'ies' END AS kind,
         coalesce(c.institution_id, c.instructor_id) AS owner, c.id AS cid, c.title AS heading,
         coalesce(sum(lm.minutes), 0) AS m,
         coalesce(sum(coalesce(l.duration_seconds, l.duration_min * 60)) FILTER (WHERE c.approved_at >= _month AND c.approved_at < (_month + interval '1 month')), 0) / 60.0 AS pm
    FROM public.courses c JOIN public.lessons l ON l.course_id = c.id LEFT JOIN lm ON lm.lesson_id = l.id
   WHERE c.status = 'publicado' AND c.published AND (c.institution_id IS NOT NULL OR c.instructor_id IS NOT NULL)
   GROUP BY c.id),
base AS (
  SELECT cu.*, s.minutes AS m_criador, s.approved_minutes AS p_criador, s.gross_cents,
         (SELECT sum(x.minutes) FROM st x WHERE x.fund_type = cu.kind) AS m_total,
         CASE WHEN s.minutes > 0 THEN cu.m / s.minutes WHEN s.approved_minutes > 0 THEN cu.pm / s.approved_minutes ELSE 0 END AS peso
    FROM curso cu JOIN st s ON s.fund_type = cu.kind AND s.owner_id = cu.owner
   WHERE cu.m > 0 OR cu.pm > 0),
parte AS (
  SELECT b.*, b.gross_cents * b.peso AS exato, floor(b.gross_cents * b.peso)::bigint AS piso,
         row_number() OVER (PARTITION BY b.kind, b.owner ORDER BY b.gross_cents * b.peso - floor(b.gross_cents * b.peso) DESC, b.cid) AS rk,
         b.gross_cents - sum(floor(b.gross_cents * b.peso)::bigint) OVER (PARTITION BY b.kind, b.owner) AS faltam
    FROM base b)
SELECT kind, owner, cid, heading, round(m, 2), pm, 0::numeric,
       CASE WHEN m_total > 0 THEN m / m_total ELSE 0 END, pm,
       CASE WHEN m_total > 0 THEN m / m_total ELSE 0 END,
       piso + CASE WHEN peso > 0 AND rk <= faltam THEN 1 ELSE 0 END
  FROM parte $function$;

-- ============================================================ 8. fechamento mensal (10.5, 12.3 e invariantes da seção 14)
CREATE OR REPLACE FUNCTION public.close_month(_month date) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE pr public.fund_params; rv record; pool record; r1 jsonb; r2 jsonb; s record;
        saldo bigint; ret bigint; total bigint; novo bigint; comp bigint; acumula boolean;
        total_min numeric; media numeric; integ boolean := false; detalhes jsonb := '{}'::jsonb;
        soma_s numeric; distribuido bigint; esperado bigint;
BEGIN
  IF NOT public.is_admin() OR public.current_profile_role() IN ('professor', 'ies', 'empresa', 'colaborador') THEN
    RAISE EXCEPTION 'Fechamento administrativo necessário';
  END IF;
  IF _month IS NULL OR date_trunc('month', _month)::date <> _month OR _month >= date_trunc('month', now())::date THEN
    RAISE EXCEPTION 'Feche somente meses encerrados';
  END IF;
  IF EXISTS (SELECT 1 FROM public.monthly_funds WHERE month = _month) THEN RAISE EXCEPTION 'Mês já fechado'; END IF;
  SELECT * INTO pr FROM public.fund_params;
  SELECT * INTO rv FROM public.fund_revenue_parts(_month);

  -- 12.3 passo 9: duas rodadas do mesmo cálculo, comparadas
  SELECT coalesce(jsonb_agg(to_jsonb(x) ORDER BY x.fund_type, x.owner_id), '[]') INTO r1 FROM public.fund_statement(_month) x;
  SELECT coalesce(jsonb_agg(to_jsonb(x) ORDER BY x.fund_type, x.owner_id), '[]') INTO r2 FROM public.fund_statement(_month) x;
  IF r1 <> r2 THEN RAISE EXCEPTION 'As duas rodadas do cálculo divergem; fechamento não liberado'; END IF;

  -- invariantes da seção 14: qualquer falha impede o fechamento
  IF pr.pct_desempenho + pr.pct_igual + pr.pct_bonus > 0.25 OR pr.pct_fundo_ies > 0.10 THEN
    RAISE EXCEPTION 'Soma dos fundos acima de 25%% da receita (10%% no de IES)';
  END IF;
  FOR pool IN SELECT * FROM public.fund_pools(_month) LOOP
    SELECT coalesce(sum(share), 0), coalesce(sum(performance_cents + equal_cents + bonus_cents), 0)
      INTO soma_s, distribuido FROM public.fund_statement(_month) WHERE fund_type = pool.fund_type;
    IF pool.total_minutes > 0 AND abs(soma_s - 1) > 0.000000001 THEN
      RAISE EXCEPTION 'Soma dos scores diferente de 1 (%): fechamento não liberado', pool.fund_type;
    END IF;
    esperado := (CASE WHEN pool.total_minutes > 0 THEN pool.performance_cents ELSE 0 END)
              + (CASE WHEN pool.eligible_count > 0 THEN pool.equal_cents ELSE 0 END)
              + (CASE WHEN pool.total_quotas > 0 THEN pool.bonus_cents ELSE 0 END);
    IF distribuido <> esperado THEN
      RAISE EXCEPTION 'V + Pi + B diferente do fundo do período (%): % <> %', pool.fund_type, distribuido, esperado;
    END IF;
    detalhes := detalhes || jsonb_build_object(pool.fund_type, jsonb_build_object(
      'performance_cents', pool.performance_cents, 'equal_cents', pool.equal_cents, 'bonus_cents', pool.bonus_cents,
      'total_minutes', pool.total_minutes, 'eligible', pool.eligible_count, 'quotas', pool.total_quotas,
      'carry_in', jsonb_build_object('performance', pool.carry_performance_cents, 'equal', pool.carry_equal_cents, 'bonus', pool.carry_bonus_cents)));
  END LOOP;
  -- um minuto alimenta um só fundo: o total dos dois fundos é o total de minutos do período, sem repetição
  SELECT coalesce(sum(minutes), 0) INTO total_min FROM public.fund_creators(_month);
  IF abs(total_min - (SELECT coalesce(sum(minutes), 0) FROM public.lesson_minutes(_month, (_month + interval '1 month')::date) lm
        JOIN public.lessons l ON l.id = lm.lesson_id JOIN public.courses c ON c.id = l.course_id
       WHERE c.status = 'publicado' AND c.published AND (c.institution_id IS NOT NULL OR c.instructor_id IS NOT NULL))) > 0.01 THEN
    RAISE EXCEPTION 'Minutos contados em mais de um fundo ou fora de qualquer fundo: fechamento não liberado';
  END IF;

  -- 10.3: crescimento global de minutos acima de 3x a média dos três períodos anteriores abre verificação de integridade
  SELECT avg((details ->> 'total_minutes')::numeric) INTO media FROM (
    SELECT details FROM public.monthly_funds WHERE month < _month AND details ? 'total_minutes' ORDER BY month DESC LIMIT 3) h;
  IF media > 0 AND total_min > media * 3 THEN integ := true; END IF;
  detalhes := detalhes || jsonb_build_object('total_minutes', total_min);

  INSERT INTO public.monthly_funds(month, total_revenue_cents, teacher_fund_cents, ies_fund_cents, weights, closed_at,
                                   params, received_cents, refunds_cents, details, integrity_check)
  SELECT _month, rv.revenue_cents,
         coalesce(sum(performance_cents + equal_cents + bonus_cents) FILTER (WHERE fund_type = 'professor'), 0),
         coalesce(sum(performance_cents + equal_cents + bonus_cents) FILTER (WHERE fund_type = 'ies'), 0),
         (SELECT to_jsonb(f) FROM public.fund_settings f), now(),
         to_jsonb(pr), rv.received_cents, rv.refunds_cents, detalhes, integ
    FROM public.fund_pools(_month);

  -- o que não teve a quem distribuir passa para o período seguinte
  INSERT INTO public.fund_carryover(month, fund_type, performance_cents, equal_cents, bonus_cents)
  SELECT _month, fund_type,
         CASE WHEN total_minutes = 0 THEN performance_cents ELSE 0 END,
         CASE WHEN eligible_count = 0 THEN equal_cents ELSE 0 END,
         CASE WHEN total_quotas = 0 THEN bonus_cents ELSE 0 END
    FROM public.fund_pools(_month);

  -- 10.5: compensação sobre o criador, nunca sobre o bolo
  FOR s IN SELECT * FROM public.fund_statement(_month) LOOP
    SELECT coalesce((SELECT balance_cents FROM public.author_balances WHERE owner_id = s.owner_id AND fund_type = s.fund_type), 0) INTO saldo;
    IF saldo < 0 THEN
      ret := least(abs(saldo), floor(s.gross_cents * pr.pct_retencao_max)::bigint);
      total := s.gross_cents - ret; novo := saldo + ret; comp := -ret;
    ELSE
      total := s.gross_cents + saldo; novo := 0; comp := saldo;
    END IF;
    acumula := total > 0 AND total < pr.valor_minimo_pagamento_cents;
    IF acumula THEN novo := novo + total; total := 0; END IF;
    INSERT INTO public.author_scores(month, owner_id, fund_type, audience, production, completion, final_score, amount_cents,
                                     payment_status, minutes, students, certificates, approved_minutes,
                                     performance_cents, equal_cents, bonus_cents, gross_cents, compensation_cents, alerts, verification_status)
    VALUES (_month, s.owner_id, s.fund_type, s.share, s.approved_minutes, 0, s.share, total,
            CASE WHEN acumula THEN 'acumulado' ELSE 'pendente' END,
            s.minutes, s.students, s.certificates, s.approved_minutes,
            s.performance_cents, s.equal_cents, s.bonus_cents, s.gross_cents, comp, s.alerts,
            CASE WHEN integ OR cardinality(s.alerts) > 0 THEN 'em_verificacao' ELSE 'liberado' END);
    INSERT INTO public.author_balances(owner_id, fund_type, balance_cents) VALUES (s.owner_id, s.fund_type, novo)
    ON CONFLICT (owner_id, fund_type) DO UPDATE SET balance_cents = EXCLUDED.balance_cents, updated_at = now();
  END LOOP;

  INSERT INTO public.activity_logs(user_id, action, entity, meta)
  VALUES (auth.uid(), 'mes_fechado', 'monthly_funds', jsonb_build_object('month', _month, 'revenue_cents', rv.revenue_cents, 'integrity_check', integ));
END $$;
REVOKE ALL ON FUNCTION public.close_month(date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.close_month(date) TO authenticated;

-- ============================================================ 9. repasse retido, liberação e ajuste
CREATE OR REPLACE FUNCTION public.mark_author_payment(_id uuid, _reference text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE a public.author_scores;
BEGIN
  IF NOT public.is_admin() OR public.current_profile_role() IN ('professor', 'ies', 'empresa', 'colaborador') OR length(trim(_reference)) < 3 THEN
    RAISE EXCEPTION 'Pagamento não autorizado';
  END IF;
  SELECT * INTO a FROM public.author_scores WHERE id = _id FOR UPDATE;
  IF NOT FOUND OR a.payment_status = 'pago' THEN RAISE EXCEPTION 'Pagamento indisponível'; END IF;
  IF a.payment_status = 'acumulado' THEN RAISE EXCEPTION 'Valor abaixo do mínimo: acumulado para o período seguinte'; END IF;
  IF a.verification_status = 'em_verificacao' THEN RAISE EXCEPTION 'Pagamento retido: libere após a verificação manual'; END IF;
  UPDATE public.author_scores SET payment_status = 'pago' WHERE id = _id;
  INSERT INTO public.activity_logs(user_id, action, entity, meta)
  VALUES (auth.uid(), 'repasse_registrado', 'author_scores', jsonb_build_object('score_id', _id, 'reference', _reference));
END $$;

CREATE OR REPLACE FUNCTION public.release_author_payment(_id uuid, _note text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.is_admin() OR public.current_profile_role() IN ('professor', 'ies', 'empresa', 'colaborador') OR length(trim(coalesce(_note, ''))) < 3 THEN
    RAISE EXCEPTION 'Liberação não autorizada: informe a decisão da verificação';
  END IF;
  UPDATE public.author_scores SET verification_status = 'liberado' WHERE id = _id AND verification_status = 'em_verificacao';
  IF NOT FOUND THEN RAISE EXCEPTION 'Repasse não está em verificação'; END IF;
  INSERT INTO public.activity_logs(user_id, action, entity, meta)
  VALUES (auth.uid(), 'repasse_liberado', 'author_scores', jsonb_build_object('score_id', _id, 'note', _note));
END $$;
REVOKE ALL ON FUNCTION public.release_author_payment(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.release_author_payment(uuid, text) TO authenticated;

-- Correção aceita numa contestação: incide no saldo do criador e é compensada no fechamento seguinte.
-- cents negativo = recebeu a mais; positivo = a receber.
CREATE OR REPLACE FUNCTION public.register_author_adjustment(_owner uuid, _fund_type text, _cents bigint, _reason text) RETURNS bigint
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE novo bigint;
BEGIN
  IF NOT public.is_admin() OR public.current_profile_role() IN ('professor', 'ies', 'empresa', 'colaborador') OR length(trim(coalesce(_reason, ''))) < 3 THEN
    RAISE EXCEPTION 'Ajuste não autorizado';
  END IF;
  IF _fund_type NOT IN ('professor', 'ies') OR _cents IS NULL OR _cents = 0 THEN RAISE EXCEPTION 'Ajuste inválido'; END IF;
  INSERT INTO public.author_balances(owner_id, fund_type, balance_cents) VALUES (_owner, _fund_type, _cents)
  ON CONFLICT (owner_id, fund_type) DO UPDATE SET balance_cents = public.author_balances.balance_cents + EXCLUDED.balance_cents, updated_at = now()
  RETURNING balance_cents INTO novo;
  INSERT INTO public.activity_logs(user_id, action, entity, meta)
  VALUES (auth.uid(), 'ajuste_saldo_criador', 'author_balances', jsonb_build_object('owner', _owner, 'fund_type', _fund_type, 'cents', _cents, 'reason', _reason));
  RETURN novo;
END $$;
REVOKE ALL ON FUNCTION public.register_author_adjustment(uuid, text, bigint, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.register_author_adjustment(uuid, text, bigint, text) TO authenticated;

-- ============================================================ 10. painel do professor com o fundo novo
CREATE OR REPLACE FUNCTION public.teacher_dashboard(_month date DEFAULT (date_trunc('month', now()))::date)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE r jsonb; uid uuid := auth.uid();
BEGIN
  IF uid IS NULL OR public.current_profile_role() <> 'professor' THEN RAISE EXCEPTION 'Acesso negado'; END IF;
  IF _month IS NULL OR date_trunc('month', _month)::date <> _month THEN RAISE EXCEPTION 'Mês inválido'; END IF;
  WITH mine AS (SELECT c.id, c.title, c.status FROM public.courses c WHERE c.instructor_id = uid AND c.institution_id IS NULL),
  lm AS (SELECT * FROM public.lesson_minutes(_month, (_month + interval '1 month')::date)),
  lm_all AS (SELECT * FROM public.lesson_minutes(DATE '2000-01-01', DATE '2100-01-01')),
  videos AS (SELECT l.id, l.title, m.title course_title, COALESCE(lm.minutes, 0) minutes, COALESCE(a.minutes, 0) total_minutes
    FROM public.lessons l JOIN mine m ON m.id = l.course_id LEFT JOIN lm ON lm.lesson_id = l.id LEFT JOIN lm_all a ON a.lesson_id = l.id),
  started AS (SELECT l.module_id, v.user_id, v.profile_role FROM public.lesson_views v JOIN public.lessons l ON l.id = v.lesson_id JOIN mine m ON m.id = l.course_id
    WHERE l.module_id IS NOT NULL AND v.seconds_watched >= 20 AND v.viewed_on >= _month AND v.viewed_on < _month + interval '1 month' GROUP BY l.module_id, v.user_id, v.profile_role),
  mods AS (SELECT cm.id, cm.title, cm.position, m.id course_id, m.title course_title, m.status,
      (SELECT count(*) FROM public.lessons l WHERE l.module_id = cm.id) lessons,
      (SELECT COALESCE(sum(v.minutes), 0) FROM videos v JOIN public.lessons l ON l.id = v.id WHERE l.module_id = cm.id) minutes,
      (SELECT count(*) FROM started s WHERE s.module_id = cm.id) n_started,
      (SELECT count(*) FROM started s WHERE s.module_id = cm.id AND EXISTS (SELECT 1 FROM public.assessment_attempts a WHERE a.module_id = cm.id AND a.user_id = s.user_id AND a.profile_role = s.profile_role AND a.passed AND a.created_at >= _month AND a.created_at < _month + interval '1 month')) n_ok
    FROM public.course_modules cm JOIN mine m ON m.id = cm.course_id),
  fund AS (SELECT COALESCE(sum(f.score), 0) score, COALESCE(sum(f.estimated_cents), 0) cents FROM public.calculate_author_fund(_month) f WHERE f.fund_type = 'professor' AND f.owner_id = uid),
  rev AS (SELECT (performance_cents + equal_cents + bonus_cents)::bigint fund_cents FROM public.fund_pools(_month) WHERE fund_type = 'professor')
  SELECT jsonb_build_object(
    'month', _month,
    'courses', (SELECT count(*) FROM mine),
    'watched_minutes', (SELECT COALESCE(sum(minutes), 0) FROM videos),
    'watched_minutes_total', (SELECT COALESCE(sum(total_minutes), 0) FROM videos),
    'top_videos', COALESCE((SELECT jsonb_agg(jsonb_build_object('lesson_id', id, 'title', title, 'course', course_title, 'minutes', minutes, 'total_minutes', total_minutes)) FROM (SELECT * FROM videos WHERE total_minutes > 0 OR minutes > 0 ORDER BY minutes DESC, total_minutes DESC, title LIMIT 10) t), '[]'),
    'modules', COALESCE((SELECT jsonb_agg(jsonb_build_object('module_id', id, 'title', title, 'course_id', course_id, 'course', course_title, 'status', status, 'lessons', lessons, 'minutes', minutes, 'started', n_started, 'approved', n_ok, 'completion_rate', CASE WHEN n_started > 0 THEN round(100.0 * n_ok / n_started, 1) END) ORDER BY course_title, position) FROM mods), '[]'),
    'completion_rate', (SELECT round(100 * avg(n_ok::numeric / n_started), 1) FROM mods WHERE n_started > 0),
    'score', (SELECT score FROM fund),
    'estimated_cents', (SELECT cents FROM fund),
    'fund_cents', (SELECT fund_cents FROM rev),
    'account', jsonb_build_object(
      'accrued_cents', (SELECT COALESCE(sum(amount_cents), 0) FROM public.author_scores WHERE owner_id = uid AND fund_type = 'professor' AND payment_status <> 'pago'),
      'paid_cents', (SELECT COALESCE(sum(amount_cents), 0) FROM public.author_scores WHERE owner_id = uid AND fund_type = 'professor' AND payment_status = 'pago'),
      'has_payout_account', EXISTS (SELECT 1 FROM public.payout_accounts WHERE owner_id = uid))
  ) INTO r;
  RETURN r;
END $$;
