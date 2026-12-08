-- Especificação algorítmica, parte 1: núcleo (pontos 2, 3, 5, 6 e 7 da conferência).
-- Aditiva. Nenhuma tabela, coluna ou registro é removido; as funções trocam de corpo
-- mantendo assinatura. Os certificados já emitidos não mudam.
--
--  2.2  a prova final só abre com PCT_LIBERA_PROVA (80%) do módulo assistido;
--  2.3  carga do certificado = soma real dos vídeos × ACRESCIMO_CERTIFICADO (1,30);
--  6    duração real em segundos (duration_seconds), lida do arquivo;
--  7    a derivação do módulo remove o que saiu do conjunto por código, não por relógio;
--  7.   teste comportamental/raciocínio/vocacional só se refaz após JANELA_REFACAO_TESTE (180 dias),
--       e a nota que vale é sempre a melhor.

-- ============================================================ 1. parâmetros (seção 15)
ALTER TABLE public.cat_engine_settings
  ADD COLUMN IF NOT EXISTS certificate_uplift numeric NOT NULL DEFAULT 1.30 CHECK (certificate_uplift >= 1),
  ADD COLUMN IF NOT EXISTS exam_unlock_pct numeric NOT NULL DEFAULT 0.80 CHECK (exam_unlock_pct BETWEEN 0 AND 1),
  ADD COLUMN IF NOT EXISTS test_retake_days integer NOT NULL DEFAULT 180 CHECK (test_retake_days >= 0);

-- "configuráveis em painel": a equipe Upgrade altera; os demais só leem.
GRANT UPDATE ON public.cat_engine_settings TO authenticated;
DROP POLICY IF EXISTS cat_engine_settings_staff_update ON public.cat_engine_settings;
CREATE POLICY cat_engine_settings_staff_update ON public.cat_engine_settings
  FOR UPDATE TO authenticated USING (public.is_upgrade_staff()) WITH CHECK (public.is_upgrade_staff());

-- ============================================================ 2. duração real em segundos
ALTER TABLE public.lessons
  ADD COLUMN IF NOT EXISTS duration_seconds integer CHECK (duration_seconds IS NULL OR duration_seconds >= 0);

DO $$
DECLARE n bigint;
BEGIN
  UPDATE public.lessons SET duration_seconds = duration_min * 60 WHERE duration_seconds IS NULL;
  GET DIAGNOSTICS n = ROW_COUNT;
  INSERT INTO public.data_migration_log(migration, metric, value)
  VALUES ('0032', 'aulas com duration_seconds preenchido a partir de duration_min', n);
END $$;

-- Os dois campos andam juntos: segundos é a verdade; minutos (arredondados para cima) é o que as telas antigas leem.
CREATE OR REPLACE FUNCTION public.sync_lesson_duration() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.duration_seconds IS NULL THEN
      NEW.duration_seconds := NEW.duration_min * 60;
    ELSE
      NEW.duration_min := ceil(NEW.duration_seconds / 60.0);
    END IF;
  ELSIF NEW.duration_seconds IS DISTINCT FROM OLD.duration_seconds AND NEW.duration_seconds IS NOT NULL THEN
    NEW.duration_min := ceil(NEW.duration_seconds / 60.0);
  ELSIF NEW.duration_min IS DISTINCT FROM OLD.duration_min THEN
    NEW.duration_seconds := NEW.duration_min * 60;
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS lessons_sync_duration ON public.lessons;
CREATE TRIGGER lessons_sync_duration BEFORE INSERT OR UPDATE OF duration_min, duration_seconds ON public.lessons
  FOR EACH ROW EXECUTE FUNCTION public.sync_lesson_duration();

-- ============================================================ 3. progresso do módulo e carga do certificado
-- progresso = segundos assistidos de todos os vídeos ÷ soma das durações. Quem assistiu antes dos
-- segmentos existirem (somente lesson_views) não perde o que já tinha: vale o maior dos dois.
CREATE OR REPLACE FUNCTION public.module_progress(_user uuid, _module uuid)
RETURNS numeric LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  WITH aulas AS (
    SELECT l.id, coalesce(l.duration_seconds, l.duration_min * 60) AS dur
      FROM public.lessons l WHERE l.module_id = _module),
  visto AS (
    SELECT a.id, a.dur,
           least(a.dur, greatest(
             coalesce((SELECT w.watched_seconds FROM public.watch_segments w
                        WHERE w.user_id = _user AND w.lesson_id = a.id), 0),
             coalesce((SELECT sum(v.seconds_watched) FROM public.lesson_views v
                        WHERE v.user_id = _user AND v.lesson_id = a.id), 0))) AS seg
      FROM aulas a)
  SELECT CASE WHEN coalesce(sum(dur), 0) = 0 THEN 1 ELSE round(sum(seg)::numeric / sum(dur), 4) END FROM visto
