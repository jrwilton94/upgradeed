// Especificação algorítmica, parte 1 (migração 0032): prova a 80%, carga ×1,30, duração em segundos,
// derivação sem resíduo e refação dos testes. Roda com as regras reais ligadas (regrasDaSpec).
import { test, before } from "node:test";
import assert from "node:assert/strict";
import { boot, as, expectError } from "./harness.mjs";
import { person, course, RIGHT } from "./fixtures.mjs";

let db;
before(async () => {
  db = await boot({ regrasDaSpec: true });
});
const rpc = (u, fn, args = []) =>
  as(db, u.id, (d) =>
    d.query(`SELECT public.${fn}(${args.map((_, i) => `$${i + 1}`).join(",")}) AS r`, args),
  ).then((r) => r.rows[0].r);

/** Assiste `segundos` do começo da aula, como o player faz: um trecho contínuo. */
const assistir = (u, lessonId, segundos) => rpc(u, "record_watch_segment", [lessonId, 0, segundos]);

test("parâmetros da seção 15 chegam com o valor do documento", async () => {
  const s = (await db.query("SELECT * FROM cat_engine_settings")).rows[0];
  assert.equal(Number(s.certificate_uplift), 1.3);
  assert.equal(Number(s.exam_unlock_pct), 0.8);
  assert.equal(Number(s.test_retake_days), 180);
});

test("2.2: a prova só libera com 80% do módulo assistido", async () => {
  const c = await course(db);
  const u = await person(db, "estudante");
  const [a, b, d, e] = c.modules[0].lessons; // 4 vídeos de 900 s = 3600 s

  // 0%: recusa
  await expectError(
    rpc(u, "submit_assessment", [c.modules[0].id, JSON.stringify(RIGHT)]),
    /libera ao assistir 80/,
  );
  assert.equal((await rpc(u, "module_exam_status", [c.modules[0].id])).unlocked, false);

  // 75%: ainda recusa
  for (const l of [a, b, d]) await assistir(u, l, 900);
  const st = await rpc(u, "module_exam_status", [c.modules[0].id]);
  assert.equal(Number(st.progress), 0.75);
  assert.equal(st.unlocked, false);
  await expectError(
    rpc(u, "submit_assessment", [c.modules[0].id, JSON.stringify(RIGHT)]),
    /libera ao assistir/,
  );

  // reassistir não soma: o mesmo trecho de novo continua em 75%
  await assistir(u, a, 900);
  assert.equal(Number((await rpc(u, "module_exam_status", [c.modules[0].id])).progress), 0.75);

  // 80% exatos (2880 s): libera
  await assistir(u, e, 180);
  const ok = await rpc(u, "module_exam_status", [c.modules[0].id]);
  assert.equal(Number(ok.progress), 0.8);
  assert.equal(ok.unlocked, true);
  const r = await rpc(u, "submit_assessment", [c.modules[0].id, JSON.stringify(RIGHT)]);
  assert.equal(r.passed, true);
});

test("2.2: quem assistiu só por lesson_views (antes dos segmentos) não perde o progresso", async () => {
  const c = await course(db);
  const u = await person(db, "estudante");
  for (const l of c.modules[0].lessons)
    await db.query(
      "INSERT INTO lesson_views(user_id,profile_role,lesson_id,seconds_watched) VALUES($1,'estudante',$2,900)",
      [u.id, l],
    );
  const st = await rpc(u, "module_exam_status", [c.modules[0].id]);
  assert.equal(Number(st.progress), 1);
  assert.equal(st.unlocked, true);
});

test("2.3: carga do certificado = soma real dos vídeos × 1,30; curso soma os módulos", async () => {
  const c = await course(db); // 2 módulos × 4 vídeos de 15 min
  const u = await person(db, "estudante");
  for (const m of c.modules) for (const l of m.lessons) await assistir(u, l, 900);
  await rpc(u, "submit_assessment", [c.modules[0].id, JSON.stringify(RIGHT)]);
  await rpc(u, "submit_assessment", [c.modules[1].id, JSON.stringify(RIGHT)]);
  const rows = (
    await db.query("SELECT kind,hours::float h FROM certificates WHERE user_id=$1 ORDER BY kind", [
      u.id,
    ])
  ).rows;
  assert.deepEqual(
    rows.map((r) => [r.kind, r.h]),
    [
      ["curso", 2.6],
      ["modulo", 1.3],
      ["modulo", 1.3],
    ],
  );
});

test("2.3: o acréscimo é só do certificado; o minuto do fundo continua puro", async () => {
  const c = await course(db, { modules: 1 });
  const u = await person(db, "estudante");
  for (const l of c.modules[0].lessons) await assistir(u, l, 900);
  const mes = new Date().toISOString().slice(0, 8) + "01";
  const total = (
    await db.query(
      "SELECT sum(minutes)::float m FROM lesson_minutes($1::date, ($1::date + interval '1 month')::date) WHERE lesson_id = ANY($2)",
      [mes, c.modules[0].lessons],
    )
  ).rows[0].m;
  assert.equal(total, 60, "4 vídeos de 15 min = 60 min, sem 30%");
});

