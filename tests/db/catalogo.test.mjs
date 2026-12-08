// Motor de competência contra o catálogo real: carrega um recorte dos CSVs de
// seed no PGlite e exercita busca, sugestão, derivação, quadro, aderência e trilha.
import test from "node:test";
import assert from "node:assert/strict";
import { createGunzip } from "node:zlib";
import { createReadStream } from "node:fs";
import { createInterface } from "node:readline";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { boot, newUser, as } from "./harness.mjs";

const SEED = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "supabase", "seed");

const chave = (v) =>
  String(v ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

const PESO = { Nome: 10, Sinônimo: 7, Forte: 5, Apoio: 2, Negativo: -4 };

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

async function lerCsv(arquivo, limite = Infinity) {
  const rl = createInterface({
    input: createReadStream(join(SEED, arquivo)).pipe(createGunzip()),
    crlfDelay: Infinity,
  });
  const linhas = [];
  let cab = null;
  let buffer = "";
  for await (const bruta of rl) {
    buffer = buffer ? buffer + "\n" + bruta : bruta;
    if ((buffer.match(/"/g) ?? []).length % 2 !== 0) continue;
    const campos = parseCsv(buffer);
    buffer = "";
    if (!cab) {
      cab = campos.map((c) => c.replace(/^﻿/, ""));
      continue;
    }
    const o = {};
    cab.forEach((n, i) => (o[n] = campos[i] ?? ""));
    linhas.push(o);
    if (linhas.length >= limite) break;
  }
  rl.close();
  return linhas;
}

const vazio = (v) => (v === "" ? null : v);

/** Carrega o catálogo inteiro, menos escolas (que só pesa e não muda o motor). */
async function seedCatalogo(db) {
  const inserir = async (sql, linhas, campos) => {
    for (let i = 0; i < linhas.length; i += 500) {
      const lote = linhas.slice(i, i + 500);
      const valores = [];
      const marcas = lote
        .map((r, j) => {
          const base = j * campos.length;
          valores.push(...campos.map((f) => f(r)));
          return `(${campos.map((_, k) => `$${base + k + 1}`).join(",")})`;
        })
        .join(",");
      await db.query(sql.replace("%VALUES%", marcas), valores);
    }
  };

  await inserir(
    `INSERT INTO cat_areas(code,name,specific_code,specific_name,general_code,general_name)
     VALUES %VALUES% ON CONFLICT DO NOTHING`,
    await lerCsv("01_areas_cine.csv.gz"),
    [
      (r) => r.cod_area_detalhada,
      (r) => r.area_detalhada,
      (r) => r.cod_area_especifica,
      (r) => r.area_especifica,
      (r) => r.cod_area_geral,
      (r) => r.area_geral,
    ],
  );

  const comps = await lerCsv("02_competencias.csv.gz");
  await inserir(
    `INSERT INTO cat_competencies(code,name,kind,specific_code,catalog_area,description,synonyms,status)
     VALUES %VALUES% ON CONFLICT DO NOTHING`,
    comps,
    [
      (r) => r.codigo,
      (r) => r.competencia,
      (r) => r.tipo,
      (r) => vazio(r.cod_area_especifica),
      (r) => r.area_catalogo,
      (r) => r.descricao,
      (r) => r.sinonimos,
      (r) => r.situacao || "Ativa",
    ],
  );

  await inserir(
    `INSERT INTO cat_courses(code,level,name,synonyms,area_code,official_base,status)
     VALUES %VALUES% ON CONFLICT DO NOTHING`,
    await lerCsv("03_cursos.csv.gz"),
    [
      (r) => r.codigo,
      (r) => r.nivel,
      (r) => r.curso,
      (r) => r.sinonimos,
      (r) => vazio(r.cod_area_detalhada),
      (r) => vazio(r.base_oficial),
      (r) => r.situacao || "Ativo",
    ],
  );

  await inserir(
    `INSERT INTO cat_occupation_families(code,name,cluster,occupation_count)
     VALUES %VALUES% ON CONFLICT DO NOTHING`,
    await lerCsv("05_familias_ocupacao.csv.gz"),
    [(r) => r.codigo, (r) => r.familia, (r) => r.grupo, (r) => Number(r.ocupacoes || 0)],
  );

  await inserir(
    `INSERT INTO cat_occupations(code,family_code,family_name,area_code,name,synonyms,visibility,origin,status)
     VALUES %VALUES% ON CONFLICT DO NOTHING`,
    await lerCsv("04_ocupacoes.csv.gz"),
    [
      (r) => r.codigo,
      (r) => vazio(r.cod_familia),
      (r) => vazio(r.familia),
      (r) => vazio(r.cod_area_detalhada),
      (r) => r.ocupacao,
      (r) => r.sinonimos,
      (r) => r.exibicao || "Busca",
      (r) => vazio(r.origem),
      (r) => r.situacao || "Ativa",
    ],
  );

  await inserir(
    `INSERT INTO cat_occupation_equivalences(occupation_code,cbo,isco,esco_id,status)
     VALUES %VALUES% ON CONFLICT DO NOTHING`,
    await lerCsv("14_equivalencias_ocupacao.csv.gz"),
    [
      (r) => r.codigo_ocupacao,
      (r) => vazio(r.cbo),
      (r) => vazio(r.isco),
      (r) => vazio(r.id_esco),
      (r) => vazio(r.status),
    ],
  );

  await inserir(
    `INSERT INTO cat_area_profile(area_code,variant,position,competency_code,weight,weight_label)
     VALUES %VALUES% ON CONFLICT DO NOTHING`,
    await lerCsv("08_perfis_area_competencia.csv.gz"),
    [
      (r) => r.cod_area_detalhada,
      (r) => r.variante,
      (r) => Number(r.ordem),
      (r) => r.codigo_competencia,
      (r) => Number(r.peso),
      (r) => r.nivel_competencia,
    ],
  );

  await inserir(
    `INSERT INTO cat_course_competency(course_code,position,competency_code,weight,weight_label,origin)
     VALUES %VALUES% ON CONFLICT DO NOTHING`,
    await lerCsv("09_curso_competencia.csv.gz"),
    [
      (r) => r.codigo_curso,
      (r) => Number(r.ordem),
      (r) => r.codigo_competencia,
      (r) => Number(r.peso),
      (r) => r.nivel_competencia,
      (r) => r.origem,
    ],
  );

  await inserir(
    `INSERT INTO cat_occupation_competency(occupation_code,position,competency_code,weight,weight_label,origin)
     VALUES %VALUES% ON CONFLICT DO NOTHING`,
    await lerCsv("10_ocupacao_competencia.csv.gz"),
    [
      (r) => r.codigo_ocupacao,
      (r) => Number(r.ordem),
      (r) => r.codigo_competencia,
      (r) => Number(r.peso),
      (r) => r.nivel_competencia,
      (r) => r.origem,
    ],
  );

  // dicionário de evidência: nome e sinônimos do catálogo mais os termos escritos à mão
  const termos = new Map();
  const add = (code, term, cls) => {
    const k = chave(term);
    if (!k) return;
    const id = `${code}|${k}|${cls}`;
    if (!termos.has(id))
      termos.set(id, {
        code,
        term,
        k,
        cls,
        peso: PESO[cls],
        sigla: k.replace(/ /g, "").length < 4,
      });
  };
  for (const r of comps) {
    add(r.codigo, r.competencia, "Nome");
    for (const s of String(r.sinonimos).split("|"))
      if (s.trim()) add(r.codigo, s.trim(), "Sinônimo");
  }
  for (const r of await lerCsv("15_evidencia_competencia.csv.gz"))
    add(r.codigo_competencia, r.termo, r.classe);
  await inserir(
    `INSERT INTO cat_competency_terms(competency_code,term,term_key,term_class,weight,acronym)
     VALUES %VALUES% ON CONFLICT DO NOTHING`,
    [...termos.values()],
    [(r) => r.code, (r) => r.term, (r) => r.k, (r) => r.cls, (r) => r.peso, (r) => r.sigla],
  );

  // busca
  const busca = [];
  const vistos = new Set();
  const push = (kind, termo, tipo, code, nome, extra) => {
    const k = chave(termo);
    const id = `${kind}|${k}|${code}|${tipo}`;
    if (!k || vistos.has(id)) return;
    vistos.add(id);
    busca.push({ kind, termo, k, tipo, code, nome, extra });
  };
  for (const r of await lerCsv("11_busca_competencia.csv.gz"))
    push("competencia", r.termo, r.tipo, r.codigo_competencia, r.competencia, null);
  for (const r of await lerCsv("12_busca_curso.csv.gz"))
    push("curso", r.termo, r.tipo, r.codigo_curso, r.curso, r.nivel);
  for (const r of await lerCsv("13_busca_ocupacao.csv.gz"))
    push("ocupacao", r.termo, r.tipo, r.codigo_ocupacao, r.ocupacao, r.exibicao);
  await inserir(
    `INSERT INTO cat_search_terms(kind,term,term_key,match_type,target_code,target_name,extra)
     VALUES %VALUES% ON CONFLICT DO NOTHING`,
    busca,
    [
      (r) => r.kind,
      (r) => r.termo,
      (r) => r.k,
      (r) => r.tipo,
      (r) => r.code,
      (r) => r.nome,
      (r) => r.extra,
    ],
  );
}

let db;
test("carrega o catálogo real", async () => {
  db = await boot();
  await seedCatalogo(db);
  const n = async (t) => (await db.query(`select count(*)::int c from ${t}`)).rows[0].c;
  assert.equal(await n("cat_areas"), 96);
  assert.equal(await n("cat_competencies"), 452);
  assert.equal(await n("cat_courses"), 643);
  assert.equal(await n("cat_occupations"), 3340);
  assert.equal(await n("cat_course_competency"), 6430);
  assert.equal(await n("cat_occupation_competency"), 33400);
});

test("todo destino soma 21", async () => {
  const r = await db.query(`
    SELECT count(*)::int fora FROM (
      SELECT course_code c, sum(weight) s FROM cat_course_competency GROUP BY 1
      UNION ALL
      SELECT occupation_code, sum(weight) FROM cat_occupation_competency GROUP BY 1) x
    WHERE s <> 21`);
  assert.equal(r.rows[0].fora, 0);
});

test("busca é insensível a acento e não repete código", async () => {
  const acento = await db.query("SELECT * FROM catalog_search('tecnico em enfermagem', NULL, 10)");
  assert.ok(acento.rows.length > 0, "busca sem acento devia achar");

  const sql = await db.query("SELECT * FROM catalog_search('sql','competencia',10)");
  const codigos = sql.rows.map((r) => r.code);
  assert.equal(new Set(codigos).size, codigos.length, "não pode repetir código");

  const nada = await db.query("SELECT * FROM catalog_search('zzzqqq', NULL, 10)");
  assert.equal(nada.rows.length, 0);
});

test("um termo pode apontar para muitas ocupações", async () => {
  const r = await db.query("SELECT * FROM catalog_search('analista','ocupacao',50)");
  assert.ok(r.rows.length > 1, "analista devia devolver várias ocupações");
});

test("sugestão acha a competência certa no texto com jargão", async () => {
  const texto =
    "Nessa aula vamos começar pelo SELECT. Mostro como filtrar com WHERE, agrupar com " +
    "GROUP BY e quando usar HAVING. Depois junto duas tabelas com INNER JOIN e vejo a " +
    "diferença para o LEFT JOIN. No final mostro uma subconsulta e por que criar um index.";
  const r = await db.query("SELECT * FROM suggest_competencies($1,$2,'{}')", [
    texto,
    "Computação e Tecnologia",
  ]);
  assert.ok(r.rows.length > 0, "devia sugerir algo");
  assert.equal(r.rows[0].competency_code, "TEC-010");
});

test("sugestão cala em vez de errar quando não há evidência", async () => {
  const ruido =
    "Oi pessoal, tudo bem? Antes de começar quero agradecer quem mandou mensagem. " +
    "Se inscreve no canal, ativa o sininho e deixa a dúvida nos comentários.";
  const r = await db.query("SELECT * FROM suggest_competencies($1,$2,'{}')", [
    ruido,
    "Computação e Tecnologia",
  ]);
  assert.equal(r.rows.length, 0, "texto sem conteúdo técnico não pode sugerir nada");
});

test("o prior de área desambigua CPC", async () => {
  const contabil = await db.query("SELECT * FROM suggest_competencies($1,$2,'{}')", [
    "O CPC 47 mudou o reconhecimento de receita. Esse pronunciamento técnico converge com o IFRS.",
    "Contabilidade, Finanças e Tributário",
  ]);
  const juridico = await db.query("SELECT * FROM suggest_competencies($1,$2,'{}')", [
    "O CPC trouxe mudanças na petição inicial e na contestação. O código de processo civil de 2015 " +
      "reorganizou os recursos e o agravo de instrumento.",
    "Direito",
  ]);
  assert.equal(contabil.rows[0].competency_code, "FIN-009");
  assert.equal(juridico.rows[0].competency_code, "DIR-016");
});

test("sigla curta não casa com palavra comum", async () => {
  // "SO" (sistema operacional) não pode casar com "só"
  const r = await db.query("SELECT * FROM suggest_competencies($1,$2,'{}')", [
    "Eu só queria mostrar que só isso já resolve, só que só funciona assim.",
    "Computação e Tecnologia",
  ]);
  assert.ok(
    !r.rows.some((x) => x.competency_code === "TEC-046"),
    'a palavra "só" não pode virar Sistemas operacionais',
  );
});

test("módulo deriva do vídeo, repetida vira peso e fatiar não aumenta etiqueta", async () => {
  const autor = await newUser(db, `autor-${Date.now()}@teste.com`);
  await db.query("UPDATE profiles SET role='professor' WHERE id=$1", [autor]);
  const curso = (
    await db.query(
      `INSERT INTO courses(title,slug,instructor_id,catalog_area) VALUES
       ('Curso de teste','curso-teste-'||substr(md5(random()::text),1,8),$1,'Computação e Tecnologia')
       RETURNING id`,
      [autor],
    )
  ).rows[0].id;

  const criaModulo = async (titulo, aulas) => {
    const m = (
      await db.query(
        "INSERT INTO course_modules(course_id,title,hours) VALUES($1,$2,1) RETURNING id",
        [curso, titulo],
      )
    ).rows[0].id;
    for (const a of aulas) {
      const l = (
        await db.query(
          "INSERT INTO lessons(course_id,module_id,title,duration_min) VALUES($1,$2,$3,$4) RETURNING id",
          [curso, m, a.titulo, a.min],
        )
      ).rows[0].id;
      for (const [code, principal] of a.comps)
        await db.query(
          `INSERT INTO lesson_competencies(lesson_id,competency_code,level,is_principal)
           VALUES($1,$2,'Introdutório',$3)`,
          [l, code, principal],
        );
    }
    await db.query("SELECT derive_module_competencies($1)", [m]);
    return m;
  };

  // três aulas, todas de SQL: dedup vira peso, não lista
  const coerente = await criaModulo("SQL do zero", [
    { titulo: "a1", min: 10, comps: [["TEC-010", true]] },
    { titulo: "a2", min: 10, comps: [["TEC-010", true]] },
    { titulo: "a3", min: 10, comps: [["TEC-010", true]] },
  ]);
  const r1 = await db.query(
    "SELECT competency_code, weight FROM module_competencies WHERE module_id=$1",
    [coerente],
  );
  assert.equal(r1.rows.length, 1, "módulo coerente não multiplica etiqueta");
  assert.equal(Number(r1.rows[0].weight), 1, "peso é 100% dos minutos");

  // a mesma meia hora em um arquivo só dá o mesmo resultado
  const inteiro = await criaModulo("SQL numa aula", [
    { titulo: "unica", min: 30, comps: [["TEC-010", true]] },
  ]);
  const r2 = await db.query("SELECT count(*)::int c FROM module_competencies WHERE module_id=$1", [
    inteiro,
  ]);
  assert.equal(r2.rows[0].c, 1, "fatiar não aumenta etiqueta");

  // ordena por minuto, não por contagem de vídeos
  const misto = await criaModulo("Dados", [
    { titulo: "longa", min: 50, comps: [["MAT-013", true]] },
    { titulo: "curta1", min: 5, comps: [["TEC-010", true]] },
    { titulo: "curta2", min: 5, comps: [["TEC-010", true]] },
    { titulo: "curta3", min: 5, comps: [["TEC-010", true]] },
  ]);
  const r3 = await db.query(
    `SELECT competency_code, weight, is_principal FROM module_competencies
      WHERE module_id=$1 ORDER BY weight DESC`,
    [misto],
  );
  assert.equal(r3.rows[0].competency_code, "MAT-013", "quem tem mais minuto vem primeiro");
  const principal = r3.rows.find((x) => x.is_principal);
  assert.equal(principal.competency_code, "TEC-010", "a principal é quem lidera em nº de vídeos");

  // teto absoluto de 8
  const espalhado = await criaModulo(
    "Espalhado",
    [
      "TEC-001",
      "TEC-002",
      "TEC-003",
      "TEC-004",
      "TEC-005",
      "TEC-006",
      "TEC-010",
      "TEC-011",
      "TEC-012",
      "TEC-013",
    ].map((c, i) => ({ titulo: `e${i}`, min: 10, comps: [[c, true]] })),
  );
  const r4 = await db.query("SELECT count(*)::int c FROM module_competencies WHERE module_id=$1", [
    espalhado,
  ]);
  assert.equal(r4.rows[0].c, 8, "o teto absoluto segura em 8");
});

test("segmentos: reassistir não soma e o teto é a duração", async () => {
  const aluno = await newUser(db, `aluno-${Date.now()}@teste.com`);
  await db.query("UPDATE profiles SET role='geral' WHERE id=$1", [aluno]);
  const prof = await newUser(db, `prof2-${Date.now()}@teste.com`);
  const curso = (
    await db.query(
      `INSERT INTO courses(title,slug,instructor_id,catalog_area)
       VALUES('Seg','seg-'||substr(md5(random()::text),1,8),$1,'Computação e Tecnologia')
       RETURNING id`,
      [prof],
    )
  ).rows[0].id;
  const mod = (
    await db.query(
      "INSERT INTO course_modules(course_id,title,hours) VALUES($1,'M',1) RETURNING id",
      [curso],
    )
  ).rows[0].id;
  const aula = (
    await db.query(
      "INSERT INTO lessons(course_id,module_id,title,duration_min) VALUES($1,$2,'A',10) RETURNING id",
      [curso, mod],
    )
  ).rows[0].id;
  await db.query(
    `INSERT INTO lesson_competencies(lesson_id,competency_code,level,is_principal)
     VALUES($1,'TEC-010','Introdutório',true)`,
    [aula],
  );
  await db.query("SELECT derive_module_competencies($1)", [mod]);

  // publica pelo caminho real: jogo, avaliação e etiqueta por vídeo (formato livre)
  await db.query("UPDATE course_modules SET game='[{\"q\":1}]'::jsonb WHERE id=$1", [mod]);
  await db.query(
    `INSERT INTO module_assessments(module_id,minimum_score,questions)
     VALUES($1,70,'[{"q":"1","a":"x"}]'::jsonb)`,
    [mod],
  );
  await db.query(
    "UPDATE courses SET media_approved=true, published=true, status='publicado' WHERE id=$1",
    [curso],
  );

  await as(db, aluno, async () => {
    const a = await db.query("SELECT record_watch_segment($1,0,120) n", [aula]);
    assert.equal(a.rows[0].n, 120);
    const b = await db.query("SELECT record_watch_segment($1,0,120) n", [aula]);
    assert.equal(b.rows[0].n, 0, "reassistir o mesmo trecho não soma");
    const c = await db.query("SELECT record_watch_segment($1,100,200) n", [aula]);
    assert.equal(c.rows[0].n, 80, "sobreposição soma só o novo");
    await db.query("SELECT record_watch_segment($1,0,99999)", [aula]);
  });

  const w = await db.query(
    "SELECT watched_seconds, completed FROM watch_segments WHERE user_id=$1 AND lesson_id=$2",
    [aluno, aula],
  );
  assert.equal(w.rows[0].watched_seconds, 600, "o teto é a duração do vídeo");
  assert.equal(w.rows[0].completed, true);

  const u = await db.query(
    "SELECT minutes FROM user_competency_level WHERE user_id=$1 AND competency_code='TEC-010'",
    [aluno],
  );
  assert.equal(Number(u.rows[0].minutes), 10, "concluir o vídeo credita os minutos");
});

test("percentual: sem teste 40%, gabaritando 100%, social inverte", async () => {
  const q = async (kind, level, min, score) =>
    Number(
      (await db.query("SELECT competency_percent($1,$2,$3,$4) p", [kind, level, min, score]))
        .rows[0].p,
    );
  assert.equal(await q("Técnica", "Avançado", 960, null), 40);
  assert.equal(await q("Técnica", "Avançado", 0, 1), 60);
  assert.equal(await q("Técnica", "Avançado", 960, 1), 100);
  assert.equal(await q("Técnica", "Avançado", 480, 0.7), 62);
  assert.equal(await q("Social", "Básico", 60, null), 60);
  assert.equal(await q("Social", "Avançado", 180, 0.7), 58);
});

test("aderência, propensão e a regra das três competências", async () => {
  const aluno = await newUser(db, `aderente-${Date.now()}@teste.com`);
  await db.query("UPDATE profiles SET role='geral' WHERE id=$1", [aluno]);

  const destino = (
    await db.query("SELECT course_code FROM cat_course_competency GROUP BY 1 LIMIT 1")
  ).rows[0].course_code;
  const exigidas = (
    await db.query(
      "SELECT competency_code, weight FROM cat_course_competency WHERE course_code=$1",
      [destino],
    )
  ).rows;

  // com duas competências o sistema não sugere destino
  for (const c of exigidas.slice(0, 2))
    await db.query(
      `INSERT INTO user_competency_level(user_id,competency_code,level,minutes,verified)
       VALUES($1,$2,'Básico',100,true)`,
      [aluno, c.competency_code],
    );
  await as(db, aluno, async () => {
    const s = await db.query("SELECT * FROM suggest_destinations(NULL,5)");
    assert.equal(s.rows.length, 0, "abaixo de 3 verificadas não sugere");
  });

  // com todas, aderência é 1
  for (const c of exigidas.slice(2))
    await db.query(
      `INSERT INTO user_competency_level(user_id,competency_code,level,minutes,verified)
       VALUES($1,$2,'Básico',100,true) ON CONFLICT DO NOTHING`,
      [aluno, c.competency_code],
    );
  await as(db, aluno, async () => {
    const r = await db.query("SELECT * FROM my_destination_scores('curso',$1)", [destino]);
    assert.equal(Number(r.rows[0].adherence), 1, "ter todas é aderência 1");
    const s = await db.query("SELECT * FROM suggest_destinations('curso',20)");
    assert.ok(s.rows.length > 0, "agora sugere");
    // cursos da mesma área detalhada herdam o mesmo perfil e empatam: o destino
    // precisa estar entre os de aderência máxima, não ser o único no topo.
    const topo = s.rows.filter((x) => Number(x.adherence) === 1).map((x) => x.code);
    assert.ok(topo.includes(destino), "o destino está entre os de aderência 1");
    assert.equal(Number(s.rows[0].adherence), 1, "o topo tem aderência máxima");
    const t = await db.query("SELECT * FROM open_track('curso',$1)", [destino]);
    assert.equal(t.rows.length, 10, "a trilha tem as dez competências");
    assert.ok(t.rows.every((x) => x.state === "Verificada"));
  });
});

test("cadastro recusa código fora do catálogo e grava o que é válido", async () => {
  const user = await newUser(db, `cad-${Date.now()}@teste.com`);
  await as(db, user, async () => {
    await assert.rejects(
      db.query("SELECT save_registration($1::jsonb)", [
        JSON.stringify({ role: "geral", occupation_code: "NAO-EXISTE" }),
      ]),
      /fora do catálogo/,
    );
    const ocup = (
      await db.query("SELECT code FROM cat_occupations WHERE visibility='Promovida' LIMIT 1")
    ).rows[0].code;
    await db.query("SELECT save_registration($1::jsonb)", [
      JSON.stringify({ role: "geral", occupation_code: ocup }),
    ]);
  });
  const p = await db.query(
    "SELECT occupation_code, registration_completed_at FROM profiles WHERE id=$1",
    [user],
  );
  assert.ok(p.rows[0].occupation_code);
  assert.ok(p.rows[0].registration_completed_at);
  const d = await db.query("SELECT * FROM user_destinations WHERE user_id=$1", [user]);
  assert.equal(d.rows.length, 1, "o cadastro cria a trilha do destino");
  assert.equal(d.rows[0].is_primary, true);
});

test("o dicionário de evidência não vai para o navegador", async () => {
  const r = await db.query(`
    SELECT has_table_privilege('authenticated','cat_competency_terms','SELECT') termos,
           has_table_privilege('authenticated','cat_occupation_equivalences','SELECT') equiv,
           has_table_privilege('authenticated','cat_competencies','SELECT') comps`);
  assert.equal(r.rows[0].termos, false, "o gabarito da etiquetagem é interno");
  assert.equal(r.rows[0].equiv, false, "CBO/ISCO/ESCO são controle interno");
  assert.equal(r.rows[0].comps, true, "o catálogo em si é público");
});

test("o estúdio declara competência no vídeo e o módulo deriva sozinho", async () => {
  const autor = await newUser(db, `autor-${Date.now()}@teste.com`);
  await db.query("UPDATE profiles SET role='professor', full_name='Autor' WHERE id=$1", [autor]);
  const codigos = (
    await db.query("SELECT code FROM cat_competencies WHERE status='Ativa' ORDER BY code LIMIT 3")
  ).rows.map((r) => r.code);

  const aula = (titulo, minutos, principal, secundaria) => ({
    title: titulo,
    duration_min: minutos,
    video_path: "https://video.upgrade/aula.mp4",
    competencies: [
      { code: principal, level: "Introdutório", is_principal: true },
      ...(secundaria ? [{ code: secundaria, level: "Introdutório", is_principal: false }] : []),
    ],
  });

  let curso;
  await as(db, autor, async () => {
    curso = (
      await db.query("SELECT save_course_content(NULL, $1::jsonb) AS id", [
        JSON.stringify({
          title: "Curso de teste do estúdio",
          description: "",
          modules: [
            {
              title: "Módulo 1",
              hours: 1,
              game: [{ question: "q", answer: "a" }],
              minimum_score: 70,
              questions: [{ question: "q", options: ["a", "b"], answer: 0 }],
              lessons: [
                aula("Aula 1", 20, codigos[0], codigos[1]),
                aula("Aula 2", 10, codigos[0]),
                aula("Aula 3", 30, codigos[2], codigos[0]),
              ],
            },
          ],
        }),
      ])
    ).rows[0].id;
  });

  const etiquetas = await db.query(
    `SELECT count(*)::int n, count(*) FILTER (WHERE is_principal)::int principais
       FROM lesson_competencies lc JOIN lessons l ON l.id = lc.lesson_id
      WHERE l.course_id = $1`,
    [curso],
  );
  assert.equal(etiquetas.rows[0].n, 5, "cada vídeo guarda a etiqueta que o autor declarou");
  assert.equal(etiquetas.rows[0].principais, 3, "uma principal por vídeo, nunca duas");

  const derivadas = await db.query(
    `SELECT competency_code, weight, is_principal FROM module_competencies
      WHERE module_id = (SELECT id FROM course_modules WHERE course_id=$1)
      ORDER BY weight DESC, competency_code`,
    [curso],
  );
  assert.ok(derivadas.rows.length >= 2, "o módulo deriva dos vídeos, ninguém o etiqueta");
  assert.equal(
    derivadas.rows.filter((r) => r.is_principal).length,
    1,
    "o módulo tem uma principal só",
  );
  // repetição vira peso: o código das aulas 1 e 2 não ocupa duas linhas
  assert.equal(new Set(derivadas.rows.map((r) => r.competency_code)).size, derivadas.rows.length);

  const h = await db.query("SELECT hours FROM courses WHERE id=$1", [curso]);
  assert.equal(Number(h.rows[0].hours), 1, "60 minutos de vídeo valem uma hora de carga");

  // o autor troca a etiqueta errada pela certa: a antiga sai da declaração
  const aulaId = (
    await db.query("SELECT id FROM lessons WHERE course_id=$1 ORDER BY position LIMIT 1", [curso])
  ).rows[0].id;
  const moduloId = (await db.query("SELECT id FROM course_modules WHERE course_id=$1", [curso]))
    .rows[0].id;
  await as(db, autor, async () => {
    await db.query("SELECT save_course_content($1::uuid, $2::jsonb)", [
      curso,
      JSON.stringify({
        title: "Curso de teste do estúdio",
        modules: [
          {
            id: moduloId,
            title: "Módulo 1",
            hours: 1,
            game: [{ question: "q", answer: "a" }],
            lessons: [
              {
                id: aulaId,
                title: "Aula 1",
                duration_min: 20,
                video_path: "https://video.upgrade/aula.mp4",
                competencies: [{ code: codigos[2], level: "Avançado", is_principal: true }],
              },
            ],
          },
        ],
      }),
    ]);
  });
  const depois = await db.query(
    "SELECT competency_code, level FROM lesson_competencies WHERE lesson_id=$1",
    [aulaId],
  );
  assert.deepEqual(
    depois.rows.map((r) => r.competency_code),
    [codigos[2]],
    "trocar a etiqueta é o uso normal da tela, não apagar histórico",
  );
  assert.equal(depois.rows[0].level, "Avançado");

  // dois principais no mesmo vídeo é recusado no banco, não no navegador
  await as(db, autor, async () => {
    await assert.rejects(
      db.query("SELECT save_course_content($1::uuid, $2::jsonb)", [
        curso,
        JSON.stringify({
          title: "Curso de teste do estúdio",
          modules: [
            {
              id: moduloId,
              title: "Módulo 1",
              hours: 1,
              game: [{ question: "q", answer: "a" }],
              lessons: [
                {
                  id: aulaId,
                  title: "Aula 1",
                  duration_min: 20,
                  video_path: "https://video.upgrade/aula.mp4",
                  competencies: [
                    { code: codigos[0], is_principal: true },
                    { code: codigos[1], is_principal: true },
                  ],
                },
              ],
            },
          ],
        }),
      ]),
      /exatamente uma competência principal/,
    );
  });
});
