// Hooks do catálogo e do motor de competência.
//
// Todos leem o resultado que o banco calculou. Nenhum deles soma peso, divide
// por 21 ou decide nível: a regra mora numa função SQL só, e é ela que os
// testes provam. Um cálculo repetido aqui seria uma segunda regra, livre para
// divergir da primeira sem ninguém notar.

import { useQuery, useQueryClient, useMutation } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { rpcRows, rpcValue, type Placar } from "@/integrations/supabase/catalog-rpc";
import { useProfile } from "@/hooks/use-profile";
import type { TipoCatalogo } from "@/lib/catalogo";

/** Digitação com atraso: o catálogo tem 55 mil termos, não convém consultar a cada tecla. */
export function useTermoAtrasado(valor: string, ms = 250) {
  const [atrasado, setAtrasado] = useState(valor);
  useEffect(() => {
    const t = setTimeout(() => setAtrasado(valor.trim()), ms);
    return () => clearTimeout(t);
  }, [valor, ms]);
  return atrasado;
}

/** A única porta de entrada por texto: competência, curso ou ocupação. */
export function useBuscaCatalogo(termo: string, tipo?: TipoCatalogo, limite = 12) {
  return useQuery({
    queryKey: ["catalog-search", termo, tipo ?? "todos", limite],
    enabled: termo.length >= 2,
    staleTime: 5 * 60 * 1000,
    queryFn: () => rpcRows("catalog_search", { _term: termo, _kind: tipo ?? null, _limit: limite }),
  });
}

/**
 * Campus e escola têm busca própria porque não têm perfil de competência:
 * eles dizem onde a pessoa estuda, não o que ela sabe.
 */
export function useBuscaCampus(termo: string, uf?: string | null) {
  return useQuery({
    queryKey: ["search-campus", termo, uf ?? ""],
    enabled: termo.length >= 3,
    staleTime: 5 * 60 * 1000,
    queryFn: () => rpcRows("search_campus", { _term: termo, _state: uf || null }),
  });
}

export function useBuscaEscola(termo: string, uf?: string | null) {
  return useQuery({
    queryKey: ["search-schools", termo, uf ?? ""],
    enabled: termo.length >= 3,
    staleTime: 5 * 60 * 1000,
    queryFn: () => rpcRows("search_schools", { _term: termo, _state: uf || null }),
  });
}

export function useAreasCatalogo() {
  return useQuery({
    queryKey: ["catalog-areas"],
    staleTime: 60 * 60 * 1000,
    queryFn: () => rpcRows("catalog_areas"),
  });
}

/** O quadro do aluno, pronto para a tela: nível, percentual e estado por competência. */
export function useQuadroCompetencias() {
  const { data: profile } = useProfile();
  return useQuery({
    queryKey: ["competency-board", profile?.id, profile?.role],
    enabled: Boolean(profile?.id),
    queryFn: () => rpcRows("my_competency_board"),
  });
}

export function useDestinos() {
  const { data: profile } = useProfile();
  return useQuery({
    queryKey: ["user-destinations", profile?.id],
    enabled: Boolean(profile?.id),
    queryFn: async () => {
      // user_destinations entrou na migração 0028 e ainda não está no types.ts
      // gerado pelo Supabase CLI; o cast vai embora na próxima geração.
      const { data, error } = await (
        supabase.from as unknown as (t: string) => {
          select: (c: string) => {
            order: (
              c: string,
              o: { ascending: boolean },
            ) => Promise<{ data: unknown; error: { message: string } | null }>;
          };
        }
      )("user_destinations")
        .select("*")
        .order("is_primary", { ascending: false });
      if (error) throw new Error(error.message);
      return (data ?? []) as { kind: TipoCatalogo; code: string; is_primary: boolean }[];
    },
  });
}

/**
 * Aderência e propensão de um destino. Abaixo de três competências verificadas
 * o banco devolve propensão nula de propósito: com uma só, qualquer destino
 * daria número alto, e um número alto sem lastro é pior que número nenhum.
 */
export function usePlacarDestino(kind?: TipoCatalogo | null, code?: string | null) {
  const { data: profile } = useProfile();
  return useQuery({
    queryKey: ["destination-score", profile?.id, kind, code],
    enabled: Boolean(profile?.id && kind && code),
    queryFn: async (): Promise<Placar | null> => {
      const linhas = await rpcRows("my_destination_scores", { _kind: kind!, _code: code! });
      return linhas[0] ?? null;
    },
  });
}

export function useSugestaoDestinos(kind?: TipoCatalogo | null, limite = 5) {
  const { data: profile } = useProfile();
  return useQuery({
    queryKey: ["suggest-destinations", profile?.id, kind ?? "todos", limite],
    enabled: Boolean(profile?.id),
    queryFn: () => rpcRows("suggest_destinations", { _kind: kind ?? null, _limit: limite }),
  });
}

/** A trilha: as competências do destino por peso, com os módulos que as desenvolvem. */
export function useTrilha(kind?: TipoCatalogo | null, code?: string | null) {
  const { data: profile } = useProfile();
  return useQuery({
    queryKey: ["track", profile?.id, kind, code],
    enabled: Boolean(profile?.id && kind && code),
    queryFn: () => rpcRows("open_track", { _kind: kind!, _code: code! }),
  });
}

/** Sugestão de etiqueta para o creator, a partir de título, descrição e transcrição. */
export function useSugestaoAula(lessonId?: string | null) {
  return useQuery({
    queryKey: ["suggest-lesson", lessonId],
    enabled: Boolean(lessonId),
    queryFn: () => rpcRows("suggest_lesson_competencies", { _lesson: lessonId! }),
  });
}

export function useSugestaoTexto(texto: string, area?: string | null, jaEscolhidas: string[] = []) {
  const atrasado = useTermoAtrasado(texto, 600);
  return useQuery({
    queryKey: ["suggest-text", atrasado, area ?? "", jaEscolhidas.join(",")],
    enabled: atrasado.length >= 40,
    queryFn: () =>
      rpcRows("suggest_competencies", {
        _text: atrasado,
        _catalog_area: area ?? null,
        _already: jaEscolhidas,
      }),
  });
}

/** Cadastro guiado. O banco recusa código fora do catálogo; aqui só mostramos o recado. */
export function useSalvarCadastro() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: Record<string, unknown>) =>
      rpcValue("save_registration", { _payload: payload }),
    onSuccess: () => qc.invalidateQueries(),
  });
}

/**
 * Trecho assistido. O banco funde os intervalos, então reenviar o mesmo pedaço
 * não conta duas vezes e adiantar o vídeo não credita o que não foi visto.
 */
export function useRegistrarTrecho() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ lessonId, from, to }: { lessonId: string; from: number; to: number }) =>
      rpcValue("record_watch_segment", { _lesson: lessonId, _from: from, _to: to }),
    onSuccess: (ganho) => {
      if (ganho > 0) qc.invalidateQueries({ queryKey: ["competency-board"] });
    },
  });
}

export function useRelatorioIes(campus?: string | null) {
  return useQuery({
    queryKey: ["ies-competency-report", campus],
    enabled: Boolean(campus),
    queryFn: () => rpcRows("ies_competency_report", { _campus: campus! }),
  });
}

export function useCoberturaCatalogo(ativo: boolean) {
  return useQuery({
    queryKey: ["catalog-coverage"],
    enabled: ativo,
    staleTime: 10 * 60 * 1000,
    queryFn: () => rpcRows("catalog_coverage"),
  });
}
