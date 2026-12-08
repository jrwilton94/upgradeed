-- O estúdio do creator passa a declarar competência.
--
-- Até aqui save_course_content gravava curso, módulo, aula, jogo e prova, mas
-- não tinha onde pôr a etiqueta de competência — e desde 0018 a publicação a
-- exige em cada vídeo. Sem esta função o creator não tem como publicar.
--
-- Aditiva: troca o corpo de save_course_content e acrescenta uma função de
-- leitura para a tela de etiquetagem. Nenhuma tabela ou coluna sai.
--
-- A única exclusão que existe aqui é a das etiquetas que o próprio autor tirou
-- do vídeo: declaração não é histórico, e trocar a etiqueta errada pela certa é
-- o uso normal da tela. Nada de aprendizado, matrícula ou certificado é tocado.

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
        INSERT INTO public.lessons (course_id, module_id, title, duration_min, position,
                                    video_path, transcript)
        VALUES (result, m, lesson->>'title',
                coalesce((lesson->>'duration_min')::integer, 0), lpos,
                lesson->>'video_path', nullif(lesson->>'transcript',''))
        RETURNING id INTO l;
      ELSE
        UPDATE public.lessons
           SET title = lesson->>'title',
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
           SELECT sum(l.duration_min)::numeric / 60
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

-- ============================================================ leitura para o estúdio
-- O curso inteiro, com módulo, aula, etiqueta declarada e competência derivada,
-- para a tela de edição abrir onde o autor parou.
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

-- ============================================================ áreas para o estúdio
-- A lista de áreas do catálogo, para o autor escolher a do curso.
CREATE OR REPLACE FUNCTION public.catalog_areas()
RETURNS TABLE (catalog_area text, competencies integer)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT c.catalog_area, count(*)::integer
    FROM public.cat_competencies c
   WHERE c.status = 'Ativa' AND c.catalog_area IS NOT NULL
   GROUP BY c.catalog_area
   ORDER BY 1;
$$;
REVOKE EXECUTE ON FUNCTION public.catalog_areas() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.catalog_areas() TO anon, authenticated;

COMMENT ON FUNCTION public.save_course_content(uuid, jsonb) IS
  'Salva curso, módulo, aula, transcrição e etiqueta de competência por vídeo; '
  'deriva a competência do módulo e recalcula a carga pela soma real dos vídeos.';

-- ============================================================ campus e escola
-- O cadastro é sempre por campus, e a escola vem do Censo. Nenhum dos dois
-- entra na busca unificada: campus e escola não têm perfil de competência, e
-- misturá-los com curso e ocupação traria 36 mil linhas de ruído a cada tecla.
-- Por isso têm busca própria, com filtro por UF e cidade, que é como a pessoa
-- de fato se localiza ("o Anhanguera daqui de Campinas").
CREATE OR REPLACE FUNCTION public.search_campus(
  _term text, _state text DEFAULT NULL, _limit integer DEFAULT 15)
RETURNS TABLE (code text, name text, ies_code text, ies_name text, city text, state text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  WITH k AS (SELECT public.cat_key(_term) AS key)
  SELECT c.code,
         coalesce(nullif(btrim(c.ies_name), ''), i.name)
           || CASE WHEN c.city IS NOT NULL THEN ' — ' || c.city || '/' || coalesce(c.state,'') ELSE '' END,
         c.ies_code, i.name, c.city, c.state
    FROM public.cat_ies_campus c
    JOIN public.cat_ies i ON i.code = c.ies_code, k
   WHERE k.key <> ''
     AND c.status = 'Ativo'
     AND (_state IS NULL OR c.state = upper(_state))
     AND (public.cat_key(c.ies_name) LIKE '%' || k.key || '%'
          OR public.cat_key(i.name) LIKE '%' || k.key || '%'
          OR public.cat_key(coalesce(i.acronym, '')) = k.key)
   ORDER BY CASE WHEN public.cat_key(coalesce(i.acronym,'')) = k.key THEN 0 ELSE 1 END,
            length(i.name), i.name, c.city
   LIMIT greatest(1, least(coalesce(_limit, 15), 50));
$$;
REVOKE EXECUTE ON FUNCTION public.search_campus(text, text, integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.search_campus(text, text, integer) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.search_schools(
  _term text, _state text DEFAULT NULL, _limit integer DEFAULT 15)
RETURNS TABLE (inep_code text, name text, city text, state text, dependency text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  WITH k AS (SELECT public.cat_key(_term) AS key)
  SELECT s.inep_code,
         s.name || CASE WHEN s.city IS NOT NULL
                        THEN ' — ' || s.city || '/' || coalesce(s.state,'') ELSE '' END,
         s.city, s.state, s.dependency
    FROM public.cat_schools s, k
   WHERE k.key <> ''
     AND (_state IS NULL OR s.state = upper(_state))
     AND public.cat_key(s.name) LIKE '%' || k.key || '%'
   ORDER BY CASE WHEN public.cat_key(s.name) LIKE k.key || '%' THEN 0 ELSE 1 END,
            length(s.name), s.name
   LIMIT greatest(1, least(coalesce(_limit, 15), 50));
$$;
REVOKE EXECUTE ON FUNCTION public.search_schools(text, text, integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.search_schools(text, text, integer) TO anon, authenticated;
