-- Cadastros ligados ao catálogo e matching sobre as competências reais.
-- Aditiva. Nada é removido; create_matches antiga continua existindo.

-- ============================================================ 1. vínculo do usuário
-- O estudante marca a escola e o curso; o profissional marca a ocupação.
-- O código é do catálogo, não texto livre, senão trilha e matching quebram.
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS school_inep_code text REFERENCES public.cat_schools(inep_code),
  ADD COLUMN IF NOT EXISTS campus_code text REFERENCES public.cat_ies_campus(code),
  ADD COLUMN IF NOT EXISTS course_code text REFERENCES public.cat_courses(code),
  ADD COLUMN IF NOT EXISTS occupation_code text REFERENCES public.cat_occupations(code),
  ADD COLUMN IF NOT EXISTS target_occupation_code text REFERENCES public.cat_occupations(code),
  ADD COLUMN IF NOT EXISTS catalog_area text,
  ADD COLUMN IF NOT EXISTS registration_completed_at timestamptz;

CREATE INDEX IF NOT EXISTS profiles_course_idx ON public.profiles (course_code);
CREATE INDEX IF NOT EXISTS profiles_occupation_idx ON public.profiles (occupation_code);

-- A instituição aponta para o campus, porque é onde o aluno estuda.
ALTER TABLE public.institutions
  ADD COLUMN IF NOT EXISTS ies_code text REFERENCES public.cat_ies(code),
  ADD COLUMN IF NOT EXISTS campus_code text REFERENCES public.cat_ies_campus(code);

-- ============================================================ 2. cadastro guiado
-- Uma linha por usuário, com o que já foi respondido. Permite retomar
-- de onde parou sem perder o que já foi declarado.
CREATE TABLE IF NOT EXISTS public.registration_steps (
  user_id uuid PRIMARY KEY,
  role public.profile_role,
  step text NOT NULL DEFAULT 'perfil',
  answers jsonb NOT NULL DEFAULT '{}'::jsonb,
  completed boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.registration_steps ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE ON public.registration_steps TO authenticated;
GRANT ALL ON public.registration_steps TO service_role;
CREATE POLICY registration_steps_own ON public.registration_steps
  FOR ALL TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

-- Grava o cadastro validando contra o catálogo. Código inexistente é recusado
-- aqui e não no navegador.
CREATE OR REPLACE FUNCTION public.save_registration(_payload jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _role public.profile_role; _area text; _curso text; _ocup text;
        _escola text; _campus text; _alvo text;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Não autenticado'; END IF;
  _role   := nullif(_payload->>'role','')::public.profile_role;
  _curso  := nullif(_payload->>'course_code','');
  _ocup   := nullif(_payload->>'occupation_code','');
  _alvo   := nullif(_payload->>'target_occupation_code','');
  _escola := nullif(_payload->>'school_inep_code','');
  _campus := nullif(_payload->>'campus_code','');

  IF _curso IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.cat_courses WHERE code = _curso) THEN
    RAISE EXCEPTION 'Curso fora do catálogo';
  END IF;
  IF _ocup IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.cat_occupations WHERE code = _ocup) THEN
    RAISE EXCEPTION 'Ocupação fora do catálogo';
  END IF;
  IF _alvo IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.cat_occupations WHERE code = _alvo) THEN
    RAISE EXCEPTION 'Ocupação-alvo fora do catálogo';
  END IF;
  IF _escola IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.cat_schools WHERE inep_code = _escola) THEN
    RAISE EXCEPTION 'Escola fora da base do Censo';
  END IF;
  IF _campus IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.cat_ies_campus WHERE code = _campus) THEN
    RAISE EXCEPTION 'Campus fora da base do e-MEC';
  END IF;

  -- a área do catálogo sai do curso ou da ocupação declarada
  SELECT coalesce(
           (SELECT c.catalog_area FROM public.cat_courses cu
              JOIN public.cat_area_profile p ON p.area_code = cu.area_code
              JOIN public.cat_competencies c ON c.code = p.competency_code
             WHERE cu.code = _curso LIMIT 1),
           (SELECT c.catalog_area FROM public.cat_occupations o
              JOIN public.cat_area_profile p ON p.area_code = o.area_code
              JOIN public.cat_competencies c ON c.code = p.competency_code
             WHERE o.code = _ocup LIMIT 1))
    INTO _area;

  UPDATE public.profiles
     SET role = coalesce(_role, role),
         school_inep_code = coalesce(_escola, school_inep_code),
         campus_code = coalesce(_campus, campus_code),
         course_code = coalesce(_curso, course_code),
         occupation_code = coalesce(_ocup, occupation_code),
         target_occupation_code = coalesce(_alvo, target_occupation_code),
         catalog_area = coalesce(_area, catalog_area),
         current_position = coalesce(nullif(_payload->>'current_position',''), current_position),
         education_level = coalesce(nullif(_payload->>'education_level',''), education_level),
         registration_completed_at = now(),
         updated_at = now()
   WHERE id = auth.uid();

  INSERT INTO public.registration_steps (user_id, role, step, answers, completed, updated_at)
  VALUES (auth.uid(), _role, coalesce(_payload->>'step','concluido'), _payload, true, now())
  ON CONFLICT (user_id) DO UPDATE
    SET role = EXCLUDED.role, step = EXCLUDED.step,
        answers = public.registration_steps.answers || EXCLUDED.answers,
        completed = EXCLUDED.completed, updated_at = now();

  -- destino principal: curso para quem estuda, ocupação-alvo para quem trabalha
  IF _curso IS NOT NULL THEN
    INSERT INTO public.user_destinations (user_id, kind, code, is_primary)
    VALUES (auth.uid(), 'curso', _curso, NOT EXISTS (
              SELECT 1 FROM public.user_destinations WHERE user_id = auth.uid() AND is_primary))
    ON CONFLICT (user_id, kind, code) DO NOTHING;
  END IF;
  IF coalesce(_alvo, _ocup) IS NOT NULL THEN
    INSERT INTO public.user_destinations (user_id, kind, code, is_primary)
    VALUES (auth.uid(), 'ocupacao', coalesce(_alvo, _ocup), NOT EXISTS (
              SELECT 1 FROM public.user_destinations WHERE user_id = auth.uid() AND is_primary))
    ON CONFLICT (user_id, kind, code) DO NOTHING;
  END IF;

  RETURN jsonb_build_object('ok', true, 'catalog_area', _area);
