// Catálogo Skills Intelligence: tipos e vocabulário compartilhados.
//
// A regra que vale em toda a aplicação: o navegador NUNCA calcula competência,
// aderência, propensão ou sugestão. Ele lê o que o banco devolveu. Tudo aqui é
// forma de exibir, nunca de decidir.

export type TipoCatalogo = "competencia" | "curso" | "ocupacao";

export type ResultadoBusca = {
  kind: TipoCatalogo;
  code: string;
  name: string;
  match_type: "Nome" | "Sinônimo";
  extra: string | null;
};

export type LinhaQuadro = {
  competency_code: string;
  name: string;
  kind: "Técnica" | "Transversal" | "Social";
  level: NivelQuadro;
  percent: number;
  state: EstadoCompetencia;
  pending_test: boolean;
  origin: string | null;
};

export type LinhaTrilha = {
  competency_code: string;
  name: string;
  weight: 1 | 2 | 3;
  weight_label: string;
  state: EstadoCompetencia;
  percent: number;
  modules: { module_id: string; title: string; course_id: string; weight: number }[];
};

export type Sugestao = {
  competency_code: string;
  name: string;
  score: number;
  distinct_terms: number;
  evidence: string[];
};

export type DestinoSugerido = {
  kind: "curso" | "ocupacao";
  code: string;
  name: string;
  adherence: number;
  propensity: number;
};

export type EstadoCompetencia = "Verificada" | "Em curso" | "A começar";
export type NivelQuadro = "Básico" | "Intermediário" | "Avançado";
export type NivelAula = "Introdutório" | "Intermediário" | "Avançado";

export const NIVEIS_QUADRO: NivelQuadro[] = ["Básico", "Intermediário", "Avançado"];
export const NIVEIS_AULA: NivelAula[] = ["Introdutório", "Intermediário", "Avançado"];

/** Como o quadro é lido. "Teste pendente" é rótulo, não desconto escondido. */
export function rotuloQuadro(linha: LinhaQuadro): string {
  const base = `${linha.name} · ${linha.level} · ${Math.round(linha.percent)}%`;
  return linha.pending_test ? `${base} · teste pendente` : base;
}

export const CORES_ESTADO: Record<EstadoCompetencia, string> = {
  Verificada: "bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200",
  "Em curso": "bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200",
  "A começar": "bg-muted text-muted-foreground",
};

export const CORES_PESO: Record<number, string> = {
  3: "bg-primary/15 text-primary",
  2: "bg-sky-100 text-sky-900 dark:bg-sky-950 dark:text-sky-200",
  1: "bg-muted text-muted-foreground",
};

export const ROTULO_TIPO: Record<TipoCatalogo, string> = {
  competencia: "Competência",
  curso: "Curso",
  ocupacao: "Ocupação",
};

/** O percentual vem pronto do banco; aqui é só apresentação. */
export function porcentagem(valor: number | null | undefined): string {
  if (valor == null) return "—";
  return `${Math.round(Number(valor) * 100)}%`;
}

export function percentualDireto(valor: number | null | undefined): string {
  if (valor == null) return "—";
  return `${Math.round(Number(valor))}%`;
}

/**
 * Mesma normalização do banco (public.cat_key). Serve só para destacar o trecho
 * casado na tela: a busca de verdade é a função do banco.
 */
export function chaveBusca(valor: string): string {
  return valor
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/** Texto do motivo da sugestão. Card sem motivo não é exibido. */
export function motivoSugestao(s: Sugestao): string {
  if (!s.evidence?.length) return "pelo conteúdo do vídeo";
  return `achei ${s.evidence
    .slice(0, 3)
    .map((t) => `"${t}"`)
    .join(", ")}`;
}
