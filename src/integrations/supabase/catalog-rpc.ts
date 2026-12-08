// Fronteira única entre o catálogo e o cliente tipado.
//
// types.ts é gerado pelo Supabase CLI a partir do banco e ainda não conhece as
// funções das migrações 0027–0031. Em vez de editar um arquivo gerado — que a
// próxima geração sobrescreve — o cast acontece aqui, uma vez, com o contrato
// escrito à mão. Quando os tipos forem regerados, este módulo continua válido:
// só os casts internos ficam redundantes.

import { supabase } from "./client";
import type {
  DestinoSugerido,
  LinhaQuadro,
  LinhaTrilha,
  ResultadoBusca,
  Sugestao,
} from "@/lib/catalogo";

export type AreaCatalogo = { catalog_area: string; competencies: number };
export type LinhaRelatorioIes = {
  competency_code: string;
  name: string;
  students: number;
  average_percent: number;
};
export type LinhaCobertura = {
  competency_code: string;
  name: string;
  catalog_area: string | null;
  lessons: number;
  modules: number;
  destinations: number;
};
export type Placar = {
  adherence: number | null;
  propensity: number | null;
  verified_count: number;
};
export type ItemListagem = {
  section: "estreia" | "lista";
  ordem: number;
  module_id: string;
  course_id: string;
  slug: string;
  title: string;
  state: "estreia" | "rodizio" | "classificado";
  reason: string;
};
export type Campus = {
  code: string;
  name: string;
  ies_code: string;
  ies_name: string;
  city: string | null;
  state: string | null;
};
export type Escola = {
  inep_code: string;
  name: string;
  city: string | null;
  state: string | null;
  dependency: string | null;
};

type Tabelas = {
  catalog_search: {
    args: { _term: string; _kind?: string | null; _limit?: number };
    row: ResultadoBusca;
  };
  catalog_areas: { args: Record<string, never>; row: AreaCatalogo };
  suggest_lesson_competencies: { args: { _lesson: string }; row: Sugestao };
  suggest_competencies: {
    args: { _text: string; _catalog_area?: string | null; _already?: string[] };
    row: Sugestao;
  };
  my_competency_board: { args: Record<string, never>; row: LinhaQuadro };
  my_destination_scores: { args: { _kind: string; _code: string }; row: Placar };
  suggest_destinations: { args: { _kind?: string | null; _limit?: number }; row: DestinoSugerido };
  open_track: { args: { _kind: string; _code: string }; row: LinhaTrilha };
  search_campus: { args: { _term: string; _state?: string | null; _limit?: number }; row: Campus };
  search_schools: { args: { _term: string; _state?: string | null; _limit?: number }; row: Escola };
  ies_competency_report: { args: { _campus: string }; row: LinhaRelatorioIes };
  catalog_coverage: { args: Record<string, never>; row: LinhaCobertura };
  list_theme: { args: { _theme: string; _limit?: number }; row: ItemListagem };
};

type Escalares = {
  save_registration: {
    args: { _payload: unknown };
    out: { ok: boolean; catalog_area: string | null };
  };
  record_watch_segment: { args: { _lesson: string; _from: number; _to: number }; out: number };
  record_module_access: { args: { _module: string }; out: boolean };
  submit_module_rating: { args: { _module: string; _answers: number[] }; out: null };
  module_rating_questions: { args: Record<string, never>; out: string[] };
  release_author_payment: { args: { _id: string; _note: string }; out: null };
  module_exam_status: {
    args: { _module: string };
    out: { progress: number; required: number; unlocked: boolean };
  };
  profile_test_status: {
    args: { _type: string };
    out: { last_taken_at: string | null; can_retake: boolean; next_at: string | null };
  };
  derive_module_competencies: { args: { _module: string }; out: number };
  seed_job_competencies: { args: { _job: string }; out: number };
  create_catalog_matches: { args: { _job: string }; out: number };
  author_course_content: { args: { _course: string }; out: unknown };
  save_course_content: { args: { _course: string | null; _payload: unknown }; out: string };
};

type Bruto = (
  name: string,
  args: unknown,
) => Promise<{ data: unknown; error: { message: string } | null }>;

function bruto(): Bruto {
  return supabase.rpc.bind(supabase) as unknown as Bruto;
}

/** Função que devolve linhas. Erro do banco vira exceção com a mensagem original. */
export async function rpcRows<K extends keyof Tabelas>(
  name: K,
  args: Tabelas[K]["args"] = {} as Tabelas[K]["args"],
): Promise<Tabelas[K]["row"][]> {
  const { data, error } = await bruto()(name, args);
  if (error) throw new Error(error.message);
  return (data ?? []) as Tabelas[K]["row"][];
}

/** Função que devolve um valor só (jsonb, inteiro, uuid). */
export async function rpcValue<K extends keyof Escalares>(
  name: K,
  args: Escalares[K]["args"],
): Promise<Escalares[K]["out"]> {
  const { data, error } = await bruto()(name, args);
  if (error) throw new Error(error.message);
  return data as Escalares[K]["out"];
}

// ---- fundos (migração 0033): tabelas ainda ausentes de types.ts, lidas por um cliente sem tipo de tabela.
export type ParametrosFundo = {
  pct_desempenho: number;
  pct_igual: number;
  pct_bonus: number;
  pct_fundo_ies: number;
  min_minutos_elegivel: number;
  janela_publicacao_meses: number;
  cota_cheia_ate: number;
  bloco_cota: number;
  cota_reduzida: number;
  limite_concentracao: number;
  fator_crescimento: number;
  pct_contas_novas: number;
  dias_conta_nova: number;
  pct_retencao_max: number;
  valor_minimo_pagamento_cents: number;
};
export type ExtratoCriador = {
  id: string;
  month: string;
  fund_type: string;
  amount_cents: number;
  gross_cents: number | null;
  compensation_cents: number | null;
  minutes: number | null;
  alerts: string[] | null;
  verification_status: "liberado" | "em_verificacao";
  payment_status: string;
};
type SemTipo = {
  from: (t: string) => {
    select: (c: string) => {
      single: () => PromiseLike<{ data: unknown; error: { message: string } | null }>;
      order: (
        c: string,
        o: { ascending: boolean },
      ) => PromiseLike<{ data: unknown; error: { message: string } | null }>;
    };
    update: (v: unknown) => {
      eq: (c: string, v: unknown) => PromiseLike<{ error: { message: string } | null }>;
    };
  };
};
export async function lerParametrosFundo(): Promise<ParametrosFundo> {
  const { data, error } = await (supabase as unknown as SemTipo)
    .from("fund_params")
    .select("*")
    .single();
  if (error) throw new Error(error.message);
  return data as ParametrosFundo;
}
export async function salvarParametrosFundo(v: Partial<ParametrosFundo>): Promise<void> {
  const { error } = await (supabase as unknown as SemTipo)
    .from("fund_params")
    .update(v)
    .eq("id", true);
  if (error) throw new Error(error.message);
}
export async function lerExtratos(): Promise<ExtratoCriador[]> {
  const { data, error } = await (supabase as unknown as SemTipo)
    .from("author_scores")
    .select(
      "id,month,fund_type,amount_cents,gross_cents,compensation_cents,minutes,alerts,verification_status,payment_status",
    )
    .order("month", { ascending: false });
  if (error) throw new Error(error.message);
  return (data ?? []) as ExtratoCriador[];
}
