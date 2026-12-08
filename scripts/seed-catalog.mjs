#!/usr/bin/env node
// Carga do catálogo Skills Intelligence.
//
//   node scripts/seed-catalog.mjs                  carrega tudo
//   node scripts/seed-catalog.mjs --skip escolas   pula a base pesada
//   node scripts/seed-catalog.mjs --dry            só confere os arquivos
//
// Precisa de SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY no ambiente: o catálogo
// é escrito só por service_role, porque é referência e não dado de usuário.
import { createGunzip } from "node:zlib";
import { createReadStream, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createInterface } from "node:readline";

const SEED = join(dirname(fileURLToPath(import.meta.url)), "..", "supabase", "seed");
const LOTE = 1000;

const args = process.argv.slice(2);
const dry = args.includes("--dry");
const skip = new Set(args.flatMap((a, i) => (a === "--skip" ? [args[i + 1]] : [])).filter(Boolean));

/** Lê um CSV .gz como objetos, respeitando aspas e quebra de linha dentro de campo. */
async function* linhas(arquivo) {
  const stream = createReadStream(arquivo).pipe(createGunzip());
  const rl = createInterface({ input: stream, crlfDelay: Infinity });
  let cab = null;
  let buffer = "";
  for await (const bruta of rl) {
    buffer = buffer ? buffer + "\n" + bruta : bruta;
    if (contaAspas(buffer) % 2 !== 0) continue; // campo com quebra de linha
    const campos = parseCsv(buffer);
    buffer = "";
    if (!cab) {
      cab = campos.map((c) => c.replace(/^﻿/, ""));
      continue;
    }
    const obj = {};
    cab.forEach((nome, i) => (obj[nome] = campos[i] ?? ""));
    yield obj;
  }
}

