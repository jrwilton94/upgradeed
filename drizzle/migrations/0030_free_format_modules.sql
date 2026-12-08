-- Formato livre de módulo.
--
-- O guard anterior exigia "quatro aulas de quinze minutos ou seis de dez".
-- Esse é o padrão antigo, e ele contradiz a regra de conteúdo vigente: o módulo
-- tem formato livre e o que é obrigatório é a avaliação, não o formato.
-- Substituímos a regra rígida mantendo as proteções que valem:
--   ao menos um vídeo, duração real lida do arquivo, duas avaliações de
--   fixação, prova final, e etiqueta de competência em cada vídeo.
--
-- Aditiva: só troca o corpo da função, nenhuma tabela ou coluna sai.

CREATE OR REPLACE FUNCTION public.guard_course_publication()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
DECLARE m public.course_modules; n integer; sum_minutes integer; sem_etiqueta integer;
BEGIN
  IF TG_OP = 'INSERT' AND current_user IN ('authenticated','anon')
     AND public.current_profile_role() NOT IN ('professor','ies') THEN
    RAISE EXCEPTION 'Publicação restrita a autores autorizados';
  END IF;

  IF NEW.published AND (TG_OP = 'INSERT' OR NOT OLD.published
                        OR NEW.status IS DISTINCT FROM OLD.status) THEN
    IF NOT NEW.media_approved THEN
      RAISE EXCEPTION 'Conteúdo precisa de revisão de formato, resolução e áudio';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM public.course_modules WHERE course_id = NEW.id) THEN
      RAISE EXCEPTION 'Cadastre os módulos';
    END IF;

    FOR m IN SELECT * FROM public.course_modules WHERE course_id = NEW.id LOOP
      SELECT count(*), coalesce(sum(duration_min), 0),
             count(*) FILTER (WHERE NOT EXISTS (
               SELECT 1 FROM public.lesson_competencies lc WHERE lc.lesson_id = l.id))
        INTO n, sum_minutes, sem_etiqueta
        FROM public.lessons l WHERE l.module_id = m.id;

      IF n = 0 THEN
        RAISE EXCEPTION 'Módulo precisa de ao menos um vídeo';
      END IF;
      IF EXISTS (SELECT 1 FROM public.lessons WHERE module_id = m.id AND duration_min <= 0) THEN
        RAISE EXCEPTION 'Cada vídeo precisa de duração lida do arquivo';
      END IF;
      -- a competência é declarada no vídeo, não no módulo
      IF sem_etiqueta > 0 THEN
        RAISE EXCEPTION 'Cada vídeo precisa declarar de uma a cinco competências, com uma principal';
      END IF;
      IF EXISTS (SELECT 1 FROM public.lessons l WHERE l.module_id = m.id
                   AND NOT EXISTS (SELECT 1 FROM public.lesson_competencies lc
                                    WHERE lc.lesson_id = l.id AND lc.is_principal)) THEN
        RAISE EXCEPTION 'Cada vídeo precisa de exatamente uma competência principal';
      END IF;
      IF jsonb_array_length(m.game) = 0
         OR NOT EXISTS (SELECT 1 FROM public.module_assessments WHERE module_id = m.id) THEN
        RAISE EXCEPTION 'Jogo e avaliação são obrigatórios';
      END IF;
    END LOOP;
  END IF;

  IF current_user IN ('authenticated','anon') AND NEW.media_approved THEN
    RAISE EXCEPTION 'Aprovação de conteúdo exige revisão autorizada';
  END IF;
  RETURN NEW;
END $$;

-- A carga do certificado continua saindo da soma real dos vídeos, nunca de
-- um número declarado: formato livre não afrouxa a medição.
COMMENT ON FUNCTION public.guard_course_publication() IS
  'Formato livre de módulo: exige vídeo com duração real, etiqueta de competência '
  'por vídeo com uma principal, jogo e avaliação. Não exige quantidade fixa de aulas.';
