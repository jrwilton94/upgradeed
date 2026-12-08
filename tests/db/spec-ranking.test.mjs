// Especificação algorítmica, parte 3 (migração 0034): nota de exibição, rodízio, estreias e motivo (seção 9).
import { test, before } from "node:test";
import assert from "node:assert/strict";
import { boot, as, expectError } from "./harness.mjs";
import { person, course } from "./fixtures.mjs";

let db;
before(async () => {
  db = await boot({ regrasDaSpec: true });
  await db.query("UPDATE ranking_params SET min_avaliacoes = 2");
});
const rpc = (u, fn, args = []) =>
  as(db, u.id, (d) =>
    d.query(`SELECT public.${fn}(${args.map((_, i) => `$${i + 1}`).join(",")}) AS r`, args),
  ).then((r) => r.rows[0].r);

const hoje = () => new Date().toISOString().slice(0, 10);
const diasAtras = (n) => new Date(Date.now() - n * 86400e3).toISOString();

async function tema(nome) {
  return (
    await db.query("INSERT INTO categories(name,slug) VALUES($1,$2) RETURNING id", [
      nome,
      nome.toLowerCase().replace(/\W+/g, "-") + Math.random().toString(36).slice(2, 6),
    ])
  ).rows[0].id;
}
async function modulo(categoria, idadeDias) {
  const prof = await person(db, "professor");
  const c = await course(db, { instructor: prof.id, modules: 1 });
  await db.query("UPDATE courses SET category_id=$2, approved_at=$3 WHERE id=$1", [
    c.id,
    categoria,
    diasAtras(idadeDias),
  ]);
  return { courseId: c.id, id: c.modules[0].id, lessons: c.modules[0].lessons };
}
async function alunos(n) {
  const out = [];
  for (let i = 0; i < n; i++) out.push(await person(db, "estudante"));
  return out;
}
const inicia = (u, m) =>
  db.query(
    "INSERT INTO lesson_views(user_id,profile_role,lesson_id,seconds_watched,viewed_on) VALUES($1,'estudante',$2,600,$3)",
    [u.id, m.lessons[0], hoje()],
  );
const conclui = (u, m, diasAtrasN = 1) =>
  db.query(
    "INSERT INTO certificates(user_id,course_id,module_id,kind,hours,issued_at) VALUES($1,$2,$3,'modulo',1,$4)",
    [u.id, m.courseId, m.id, diasAtras(diasAtrasN)],
  );
const avalia = (u, m, nota) =>
  db.query("INSERT INTO module_ratings(user_id,module_id,q1,q2,q3) VALUES($1,$2,$3,$3,$3)", [
    u.id,
    m.id,
    nota,
  ]);

test("parâmetros da seção 15 chegam com o valor do documento", async () => {
  const p = (await db.query("SELECT * FROM ranking_params")).rows[0];
  assert.deepEqual(
    [p.janela_sinais, p.dias_estreia, p.dias_revisita, p.dias_carencia_revisita, p.fracao_rodizio],
    [90, 30, 30, 90, 4],
  );
  assert.deepEqual(
    [Number(p.peso_avaliacao), Number(p.peso_conclusao), Number(p.peso_revisitacao)],
    [0.45, 0.35, 0.2],
  );
  await expectError(db.query("UPDATE ranking_params SET peso_avaliacao = 0.9"), /check/i);
});

test("avaliação: só quem concluiu, uma vez, notas de 1 a 5", async () => {
  const cat = await tema("Avaliação");
  const m = await modulo(cat, 200);
  const [u, v] = await alunos(2);
  await expectError(rpc(u, "submit_module_rating", [m.id, [5, 5, 5]]), /Conclua o módulo/);
  await conclui(u, m);
  await expectError(rpc(u, "submit_module_rating", [m.id, [5, 5]]), /três perguntas/);
  await expectError(rpc(u, "submit_module_rating", [m.id, [5, 6, 5]]), /1 a 5/);
  await rpc(u, "submit_module_rating", [m.id, [5, 4, 5]]);
  await expectError(rpc(u, "submit_module_rating", [m.id, [5, 5, 5]]), /já avaliou/);
  await expectError(rpc(v, "submit_module_rating", [m.id, [5, 5, 5]]), /Conclua/);
});