END $$;
REVOKE EXECUTE ON FUNCTION public.save_registration(jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_registration(jsonb) TO authenticated;

-- ============================================================ 3. vaga por competência
ALTER TABLE public.jobs
  ADD COLUMN IF NOT EXISTS occupation_code text REFERENCES public.cat_occupations(code);

CREATE TABLE IF NOT EXISTS public.job_competencies (
  job_id uuid NOT NULL REFERENCES public.jobs(id) ON DELETE CASCADE,
  competency_code text NOT NULL REFERENCES public.cat_competencies(code),
  requirement text NOT NULL CHECK (requirement IN ('obrigatoria','desejavel')),
  minimum_level text NOT NULL DEFAULT 'Básico'
    CHECK (minimum_level IN ('Básico','Intermediário','Avançado')),
  PRIMARY KEY (job_id, competency_code)
);
ALTER TABLE public.job_competencies ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.job_competencies TO authenticated;
GRANT ALL ON public.job_competencies TO service_role;
CREATE POLICY job_competencies_read ON public.job_competencies
  FOR SELECT TO authenticated USING (true);
CREATE POLICY job_competencies_write ON public.job_competencies
  FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.jobs j WHERE j.id = job_id AND public.organization_permission(j.company_id,'empresa',CASE WHEN j.job_type='interna' THEN 'vagas_internas' ELSE 'vagas_externas' END, j.scope_id)))
  WITH CHECK (EXISTS (SELECT 1 FROM public.jobs j WHERE j.id = job_id AND public.organization_permission(j.company_id,'empresa',CASE WHEN j.job_type='interna' THEN 'vagas_internas' ELSE 'vagas_externas' END, j.scope_id)));

-- Ao publicar a vaga com ocupação, as dez da ocupação entram como ponto de
-- partida: as de peso 3 obrigatórias, as demais desejáveis. O recrutador edita.
CREATE OR REPLACE FUNCTION public.seed_job_competencies(_job uuid)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _code text; _n integer;
BEGIN
  SELECT occupation_code INTO _code FROM public.jobs j
   WHERE j.id = _job
     AND public.organization_permission(j.company_id, 'empresa',
           CASE WHEN j.job_type = 'interna' THEN 'vagas_internas' ELSE 'vagas_externas' END,
           j.scope_id);
  IF _code IS NULL THEN RETURN 0; END IF;

  INSERT INTO public.job_competencies (job_id, competency_code, requirement)
  SELECT _job, oc.competency_code,
         CASE WHEN oc.weight = 3 THEN 'obrigatoria' ELSE 'desejavel' END
    FROM public.cat_occupation_competency oc
   WHERE oc.occupation_code = _code
  ON CONFLICT (job_id, competency_code) DO NOTHING;
  GET DIAGNOSTICS _n = ROW_COUNT;
  RETURN _n;
