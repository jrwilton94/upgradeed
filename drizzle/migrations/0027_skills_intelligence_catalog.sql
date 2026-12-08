-- Catálogo Skills Intelligence.
-- Camada de referência: competência, curso, ocupação, área, instituição e escola.
-- Aditiva. Nenhuma tabela existente é alterada ou removida.
-- Tudo aqui é leitura pública e escrita apenas por service_role: é catálogo, não dado de usuário.

-- ============================================================ 1. áreas da CINE
CREATE TABLE IF NOT EXISTS public.cat_areas (
  code text PRIMARY KEY,
  name text NOT NULL,
  specific_code text NOT NULL,
  specific_name text NOT NULL,
  general_code text NOT NULL,
  general_name text NOT NULL
);

-- ============================================================ 2. competências
CREATE TABLE IF NOT EXISTS public.cat_competencies (
  code text PRIMARY KEY,
  name text NOT NULL UNIQUE,
  kind text NOT NULL CHECK (kind IN ('Técnica','Transversal','Social')),
  specific_code text,
  specific_name text,
  general_name text,
  catalog_area text NOT NULL,
  description text NOT NULL DEFAULT '',
  synonyms text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'Ativa'
);
CREATE INDEX IF NOT EXISTS cat_competencies_area_idx ON public.cat_competencies (catalog_area);
CREATE INDEX IF NOT EXISTS cat_competencies_kind_idx ON public.cat_competencies (kind);

-- dicionário de evidência: o que delata a competência num texto
CREATE TABLE IF NOT EXISTS public.cat_competency_terms (
  competency_code text NOT NULL REFERENCES public.cat_competencies(code) ON DELETE CASCADE,
  term text NOT NULL,
  term_key text NOT NULL,
  term_class text NOT NULL CHECK (term_class IN ('Nome','Sinônimo','Forte','Apoio','Negativo')),
  weight integer NOT NULL,
  acronym boolean NOT NULL DEFAULT false,
  PRIMARY KEY (competency_code, term_key, term_class)
);
CREATE INDEX IF NOT EXISTS cat_competency_terms_key_idx ON public.cat_competency_terms (term_key);

-- ============================================================ 3. cursos
CREATE TABLE IF NOT EXISTS public.cat_courses (
  code text PRIMARY KEY,
  level text NOT NULL CHECK (level IN ('Graduação','Técnico','Pós stricto sensu')),
  name text NOT NULL,
  synonyms text NOT NULL DEFAULT '',
  area_code text REFERENCES public.cat_areas(code),
  specific_name text,
  general_name text,
  exact_area text,
  source_group text,
  official_base text,
  official_code text,
  minimum_hours integer,
  distance_rule text,
  status text NOT NULL DEFAULT 'Ativo'
);
CREATE INDEX IF NOT EXISTS cat_courses_area_idx ON public.cat_courses (area_code);
CREATE INDEX IF NOT EXISTS cat_courses_level_idx ON public.cat_courses (level);