$$;
REVOKE ALL ON FUNCTION public.module_progress(uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.module_progress(uuid, uuid) TO service_role;

-- O que a tela precisa para mostrar "faltam X% para liberar a prova".
CREATE OR REPLACE FUNCTION public.module_exam_status(_module uuid) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE p numeric; u numeric;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Não autenticado'; END IF;
  SELECT exam_unlock_pct INTO u FROM public.cat_engine_settings;
  p := public.module_progress(auth.uid(), _module);
  RETURN jsonb_build_object('progress', p, 'required', u, 'unlocked', p >= u);
END $$;
REVOKE ALL ON FUNCTION public.module_exam_status(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.module_exam_status(uuid) TO authenticated;

-- Carga do certificado do módulo. Sem duração cadastrada (módulo antigo), mantém a carga declarada.
CREATE OR REPLACE FUNCTION public.module_workload_hours(_module uuid) RETURNS numeric
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT CASE WHEN s.total > 0 THEN round(s.total / 3600.0 * u.certificate_uplift, 2)
              ELSE (SELECT m.hours FROM public.course_modules m WHERE m.id = _module) END
    FROM (SELECT coalesce(sum(coalesce(l.duration_seconds, l.duration_min * 60)), 0)::numeric AS total
            FROM public.lessons l WHERE l.module_id = _module) s
   CROSS JOIN (SELECT certificate_uplift FROM public.cat_engine_settings) u
$$;
REVOKE ALL ON FUNCTION public.module_workload_hours(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.module_workload_hours(uuid) TO service_role;

-- ============================================================ 4. submit_assessment
CREATE OR REPLACE FUNCTION public.submit_assessment(_module uuid, _answers jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE a public.module_assessments; m public.course_modules; r public.profile_role; correct integer; total integer; score_value numeric; attempt uuid; completed_count integer; module_count integer;
  module_code text; course_code text; already_module boolean; course_total numeric; progress numeric; unlock numeric; carga numeric;
BEGIN
  r := public.current_profile_role();
  IF auth.uid() IS NULL OR r NOT IN ('estudante', 'geral', 'colaborador') THEN RAISE EXCEPTION 'Avaliação não autorizada'; END IF;
  SELECT cm.* INTO m FROM public.course_modules cm JOIN public.courses c ON c.id = cm.course_id WHERE cm.id = _module AND c.status = 'publicado' AND c.published;
  IF NOT FOUND THEN RAISE EXCEPTION 'Conteúdo indisponível'; END IF;
  -- 2.2: a prova final só abre quando o módulo foi assistido até PCT_LIBERA_PROVA.
  SELECT exam_unlock_pct INTO unlock FROM public.cat_engine_settings;
  progress := public.module_progress(auth.uid(), _module);
  IF progress < coalesce(unlock, 0.8) THEN
    RAISE EXCEPTION 'A prova libera ao assistir % %% do módulo; você está em % %%', round(coalesce(unlock, 0.8) * 100), floor(progress * 100);
  END IF;
  SELECT * INTO a FROM public.module_assessments WHERE module_id = _module;
  IF NOT FOUND THEN RAISE EXCEPTION 'Avaliação ainda não cadastrada pelo autor'; END IF;
  total := jsonb_array_length(a.questions);
  IF total = 0 OR jsonb_typeof(_answers) <> 'array' OR jsonb_array_length(_answers) <> total THEN RAISE EXCEPTION 'Responda todas as questões'; END IF;
  SELECT count(*) INTO correct FROM jsonb_array_elements(a.questions) WITH ORDINALITY q(value, n) WHERE (q.value->>'answer')::integer = (_answers->>((q.n - 1)::integer))::integer;
  score_value := 100.0 * correct / total;
  INSERT INTO public.assessment_attempts(user_id, profile_role, module_id, score, passed) VALUES (auth.uid(), r, _module, score_value, score_value >= a.minimum_score) RETURNING id INTO attempt;
  IF score_value < a.minimum_score THEN RETURN jsonb_build_object('passed', false, 'score', score_value, 'certificate', false, 'course_certificate', false); END IF;

  SELECT count(*) INTO module_count FROM public.course_modules WHERE course_id = m.course_id;
  -- Aprovações em qualquer perfil contam: o histórico é preservado quando a conta migra entre perfis.
  SELECT count(DISTINCT x.module_id) INTO completed_count FROM public.assessment_attempts x JOIN public.course_modules cm ON cm.id = x.module_id WHERE cm.course_id = m.course_id AND x.user_id = auth.uid() AND x.passed;
  INSERT INTO public.enrollments(user_id, course_id, profile_role, progress, completed_at) VALUES (auth.uid(), m.course_id, r, round(100.0 * completed_count / module_count), CASE WHEN completed_count = module_count THEN now() END)
  ON CONFLICT (user_id, course_id, profile_role) DO UPDATE SET progress = greatest(public.enrollments.progress, EXCLUDED.progress), completed_at = COALESCE(public.enrollments.completed_at, EXCLUDED.completed_at);

  -- Certificado do módulo, com a carga horária do módulo e código próprio.
  SELECT EXISTS (SELECT 1 FROM public.certificates c WHERE c.user_id = auth.uid() AND c.profile_role = r AND c.kind = 'modulo' AND c.module_id = m.id) INTO already_module;
  IF NOT already_module THEN
    -- 2.3: carga = soma real dos vídeos × ACRESCIMO_CERTIFICADO (o fundo usa minuto puro).
    carga := public.module_workload_hours(m.id);
    INSERT INTO public.certificates(user_id, course_id, profile_role, module_id, assessment_id, hours, complementary, legacy, kind)
    VALUES (auth.uid(), m.course_id, r, m.id, attempt, carga, true, false, 'modulo') RETURNING code INTO module_code;
  END IF;

  -- Certificado do curso completo quando todos os módulos foram aprovados.
  IF completed_count = module_count AND NOT EXISTS (SELECT 1 FROM public.certificates c WHERE c.user_id = auth.uid() AND c.profile_role = r AND c.kind = 'curso' AND c.course_id = m.course_id) THEN
    SELECT COALESCE(sum(public.module_workload_hours(cm.id)), 0) INTO course_total FROM public.course_modules cm WHERE cm.course_id = m.course_id;
    INSERT INTO public.certificates(user_id, course_id, profile_role, module_id, assessment_id, hours, complementary, legacy, kind)
    VALUES (auth.uid(), m.course_id, r, NULL, attempt, course_total, true, false, 'curso') RETURNING code INTO course_code;
    PERFORM public.grant_course_competencies(auth.uid(), r, m.course_id);
  END IF;
  -- Novas competências / módulo concluído: gera sugestões ainda não existentes.
  PERFORM public.create_matches(NULL, auth.uid());
  RETURN jsonb_build_object('passed', true, 'score', score_value, 'certificate', module_code IS NOT NULL, 'module_certificate_code', module_code, 'course_certificate', course_code IS NOT NULL, 'course_certificate_code', course_code);
END $$;
REVOKE ALL ON FUNCTION public.submit_assessment(uuid, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.submit_assessment(uuid, jsonb) TO authenticated;

-- ============================================================ 5. derivação (ponto 7)
CREATE OR REPLACE FUNCTION public.derive_module_competencies(_module uuid)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE s public.cat_engine_settings%ROWTYPE;
        _n integer; _total numeric; _cap integer; _rows integer; _keep text[];
BEGIN
  SELECT * INTO s FROM public.cat_engine_settings;
  SELECT count(*), coalesce(sum(coalesce(duration_seconds, duration_min * 60)), 0)
    INTO _n, _total FROM public.lessons WHERE module_id = _module;
  IF _n = 0 OR _total = 0 THEN
    DELETE FROM public.module_competencies WHERE module_id = _module;
    RETURN 0;
  END IF;
  _cap := least(s.module_cap_per_lesson * _n, s.module_cap_absolute);

  WITH base AS (
    SELECT lc.competency_code AS code,
           sum(coalesce(l.duration_seconds, l.duration_min * 60))::numeric AS minutos,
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
  final AS (SELECT * FROM escolhidas WHERE pos <= _cap),
  ins AS (INSERT INTO public.module_competencies
        (module_id, competency_code, weight, principal_in, is_principal, derived_at)
  SELECT _module, f.code, round(f.peso, 4), f.principal_em,
         f.code = (SELECT code FROM final ORDER BY principal_em DESC, peso DESC, code LIMIT 1),
         now()
  FROM final f
  ON CONFLICT (module_id, competency_code) DO UPDATE
    SET weight = EXCLUDED.weight,
        principal_in = EXCLUDED.principal_in,
        is_principal = EXCLUDED.is_principal,
        derived_at = now()
  RETURNING competency_code)
  SELECT coalesce(array_agg(competency_code), '{}') INTO _keep FROM ins;

  -- Ponto 7: o que saiu do conjunto derivado sai do módulo, por código e não por
  -- relógio. now() é a hora da transação, então um corte por tempo deixaria
  -- sobrar etiqueta trocada na mesma transação em que o autor salva o conteúdo.
  DELETE FROM public.module_competencies mc
   WHERE mc.module_id = _module
     AND NOT (mc.competency_code = ANY(_keep));

  SELECT count(*) INTO _rows FROM public.module_competencies WHERE module_id = _module;
  RETURN _rows;
END $$;
REVOKE EXECUTE ON FUNCTION public.derive_module_competencies(uuid) FROM PUBLIC, anon;

-- ============================================================ 6. segundos reais
CREATE OR REPLACE FUNCTION public.record_watch_segment(
  _lesson uuid, _from integer, _to integer)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _dur integer; _novo int4range; _segs int4range[]; _antes integer; _depois integer;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Não autenticado'; END IF;
  SELECT coalesce(l.duration_seconds, l.duration_min * 60) INTO _dur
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

CREATE OR REPLACE FUNCTION public.accrue_lesson_competencies(_user uuid, _lesson uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.user_competency_level (user_id, competency_code, level, minutes, origin)
  SELECT _user, lc.competency_code, public.lesson_level_to_board(lc.level),
         coalesce(l.duration_seconds, l.duration_min * 60) / 60.0, 'Aula concluída'
    FROM public.lesson_competencies lc
    JOIN public.lessons l ON l.id = lc.lesson_id
   WHERE lc.lesson_id = _lesson
  ON CONFLICT (user_id, competency_code, level) DO UPDATE
    SET minutes = public.user_competency_level.minutes + EXCLUDED.minutes,
        updated_at = now();

  PERFORM public.refresh_competency_verification(_user);
END $$;
REVOKE EXECUTE ON FUNCTION public.accrue_lesson_competencies(uuid, uuid) FROM PUBLIC, anon;

CREATE OR REPLACE FUNCTION public.lesson_minutes(_from date, _to date)
RETURNS TABLE(lesson_id uuid, minutes numeric) LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  WITH daily AS (
    SELECT v.user_id, v.lesson_id, v.viewed_on,
      least(COALESCE(sum(v.seconds_watched) FILTER (WHERE v.seconds_watched >= 20), 0), max(coalesce(l.duration_seconds, l.duration_min * 60))) seconds
    FROM public.lesson_views v JOIN public.lessons l ON l.id = v.lesson_id
    WHERE v.viewed_on >= _from AND v.viewed_on < _to
    GROUP BY v.user_id, v.lesson_id, v.viewed_on)
  SELECT d.lesson_id, round(sum(d.seconds) / 60.0, 2) FROM daily d GROUP BY d.lesson_id HAVING sum(d.seconds) > 0
$$;
REVOKE ALL ON FUNCTION public.lesson_minutes(date, date) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.lesson_minutes(date, date) TO service_role;

CREATE OR REPLACE FUNCTION public.save_course_content(_course uuid, _payload jsonb)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE c public.courses; r public.profile_role; institution uuid; scope uuid;
        result uuid; module jsonb; lesson jsonb; comp jsonb; m uuid; l uuid;
        questions jsonb; pos integer := 0; lpos integer; codes text[];
        _area text; _principais integer;
BEGIN
  r := public.current_profile_role();
  IF auth.uid() IS NULL OR r NOT IN ('professor','ies') THEN
    RAISE EXCEPTION 'Somente autores autorizados';
  END IF;
  scope := nullif(_payload->>'scope_id','')::uuid;
  IF r = 'ies' THEN
    SELECT institution_id INTO institution FROM public.profiles WHERE id = auth.uid();
    IF NOT public.organization_permission(institution,'ies','conteudo',scope) THEN
      RAISE EXCEPTION 'Conteúdo fora do seu escopo';
    END IF;
  END IF;
  IF length(btrim(coalesce(_payload->>'title',''))) < 3 THEN
    RAISE EXCEPTION 'Informe o título';
  END IF;

  -- A área do catálogo é o que faz a sugestão acertar: sem ela, "CPC" fica
  -- entre o contábil e o processual. Ela é do curso, não da aula.
  _area := nullif(_payload->>'catalog_area','');
  IF _area IS NOT NULL
     AND NOT EXISTS (SELECT 1 FROM public.cat_competencies WHERE catalog_area = _area) THEN
    RAISE EXCEPTION 'Área fora do catálogo';
  END IF;

  IF _course IS NULL THEN
    INSERT INTO public.courses (title, slug, description, instructor_id, instructor_name,
                                institution_id, scope_id, published, status, catalog_area)
    SELECT _payload->>'title', lower(substr(md5(gen_random_uuid()::text),1,16)),
           coalesce(_payload->>'description',''), auth.uid(), full_name,
           institution, scope, false, 'rascunho', _area
      FROM public.profiles WHERE id = auth.uid()
    RETURNING id INTO result;
  ELSE
    SELECT * INTO c FROM public.courses WHERE id = _course FOR UPDATE;
    IF NOT FOUND OR NOT ((r = 'professor' AND c.instructor_id = auth.uid() AND c.institution_id IS NULL)
                         OR (r = 'ies' AND public.organization_permission(c.institution_id,'ies','conteudo',c.scope_id))) THEN
      RAISE EXCEPTION 'Conteúdo não autorizado';
    END IF;
    IF c.published THEN RAISE EXCEPTION 'Suspenda o conteúdo antes de editar'; END IF;
    UPDATE public.courses
       SET title = _payload->>'title',
           description = coalesce(_payload->>'description',''),
           catalog_area = coalesce(_area, catalog_area),
           status = 'rascunho', media_approved = false
     WHERE id = c.id;
    result := c.id;
  END IF;

  FOR module IN SELECT value FROM jsonb_array_elements(coalesce(_payload->'modules','[]')) LOOP
    pos := pos + 1;
    IF module->>'id' IS NOT NULL THEN
      SELECT id INTO m FROM public.course_modules
       WHERE id = (module->>'id')::uuid AND course_id = result;
      IF m IS NULL THEN RAISE EXCEPTION 'Módulo não autorizado'; END IF;
      UPDATE public.course_modules
         SET title = module->>'title',
             hours = coalesce((module->>'hours')::numeric, 1),
             game = coalesce(module->'game','[]')
       WHERE id = m;
    ELSE
      INSERT INTO public.course_modules (course_id, title, position, hours, game)
      VALUES (result, coalesce(module->>'title','Módulo '||pos), pos,
              coalesce((module->>'hours')::numeric, 1), coalesce(module->'game','[]'))
      RETURNING id INTO m;
    END IF;

    lpos := 0;
    FOR lesson IN SELECT value FROM jsonb_array_elements(coalesce(module->'lessons','[]')) LOOP
      lpos := lpos + 1;
      IF lesson->>'id' IS NULL THEN
        INSERT INTO public.lessons (course_id, module_id, title, duration_min, duration_seconds, position,
                                    video_path, transcript)
        VALUES (result, m, lesson->>'title',
                coalesce((lesson->>'duration_min')::integer, 0),
                nullif(lesson->>'duration_seconds','')::integer, lpos,
                lesson->>'video_path', nullif(lesson->>'transcript',''))
        RETURNING id INTO l;
      ELSE
        UPDATE public.lessons
           SET title = lesson->>'title',
               duration_seconds = coalesce(nullif(lesson->>'duration_seconds','')::integer, duration_seconds),
               duration_min = coalesce((lesson->>'duration_min')::integer, duration_min),
               position = lpos,
               video_path = lesson->>'video_path',
               transcript = coalesce(nullif(lesson->>'transcript',''), transcript)
         WHERE id = (lesson->>'id')::uuid AND module_id = m
        RETURNING id INTO l;
        IF l IS NULL THEN RAISE EXCEPTION 'Aula não autorizada'; END IF;
      END IF;

      -- etiquetas do vídeo: de uma a cinco, exatamente uma principal
      IF lesson ? 'competencies' THEN
        SELECT coalesce(array_agg(value->>'code'), '{}'),
               count(*) FILTER (WHERE (value->>'is_principal')::boolean)
          INTO codes, _principais
          FROM jsonb_array_elements(lesson->'competencies');

        IF array_length(codes, 1) IS NOT NULL THEN
          IF _principais <> 1 THEN
            RAISE EXCEPTION 'Cada vídeo precisa de exatamente uma competência principal';
          END IF;
          IF EXISTS (SELECT 1 FROM unnest(codes) x
                      WHERE NOT EXISTS (SELECT 1 FROM public.cat_competencies
                                         WHERE code = x AND status = 'Ativa')) THEN
            RAISE EXCEPTION 'Competência fora do catálogo';
          END IF;
        END IF;

        -- o autor tirou a etiqueta errada: ela sai da declaração
        DELETE FROM public.lesson_competencies
         WHERE lesson_id = l AND NOT (competency_code = ANY(codes));

        -- a principal sai primeiro para o índice único não brigar na troca
        UPDATE public.lesson_competencies SET is_principal = false
         WHERE lesson_id = l AND is_principal;

        FOR comp IN SELECT value FROM jsonb_array_elements(lesson->'competencies') LOOP
          INSERT INTO public.lesson_competencies
                 (lesson_id, competency_code, level, is_principal, declared_by)
          VALUES (l, comp->>'code', coalesce(comp->>'level','Introdutório'),
                  coalesce((comp->>'is_principal')::boolean, false), auth.uid())
          ON CONFLICT (lesson_id, competency_code) DO UPDATE
            SET level = EXCLUDED.level,
                is_principal = EXCLUDED.is_principal,
                declared_by = EXCLUDED.declared_by,
                declared_at = now();
        END LOOP;
      END IF;
    END LOOP;

    -- o módulo não é etiquetado por ninguém: ele é derivado dos vídeos
    PERFORM public.derive_module_competencies(m);

    questions := module->'questions';
    IF questions IS NOT NULL AND jsonb_array_length(questions) > 0 THEN
      IF EXISTS (SELECT 1 FROM jsonb_array_elements(questions) q
                  WHERE q->>'question' IS NULL
                     OR jsonb_array_length(q->'options') < 2
                     OR (q->>'answer')::integer < 0
                     OR (q->>'answer')::integer >= jsonb_array_length(q->'options')) THEN
        RAISE EXCEPTION 'Questões inválidas';
      END IF;
      INSERT INTO public.module_assessments (module_id, questions, minimum_score)
      VALUES (m, questions, coalesce((module->>'minimum_score')::numeric, 70))
      ON CONFLICT (module_id) DO UPDATE
        SET questions = EXCLUDED.questions, minimum_score = EXCLUDED.minimum_score;
    END IF;
  END LOOP;

  -- a carga sai da soma real dos vídeos, nunca de um número declarado
  UPDATE public.courses
     SET hours = greatest(1, round(coalesce((
           SELECT sum(coalesce(l.duration_seconds, l.duration_min * 60))::numeric / 3600
             FROM public.lessons l WHERE l.course_id = result), 1), 2))
   WHERE id = result;

  INSERT INTO public.activity_logs (user_id, organization_id, organization_type, scope_id,
                                    action, entity, meta)
  VALUES (auth.uid(), institution,
          CASE WHEN institution IS NOT NULL THEN 'ies' END, scope,
          'conteudo_salvo', 'courses', jsonb_build_object('course_id', result));
  RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.save_course_content(uuid, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_course_content(uuid, jsonb) TO authenticated;

CREATE OR REPLACE FUNCTION public.author_course_content(_course uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE c public.courses;
BEGIN
  SELECT * INTO c FROM public.courses WHERE id = _course;
  IF NOT FOUND OR NOT (
       (public.current_profile_role() = 'professor' AND c.instructor_id = auth.uid()
        AND c.institution_id IS NULL)
       OR public.organization_permission(c.institution_id,'ies','conteudo',c.scope_id)
       OR public.is_admin()) THEN
    RAISE EXCEPTION 'Acesso negado';
  END IF;

  RETURN jsonb_build_object(
    'id', c.id, 'title', c.title, 'description', c.description,
    'catalog_area', c.catalog_area, 'status', c.status, 'scope_id', c.scope_id,
    'modules', coalesce((
      SELECT jsonb_agg(jsonb_build_object(
               'id', m.id, 'title', m.title, 'hours', m.hours, 'game', m.game,
               'minimum_score', coalesce((SELECT minimum_score FROM public.module_assessments
                                           WHERE module_id = m.id), 70),
               'questions', coalesce((SELECT questions FROM public.module_assessments
                                       WHERE module_id = m.id), '[]'::jsonb),
               'derived', coalesce((
                 SELECT jsonb_agg(jsonb_build_object(
                          'code', mc.competency_code, 'name', k.name,
                          'weight', mc.weight, 'is_principal', mc.is_principal)
                        ORDER BY mc.weight DESC, k.name)
                   FROM public.module_competencies mc
                   JOIN public.cat_competencies k ON k.code = mc.competency_code
                  WHERE mc.module_id = m.id), '[]'::jsonb),
               'lessons', coalesce((
                 SELECT jsonb_agg(jsonb_build_object(
                          'id', l.id, 'title', l.title, 'duration_min', l.duration_min,
                          'duration_seconds', l.duration_seconds,
                          'position', l.position, 'video_path', l.video_path,
                          'transcript', l.transcript,
                          'competencies', coalesce((
                            SELECT jsonb_agg(jsonb_build_object(
                                     'code', lc.competency_code, 'name', k.name,
                                     'level', lc.level, 'is_principal', lc.is_principal)
                                   ORDER BY lc.is_principal DESC, k.name)
                              FROM public.lesson_competencies lc
                              JOIN public.cat_competencies k ON k.code = lc.competency_code
                             WHERE lc.lesson_id = l.id), '[]'::jsonb))
                        ORDER BY l.position)
                   FROM public.lessons l WHERE l.module_id = m.id), '[]'::jsonb))
             ORDER BY m.position)
        FROM public.course_modules m WHERE m.course_id = c.id), '[]'::jsonb));
END $$;
REVOKE ALL ON FUNCTION public.author_course_content(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.author_course_content(uuid) TO authenticated;

-- ============================================================ 8. refação de testes
CREATE OR REPLACE FUNCTION public.submit_profile_test(_type text, _answers jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE r public.profile_role := public.current_profile_role(); t public.profile_tests; n integer; res jsonb; label text; matching boolean; ultimo timestamptz; dias integer;
BEGIN
  IF auth.uid() IS NULL OR r NOT IN ('estudante', 'geral', 'colaborador') THEN RAISE EXCEPTION 'Acesso negado'; END IF;
  SELECT * INTO t FROM public.profile_tests WHERE test_type = _type;
  IF NOT FOUND THEN RAISE EXCEPTION 'Teste não encontrado'; END IF;
  IF _type = 'vocacional' AND NOT EXISTS (SELECT 1 FROM public.learner_profiles WHERE user_id = auth.uid() AND profile_role = r AND education_level = 'medio') THEN RAISE EXCEPTION 'O teste vocacional é exclusivo do ensino médio'; END IF;
  -- Seção 7: comportamental, raciocínio e vocacional só se refazem após JANELA_REFACAO_TESTE.
  SELECT test_retake_days INTO dias FROM public.cat_engine_settings;
  SELECT max(taken_at) INTO ultimo FROM public.behavioral_tests WHERE user_id = auth.uid() AND test_type = _type;
  IF ultimo IS NOT NULL AND ultimo > now() - make_interval(days => dias) THEN
    RAISE EXCEPTION 'Você poderá refazer este teste em %', to_char(ultimo + make_interval(days => dias), 'DD/MM/YYYY');
  END IF;
  n := jsonb_array_length(t.questions);
  IF jsonb_typeof(_answers) <> 'array' OR jsonb_array_length(_answers) <> n THEN RAISE EXCEPTION 'Responda todas as perguntas'; END IF;
  IF _type = 'raciocinio' THEN
    IF EXISTS (SELECT 1 FROM jsonb_array_elements(_answers) WITH ORDINALITY a(v, i) WHERE jsonb_typeof(a.v) <> 'number' OR (a.v #>> '{}')::int NOT BETWEEN 0 AND jsonb_array_length(t.questions -> (a.i - 1)::int -> 'options') - 1) THEN RAISE EXCEPTION 'Resposta inválida'; END IF;
    res := jsonb_build_object('score', (SELECT round(100.0 * count(*) FILTER (WHERE (a.v #>> '{}')::int = (t.questions -> (a.i - 1)::int ->> 'answer')::int) / n) FROM jsonb_array_elements(_answers) WITH ORDINALITY a(v, i)));
    label := 'Raciocínio lógico';
  ELSE
    IF EXISTS (SELECT 1 FROM jsonb_array_elements(_answers) a(v) WHERE jsonb_typeof(a.v) <> 'number' OR (a.v #>> '{}')::int NOT BETWEEN 1 AND 5) THEN RAISE EXCEPTION 'Resposta inválida'; END IF;
    res := jsonb_build_object('dimensions', (SELECT jsonb_object_agg(k, v) FROM (SELECT COALESCE(q ->> 'dimension', q ->> 'area') k, round(20.0 * avg((a.v #>> '{}')::int)) v FROM jsonb_array_elements(t.questions) WITH ORDINALITY e(q, i) JOIN jsonb_array_elements(_answers) WITH ORDINALITY a(v, j) ON j = i GROUP BY 1) d));
    SELECT key INTO label FROM jsonb_each_text(res -> 'dimensions') ORDER BY value::int DESC, key LIMIT 1;
  END IF;
  INSERT INTO public.behavioral_tests(user_id, profile_role, result, profile_label, test_type) VALUES (auth.uid(), r, res, label, _type);
  -- Competências geradas pelo teste (origem "teste", não verificadas); o matching usa a mesma tabela.
  IF _type = 'raciocinio' THEN
    INSERT INTO public.skills(name, slug) VALUES ('Raciocínio lógico', 'raciocinio-logico') ON CONFLICT (slug) DO NOTHING;
    INSERT INTO public.user_competencies(user_id, profile_role, skill_id, level, origin, verified, acquired_at) SELECT auth.uid(), r, id, (res ->> 'score')::int, 'teste', false, now() FROM public.skills WHERE slug = 'raciocinio-logico'
      ON CONFLICT (user_id, profile_role, skill_id, origin) DO UPDATE SET level = greatest(public.user_competencies.level, EXCLUDED.level), acquired_at = now();
  ELSIF _type = 'comportamental' THEN
    INSERT INTO public.skills(name, slug) SELECT k, public.normalize_text(replace(k, ' ', '-')) FROM jsonb_object_keys(res -> 'dimensions') k ON CONFLICT (slug) DO NOTHING;
    INSERT INTO public.user_competencies(user_id, profile_role, skill_id, level, origin, verified, acquired_at) SELECT auth.uid(), r, s.id, d.value::int, 'teste', false, now()
      FROM jsonb_each_text(res -> 'dimensions') d JOIN public.skills s ON s.slug = public.normalize_text(replace(d.key, ' ', '-'))
      ON CONFLICT (user_id, profile_role, skill_id, origin) DO UPDATE SET level = greatest(public.user_competencies.level, EXCLUDED.level), acquired_at = now();
  END IF;
  SELECT COALESCE(lp.matching_enabled, false) INTO matching FROM public.learner_profiles lp WHERE lp.user_id = auth.uid() AND lp.profile_role = r;
  IF r IN ('estudante', 'geral') AND matching THEN PERFORM public.create_matches(NULL, auth.uid()); END IF;
  RETURN jsonb_build_object('type', _type, 'label', label, 'result', res);
END $$;
REVOKE ALL ON FUNCTION public.submit_profile_test(text, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.submit_profile_test(text, jsonb) TO authenticated;

-- ============================================================ 7. refação dos testes (seção 7)
-- Último resultado e se já pode refazer. O técnico por competência refaz após novo certificado de módulo
-- (não existe ainda teste técnico avulso); aqui valem os três testes de perfil.
CREATE OR REPLACE FUNCTION public.profile_test_status(_type text) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE d integer; ultimo timestamptz;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Não autenticado'; END IF;
  SELECT test_retake_days INTO d FROM public.cat_engine_settings;
  SELECT max(taken_at) INTO ultimo FROM public.behavioral_tests WHERE user_id = auth.uid() AND test_type = _type;
  RETURN jsonb_build_object('last_taken_at', ultimo,
    'can_retake', ultimo IS NULL OR ultimo <= now() - make_interval(days => d),
    'next_at', CASE WHEN ultimo IS NULL THEN NULL ELSE ultimo + make_interval(days => d) END);
END $$;
REVOKE ALL ON FUNCTION public.profile_test_status(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.profile_test_status(text) TO authenticated;
