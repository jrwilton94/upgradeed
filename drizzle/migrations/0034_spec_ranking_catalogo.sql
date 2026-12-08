-- Especificação algorítmica, parte 3: nota de exibição e montagem da listagem (seção 9).
-- Aditiva: só tabelas e funções novas. Nenhum número é editado à mão: a nota sai de avaliação,
-- conclusão e revisitação, recalculada por dia, congelada por 24 h e gravada com os parâmetros.
--
-- Tema = nome da categoria do curso (cai para a área do catálogo e, por fim, "Geral").
-- A nota nunca compara módulos de temas diferentes e nada nela considera quanto o criador
-- recebeu, quantos módulos publicou ou há quanto tempo está na plataforma.

-- ============================================================ 1. parâmetros (seção 15)
CREATE TABLE IF NOT EXISTS public.ranking_params (
  id boolean PRIMARY KEY DEFAULT true CHECK (id),
  janela_sinais integer NOT NULL DEFAULT 90 CHECK (janela_sinais >= 1),
  dias_estreia integer NOT NULL DEFAULT 30 CHECK (dias_estreia >= 0),
  dias_revisita integer NOT NULL DEFAULT 30 CHECK (dias_revisita >= 0),
  dias_carencia_revisita integer NOT NULL DEFAULT 90 CHECK (dias_carencia_revisita >= 0),
  min_avaliacoes integer NOT NULL DEFAULT 20 CHECK (min_avaliacoes >= 0),
  fracao_rodizio integer NOT NULL DEFAULT 4 CHECK (fracao_rodizio >= 2),
  max_estreias integer NOT NULL DEFAULT 6 CHECK (max_estreias >= 0),
  peso_avaliacao numeric NOT NULL DEFAULT 0.45 CHECK (peso_avaliacao >= 0),
  peso_conclusao numeric NOT NULL DEFAULT 0.35 CHECK (peso_conclusao >= 0),
  peso_revisitacao numeric NOT NULL DEFAULT 0.20 CHECK (peso_revisitacao >= 0),
  CHECK (abs(peso_avaliacao + peso_conclusao + peso_revisitacao - 1) < 0.0001)
);
INSERT INTO public.ranking_params DEFAULT VALUES ON CONFLICT DO NOTHING;
ALTER TABLE public.ranking_params ENABLE ROW LEVEL SECURITY;
GRANT SELECT, UPDATE ON public.ranking_params TO authenticated;
GRANT ALL ON public.ranking_params TO service_role;
DROP POLICY IF EXISTS ranking_params_read ON public.ranking_params;
DROP POLICY IF EXISTS ranking_params_staff_update ON public.ranking_params;
CREATE POLICY ranking_params_read ON public.ranking_params FOR SELECT TO authenticated USING (true);
CREATE POLICY ranking_params_staff_update ON public.ranking_params FOR UPDATE TO authenticated
  USING (public.is_upgrade_staff()) WITH CHECK (public.is_upgrade_staff());

-- ============================================================ 2. registros
-- As três perguntas feitas na emissão do certificado do módulo (1 a 5), uma avaliação por aluno e módulo.
CREATE TABLE IF NOT EXISTS public.module_ratings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  module_id uuid NOT NULL REFERENCES public.course_modules(id),
  q1 smallint NOT NULL CHECK (q1 BETWEEN 1 AND 5),
  q2 smallint NOT NULL CHECK (q2 BETWEEN 1 AND 5),
  q3 smallint NOT NULL CHECK (q3 BETWEEN 1 AND 5),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, module_id)
);
ALTER TABLE public.module_ratings ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.module_ratings TO authenticated;
GRANT ALL ON public.module_ratings TO service_role;
DROP POLICY IF EXISTS module_ratings_own ON public.module_ratings;
CREATE POLICY module_ratings_own ON public.module_ratings FOR SELECT TO authenticated USING (user_id = auth.uid());