test("revisita: só vale 30 dias ou mais depois de concluir", async () => {
  const cat = await tema("Revisita");
  const m = await modulo(cat, 200);
  const [novo, antigo, sem] = await alunos(3);
  await conclui(novo, m, 10);
  await conclui(antigo, m, 40);
  assert.equal(await rpc(novo, "record_module_access", [m.id]), false);
  assert.equal(await rpc(antigo, "record_module_access", [m.id]), true);
  assert.equal(await rpc(antigo, "record_module_access", [m.id]), true, "idempotente");
  assert.equal(await rpc(sem, "record_module_access", [m.id]), false);
  assert.equal(
    (await db.query("SELECT count(*)::int n FROM module_revisits WHERE module_id=$1", [m.id]))
      .rows[0].n,
    1,
  );
});

test("9.1: Nota = 0,45·AV + 0,35·TX + 0,20·RV, por tema, com estados e desempate", async () => {
  const cat = await tema("Dados");
  const outra = await tema("Gestão");
  const A = await modulo(cat, 200); // classificado: AV 1, TX 1, RV 1/3
  const B = await modulo(cat, 200); // classificado: AV 0,5, TX 0,5, RV 0
  const C = await modulo(cat, 200); // 1 avaliação (< 2): rodízio
  const D = await modulo(cat, 5); // estreia
  const E = await modulo(outra, 200); // outro tema

  const [a1, a2, a3, b1, b2, b3, b4, c1] = await alunos(8);
  for (const u of [a1, a2, a3]) {
    await inicia(u, A);
    await avalia(u, A, 5);
  }
  await conclui(a1, A, 40);
  await conclui(a2, A, 3);
  await conclui(a3, A, 3);
  await db.query("INSERT INTO module_revisits(user_id,module_id) VALUES($1,$2)", [a1.id, A.id]);

  for (const u of [b1, b2, b3, b4]) await inicia(u, B);
  await conclui(b1, B, 3);
  await conclui(b2, B, 3);
  await avalia(b1, B, 3);
  await avalia(b2, B, 3);

  await avalia(c1, C, 5);
  for (const u of await alunos(2)) await avalia(u, E, 4); // E classificado no próprio tema
  await db.query("SELECT recompute_module_ranking($1::date)", [hoje()]);

  const r = {};
  for (const x of (await db.query("SELECT * FROM module_rankings WHERE day=$1::date", [hoje()]))
    .rows)
    r[x.module_id] = x;
  const nA = 0.45 * 1 + 0.35 * 1 + 0.2 * (1 / 3);
  const nB = 0.45 * 0.5 + 0.35 * 0.5 + 0.2 * 0;
  assert.ok(Math.abs(Number(r[A.id].score) - nA) < 1e-5, `A: ${r[A.id].score} vs ${nA}`);
  assert.ok(Math.abs(Number(r[B.id].score) - nB) < 1e-5, `B: ${r[B.id].score} vs ${nB}`);
  assert.equal(r[A.id].state, "classificado");
  assert.equal(r[B.id].state, "classificado");
  assert.equal(r[C.id].state, "rodizio");
  assert.equal(r[D.id].state, "estreia");
  assert.equal(r[A.id].rank, 1);
  assert.equal(r[B.id].rank, 2);
  assert.equal(r[E.id].rank, 1, "a posição é dentro do tema: Gestão tem o seu primeiro");
  assert.equal(r[E.id].theme, "Gestão");
  assert.equal(r[A.id].params.peso_avaliacao, 0.45, "ordenação gravada com os parâmetros");

  // carência: módulo novo (D) herda a média de revisitação dos maduros do tema, não zero
  assert.ok(
    Math.abs(Number(r[D.id].rv) - (1 / 3 + 0 + 0) / 3) < 1e-5,
    `média de RV dos maduros do tema: ${JSON.stringify([r[A.id].rv, r[B.id].rv, r[C.id].rv, r[D.id].rv])}`,
  );

  // recalcular no mesmo dia não duplica
  await db.query("SELECT recompute_module_ranking($1::date)", [hoje()]);
  assert.equal(
    (
      await db.query(
        "SELECT count(*)::int n FROM module_rankings WHERE day=$1::date AND theme='Dados'",
        [hoje()],
      )
    ).rows[0].n,
    4,
  );
});

