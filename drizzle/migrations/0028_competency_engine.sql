-- Motor de competência.
-- Tudo que produz número roda aqui: o navegador lê resultado, nunca calcula.
-- Aditiva. Mantém record_lesson_view e my_competencies intactas.

-- ============================================================ colunas que o motor exige
-- A área do módulo vem da etapa 2 e é o que corta o espaço de busca da sugestão.
-- A transcrição é a terceira fonte de texto, depois de título e descrição.
ALTER TABLE public.courses ADD COLUMN IF NOT EXISTS catalog_area text;
ALTER TABLE public.lessons ADD COLUMN IF NOT EXISTS transcript text;

-- ============================================================ parâmetros
CREATE TABLE IF NOT EXISTS public.cat_engine_settings (
  id boolean PRIMARY KEY DEFAULT true CHECK (id),
  max_competency_per_lesson integer NOT NULL DEFAULT 5,
  max_suggestion_per_lesson integer NOT NULL DEFAULT 4,
  secondary_threshold numeric NOT NULL DEFAULT 0.3333,
  module_cap_per_lesson integer NOT NULL DEFAULT 2,
  module_cap_absolute integer NOT NULL DEFAULT 8,
  weight_name integer NOT NULL DEFAULT 10,
  weight_synonym integer NOT NULL DEFAULT 7,
  weight_strong integer NOT NULL DEFAULT 5,
  weight_support integer NOT NULL DEFAULT 2,
  weight_negative integer NOT NULL DEFAULT -4,
  max_term_repetition integer NOT NULL DEFAULT 3,
  min_evidence integer NOT NULL DEFAULT 12,
  min_distinct_terms integer NOT NULL DEFAULT 2,
  single_signal_score integer NOT NULL DEFAULT 20,
  min_acronym_length integer NOT NULL DEFAULT 4,
  test_weight_technical numeric NOT NULL DEFAULT 0.60,
  test_weight_social numeric NOT NULL DEFAULT 0.40,
  reference_minutes_basic integer NOT NULL DEFAULT 180,
  reference_minutes_intermediate integer NOT NULL DEFAULT 480,
  reference_minutes_advanced integer NOT NULL DEFAULT 960,
  reference_minutes_social_basic integer NOT NULL DEFAULT 60,
  reference_minutes_social_intermediate integer NOT NULL DEFAULT 180,
  reference_minutes_social_advanced integer NOT NULL DEFAULT 360,
  verify_floor_minutes integer NOT NULL DEFAULT 20,
  min_competencies_for_suggestion integer NOT NULL DEFAULT 3,
  destinations_per_user integer NOT NULL DEFAULT 5
);
INSERT INTO public.cat_engine_settings (id) VALUES (true) ON CONFLICT (id) DO NOTHING;
ALTER TABLE public.cat_engine_settings ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.cat_engine_settings TO authenticated;
GRANT ALL ON public.cat_engine_settings TO service_role;
CREATE POLICY cat_engine_settings_read ON public.cat_engine_settings
  FOR SELECT TO authenticated USING (true);

-- ============================================================ normalização
-- unaccent pode não estar instalada no projeto; a tradução cobre o português.
CREATE OR REPLACE FUNCTION public.unaccent_fallback(_value text)
RETURNS text LANGUAGE sql IMMUTABLE SET search_path = public AS $$
  SELECT translate(coalesce(_value, ''),
    'áàâãäéèêëíìîïóòôõöúùûüçñÁÀÂÃÄÉÈÊËÍÌÎÏÓÒÔÕÖÚÙÛÜÇÑ',
    'aaaaaeeeeiiiiooooouuuucnAAAAAEEEEIIIIOOOOOUUUUCN');
$$;

-- Minúscula, sem acento, pontuação virando espaço. É a chave de comparação
-- de toda busca e de todo casamento de termo.
CREATE OR REPLACE FUNCTION public.cat_key(_value text)
RETURNS text LANGUAGE sql IMMUTABLE SET search_path = public AS $$
  SELECT btrim(regexp_replace(
           lower(public.unaccent_fallback(coalesce(_value, ''))),
           '[^a-z0-9]+', ' ', 'g'));
$$;

-- ============================================================ busca
-- A única porta de entrada por texto. Casa exato primeiro, depois prefixo,
-- e nunca devolve o mesmo código duas vezes.
CREATE OR REPLACE FUNCTION public.catalog_search(
  _term text, _kind text DEFAULT NULL, _limit integer DEFAULT 20)