-- ============================================================ 4. ocupações
CREATE TABLE IF NOT EXISTS public.cat_occupation_families (
  code text PRIMARY KEY,
  name text NOT NULL,
  cluster text NOT NULL,
  occupation_count integer NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS public.cat_occupations (
  code text PRIMARY KEY,
  family_code text REFERENCES public.cat_occupation_families(code),
  family_name text,
  area_code text REFERENCES public.cat_areas(code),
  name text NOT NULL,
  synonyms text NOT NULL DEFAULT '',
  visibility text NOT NULL DEFAULT 'Busca' CHECK (visibility IN ('Promovida','Busca')),
  origin text,
  review_flag text,
  status text NOT NULL DEFAULT 'Ativa',
  note text
);
CREATE INDEX IF NOT EXISTS cat_occupations_family_idx ON public.cat_occupations (family_code);
CREATE INDEX IF NOT EXISTS cat_occupations_area_idx ON public.cat_occupations (area_code);
CREATE INDEX IF NOT EXISTS cat_occupations_visibility_idx ON public.cat_occupations (visibility);

-- âncoras externas; nunca exibidas ao usuário
CREATE TABLE IF NOT EXISTS public.cat_occupation_equivalences (
  occupation_code text PRIMARY KEY REFERENCES public.cat_occupations(code) ON DELETE CASCADE,
  cbo text,
  isco text,
  esco_id text,
  esco_label text,
  status text
);

-- ============================================================ 5. busca
-- Um termo por linha. É a única porta de entrada por texto: nenhuma tela
-- consulta a tabela-mãe com LIKE.
CREATE TABLE IF NOT EXISTS public.cat_search_terms (
  id bigserial PRIMARY KEY,
  kind text NOT NULL CHECK (kind IN ('competencia','curso','ocupacao')),
  term text NOT NULL,
  term_key text NOT NULL,
  match_type text NOT NULL CHECK (match_type IN ('Nome','Sinônimo')),
  target_code text NOT NULL,
  target_name text NOT NULL,
  extra text,
  UNIQUE (kind, term_key, target_code, match_type)
);
CREATE INDEX IF NOT EXISTS cat_search_terms_key_idx ON public.cat_search_terms (term_key text_pattern_ops);
CREATE INDEX IF NOT EXISTS cat_search_terms_kind_idx ON public.cat_search_terms (kind, term_key);

-- ============================================================ 6. perfis e vínculos
-- O ponto de manutenção: dez competências por área, em duas variantes.
CREATE TABLE IF NOT EXISTS public.cat_area_profile (
  area_code text NOT NULL REFERENCES public.cat_areas(code) ON DELETE CASCADE,
  variant text NOT NULL CHECK (variant IN ('Completo','Operacional')),
  position integer NOT NULL CHECK (position BETWEEN 1 AND 10),
  competency_code text NOT NULL REFERENCES public.cat_competencies(code) ON DELETE CASCADE,
  weight integer NOT NULL CHECK (weight IN (1,2,3)),
  weight_label text NOT NULL,
  PRIMARY KEY (area_code, variant, position)
);

-- Derivadas do perfil da área. Regeráveis; as curadas sobrescrevem.
CREATE TABLE IF NOT EXISTS public.cat_course_competency (
  course_code text NOT NULL REFERENCES public.cat_courses(code) ON DELETE CASCADE,
  position integer NOT NULL CHECK (position BETWEEN 1 AND 10),
  competency_code text NOT NULL REFERENCES public.cat_competencies(code) ON DELETE CASCADE,
  weight integer NOT NULL CHECK (weight IN (1,2,3)),
  weight_label text NOT NULL,
  origin text NOT NULL,
  PRIMARY KEY (course_code, position)
);
CREATE INDEX IF NOT EXISTS cat_course_competency_comp_idx ON public.cat_course_competency (competency_code);

CREATE TABLE IF NOT EXISTS public.cat_occupation_competency (
  occupation_code text NOT NULL REFERENCES public.cat_occupations(code) ON DELETE CASCADE,
  position integer NOT NULL CHECK (position BETWEEN 1 AND 10),
  competency_code text NOT NULL REFERENCES public.cat_competencies(code) ON DELETE CASCADE,
  weight integer NOT NULL CHECK (weight IN (1,2,3)),
  weight_label text NOT NULL,
  origin text NOT NULL,
  PRIMARY KEY (occupation_code, position)
);
CREATE INDEX IF NOT EXISTS cat_occupation_competency_comp_idx ON public.cat_occupation_competency (competency_code);

-- ============================================================ 7. instituições e escolas
CREATE TABLE IF NOT EXISTS public.cat_ies (
  code text PRIMARY KEY,
  name text NOT NULL,
  acronym text,
  academic_organization text,
  category text,
  administrative_category text,
  accreditation_type text,
  city text,
  state text,
  phone text,
  website text,
  email text,
  igc text,
  igc_year text,
  ci text,
  ci_year text,
  ci_distance text,
  ci_distance_year text,
  founded_at text,
  director text,
  legal_representative text,
  flags text,
  sponsor text,
  sponsor_cnpj text,
  sponsor_code text,
  sponsor_legal_nature text,
  campus_count integer NOT NULL DEFAULT 1,
  status text NOT NULL DEFAULT 'Ativa'
);
CREATE INDEX IF NOT EXISTS cat_ies_state_idx ON public.cat_ies (state);

-- A unidade onde o aluno estuda. É por aqui que o cadastro aponta.
CREATE TABLE IF NOT EXISTS public.cat_ies_campus (
  code text PRIMARY KEY,
  ies_code text NOT NULL REFERENCES public.cat_ies(code) ON DELETE CASCADE,
  ies_name text NOT NULL,
  acronym text,
  address_type text,
  address text,
  district text,
  postal_code text,
  city text,
  state text,
  phone text,
  email text,
  status text NOT NULL DEFAULT 'Ativo'
);
CREATE INDEX IF NOT EXISTS cat_ies_campus_ies_idx ON public.cat_ies_campus (ies_code);
CREATE INDEX IF NOT EXISTS cat_ies_campus_state_idx ON public.cat_ies_campus (state, city);

CREATE TABLE IF NOT EXISTS public.cat_schools (
  inep_code text PRIMARY KEY,
  name text NOT NULL,
  state text,
  state_code text,
  city text,
  ibge_city_code text,
  region text,
  intermediate_region text,
  immediate_region text,
  district_code text,
  address text,
  district text,
  postal_code text,
  phone text,
  dependency text,
  category text,
  location text,
  size text,
  stages text,
  offers_high_school boolean NOT NULL DEFAULT false,
  offers_professional boolean NOT NULL DEFAULT false,
  offers_youth_adult boolean NOT NULL DEFAULT false,
  offers_elementary boolean NOT NULL DEFAULT false,
  operating_status text,
  latitude text,
  longitude text
);
CREATE INDEX IF NOT EXISTS cat_schools_city_idx ON public.cat_schools (state, city);
CREATE INDEX IF NOT EXISTS cat_schools_ibge_idx ON public.cat_schools (ibge_city_code);
CREATE INDEX IF NOT EXISTS cat_schools_high_idx ON public.cat_schools (offers_high_school) WHERE offers_high_school;

-- ============================================================ 8. permissões
-- Catálogo é leitura para todos e escrita apenas pela carga.
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'cat_areas','cat_competencies','cat_competency_terms','cat_courses',
    'cat_occupation_families','cat_occupations','cat_occupation_equivalences',
    'cat_search_terms','cat_area_profile','cat_course_competency',
    'cat_occupation_competency','cat_ies','cat_ies_campus','cat_schools'
  ] LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('GRANT SELECT ON public.%I TO anon, authenticated', t);
    EXECUTE format('GRANT ALL ON public.%I TO service_role', t);
    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR SELECT TO anon, authenticated USING (true)',
      t || '_read', t);
  END LOOP;
END $$;

-- O dicionário de evidência não vai para o navegador: ele alimenta a sugestão
-- no servidor e expô-lo entregaria o gabarito de como ser bem etiquetado.
DROP POLICY IF EXISTS cat_competency_terms_read ON public.cat_competency_terms;
REVOKE SELECT ON public.cat_competency_terms FROM anon, authenticated;

-- As equivalências CBO/ISCO/ESCO são controle interno.
DROP POLICY IF EXISTS cat_occupation_equivalences_read ON public.cat_occupation_equivalences;
REVOKE SELECT ON public.cat_occupation_equivalences FROM anon, authenticated;

GRANT USAGE, SELECT ON SEQUENCE public.cat_search_terms_id_seq TO service_role;