const contaAspas = (s) => (s.match(/"/g) ?? []).length;

function parseCsv(linha) {
  const out = [];
  let atual = "";
  let dentro = false;
  for (let i = 0; i < linha.length; i++) {
    const c = linha[i];
    if (dentro) {
      if (c === '"' && linha[i + 1] === '"') {
        atual += '"';
        i++;
      } else if (c === '"') dentro = false;
      else atual += c;
    } else if (c === '"') dentro = true;
    else if (c === ",") {
      out.push(atual);
      atual = "";
    } else atual += c;
  }
  out.push(atual);
  return out;
}

const txt = (v) => (v == null || v === "" ? null : String(v).trim() || null);
const num = (v) => (txt(v) == null ? null : Number(String(v).replace(",", ".")));
const bool = (v) => String(v).trim().toLowerCase() === "sim";

/** Minúscula, sem acento, pontuação virando espaço. Igual a public.cat_key. */
export function chave(valor) {
  return String(valor ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

const PESO = { Nome: 10, Sinônimo: 7, Forte: 5, Apoio: 2, Negativo: -4 };
const MIN_SIGLA = 4;

// Cada tabela: arquivo de origem, destino, chave de conflito e o mapeamento.
const PLANO = [
  {
    nome: "areas",
    arquivo: "01_areas_cine.csv.gz",
    tabela: "cat_areas",
    onConflict: "code",
    mapa: (r) => ({
      code: r.cod_area_detalhada,
      name: r.area_detalhada,
      specific_code: r.cod_area_especifica,
      specific_name: r.area_especifica,
      general_code: r.cod_area_geral,
      general_name: r.area_geral,
    }),
  },
  {
    nome: "competencias",
    arquivo: "02_competencias.csv.gz",
    tabela: "cat_competencies",
    onConflict: "code",
    mapa: (r) => ({
      code: r.codigo,
      name: r.competencia,
      kind: r.tipo,
      specific_code: txt(r.cod_area_especifica),
      specific_name: txt(r.area_especifica_cine),
      general_name: txt(r.area_geral_cine),
      catalog_area: r.area_catalogo,
      description: r.descricao ?? "",
      synonyms: r.sinonimos ?? "",
      status: r.situacao || "Ativa",
    }),
  },
  {
    nome: "cursos",
    arquivo: "03_cursos.csv.gz",
    tabela: "cat_courses",
    onConflict: "code",
    mapa: (r) => ({
      code: r.codigo,
      level: r.nivel,
      name: r.curso,
      synonyms: r.sinonimos ?? "",
      area_code: txt(r.cod_area_detalhada),
      specific_name: txt(r.area_especifica_cine),
      general_name: txt(r.area_geral_cine),
      exact_area: txt(r.area_exata),
      source_group: txt(r.agrupamento_origem),
      official_base: txt(r.base_oficial),
      official_code: txt(r.codigo_oficial),
      minimum_hours: num(r.carga_minima),
      distance_rule: txt(r.ead),
      status: r.situacao || "Ativo",
    }),
  },
  {
    nome: "familias",
    arquivo: "05_familias_ocupacao.csv.gz",
    tabela: "cat_occupation_families",
    onConflict: "code",
    mapa: (r) => ({
      code: r.codigo,
      name: r.familia,
      cluster: r.grupo,
      occupation_count: Number(r.ocupacoes || 0),
    }),
  },
  {
    nome: "ocupacoes",
    arquivo: "04_ocupacoes.csv.gz",
    tabela: "cat_occupations",
    onConflict: "code",
    mapa: (r) => ({
      code: r.codigo,
      family_code: txt(r.cod_familia),
      family_name: txt(r.familia),
      area_code: txt(r.cod_area_detalhada),
      name: r.ocupacao,
      synonyms: r.sinonimos ?? "",
      visibility: r.exibicao || "Busca",
      origin: txt(r.origem),
      review_flag: txt(r.revisar),
      status: r.situacao || "Ativa",
      note: txt(r.observacao),
    }),
  },
  {
    nome: "equivalencias",
    arquivo: "14_equivalencias_ocupacao.csv.gz",
    tabela: "cat_occupation_equivalences",
    onConflict: "occupation_code",
    mapa: (r) => ({
      occupation_code: r.codigo_ocupacao,
      cbo: txt(r.cbo),
      isco: txt(r.isco),
      esco_id: txt(r.id_esco),
      esco_label: txt(r.rotulo_esco),
      status: txt(r.status),
    }),
  },
  {
    nome: "perfis",
    arquivo: "08_perfis_area_competencia.csv.gz",
    tabela: "cat_area_profile",
    onConflict: "area_code,variant,position",
    mapa: (r) => ({
      area_code: r.cod_area_detalhada,
      variant: r.variante,
      position: Number(r.ordem),
      competency_code: r.codigo_competencia,
      weight: Number(r.peso),
      weight_label: r.nivel_competencia,
    }),
  },
  {
    nome: "curso_competencia",
    arquivo: "09_curso_competencia.csv.gz",
    tabela: "cat_course_competency",
    onConflict: "course_code,position",
    mapa: (r) => ({
      course_code: r.codigo_curso,
      position: Number(r.ordem),
      competency_code: r.codigo_competencia,
      weight: Number(r.peso),
      weight_label: r.nivel_competencia,
      origin: r.origem,
    }),
  },
  {
    nome: "ocupacao_competencia",
    arquivo: "10_ocupacao_competencia.csv.gz",
    tabela: "cat_occupation_competency",
    onConflict: "occupation_code,position",
    mapa: (r) => ({
      occupation_code: r.codigo_ocupacao,
      position: Number(r.ordem),
      competency_code: r.codigo_competencia,
      weight: Number(r.peso),
      weight_label: r.nivel_competencia,
      origin: r.origem,
    }),
  },
  {
    nome: "ies",
    arquivo: "06_ies.csv.gz",
    tabela: "cat_ies",
    onConflict: "code",
    mapa: (r) => ({
      code: r.codigo_ies,
      name: r.instituicao,
      acronym: txt(r.sigla),
      academic_organization: txt(r.organizacao_academica),
      category: txt(r.categoria),
      administrative_category: txt(r.categoria_administrativa),
      accreditation_type: txt(r.tipo_credenciamento),
      city: txt(r.municipio_sede),
      state: txt(r.uf_sede),
      phone: txt(r.telefone),
      website: txt(r.site),
      email: txt(r.email),
      igc: txt(r.igc),
      igc_year: txt(r.ano_igc),
      ci: txt(r.ci),
      ci_year: txt(r.ano_ci),
      ci_distance: txt(r.ci_ead),
      ci_distance_year: txt(r.ano_ci_ead),
      founded_at: txt(r.data_criacao),
      director: txt(r.dirigente),
      legal_representative: txt(r.representante_legal),
      flags: txt(r.sinalizacoes),
      sponsor: txt(r.mantenedora),
      sponsor_cnpj: txt(r.cnpj_mantenedora),
      sponsor_code: txt(r.codigo_mantenedora),
      sponsor_legal_nature: txt(r.natureza_juridica_mantenedora),
      campus_count: Number(r.campi || 1),
      status: r.situacao || "Ativa",
    }),
  },
  {
    nome: "campus",
    arquivo: "06b_campus_ies.csv.gz",
    tabela: "cat_ies_campus",
    onConflict: "code",
    mapa: (r) => ({
      code: r.codigo_campus,
      ies_code: r.codigo_ies,
      ies_name: r.instituicao,
      acronym: txt(r.sigla),
      address_type: txt(r.tipo_endereco),
      address: txt(r.endereco),
      district: txt(r.bairro),
      postal_code: txt(r.cep),
      city: txt(r.municipio),
      state: txt(r.uf),
      phone: txt(r.telefone),
      email: txt(r.email),
      status: r.situacao || "Ativo",
    }),
  },
  {
    nome: "escolas",
    arquivo: "07_escolas.csv.gz",
    tabela: "cat_schools",
    onConflict: "inep_code",
    mapa: (r) => ({
      inep_code: r.codigo_inep,
      name: r.escola,
      state: txt(r.uf),
      state_code: txt(r.codigo_uf),
      city: txt(r.municipio),
      ibge_city_code: txt(r.codigo_ibge_municipio),
      region: txt(r.regiao),
      intermediate_region: txt(r.regiao_geografica_intermediaria),
      immediate_region: txt(r.regiao_geografica_imediata),
      district_code: txt(r.codigo_distrito),
      address: txt(r.endereco),
      district: txt(r.bairro),
      postal_code: txt(r.cep),
      phone: txt(r.telefone),
      dependency: txt(r.dependencia),
      category: txt(r.categoria),
      location: txt(r.localizacao),
      size: txt(r.porte),
      stages: txt(r.etapas),
      offers_high_school: bool(r.oferta_ensino_medio),
      offers_professional: bool(r.oferta_educacao_profissional),
      offers_youth_adult: bool(r.oferta_eja),
      offers_elementary: bool(r.oferta_ensino_fundamental),
      operating_status: txt(r.situacao_funcionamento),
      latitude: txt(r.latitude),
      longitude: txt(r.longitude),
    }),
  },
];

// A busca é uma tabela só, com os três catálogos dentro.
const BUSCA = [
  {
    arquivo: "11_busca_competencia.csv.gz",
    kind: "competencia",
    mapa: (r) => ({
      kind: "competencia",
      term: r.termo,
      term_key: chave(r.termo),
      match_type: r.tipo,
      target_code: r.codigo_competencia,
      target_name: r.competencia,
      extra: null,
    }),
  },
  {
    arquivo: "12_busca_curso.csv.gz",
    kind: "curso",
    mapa: (r) => ({
      kind: "curso",
      term: r.termo,
      term_key: chave(r.termo),
      match_type: r.tipo,
      target_code: r.codigo_curso,
      target_name: r.curso,
      extra: r.nivel,
    }),
  },
  {
    arquivo: "13_busca_ocupacao.csv.gz",
    kind: "ocupacao",
    mapa: (r) => ({
      kind: "ocupacao",
      term: r.termo,
      term_key: chave(r.termo),
      match_type: r.tipo,
      target_code: r.codigo_ocupacao,
      target_name: r.ocupacao,
      extra: r.exibicao,
    }),
  },
];

async function carregar(db, { nome, arquivo, tabela, onConflict, mapa }) {
  if (skip.has(nome)) {
    console.log(`  ${nome.padEnd(22)} pulado`);
    return 0;
  }
  const caminho = join(SEED, arquivo);
  if (!existsSync(caminho)) {
    console.log(`  ${nome.padEnd(22)} ARQUIVO AUSENTE (${arquivo})`);
    return 0;
  }
  let lote = [];
  let total = 0;
  for await (const r of linhas(caminho)) {
    lote.push(mapa(r));
    if (lote.length >= LOTE) {
      total += await gravar(db, tabela, lote, onConflict);
      lote = [];
      process.stdout.write(`\r  ${nome.padEnd(22)} ${total}`);
    }
  }
  if (lote.length) total += await gravar(db, tabela, lote, onConflict);
  process.stdout.write(`\r  ${nome.padEnd(22)} ${total}\n`);
  return total;
}

async function gravar(db, tabela, lote, onConflict) {
  if (dry) return lote.length;
  const { error } = await db.from(tabela).upsert(lote, { onConflict, count: "exact" });
  if (error) throw new Error(`${tabela}: ${error.message}`);
  return lote.length;
}

// O dicionário de evidência vira linhas com peso e marca de sigla, e o nome e os
// sinônimos do catálogo entram junto: é tudo evidência para a sugestão.
async function carregarTermos(db) {
  if (skip.has("evidencia")) return 0;
  const porCompetencia = new Map();
  const add = (code, term, cls) => {
    const key = chave(term);
    if (!key) return;
    const lista = porCompetencia.get(code) ?? new Map();
    const id = `${key}|${cls}`;
    if (!lista.has(id))
      lista.set(id, {
        competency_code: code,
        term,
        term_key: key,
        term_class: cls,
        weight: PESO[cls],
        acronym: key.replace(/ /g, "").length < MIN_SIGLA,
      });
    porCompetencia.set(code, lista);
  };

  for await (const r of linhas(join(SEED, "02_competencias.csv.gz"))) {
    add(r.codigo, r.competencia, "Nome");
    for (const s of String(r.sinonimos ?? "").split("|"))
      if (s.trim()) add(r.codigo, s.trim(), "Sinônimo");
  }
  for await (const r of linhas(join(SEED, "15_evidencia_competencia.csv.gz"))) {
    add(r.codigo_competencia, r.termo, r.classe);
  }

  const todos = [...porCompetencia.values()].flatMap((m) => [...m.values()]);
  let total = 0;
  for (let i = 0; i < todos.length; i += LOTE) {
    total += await gravar(
      db,
      "cat_competency_terms",
      todos.slice(i, i + LOTE),
      "competency_code,term_key,term_class",
    );
    process.stdout.write(`\r  ${"evidencia".padEnd(22)} ${total}`);
  }
  process.stdout.write(`\r  ${"evidencia".padEnd(22)} ${total}\n`);
  return total;
}

async function carregarBusca(db) {
  if (skip.has("busca")) return 0;
  let total = 0;
  for (const b of BUSCA) {
    let lote = [];
    const vistos = new Set();
    for await (const r of linhas(join(SEED, b.arquivo))) {
      const linha = b.mapa(r);
      const id = `${linha.kind}|${linha.term_key}|${linha.target_code}|${linha.match_type}`;
      if (!linha.term_key || vistos.has(id)) continue;
      vistos.add(id);
      lote.push(linha);
      if (lote.length >= LOTE) {
        total += await gravar(db, "cat_search_terms", lote, "kind,term_key,target_code,match_type");
        lote = [];
        process.stdout.write(`\r  ${"busca".padEnd(22)} ${total}`);
      }
    }
    if (lote.length)
      total += await gravar(db, "cat_search_terms", lote, "kind,term_key,target_code,match_type");
  }
  process.stdout.write(`\r  ${"busca".padEnd(22)} ${total}\n`);
  return total;
}

async function main() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!dry && (!url || !key)) {
    console.error("Faltam SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY no ambiente.");
    process.exit(1);
  }
  // importado só quando vai gravar, para que --dry rode sem node_modules
  let db = null;
  if (!dry) {
    const { createClient } = await import("@supabase/supabase-js");
    db = createClient(url, key, { auth: { persistSession: false } });
  }

  console.log(dry ? "Conferindo os arquivos (nada é gravado)." : "Carregando o catálogo.");
  const t0 = Date.now();
  for (const passo of PLANO) await carregar(db, passo);
  await carregarTermos(db);
  await carregarBusca(db);

  if (!dry) {
    const { error } = await db.rpc("regenerate_destination_competencies");
    if (error) console.log(`  regeração: ${error.message}`);
    else console.log("  vínculos regerados a partir do perfil da área");
  }
  console.log(`Pronto em ${Math.round((Date.now() - t0) / 1000)}s.`);
}

main().catch((e) => {
  console.error("\n" + e.message);
  process.exit(1);
});