RETURNS TABLE (kind text, code text, name text, match_type text, extra text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  WITH k AS (SELECT public.cat_key(_term) AS key),
  hits AS (
    SELECT s.kind, s.target_code, s.target_name, s.match_type, s.extra,
           CASE WHEN s.term_key = (SELECT key FROM k) THEN 0 ELSE 1 END AS exact_rank,
           length(s.term_key) AS len
    FROM public.cat_search_terms s, k
    WHERE k.key <> ''
      AND (_kind IS NULL OR s.kind = _kind)
      AND (s.term_key = k.key OR s.term_key LIKE k.key || '%')
  ),
  ranked AS (
    SELECT DISTINCT ON (kind, target_code)
           kind, target_code, target_name, match_type, extra, exact_rank, len
    FROM hits
    ORDER BY kind, target_code, exact_rank,
             CASE WHEN match_type = 'Nome' THEN 0 ELSE 1 END, len
  )
  SELECT kind, target_code, target_name, match_type, extra
  FROM ranked
  ORDER BY exact_rank, CASE WHEN match_type = 'Nome' THEN 0 ELSE 1 END, len, target_name
  LIMIT greatest(1, least(coalesce(_limit, 20), 100));
$$;
REVOKE EXECUTE ON FUNCTION public.catalog_search(text, text, integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.catalog_search(text, text, integer) TO anon, authenticated;

-- ============================================================ competência na aula
CREATE TABLE IF NOT EXISTS public.lesson_competencies (
  lesson_id uuid NOT NULL REFERENCES public.lessons(id) ON DELETE CASCADE,
  competency_code text NOT NULL REFERENCES public.cat_competencies(code),
  level text NOT NULL CHECK (level IN ('Introdutório','Intermediário','Avançado')),
  is_principal boolean NOT NULL DEFAULT false,
  declared_by uuid,
  declared_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (lesson_id, competency_code)
);
CREATE UNIQUE INDEX IF NOT EXISTS lesson_competencies_one_principal
  ON public.lesson_competencies (lesson_id) WHERE is_principal;
CREATE INDEX IF NOT EXISTS lesson_competencies_code_idx
  ON public.lesson_competencies (competency_code);
ALTER TABLE public.lesson_competencies ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.lesson_competencies TO anon, authenticated;
GRANT ALL ON public.lesson_competencies TO service_role;
CREATE POLICY lesson_competencies_read ON public.lesson_competencies
  FOR SELECT TO anon, authenticated USING (true);

-- De uma a cinco por vídeo, exatamente uma principal, principal não se repete.
CREATE OR REPLACE FUNCTION public.guard_lesson_competencies()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
DECLARE _max integer; _count integer;
BEGIN
  SELECT max_competency_per_lesson INTO _max FROM public.cat_engine_settings;
  SELECT count(*) INTO _count FROM public.lesson_competencies
   WHERE lesson_id = NEW.lesson_id AND competency_code <> NEW.competency_code;
  IF _count + 1 > _max THEN
    RAISE EXCEPTION 'Um vídeo declara no máximo % competências', _max;
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS lesson_competency_guard ON public.lesson_competencies;
CREATE TRIGGER lesson_competency_guard BEFORE INSERT OR UPDATE
  ON public.lesson_competencies FOR EACH ROW
  EXECUTE FUNCTION public.guard_lesson_competencies();

-- ============================================================ sugestão por evidência
-- Lê o dicionário restrito, por isso roda como definer.
CREATE OR REPLACE FUNCTION public.suggest_competencies(
  _text text, _catalog_area text DEFAULT NULL, _already text[] DEFAULT '{}')
RETURNS TABLE (competency_code text, name text, score numeric,
               distinct_terms integer, evidence text[])
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
#variable_conflict use_column
DECLARE s public.cat_engine_settings%ROWTYPE; _key text;
BEGIN
  SELECT * INTO s FROM public.cat_engine_settings;
  _key := public.cat_key(_text);
  IF _key = '' THEN RETURN; END IF;

  RETURN QUERY
  WITH alvo AS (
    SELECT c.code, c.name
    FROM public.cat_competencies c
    WHERE c.status = 'Ativa'
      AND (_catalog_area IS NULL
           OR c.catalog_area = _catalog_area
           OR c.catalog_area IN ('Competências sociais','Transversais')
           OR c.code = ANY(_already))
  ),
  casados AS (
    SELECT a.code, a.name, t.term, t.term_class, t.weight,
           least(
             (SELECT count(*) FROM regexp_matches(
                CASE WHEN t.acronym THEN coalesce(_text,'') ELSE _key END,
                CASE WHEN t.acronym THEN '\m' || t.term || '\M'
                     ELSE '\m' || t.term_key || '\M' END,
                CASE WHEN t.acronym THEN 'g' ELSE 'g' END)),
             s.max_term_repetition) AS hits
    FROM alvo a
    JOIN public.cat_competency_terms t ON t.competency_code = a.code
  ),
  pontuado AS (
    SELECT code, name,
      sum(CASE WHEN weight >= s.weight_strong THEN weight * hits ELSE 0 END) AS forte,
      sum(CASE WHEN weight > 0 AND weight < s.weight_strong THEN weight * hits ELSE 0 END) AS apoio,
      sum(CASE WHEN weight < 0 THEN weight * hits ELSE 0 END) AS penal,
      count(*) FILTER (WHERE weight > 0 AND hits > 0) AS distintos,
      array_agg(term ORDER BY weight DESC, hits DESC)
        FILTER (WHERE weight > 0 AND hits > 0) AS provas
    FROM casados WHERE hits > 0
    GROUP BY code, name
  )
  SELECT p.code, p.name,
         -- apoio reforça, não decide: sozinho ele levaria uma aula de
         -- fotografia para Empatia por causa de "sensibilidade".
         (p.forte + CASE WHEN p.forte > 0 THEN p.apoio ELSE 0 END + p.penal)::numeric,
         p.distintos::integer,
         p.provas[1:4]
  FROM pontuado p
  WHERE (p.forte + CASE WHEN p.forte > 0 THEN p.apoio ELSE 0 END + p.penal) >= s.min_evidence
    AND (p.distintos >= s.min_distinct_terms
         OR (p.forte + CASE WHEN p.forte > 0 THEN p.apoio ELSE 0 END + p.penal)
             >= s.single_signal_score)
  ORDER BY 3 DESC, 1
  LIMIT s.max_suggestion_per_lesson;
END $$;
REVOKE EXECUTE ON FUNCTION public.suggest_competencies(text, text, text[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.suggest_competencies(text, text, text[]) TO authenticated;

-- Sugestão para uma aula concreta: título, descrição do curso e transcrição.
CREATE OR REPLACE FUNCTION public.suggest_lesson_competencies(_lesson uuid)
RETURNS TABLE (competency_code text, name text, score numeric,
               distinct_terms integer, evidence text[])
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
#variable_conflict use_column
DECLARE _text text; _area text; _already text[];
BEGIN
  SELECT concat_ws(' . ', l.title, c.title, c.description, l.transcript),
         c.catalog_area
    INTO _text, _area
    FROM public.lessons l
    JOIN public.courses c ON c.id = l.course_id
   WHERE l.id = _lesson;
  IF _text IS NULL THEN RAISE EXCEPTION 'Aula não encontrada'; END IF;

  SELECT coalesce(array_agg(DISTINCT lc.competency_code), '{}')
    INTO _already
    FROM public.lessons l2
    JOIN public.lesson_competencies lc ON lc.lesson_id = l2.id
   WHERE l2.module_id = (SELECT module_id FROM public.lessons WHERE id = _lesson)
     AND l2.id <> _lesson;

  RETURN QUERY SELECT * FROM public.suggest_competencies(_text, _area, _already);
END $$;
REVOKE EXECUTE ON FUNCTION public.suggest_lesson_competencies(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.suggest_lesson_competencies(uuid) TO authenticated;

-- ============================================================ competência do módulo
CREATE TABLE IF NOT EXISTS public.module_competencies (
  module_id uuid NOT NULL REFERENCES public.course_modules(id) ON DELETE CASCADE,
  competency_code text NOT NULL REFERENCES public.cat_competencies(code),
  weight numeric NOT NULL,
  principal_in integer NOT NULL DEFAULT 0,
  is_principal boolean NOT NULL DEFAULT false,
  derived_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (module_id, competency_code)
);
ALTER TABLE public.module_competencies ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.module_competencies TO anon, authenticated;
GRANT ALL ON public.module_competencies TO service_role;
CREATE POLICY module_competencies_read ON public.module_competencies
  FOR SELECT TO anon, authenticated USING (true);

-- Competência repetida não ocupa duas linhas: sobe de peso.
CREATE OR REPLACE FUNCTION public.derive_module_competencies(_module uuid)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE s public.cat_engine_settings%ROWTYPE;
        _n integer; _total numeric; _cap integer; _rows integer;
BEGIN
  SELECT * INTO s FROM public.cat_engine_settings;
  SELECT count(*), coalesce(sum(duration_min), 0)
    INTO _n, _total FROM public.lessons WHERE module_id = _module;
  IF _n = 0 OR _total = 0 THEN
    DELETE FROM public.module_competencies WHERE module_id = _module;
    RETURN 0;
  END IF;
  _cap := least(s.module_cap_per_lesson * _n, s.module_cap_absolute);

  WITH base AS (
    SELECT lc.competency_code AS code,
           sum(l.duration_min)::numeric AS minutos,
           count(*) FILTER (WHERE lc.is_principal) AS principal_em,
           count(*) FILTER (WHERE NOT lc.is_principal) AS secundaria_em
    FROM public.lessons l
    JOIN public.lesson_competencies lc ON lc.lesson_id = l.id
    WHERE l.module_id = _module
    GROUP BY lc.competency_code
  ),
  candidatas AS (
    SELECT code, minutos / _total AS peso, principal_em
    FROM base
    WHERE principal_em >= 1
       OR secundaria_em >= ceil(_n * s.secondary_threshold)
  ),
  escolhidas AS (
    SELECT code, peso, principal_em,
           row_number() OVER (ORDER BY peso DESC, principal_em DESC, code) AS pos
    FROM candidatas
  ),
  final AS (SELECT * FROM escolhidas WHERE pos <= _cap)
  INSERT INTO public.module_competencies
        (module_id, competency_code, weight, principal_in, is_principal, derived_at)
  SELECT _module, f.code, round(f.peso, 4), f.principal_em,
         f.code = (SELECT code FROM final ORDER BY principal_em DESC, peso DESC, code LIMIT 1),
         now()
  FROM final f
  ON CONFLICT (module_id, competency_code) DO UPDATE
    SET weight = EXCLUDED.weight,
        principal_in = EXCLUDED.principal_in,
        is_principal = EXCLUDED.is_principal,
        derived_at = now();

  DELETE FROM public.module_competencies mc
   WHERE mc.module_id = _module
     AND mc.derived_at < now() - interval '1 second';

  SELECT count(*) INTO _rows FROM public.module_competencies WHERE module_id = _module;
  RETURN _rows;
END $$;
REVOKE EXECUTE ON FUNCTION public.derive_module_competencies(uuid) FROM PUBLIC, anon;

-- Toda mudança na etiqueta de um vídeo rederiva o módulo.
CREATE OR REPLACE FUNCTION public.rederive_module_on_lesson_change()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _module uuid;
BEGIN
  SELECT module_id INTO _module FROM public.lessons
   WHERE id = coalesce(NEW.lesson_id, OLD.lesson_id);
  IF _module IS NOT NULL THEN PERFORM public.derive_module_competencies(_module); END IF;
  RETURN coalesce(NEW, OLD);
END $$;
DROP TRIGGER IF EXISTS lesson_competency_rederive ON public.lesson_competencies;
CREATE TRIGGER lesson_competency_rederive AFTER INSERT OR UPDATE OR DELETE
  ON public.lesson_competencies FOR EACH ROW
  EXECUTE FUNCTION public.rederive_module_on_lesson_change();

-- ============================================================ segmentos assistidos
-- O teto por vídeo é consequência da união dos intervalos, não regra à parte.
CREATE TABLE IF NOT EXISTS public.watch_segments (
  user_id uuid NOT NULL,
  lesson_id uuid NOT NULL REFERENCES public.lessons(id) ON DELETE CASCADE,
  segments int4range[] NOT NULL DEFAULT '{}',
  watched_seconds integer NOT NULL DEFAULT 0,
  completed boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, lesson_id)
);
ALTER TABLE public.watch_segments ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.watch_segments TO authenticated;
GRANT ALL ON public.watch_segments TO service_role;
CREATE POLICY watch_segments_own ON public.watch_segments
  FOR SELECT TO authenticated USING (user_id = auth.uid());

CREATE OR REPLACE FUNCTION public.record_watch_segment(
  _lesson uuid, _from integer, _to integer)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _dur integer; _novo int4range; _segs int4range[]; _antes integer; _depois integer;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Não autenticado'; END IF;
  SELECT l.duration_min * 60 INTO _dur
    FROM public.lessons l JOIN public.courses c ON c.id = l.course_id
   WHERE l.id = _lesson AND c.published;
  IF _dur IS NULL THEN RAISE EXCEPTION 'Aula indisponível'; END IF;

  _novo := int4range(greatest(coalesce(_from,0), 0), least(coalesce(_to,0), _dur));
  IF isempty(_novo) OR upper(_novo) <= lower(_novo) THEN RETURN 0; END IF;

  INSERT INTO public.watch_segments (user_id, lesson_id, segments)
  VALUES (auth.uid(), _lesson, ARRAY[_novo])
  ON CONFLICT (user_id, lesson_id) DO NOTHING;

  SELECT watched_seconds, segments INTO _antes, _segs
    FROM public.watch_segments WHERE user_id = auth.uid() AND lesson_id = _lesson;

  -- união: ordena por início e funde o que encosta
  WITH todos AS (
    SELECT unnest(_segs || ARRAY[_novo]) AS r
  ), ordenado AS (
    SELECT r, lower(r) AS ini, upper(r) AS fim,
           sum(CASE WHEN lower(r) > max_fim THEN 1 ELSE 0 END)
             OVER (ORDER BY lower(r)) AS grupo
    FROM (SELECT r, max(upper(r)) OVER (ORDER BY lower(r)
            ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING) AS max_fim
          FROM todos) x
  ), unido AS (
    SELECT int4range(min(ini), max(fim)) AS r FROM ordenado GROUP BY grupo
  )
  UPDATE public.watch_segments w
     SET segments = (SELECT array_agg(r ORDER BY lower(r)) FROM unido),
         watched_seconds = (SELECT coalesce(sum(upper(r) - lower(r)), 0) FROM unido),
         completed = (SELECT coalesce(sum(upper(r) - lower(r)), 0) FROM unido) >= _dur,
         updated_at = now()
   WHERE w.user_id = auth.uid() AND w.lesson_id = _lesson;

  SELECT watched_seconds INTO _depois
    FROM public.watch_segments WHERE user_id = auth.uid() AND lesson_id = _lesson;

  IF _depois > coalesce(_antes, 0) THEN
    PERFORM public.record_lesson_view(_lesson, _depois - coalesce(_antes, 0));
  END IF;

  -- a conclusão do vídeo é o que credita competência
  IF (SELECT completed FROM public.watch_segments
       WHERE user_id = auth.uid() AND lesson_id = _lesson) THEN
    PERFORM public.accrue_lesson_competencies(auth.uid(), _lesson);
  END IF;

  RETURN _depois - coalesce(_antes, 0);
END $$;
REVOKE EXECUTE ON FUNCTION public.record_watch_segment(uuid, integer, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.record_watch_segment(uuid, integer, integer) TO authenticated;

-- ============================================================ quadro do aluno
CREATE TABLE IF NOT EXISTS public.user_competency_level (
  user_id uuid NOT NULL,
  competency_code text NOT NULL REFERENCES public.cat_competencies(code),
  level text NOT NULL CHECK (level IN ('Básico','Intermediário','Avançado')),
  minutes numeric NOT NULL DEFAULT 0,
  best_score numeric,
  tested boolean NOT NULL DEFAULT false,
  verified boolean NOT NULL DEFAULT false,
  origin text,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, competency_code, level)
);
ALTER TABLE public.user_competency_level ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.user_competency_level TO authenticated;
GRANT ALL ON public.user_competency_level TO service_role;
CREATE POLICY user_competency_level_own ON public.user_competency_level
  FOR SELECT TO authenticated USING (user_id = auth.uid());

-- Introdutório credita Básico; os demais mantêm o nome.
CREATE OR REPLACE FUNCTION public.lesson_level_to_board(_level text)
RETURNS text LANGUAGE sql IMMUTABLE SET search_path = public AS $$
  SELECT CASE _level WHEN 'Introdutório' THEN 'Básico' ELSE _level END;
$$;

CREATE OR REPLACE FUNCTION public.accrue_lesson_competencies(_user uuid, _lesson uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.user_competency_level (user_id, competency_code, level, minutes, origin)
  SELECT _user, lc.competency_code, public.lesson_level_to_board(lc.level),
         l.duration_min, 'Aula concluída'
    FROM public.lesson_competencies lc
    JOIN public.lessons l ON l.id = lc.lesson_id
   WHERE lc.lesson_id = _lesson
  ON CONFLICT (user_id, competency_code, level) DO UPDATE
    SET minutes = public.user_competency_level.minutes + EXCLUDED.minutes,
        updated_at = now();

  PERFORM public.refresh_competency_verification(_user);
END $$;
REVOKE EXECUTE ON FUNCTION public.accrue_lesson_competencies(uuid, uuid) FROM PUBLIC, anon;

-- Carga de referência do nível, por tipo de competência.
CREATE OR REPLACE FUNCTION public.reference_minutes(_kind text, _level text)
RETURNS integer LANGUAGE sql STABLE SET search_path = public AS $$
  SELECT CASE
    WHEN _kind = 'Social' THEN
      CASE _level WHEN 'Básico' THEN s.reference_minutes_social_basic
                  WHEN 'Intermediário' THEN s.reference_minutes_social_intermediate
                  ELSE s.reference_minutes_social_advanced END
    ELSE
      CASE _level WHEN 'Básico' THEN s.reference_minutes_basic
                  WHEN 'Intermediário' THEN s.reference_minutes_intermediate
                  ELSE s.reference_minutes_advanced END
  END FROM public.cat_engine_settings s;
$$;

-- percentual = Y * cobertura + X * desempenho. Sem teste, desempenho é zero,
-- e o quadro mostra "teste pendente" em vez de esconder o desconto.
CREATE OR REPLACE FUNCTION public.competency_percent(
  _kind text, _level text, _minutes numeric, _score numeric)
RETURNS numeric LANGUAGE sql STABLE SET search_path = public AS $$
  SELECT round(
    ((1 - x.peso) * least(1, _minutes / nullif(public.reference_minutes(_kind, _level), 0))
     + x.peso * coalesce(_score, 0)) * 100, 0)
  FROM (SELECT CASE WHEN _kind = 'Social' THEN s.test_weight_social
                    ELSE s.test_weight_technical END AS peso
        FROM public.cat_engine_settings s) x;
$$;

-- Teste em um nível preenche os de baixo; piso de minutos para verificar.
CREATE OR REPLACE FUNCTION public.refresh_competency_verification(_user uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _piso integer;
BEGIN
  SELECT verify_floor_minutes INTO _piso FROM public.cat_engine_settings;

  UPDATE public.user_competency_level u
     SET minutes = greatest(u.minutes, public.reference_minutes(c.kind, u.level)),
         best_score = greatest(coalesce(u.best_score, 0), 1),
         tested = true, updated_at = now()
    FROM public.cat_competencies c
   WHERE c.code = u.competency_code
     AND u.user_id = _user
     AND EXISTS (
       SELECT 1 FROM public.user_competency_level alto
        WHERE alto.user_id = _user
          AND alto.competency_code = u.competency_code
          AND alto.tested
          AND array_position(ARRAY['Básico','Intermediário','Avançado'], alto.level)
              > array_position(ARRAY['Básico','Intermediário','Avançado'], u.level));

  UPDATE public.user_competency_level u
     SET verified = (
           u.tested
           OR (u.minutes >= _piso AND EXISTS (
                 SELECT 1 FROM public.certificates ct
                  WHERE ct.user_id = _user
                    AND EXISTS (SELECT 1 FROM public.course_modules m
                                 JOIN public.module_competencies mc ON mc.module_id = m.id
                                WHERE m.course_id = ct.course_id
                                  AND mc.competency_code = u.competency_code)))
           OR (u.minutes >= _piso AND public.all_lessons_of_competency_done(_user, u.competency_code))
         ),
         updated_at = now()
   WHERE u.user_id = _user;
END $$;
REVOKE EXECUTE ON FUNCTION public.refresh_competency_verification(uuid) FROM PUBLIC, anon;

-- A exceção que conserta a injustiça do "só no módulo": se o aluno concluiu
-- TODOS os vídeos que carregam a competência num módulo, ela está provada.
CREATE OR REPLACE FUNCTION public.all_lessons_of_competency_done(_user uuid, _code text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1
      FROM public.lessons l
      JOIN public.lesson_competencies lc ON lc.lesson_id = l.id AND lc.competency_code = _code
     WHERE l.module_id IS NOT NULL
     GROUP BY l.module_id
    HAVING count(*) = count(*) FILTER (
             WHERE EXISTS (SELECT 1 FROM public.watch_segments w
                            WHERE w.user_id = _user AND w.lesson_id = l.id AND w.completed)));
$$;

-- O quadro, pronto para a tela.
CREATE OR REPLACE FUNCTION public.my_competency_board()
RETURNS TABLE (competency_code text, name text, kind text, level text,
               percent numeric, state text, pending_test boolean, origin text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  WITH linhas AS (
    SELECT u.competency_code, c.name, c.kind, u.level, u.minutes, u.best_score,
           u.tested, u.verified, u.origin,
           public.competency_percent(c.kind, u.level, u.minutes, u.best_score) AS pct,
           array_position(ARRAY['Básico','Intermediário','Avançado'], u.level) AS ord
    FROM public.user_competency_level u
    JOIN public.cat_competencies c ON c.code = u.competency_code
    WHERE u.user_id = auth.uid()
  ),
  corrente AS (
    SELECT DISTINCT ON (competency_code) *
    FROM linhas
    ORDER BY competency_code, (pct >= 100) ASC, ord DESC
  )
  SELECT competency_code, name, kind, level, pct,
         CASE WHEN verified THEN 'Verificada'
              WHEN minutes > 0 THEN 'Em curso'
              ELSE 'A começar' END,
         NOT tested,
         origin
  FROM corrente
  ORDER BY verified DESC, pct DESC, name;
$$;
REVOKE EXECUTE ON FUNCTION public.my_competency_board() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.my_competency_board() TO authenticated;

-- ============================================================ destino e trilha
CREATE TABLE IF NOT EXISTS public.user_destinations (
  user_id uuid NOT NULL,
  kind text NOT NULL CHECK (kind IN ('curso','ocupacao')),
  code text NOT NULL,
  is_primary boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, kind, code)
);
CREATE UNIQUE INDEX IF NOT EXISTS user_destinations_one_primary
  ON public.user_destinations (user_id) WHERE is_primary;
ALTER TABLE public.user_destinations ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_destinations TO authenticated;
GRANT ALL ON public.user_destinations TO service_role;
CREATE POLICY user_destinations_own ON public.user_destinations
  FOR ALL TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

CREATE OR REPLACE FUNCTION public.destination_weights(_kind text, _code text)
RETURNS TABLE (competency_code text, weight integer) LANGUAGE sql STABLE
SET search_path = public AS $$
  SELECT competency_code, weight FROM public.cat_course_competency WHERE _kind = 'curso' AND course_code = _code
  UNION ALL
  SELECT competency_code, weight FROM public.cat_occupation_competency WHERE _kind = 'ocupacao' AND occupation_code = _code;
$$;

-- Aderência: quanto deste destino eu já sou. Denominador fixo em 21.
-- Propensão: quanto do que eu tenho serve para este destino.
CREATE OR REPLACE FUNCTION public.my_destination_scores(_kind text, _code text)
RETURNS TABLE (adherence numeric, propensity numeric, verified_count integer)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
#variable_conflict use_column
DECLARE _min integer; _n integer;
BEGIN
  SELECT min_competencies_for_suggestion INTO _min FROM public.cat_engine_settings;
  SELECT count(*) INTO _n FROM public.user_competency_level
   WHERE user_id = auth.uid() AND verified;

  RETURN QUERY
  WITH exig AS (SELECT * FROM public.destination_weights(_kind, _code)),
       minhas AS (SELECT DISTINCT competency_code FROM public.user_competency_level
                   WHERE user_id = auth.uid() AND verified),
       obtidos AS (SELECT coalesce(sum(e.weight), 0) AS pts
                     FROM exig e JOIN minhas m ON m.competency_code = e.competency_code)
  SELECT round(o.pts::numeric / nullif((SELECT sum(weight) FROM exig), 0), 4),
         CASE WHEN _n >= _min THEN round(o.pts::numeric / (3 * _n), 4) END,
         _n
  FROM obtidos o;
END $$;
REVOKE EXECUTE ON FUNCTION public.my_destination_scores(text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.my_destination_scores(text, text) TO authenticated;

-- Abaixo de três competências verificadas o sistema não sugere destino:
-- com uma só, a propensão devolve número alto para qualquer coisa.
CREATE OR REPLACE FUNCTION public.suggest_destinations(_kind text DEFAULT NULL, _limit integer DEFAULT 5)
RETURNS TABLE (kind text, code text, name text, adherence numeric, propensity numeric)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
#variable_conflict use_column
DECLARE _min integer; _n integer;
BEGIN
  SELECT min_competencies_for_suggestion INTO _min FROM public.cat_engine_settings;
  SELECT count(*) INTO _n FROM public.user_competency_level
   WHERE user_id = auth.uid() AND verified;
  IF _n < _min THEN RETURN; END IF;

  RETURN QUERY
  WITH minhas AS (SELECT DISTINCT competency_code FROM public.user_competency_level
                   WHERE user_id = auth.uid() AND verified),
  cursos AS (
    SELECT 'curso'::text AS k, cc.course_code AS c, sum(cc.weight)::numeric AS pts
      FROM public.cat_course_competency cc JOIN minhas m ON m.competency_code = cc.competency_code
     GROUP BY cc.course_code),
  ocups AS (
    SELECT 'ocupacao'::text AS k, oc.occupation_code AS c, sum(oc.weight)::numeric AS pts
      FROM public.cat_occupation_competency oc JOIN minhas m ON m.competency_code = oc.competency_code
     GROUP BY oc.occupation_code),
  todos AS (SELECT * FROM cursos UNION ALL SELECT * FROM ocups)
  SELECT t.k, t.c,
         coalesce(cu.name, oc.name),
         round(t.pts / 21, 4),
         round(t.pts / (3 * _n), 4)
    FROM todos t
    LEFT JOIN public.cat_courses cu ON t.k = 'curso' AND cu.code = t.c
    LEFT JOIN public.cat_occupations oc ON t.k = 'ocupacao' AND oc.code = t.c
   WHERE (_kind IS NULL OR t.k = _kind)
     AND (t.k <> 'ocupacao' OR oc.visibility = 'Promovida')
   ORDER BY 5 DESC, 4 DESC, 3
   LIMIT greatest(1, least(coalesce(_limit, 5), 50));
END $$;
REVOKE EXECUTE ON FUNCTION public.suggest_destinations(text, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.suggest_destinations(text, integer) TO authenticated;

-- A trilha: as competências do destino, por peso, com os módulos que as desenvolvem.
CREATE OR REPLACE FUNCTION public.open_track(_kind text, _code text)
RETURNS TABLE (competency_code text, name text, weight integer, weight_label text,
               state text, percent numeric, modules jsonb)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  WITH exig AS (
    SELECT d.competency_code, d.weight, c.name, c.kind,
           CASE d.weight WHEN 3 THEN 'Central' WHEN 2 THEN 'Importante' ELSE 'Complementar' END AS rotulo
      FROM public.destination_weights(_kind, _code) d
      JOIN public.cat_competencies c ON c.code = d.competency_code),
  minhas AS (
    SELECT competency_code, max(percent) AS pct,
           bool_or(state = 'Verificada') AS ok
      FROM public.my_competency_board() GROUP BY competency_code)
  SELECT e.competency_code, e.name, e.weight, e.rotulo,
         CASE WHEN m.ok THEN 'Verificada'
              WHEN m.pct IS NOT NULL THEN 'Em curso' ELSE 'A começar' END,
         coalesce(m.pct, 0),
         coalesce((
           SELECT jsonb_agg(jsonb_build_object(
                    'module_id', mo.id, 'title', mo.title,
                    'course_id', mo.course_id, 'weight', mc.weight)
                  ORDER BY mc.weight DESC)
             FROM public.module_competencies mc
             JOIN public.course_modules mo ON mo.id = mc.module_id
            WHERE mc.competency_code = e.competency_code), '[]'::jsonb)
    FROM exig e LEFT JOIN minhas m ON m.competency_code = e.competency_code
   ORDER BY e.weight DESC, e.name;
$$;
REVOKE EXECUTE ON FUNCTION public.open_track(text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.open_track(text, text) TO authenticated;

-- ============================================================ regeração
-- O perfil da área manda; a lista curada sobrescreve e precisa vir DEPOIS.
CREATE OR REPLACE FUNCTION public.regenerate_destination_competencies()
RETURNS TABLE (courses integer, occupations integer)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _c integer; _o integer;
BEGIN
  DELETE FROM public.cat_course_competency WHERE origin = 'Perfil da área';
  INSERT INTO public.cat_course_competency
        (course_code, position, competency_code, weight, weight_label, origin)
  SELECT cu.code, p.position, p.competency_code, p.weight, p.weight_label, 'Perfil da área'
    FROM public.cat_courses cu
    JOIN public.cat_area_profile p ON p.area_code = cu.area_code AND p.variant = 'Completo'
   WHERE NOT EXISTS (SELECT 1 FROM public.cat_course_competency x
                      WHERE x.course_code = cu.code AND x.origin = 'Curada')
  ON CONFLICT (course_code, position) DO NOTHING;
  GET DIAGNOSTICS _c = ROW_COUNT;

  DELETE FROM public.cat_occupation_competency WHERE origin LIKE 'Perfil da área%';
  INSERT INTO public.cat_occupation_competency
        (occupation_code, position, competency_code, weight, weight_label, origin)
  SELECT o.code, p.position, p.competency_code, p.weight, p.weight_label,
         CASE WHEN p.variant = 'Operacional' THEN 'Perfil da área (operacional)'
              ELSE 'Perfil da área' END
    FROM public.cat_occupations o
    JOIN public.cat_occupation_equivalences eq ON eq.occupation_code = o.code
    JOIN public.cat_area_profile p
      ON p.area_code = o.area_code
     AND p.variant = CASE WHEN left(coalesce(eq.isco,''), 1) IN ('7','8','9')
                          THEN 'Operacional' ELSE 'Completo' END
   WHERE NOT EXISTS (SELECT 1 FROM public.cat_occupation_competency x
                      WHERE x.occupation_code = o.code AND x.origin = 'Curada')
  ON CONFLICT (occupation_code, position) DO NOTHING;
  GET DIAGNOSTICS _o = ROW_COUNT;

  RETURN QUERY SELECT _c, _o;
END $$;
REVOKE EXECUTE ON FUNCTION public.regenerate_destination_competencies() FROM PUBLIC, anon, authenticated;