test("9.2 e 9.3: estreias à parte, rodízio a cada 4 posições, motivo em todo card, exposição registrada", async () => {
  const cat = await tema("Listagem");
  await db.query("UPDATE ranking_params SET min_avaliacoes = 1, max_estreias = 2");
  const mods = [];
  for (let i = 0; i < 9; i++) mods.push(await modulo(cat, 200)); // classificados (1 avaliação)
  const lentos = [];
  for (let i = 0; i < 3; i++) lentos.push(await modulo(cat, 200)); // rodízio (sem avaliação)
  const novos = [];
  for (let i = 0; i < 3; i++) novos.push(await modulo(cat, 3)); // estreias
  const [u] = await alunos(1);
  for (const [i, m] of mods.entries()) {
    const aluno = (await alunos(1))[0];
    await avalia(aluno, m, 5 - (i % 5));
  }
  await db.query("SELECT recompute_module_ranking($1::date)", [hoje()]);

  const anon = await db.query("SELECT * FROM list_theme('Listagem', 30)");
  const est = anon.rows.filter((x) => x.section === "estreia");
  const lista = anon.rows.filter((x) => x.section === "lista");
  assert.equal(est.length, 2, "no máximo max_estreias");
  assert.ok(est.every((x) => x.state === "estreia"));
  assert.equal(lista.length, 12);
  // posições 4, 8 e 12 são de rodízio; as demais, de classificados
  for (const x of lista) {
    if (x.ordem % 4 === 0) assert.equal(x.state, "rodizio", `posição ${x.ordem}`);
    else assert.equal(x.state, "classificado", `posição ${x.ordem}`);
  }
  // classificados vêm na ordem da nota
  const notas = [];
  for (const x of lista.filter((y) => y.state === "classificado"))
    notas.push(
      Number(
        (
          await db.query("SELECT score FROM module_rankings WHERE module_id=$1 AND day=$2::date", [
            x.module_id,
            hoje(),
          ])
        ).rows[0].score,
      ),
    );
  assert.deepEqual(
    [...notas].sort((a, b) => b - a),
    notas,
    "ordem decrescente de nota",
  );
  // 9.3: nenhum card sem motivo
  assert.ok(anon.rows.every((x) => x.reason && x.reason.length > 3));
  assert.ok(est.every((x) => x.reason === "lançamento no tema Listagem"));
  assert.ok(
    lista
      .filter((x) => x.state === "rodizio")
      .every((x) => x.reason === "ainda com poucas avaliações"),
  );
  // exposição só das estreias sorteadas; quem apareceu menos tem prioridade na vez seguinte
  const exposto = (await db.query("SELECT module_id FROM module_exposures")).rows.map(
    (x) => x.module_id,
  );
  assert.equal(exposto.length, 2);
  const outra = await db.query(
    "SELECT module_id FROM list_theme('Listagem', 1) WHERE section='estreia'",
  );
  assert.ok(
    outra.rows.some((x) => !exposto.includes(x.module_id)),
    "prioridade a menor exposição",
  );
  void u;
});

test("sem tema informado a listagem recusa", async () => {
  await expectError(db.query("SELECT * FROM list_theme('  ', 5)"), /Informe o tema/);
});