-- Revisita: acesso ao módulo DIAS_REVISITA ou mais depois da conclusão. Um registro por aluno e módulo.
CREATE TABLE IF NOT EXISTS public.module_revisits (
  user_id uuid NOT NULL,
  module_id uuid NOT NULL REFERENCES public.course_modules(id),
  first_revisit_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, module_id)
);
ALTER TABLE public.module_revisits ENABLE ROW LEVEL SECURITY;
GRANT ALL ON public.module_revisits TO service_role;

-- Exposição: cada vez que um módulo é mostrado numa listagem. Alimenta a prioridade a quem apareceu menos.
CREATE TABLE IF NOT EXISTS public.module_exposures (
  module_id uuid NOT NULL REFERENCES public.course_modules(id),
  day date NOT NULL,
  shown integer NOT NULL DEFAULT 0,
  PRIMARY KEY (module_id, day)
);
ALTER TABLE public.module_exposures ENABLE ROW LEVEL SECURITY;
GRANT ALL ON public.module_exposures TO service_role;

-- A ordenação do dia, gravada com os parâmetros que a produziram.
CREATE TABLE IF NOT EXISTS public.module_rankings (
  day date NOT NULL,
  module_id uuid NOT NULL REFERENCES public.course_modules(id),
  theme text NOT NULL,
  state text NOT NULL CHECK (state IN ('estreia', 'rodizio', 'classificado')),
  av numeric NOT NULL, tx numeric NOT NULL, rv numeric NOT NULL, score numeric NOT NULL,
  ratings integer NOT NULL, started integer NOT NULL, completed integer NOT NULL, revisited integer NOT NULL,
  rank integer,
  params jsonb NOT NULL,
  PRIMARY KEY (day, module_id)
);
ALTER TABLE public.module_rankings ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.module_rankings TO authenticated;
GRANT ALL ON public.module_rankings TO service_role;
DROP POLICY IF EXISTS module_rankings_staff_read ON public.module_rankings;
CREATE POLICY module_rankings_staff_read ON public.module_rankings FOR SELECT TO authenticated USING (public.is_upgrade_staff());

-- ============================================================ 3. perguntas, avaliação e revisita
CREATE OR REPLACE FUNCTION public.module_rating_questions() RETURNS jsonb LANGUAGE sql IMMUTABLE AS $$
  SELECT '["O módulo explicou bem o que prometia?", "O ritmo e a didática ajudaram você a aprender?", "Você recomendaria este módulo a um colega?"]'::jsonb
$$;
GRANT EXECUTE ON FUNCTION public.module_rating_questions() TO authenticated;

CREATE OR REPLACE FUNCTION public.submit_module_rating(_module uuid, _answers integer[]) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NULL OR public.current_profile_role() NOT IN ('estudante', 'geral', 'colaborador') THEN
    RAISE EXCEPTION 'Avaliação não autorizada';
  END IF;
  IF _answers IS NULL OR cardinality(_answers) <> 3 OR EXISTS (SELECT 1 FROM unnest(_answers) a WHERE a IS NULL OR a NOT BETWEEN 1 AND 5) THEN
    RAISE EXCEPTION 'Responda as três perguntas com notas de 1 a 5';
  END IF;
  -- só avalia quem concluiu: a avaliação nasce da emissão do certificado do módulo
  IF NOT EXISTS (SELECT 1 FROM public.certificates WHERE user_id = auth.uid() AND module_id = _module AND kind = 'modulo') THEN
    RAISE EXCEPTION 'Conclua o módulo para avaliá-lo';
  END IF;
  INSERT INTO public.module_ratings(user_id, module_id, q1, q2, q3) VALUES (auth.uid(), _module, _answers[1], _answers[2], _answers[3])
  ON CONFLICT (user_id, module_id) DO NOTHING;
  IF NOT FOUND THEN RAISE EXCEPTION 'Você já avaliou este módulo'; END IF;