END $$;
REVOKE EXECUTE ON FUNCTION public.seed_job_competencies(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.seed_job_competencies(uuid) TO authenticated;

-- ============================================================ 4. matching
-- Obrigatória que falta elimina. Desejável ordena. Só entra quem ativou o
-- matching, e o perfil só vai para a empresa depois que a pessoa confirma.
CREATE OR REPLACE FUNCTION public.create_catalog_matches(_job uuid)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _n integer; _obrig integer; _desej integer;
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.jobs j
     WHERE j.id = _job
       AND public.organization_permission(j.company_id, 'empresa',
             CASE WHEN j.job_type = 'interna' THEN 'vagas_internas' ELSE 'vagas_externas' END,
             j.scope_id)) THEN
    RAISE EXCEPTION 'Sem permissão para esta vaga';
  END IF;

  SELECT count(*) FILTER (WHERE requirement = 'obrigatoria'),
         count(*) FILTER (WHERE requirement = 'desejavel')
    INTO _obrig, _desej
    FROM public.job_competencies WHERE job_id = _job;

  WITH candidatos AS (
    SELECT p.id AS user_id,
           count(*) FILTER (WHERE jc.requirement = 'obrigatoria') AS tem_obrig,
           count(*) FILTER (WHERE jc.requirement = 'desejavel') AS tem_desej,
           coalesce(sum(CASE WHEN jc.requirement = 'obrigatoria' THEN 3 ELSE 1 END), 0) AS pontos,
           array_agg(DISTINCT c.name) AS casadas
      FROM public.profiles p
      JOIN public.user_competency_level u
        ON u.user_id = p.id AND u.verified
      JOIN public.job_competencies jc
        ON jc.competency_code = u.competency_code AND jc.job_id = _job
      JOIN public.cat_competencies c ON c.code = jc.competency_code
     WHERE p.matching_enabled
       AND p.role IN ('estudante','geral','colaborador')
     GROUP BY p.id
  ),
  elegiveis AS (
    SELECT * FROM candidatos WHERE tem_obrig >= _obrig
  )
  INSERT INTO public.matches (user_id, job_id, score, reasons, matched_skills, status)
  SELECT e.user_id, _job,
         least(100, round(100.0 * e.pontos / nullif(_obrig * 3 + _desej, 0))::integer,
               100)::integer,
         ARRAY['competências da vaga que você já tem: ' || e.tem_desej::text ||
               ' desejáveis e ' || e.tem_obrig::text || ' obrigatórias'],
         e.casadas,
         'sugerida'
    FROM elegiveis e
  ON CONFLICT (user_id, job_id) DO UPDATE
    SET score = EXCLUDED.score,
        reasons = EXCLUDED.reasons,
        matched_skills = EXCLUDED.matched_skills;
  GET DIAGNOSTICS _n = ROW_COUNT;
  RETURN _n;
END $$;
REVOKE EXECUTE ON FUNCTION public.create_catalog_matches(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_catalog_matches(uuid) TO authenticated;

-- ============================================================ 5. relatório da IES
-- Agregado, com supressão de grupos pequenos. Linha individual nunca sai daqui.
CREATE OR REPLACE FUNCTION public.ies_competency_report(_campus text)
RETURNS TABLE (competency_code text, name text, students integer, average_percent numeric)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE _min integer := 5;
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.institutions i
     WHERE i.campus_code = _campus
       AND (i.owner_id = auth.uid()
            OR public.organization_permission(i.id, 'ies', 'relatorios', NULL))) THEN
    RAISE EXCEPTION 'Sem permissão para este campus';
  END IF;

  RETURN QUERY
  SELECT u.competency_code, c.name,
         count(DISTINCT u.user_id)::integer,
         round(avg(public.competency_percent(c.kind, u.level, u.minutes, u.best_score)), 1)
    FROM public.profiles p
    JOIN public.user_competency_level u ON u.user_id = p.id
    JOIN public.cat_competencies c ON c.code = u.competency_code
   WHERE p.campus_code = _campus
   GROUP BY u.competency_code, c.name
  HAVING count(DISTINCT u.user_id) >= _min
   ORDER BY 3 DESC, 2;
END $$;
REVOKE EXECUTE ON FUNCTION public.ies_competency_report(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.ies_competency_report(text) TO authenticated;

-- ============================================================ 6. cobertura do catálogo
-- Painel interno: o que já tem conteúdo e o que é deserto.
CREATE OR REPLACE FUNCTION public.catalog_coverage()
RETURNS TABLE (competency_code text, name text, catalog_area text,
               lessons integer, modules integer, destinations integer)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT c.code, c.name, c.catalog_area,
         (SELECT count(*)::integer FROM public.lesson_competencies lc WHERE lc.competency_code = c.code),
         (SELECT count(*)::integer FROM public.module_competencies mc WHERE mc.competency_code = c.code),
         (SELECT count(*)::integer FROM public.cat_course_competency cc WHERE cc.competency_code = c.code)
       + (SELECT count(*)::integer FROM public.cat_occupation_competency oc WHERE oc.competency_code = c.code)
    FROM public.cat_competencies c
   ORDER BY 4, 3, 2;
$$;
REVOKE EXECUTE ON FUNCTION public.catalog_coverage() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.catalog_coverage() TO authenticated;
