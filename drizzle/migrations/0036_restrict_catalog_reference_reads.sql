DROP POLICY IF EXISTS cat_ies_read ON public.cat_ies;
CREATE POLICY cat_ies_staff_read ON public.cat_ies FOR SELECT TO authenticated USING (public.is_upgrade_staff());
DROP POLICY IF EXISTS cat_ies_campus_read ON public.cat_ies_campus;
CREATE POLICY cat_ies_campus_staff_read ON public.cat_ies_campus FOR SELECT TO authenticated USING (public.is_upgrade_staff());
DROP POLICY IF EXISTS cat_occupations_read ON public.cat_occupations;
CREATE POLICY cat_occupations_active_read ON public.cat_occupations FOR SELECT TO anon, authenticated USING (status = 'Ativa');
DROP POLICY IF EXISTS ranking_params_read ON public.ranking_params;
CREATE POLICY ranking_params_staff_read ON public.ranking_params FOR SELECT TO authenticated USING (public.is_upgrade_staff());
DROP POLICY IF EXISTS job_competencies_read ON public.job_competencies;
CREATE POLICY job_competencies_visible_job_read ON public.job_competencies FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.jobs j WHERE j.id = job_competencies.job_id));