test("6: a duração vale em segundos e as telas antigas continuam lendo minutos", async () => {
  const c = await course(db, { modules: 1 });
  const lid = c.modules[0].lessons[0];
  await db.query("UPDATE lessons SET duration_seconds=95 WHERE id=$1", [lid]);
  const l = (
    await db.query("SELECT duration_seconds s, duration_min m FROM lessons WHERE id=$1", [lid])
  ).rows[0];
  assert.equal(l.s, 95);
  assert.equal(l.m, 2, "minutos arredondam para cima");

  // quem só mexe em minutos mantém os segundos coerentes
  await db.query("UPDATE lessons SET duration_min=10 WHERE id=$1", [lid]);
  assert.equal(
    (await db.query("SELECT duration_seconds s FROM lessons WHERE id=$1", [lid])).rows[0].s,
    600,
  );

  // um vídeo de 95 s é concluído com 95 s, não com 120
  await db.query("UPDATE lessons SET duration_seconds=95 WHERE id=$1", [lid]);
  const u = await person(db, "estudante");
  await assistir(u, lid, 95);
  const w = (
    await db.query(
      "SELECT watched_seconds s, completed c FROM watch_segments WHERE user_id=$1 AND lesson_id=$2",
      [u.id, lid],
    )
  ).rows[0];
  assert.equal(w.s, 95);
  assert.equal(w.c, true);
});

test("6: inserir aula só com minutos preenche os segundos", async () => {
  const c = await course(db, { modules: 1 });
  const lid = (
    await db.query(
      "INSERT INTO lessons(course_id,module_id,title,duration_min,position) VALUES($1,$2,'Nova',7,9) RETURNING id",
      [c.id, c.modules[0].id],
    )
  ).rows[0].id;
  assert.equal(
    (await db.query("SELECT duration_seconds s FROM lessons WHERE id=$1", [lid])).rows[0].s,
    420,
  );
});

test("7: etiqueta trocada na mesma transação não deixa competência velha no módulo", async () => {
  const c = await course(db, { modules: 1 });
  const m = c.modules[0];
  await db.query(
    `INSERT INTO cat_competencies(code,name,kind,catalog_area,description)
     VALUES('TST-002','Outra competência','Técnica','Computação e Tecnologia','') ON CONFLICT DO NOTHING`,
  );
  await db.exec("BEGIN");
  try {
    // 1ª derivação dentro da transação: as linhas ganham derived_at = now() da transação
    await db.query("SELECT derive_module_competencies($1)", [m.id]);
    // o autor troca a etiqueta de todos os vídeos; o gatilho rederiva na mesma transação
    await db.query(
      "UPDATE lesson_competencies SET competency_code='TST-002' WHERE lesson_id = ANY($1) AND competency_code='TST-001'",
      [m.lessons],
    );
    await db.exec("COMMIT");
  } catch (e) {
    await db.exec("ROLLBACK");
    throw e;
  }
  const codes = (
    await db.query(
      "SELECT competency_code c FROM module_competencies WHERE module_id=$1 ORDER BY 1",
      [m.id],
    )
  ).rows.map((r) => r.c);
  assert.deepEqual(codes, ["TST-002"]);
});

test("7: testes de perfil só se refazem após 180 dias; refazer nunca derruba a nota", async () => {
  const u = await person(db, "estudante");
  const gab = (await db.query("SELECT questions FROM profile_tests WHERE test_type='raciocinio'"))
    .rows[0].questions;
  const certas = gab.map((q) => q.answer);
  const erradas = gab.map((q) => (q.answer === 0 ? 1 : 0));

  assert.equal((await rpc(u, "profile_test_status", ["raciocinio"])).can_retake, true);
  const r1 = await rpc(u, "submit_profile_test", ["raciocinio", JSON.stringify(certas)]);
  assert.equal(r1.result.score, 100);

  const st = await rpc(u, "profile_test_status", ["raciocinio"]);
  assert.equal(st.can_retake, false);
  await expectError(
    rpc(u, "submit_profile_test", ["raciocinio", JSON.stringify(erradas)]),
    /poderá refazer/,
  );

  // passam 181 dias: pode refazer, e a nota pior não derruba a melhor
  await db.query(
    "UPDATE behavioral_tests SET taken_at = now() - interval '181 days' WHERE user_id=$1",
    [u.id],
  );
  assert.equal((await rpc(u, "profile_test_status", ["raciocinio"])).can_retake, true);
  const r2 = await rpc(u, "submit_profile_test", ["raciocinio", JSON.stringify(erradas)]);
  assert.ok(r2.result.score < 100);
  const nivel = (
    await db.query(
      "SELECT uc.level FROM user_competencies uc JOIN skills s ON s.id=uc.skill_id WHERE uc.user_id=$1 AND s.slug='raciocinio-logico'",
      [u.id],
    )
  ).rows[0].level;
  assert.equal(nivel, 100, "vale sempre a melhor nota");

  // 179 dias ainda bloqueia
  await db.query(
    "UPDATE behavioral_tests SET taken_at = now() - interval '179 days' WHERE user_id=$1",
    [u.id],
  );
  await expectError(
    rpc(u, "submit_profile_test", ["raciocinio", JSON.stringify(certas)]),
    /poderá refazer/,
  );
});