END $$;
REVOKE ALL ON FUNCTION public.submit_module_rating(uuid, integer[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.submit_module_rating(uuid, integer[]) TO authenticated;

CREATE OR REPLACE FUNCTION public.record_module_access(_module uuid) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE dias integer;
BEGIN
  IF auth.uid() IS NULL THEN RETURN false; END IF;
  SELECT dias_revisita INTO dias FROM public.ranking_params;
  IF NOT EXISTS (SELECT 1 FROM public.certificates
                  WHERE user_id = auth.uid() AND module_id = _module AND kind = 'modulo'
                    AND issued_at <= now() - make_interval(days => dias)) THEN
    RETURN false;
  END IF;
  INSERT INTO public.module_revisits(user_id, module_id) VALUES (auth.uid(), _module) ON CONFLICT DO NOTHING;
  RETURN true;
END $$;
REVOKE ALL ON FUNCTION public.record_module_access(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.record_module_access(uuid) TO authenticated;

-- ============================================================ 4. nota de exibição (9.1)
CREATE OR REPLACE FUNCTION public.module_theme(_module uuid) RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT coalesce(cat.name, c.catalog_area, 'Geral')
    FROM public.course_modules m JOIN public.courses c ON c.id = m.course_id
    LEFT JOIN public.categories cat ON cat.id = c.category_id
   WHERE m.id = _module
$$;
REVOKE ALL ON FUNCTION public.module_theme(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.module_theme(uuid) TO service_role;

CREATE OR REPLACE FUNCTION public.recompute_module_ranking(_day date DEFAULT current_date) RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE p public.ranking_params; n integer;
BEGIN
  SELECT * INTO p FROM public.ranking_params;
  WITH janela AS (SELECT _day - p.janela_sinais AS ini, _day + 1 AS fim),
  mods AS (
    SELECT m.id AS module_id, coalesce(cat.name, c.catalog_area, 'Geral') AS theme,
           coalesce(c.approved_at, c.created_at) AS aprovado
      FROM public.course_modules m JOIN public.courses c ON c.id = m.course_id
      LEFT JOIN public.categories cat ON cat.id = c.category_id
     WHERE c.status = 'publicado' AND c.published),
  iniciaram AS (
    SELECT l.module_id, count(DISTINCT v.user_id)::integer AS n
      FROM public.lesson_views v JOIN public.lessons l ON l.id = v.lesson_id, janela j
     WHERE l.module_id IS NOT NULL AND v.seconds_watched >= 20 AND v.viewed_on >= j.ini AND v.viewed_on < j.fim
     GROUP BY l.module_id),
  concluiram_j AS (
    SELECT ct.module_id, count(*)::integer AS n FROM public.certificates ct, janela j
     WHERE ct.kind = 'modulo' AND ct.issued_at >= j.ini AND ct.issued_at < j.fim GROUP BY ct.module_id),
  concluiram_t AS (SELECT module_id, count(*)::integer AS n FROM public.certificates WHERE kind = 'modulo' GROUP BY module_id),
  revisitaram AS (SELECT module_id, count(*)::integer AS n FROM public.module_revisits GROUP BY module_id),
  aval AS (
    SELECT r.module_id, count(*)::integer AS n, avg(((r.q1 + r.q2 + r.q3) / 3.0 - 1) / 4) AS a
      FROM public.module_ratings r, janela j WHERE r.created_at >= j.ini AND r.created_at < j.fim GROUP BY r.module_id),
  base AS (
    SELECT m.module_id, m.theme, m.aprovado, (_day - m.aprovado::date) AS idade,
           coalesce(a.n, 0) AS n_av, coalesce(a.a, 0)::numeric AS av,
           coalesce(i.n, 0) AS ini_n, coalesce(cj.n, 0) AS conc_n,
           CASE WHEN coalesce(i.n, 0) > 0 THEN least(1, coalesce(cj.n, 0)::numeric / i.n) ELSE 0 END AS tx0,
           coalesce(ct.n, 0) AS conc_t, coalesce(rv.n, 0) AS rev_n,
           CASE WHEN coalesce(ct.n, 0) > 0 THEN least(1, coalesce(rv.n, 0)::numeric / ct.n) ELSE 0 END AS rv0
      FROM mods m LEFT JOIN aval a USING (module_id) LEFT JOIN iniciaram i USING (module_id)
      LEFT JOIN concluiram_j cj USING (module_id) LEFT JOIN concluiram_t ct USING (module_id)
      LEFT JOIN revisitaram rv USING (module_id)),
  -- carência: módulo novo herda a média de revisitação dos módulos maduros do mesmo tema
  media_tema AS (SELECT theme, avg(coalesce(rv0, 0)) AS rv FROM base WHERE idade >= p.dias_carencia_revisita GROUP BY theme),
  calc AS (
    SELECT b.*, coalesce(b.tx0, 0) AS tx,
           CASE WHEN b.idade < p.dias_carencia_revisita THEN coalesce(mt.rv, 0) ELSE coalesce(b.rv0, 0) END AS rv
      FROM base b LEFT JOIN media_tema mt ON mt.theme = b.theme),
  nota AS (
    SELECT c.*, p.peso_avaliacao * c.av + p.peso_conclusao * c.tx + p.peso_revisitacao * c.rv AS score,
           CASE WHEN c.idade <= p.dias_estreia THEN 'estreia'
                WHEN c.n_av < p.min_avaliacoes THEN 'rodizio' ELSE 'classificado' END AS state
      FROM calc c),
  ord AS (
    SELECT n.*, CASE WHEN n.state = 'classificado'
             THEN row_number() OVER (PARTITION BY n.theme, (n.state = 'classificado')
                                     ORDER BY n.score DESC, n.tx DESC, n.aprovado DESC, n.module_id) END AS rk
      FROM nota n)
  INSERT INTO public.module_rankings(day, module_id, theme, state, av, tx, rv, score, ratings, started, completed, revisited, rank, params)
  SELECT _day, o.module_id, o.theme, o.state, round(o.av, 6), round(o.tx, 6), round(o.rv, 6), round(o.score, 6),
         o.n_av, o.ini_n, o.conc_n, o.rev_n, o.rk::integer, to_jsonb(p)
    FROM ord o
  ON CONFLICT (day, module_id) DO UPDATE SET
    theme = EXCLUDED.theme, state = EXCLUDED.state, av = EXCLUDED.av, tx = EXCLUDED.tx, rv = EXCLUDED.rv,
    score = EXCLUDED.score, ratings = EXCLUDED.ratings, started = EXCLUDED.started, completed = EXCLUDED.completed,
    revisited = EXCLUDED.revisited, rank = EXCLUDED.rank, params = EXCLUDED.params;
  GET DIAGNOSTICS n = ROW_COUNT;
  RETURN n;
END $$;
REVOKE ALL ON FUNCTION public.recompute_module_ranking(date) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.recompute_module_ranking(date) TO service_role;

-- ============================================================ 5. listagem do tema (9.2 e 9.3)
-- Estreias à parte (até max_estreias, sorteadas, as menos expostas primeiro); depois os classificados na ordem
-- do dia, com uma posição de rodízio a cada fracao_rodizio. Só as posições de rodízio mudam a cada acesso.
CREATE OR REPLACE FUNCTION public.list_theme(_theme text, _limit integer DEFAULT 30)
RETURNS TABLE(section text, ordem integer, module_id uuid, course_id uuid, slug text, title text, state text, reason text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
#variable_conflict use_column
DECLARE p public.ranking_params; d date; est uuid[]; cl uuid[]; rod uuid[]; pos integer := 0; q uuid;
BEGIN
  IF _theme IS NULL OR length(btrim(_theme)) = 0 THEN RAISE EXCEPTION 'Informe o tema'; END IF;
  _limit := least(greatest(coalesce(_limit, 30), 1), 100);
  SELECT * INTO p FROM public.ranking_params;
  SELECT max(r.day) INTO d FROM public.module_rankings r WHERE r.day <= current_date;
  IF d IS NULL THEN PERFORM public.recompute_module_ranking(current_date); d := current_date; END IF;

  SELECT coalesce(array_agg(x.module_id), '{}') INTO est FROM (
    SELECT r.module_id FROM public.module_rankings r
     WHERE r.day = d AND r.theme = _theme AND r.state = 'estreia'
     ORDER BY coalesce((SELECT sum(e.shown) FROM public.module_exposures e WHERE e.module_id = r.module_id), 0), random()
     LIMIT p.max_estreias) x;
  SELECT coalesce(array_agg(x.module_id ORDER BY x.rank), '{}') INTO cl FROM public.module_rankings x
   WHERE x.day = d AND x.theme = _theme AND x.state = 'classificado';
  SELECT coalesce(array_agg(x.module_id), '{}') INTO rod FROM (
    SELECT r.module_id FROM public.module_rankings r
     WHERE r.day = d AND r.theme = _theme AND r.state = 'rodizio'
     ORDER BY coalesce((SELECT sum(e.shown) FROM public.module_exposures e WHERE e.module_id = r.module_id), 0), random()) x;

  FOREACH q IN ARRAY est LOOP
    pos := pos + 1; section := 'estreia'; ordem := pos; module_id := q; state := 'estreia';
    reason := 'lançamento no tema ' || _theme;
    SELECT c.id, c.slug, c.title || ' · ' || m.title INTO course_id, slug, title
      FROM public.course_modules m JOIN public.courses c ON c.id = m.course_id WHERE m.id = q;
    RETURN NEXT;
  END LOOP;

  pos := 0;
  WHILE pos < _limit AND (cardinality(cl) > 0 OR cardinality(rod) > 0) LOOP
    pos := pos + 1;
    IF (pos % p.fracao_rodizio = 0 AND cardinality(rod) > 0) OR cardinality(cl) = 0 THEN
      q := rod[1]; rod := rod[2:]; state := 'rodizio'; reason := 'ainda com poucas avaliações';
    ELSE
      q := cl[1]; cl := cl[2:]; state := 'classificado'; reason := 'entre os mais bem avaliados do tema ' || _theme;
    END IF;
    section := 'lista'; ordem := pos; module_id := q;
    SELECT c.id, c.slug, c.title || ' · ' || m.title INTO course_id, slug, title
      FROM public.course_modules m JOIN public.courses c ON c.id = m.course_id WHERE m.id = q;
    RETURN NEXT;
  END LOOP;

  -- exposição de cada módulo mostrado
  INSERT INTO public.module_exposures(module_id, day, shown)
  SELECT x, current_date, 1 FROM unnest(est) x
  ON CONFLICT ON CONSTRAINT module_exposures_pkey DO UPDATE SET shown = public.module_exposures.shown + 1;
END $$;
REVOKE ALL ON FUNCTION public.list_theme(text, integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.list_theme(text, integer) TO anon, authenticated;

-- ============================================================ 6. recálculo diário às 03:00 (12.2)
DO $cron$
BEGIN
  BEGIN
    CREATE EXTENSION IF NOT EXISTS pg_cron;
  EXCEPTION WHEN OTHERS THEN RAISE NOTICE 'pg_cron indisponível: %', SQLERRM;
  END;
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
    BEGIN
      PERFORM cron.schedule('module-ranking-daily', '0 3 * * *', 'SELECT public.recompute_module_ranking(current_date)');
    EXCEPTION WHEN OTHERS THEN RAISE NOTICE 'Não foi possível agendar o ranking: %', SQLERRM;
    END;
  END IF;
END $cron$;
