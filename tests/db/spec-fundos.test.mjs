// Especificação algorítmica, parte 2 (migração 0033): apuração financeira da seção 10.
// Todos os números abaixo foram calculados à mão a partir das fórmulas do documento.
import { test } from "node:test";
import assert from "node:assert/strict";
import { boot, as, expectError } from "./harness.mjs";
import { person, institution, course } from "./fixtures.mjs";

const iso = (d) => d.toISOString().slice(0, 10);
const mesAnterior = () => {
  const d = new Date();
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - 1, 1));
};
const dia = (m, n) => iso(new Date(m.getTime() + (n - 1) * 86400e3));
const deslocaMes = (m, n) => new Date(Date.UTC(m.getUTCFullYear(), m.getUTCMonth() + n, 1));

const rpcAs = (db, u, fn, args = []) =>
  as(db, u.id, (d) =>
    d.query(`SELECT public.${fn}(${args.map((_, i) => `$${i + 1}`).join(",")}) AS r`, args),
  ).then((r) => r.rows[0].r);

/** Curso de professor com 4 vídeos de `minutos` no total, aprovado em `aprovado`. */
async function cursoCom(db, prof, minutos, aprovado, opts = {}) {
  const c = await course(db, { instructor: prof?.id ?? null, modules: 1, ...opts });
  await db.query("UPDATE lessons SET duration_seconds = $2 WHERE course_id = $1", [
    c.id,
    (minutos * 60) / 4,
  ]);
  await db.query("UPDATE courses SET approved_at = $2 WHERE id = $1", [c.id, aprovado]);
  return c;
}
async function assiste(db, aluno, c, dia_) {
  for (const l of c.modules[0].lessons)
    await db.query(
      `INSERT INTO lesson_views(user_id,profile_role,lesson_id,seconds_watched,viewed_on)
       SELECT $1,'estudante',id,coalesce(duration_seconds,duration_min*60),$3 FROM lessons WHERE id=$2`,
      [aluno.id, l, dia_],
    );
}
async function aluno(db) {
  const u = await person(db, "estudante");
  await db.query("UPDATE auth.users SET created_at = now() - interval '400 days' WHERE id=$1", [
    u.id,
  ]);
  return u;
}
const pagamento = (
  db,
  cents,
  { paga, status = "pago", kind = "consumo", meses = 1, estorno = null },
) =>
  db.query(
    "INSERT INTO payments(amount_cents,status,paid_at,kind,appropriation_months,refunded_at) VALUES($1,$2,$3,$4,$5,$6)",
    [cents, status, paga, kind, meses, estorno],
  );

test("receita: consumo do mês + plano anual 1/12 − estornos do mês anterior; serviços ficam fora", async () => {
  const db = await boot({ regrasDaSpec: true });
  const prev = mesAnterior();
  await pagamento(db, 1000000, { paga: dia(prev, 10) });
  await pagamento(db, 120000, { paga: dia(prev, 11), meses: 12 }); // 10.000 neste mês
  await pagamento(db, 240000, { paga: dia(deslocaMes(prev, -3), 5), meses: 12 }); // 20.000 neste mês
  await pagamento(db, 240000, { paga: dia(deslocaMes(prev, -13), 5), meses: 12 }); // já terminou: 0
  await pagamento(db, 500000, { paga: dia(prev, 12), kind: "servico" }); // matching/relatórios: fora
  await pagamento(db, 50000, {
    paga: dia(deslocaMes(prev, -1), 8),
    status: "estornado",
    estorno: dia(deslocaMes(prev, -1), 20), // estorno no período anterior ao fechado
  });
  const r = (
    await db.query(
      "SELECT received_cents::int r, refunds_cents::int e, revenue_cents::int v FROM fund_revenue_parts($1::date)",
      [dia(prev, 1)],
    )
  ).rows[0];
  assert.equal(r.r, 1030000);
  assert.equal(r.e, 50000);
  assert.equal(r.v, 980000);
});

test("10.2 a 10.4: V por minutos, parcela igual só para elegíveis, bônus por cotas; soma exata", async () => {
  const db = await boot({ regrasDaSpec: true });
  const prev = mesAnterior();
  const ap = dia(prev, 3);
  const [p1, p2, p3] = [
    await person(db, "professor"),
    await person(db, "professor"),
    await person(db, "professor"),
  ];
  // produção aprovada: 40, 180 e 480 min → 0,67 / 3,00 / 4,25 cotas
  const c1 = await cursoCom(db, p1, 40, ap);
  const c2 = await cursoCom(db, p2, 180, ap);
  const c3 = await cursoCom(db, p3, 480, ap);
  const [s1, s2] = [await aluno(db), await aluno(db)];
  await assiste(db, s1, c1, dia(prev, 9));
  await assiste(db, s1, c2, dia(prev, 9));
  await assiste(db, s1, c3, dia(prev, 9));
  await assiste(db, s2, c2, dia(prev, 9));
  await assiste(db, s2, c3, dia(prev, 9));
  await pagamento(db, 1000000, { paga: dia(prev, 10) });

  const st = (
    await db.query(
      `SELECT owner_id, minutes::float m, students, quotas::float q, share::float s,
              performance_cents::int v, equal_cents::int pi, bonus_cents::int b, gross_cents::int g, alerts
         FROM fund_statement($1::date)`,
      [dia(prev, 1)],
    )
  ).rows;
  const por = (p) => st.find((x) => x.owner_id === p.id);
  const [a, b, c] = [por(p1), por(p2), por(p3)];

  // M: 40, 360 (2 alunos × 180) e 960 (2 × 480)
  assert.deepEqual([a.m, b.m, c.m], [40, 360, 960]);
  assert.deepEqual([a.students, b.students, c.students], [1, 2, 2]);
  assert.ok(Math.abs(a.s + b.s + c.s - 1) < 1e-12, "soma dos scores = 1");
  // cotas do documento: 40 min = 0,67; 180 = 3,00; 480 = 4,25
  assert.ok(
    Math.abs(a.q - 2 / 3) < 1e-9 && Math.abs(b.q - 3) < 1e-9 && Math.abs(c.q - 4.25) < 1e-9,
  );

  // fundos: 17% / 4% / 4% de R$ 10.000,00
  const soma = (k) => st.reduce((n, x) => n + x[k], 0);
  assert.equal(soma("v"), 170000);
  assert.equal(soma("pi"), 40000);
  assert.equal(soma("b"), 40000);
  assert.equal(soma("g"), 250000);

  // parcela igual: só quem tem ≥ 300 min no mês (P2 e P3), 20.000 para cada
  assert.equal(a.pi, 0);
  assert.equal(b.pi, 20000);
  assert.equal(c.pi, 20000);
  // V proporcional: 170000 × 360/1360 = 45000 (exato)
  assert.equal(b.v, 45000);
  // bônus proporcional às cotas
  const totalCotas = 2 / 3 + 3 + 4.25;
  assert.ok(Math.abs(b.b - (40000 * 3) / totalCotas) <= 1);

  // 10.3: concentração acima de 15% do fundo
  assert.deepEqual(a.alerts, []);
  assert.deepEqual(b.alerts, ["concentracao"]);
  assert.deepEqual(c.alerts, ["concentracao"]);
});

test("IES: o fundo é de 10% da receita, repartido 17:4:4", async () => {
  const db = await boot({ regrasDaSpec: true });
  const prev = mesAnterior();
  const ies = await institution(db, "IES Fundo");
  const c = await cursoCom(db, null, 60, dia(prev, 3), { institutionId: ies.id });
  await assiste(db, await aluno(db), c, dia(prev, 9));
  await pagamento(db, 1000000, { paga: dia(prev, 10) });
  const pool = (
    await db.query(
      "SELECT performance_cents::int v, equal_cents::int pi, bonus_cents::int b FROM fund_pools($1::date) WHERE fund_type='ies'",
      [dia(prev, 1)],
    )
  ).rows[0];
  assert.equal(pool.v + pool.pi + pool.b, 100000, "10% de R$ 10.000,00");
  assert.equal(pool.v, 68000);
  assert.equal(pool.pi, 16000);
  assert.equal(pool.b, 16000);
});

test("fechamento: duas rodadas, extrato, retenção por compensação, valor mínimo, retenção por alerta e liberação", async () => {
  const db = await boot({ regrasDaSpec: true });
  const prev = mesAnterior();
  const ap = dia(prev, 3);
  const admin = await person(db, "geral");
  await db.query("INSERT INTO user_roles(user_id,role) VALUES($1,'admin')", [admin.id]);
  const [p1, p2, p3] = [
    await person(db, "professor"),
    await person(db, "professor"),
    await person(db, "professor"),
  ];
  const c1 = await cursoCom(db, p1, 40, ap);
  const c2 = await cursoCom(db, p2, 180, ap);
  const c3 = await cursoCom(db, p3, 480, ap);
  const [s1, s2] = [await aluno(db), await aluno(db)];
  for (const c of [c1, c2, c3]) await assiste(db, s1, c, dia(prev, 9));
  for (const c of [c2, c3]) await assiste(db, s2, c, dia(prev, 9));
  await pagamento(db, 1000000, { paga: dia(prev, 10) });

  const antes = (
    await db.query("SELECT owner_id, gross_cents::int g FROM fund_statement($1::date)", [
      dia(prev, 1),
    ])
  ).rows;
  const g1 = antes.find((x) => x.owner_id === p1.id).g;

  // P1 recebeu a mais antes (−R$ 10.000,00) e há valor mínimo de pagamento de R$ 50,00
  await db.query(
    "INSERT INTO author_balances(owner_id,fund_type,balance_cents) VALUES($1,'professor',-1000000)",
    [p1.id],
  );
  await db.query("UPDATE fund_params SET valor_minimo_pagamento_cents = 5000");

  // só administrador fecha
  await expectError(rpcAs(db, p1, "close_month", [dia(prev, 1)]), /administrativo/);
  await rpcAs(db, admin, "close_month", [dia(prev, 1)]);
  await expectError(rpcAs(db, admin, "close_month", [dia(prev, 1)]), /já fechado/);

  const mf = (
    await db.query(
      "SELECT total_revenue_cents::int r, params, integrity_check i FROM monthly_funds",
    )
  ).rows[0];
  assert.equal(mf.r, 1000000);
  assert.equal(mf.params.pct_desempenho, 0.17, "parâmetros congelados no fechamento");
  assert.equal(mf.i, false);

  const sc = (await db.query("SELECT * FROM author_scores WHERE month=$1", [dia(prev, 1)])).rows;
  const r1 = sc.find((x) => x.owner_id === p1.id);
  const r2 = sc.find((x) => x.owner_id === p2.id);

  // retenção: no máximo 50% do bruto; o resto do saldo negativo segue pendente
  const ret = Math.floor(g1 * 0.5);
  assert.equal(Number(r1.gross_cents), g1);
  assert.equal(Number(r1.compensation_cents), -ret);
  // sobra de R$ 41,xx < mínimo de R$ 50,00: acumula e não é pago
  assert.equal(r1.payment_status, "acumulado");
  assert.equal(Number(r1.amount_cents), 0);
  const saldo = (
    await db.query("SELECT balance_cents::int b FROM author_balances WHERE owner_id=$1", [p1.id])
  ).rows[0].b;
  assert.equal(saldo, -1000000 + ret + (g1 - ret), "o acumulado volta como saldo a receber");

  // P2 e P3 têm alerta de concentração: retido até decisão manual
  assert.deepEqual(r2.alerts, ["concentracao"]);
  assert.equal(r2.verification_status, "em_verificacao");
  await expectError(rpcAs(db, admin, "mark_author_payment", [r2.id, "PIX 123"]), /retido/);
  await expectError(rpcAs(db, admin, "release_author_payment", [r2.id, ""]), /não autorizada/);
  await rpcAs(db, admin, "release_author_payment", [r2.id, "Verificado: audiência real"]);
  await rpcAs(db, admin, "mark_author_payment", [r2.id, "PIX 123"]);
  assert.equal(
    (await db.query("SELECT payment_status s FROM author_scores WHERE id=$1", [r2.id])).rows[0].s,
    "pago",
  );
  // mínimo acumulado não é pago à mão
  await expectError(
    rpcAs(db, admin, "mark_author_payment", [r1.id, "PIX 999"]),
    /abaixo do mínimo/,
  );
});

test("alertas de crescimento atípico (4×) e de contas recentes; crescimento global abre verificação de integridade", async () => {
  const db = await boot({ regrasDaSpec: true });
  const prev = mesAnterior();
  const admin = await person(db, "geral");
  await db.query("INSERT INTO user_roles(user_id,role) VALUES($1,'admin')", [admin.id]);
  const [p1, p2] = [await person(db, "professor"), await person(db, "professor")];
  const c1 = await cursoCom(db, p1, 60, dia(prev, 3));
  const c2 = await cursoCom(db, p2, 60, dia(prev, 3));
  // p1: alunos antigos, 60 min; p2: só contas criadas há dias
  const velho = await aluno(db);
  const novo = await person(db, "estudante");
  await db.query("UPDATE auth.users SET created_at = $2 WHERE id=$1", [novo.id, dia(prev, 8)]);
  await assiste(db, velho, c1, dia(prev, 9));
  await assiste(db, novo, c2, dia(prev, 9));
  await pagamento(db, 1000000, { paga: dia(prev, 10) });

  // histórico: p1 vinha com 10 min/mês nos três períodos anteriores → 60 > 4 × 10
  for (let i = 1; i <= 3; i++) {
    const m = dia(deslocaMes(prev, -i), 1);
    await db.query(
      "INSERT INTO monthly_funds(month,total_revenue_cents,teacher_fund_cents,ies_fund_cents,weights,details) VALUES($1,0,0,0,'{}',$2)",
      [m, JSON.stringify({ total_minutes: 15 })],
    );
    await db.query(
      "INSERT INTO author_scores(month,owner_id,fund_type,audience,production,completion,final_score,amount_cents,minutes) VALUES($1,$2,'professor',0,0,0,0,0,10)",
      [m, p1.id],
    );
  }
  const st = (
    await db.query("SELECT owner_id, alerts FROM fund_statement($1::date)", [dia(prev, 1)])
  ).rows;
  const a1 = st.find((x) => x.owner_id === p1.id).alerts;
  const a2 = st.find((x) => x.owner_id === p2.id).alerts;
  assert.ok(a1.includes("crescimento_atipico"));
  assert.ok(!a1.includes("contas_recentes"));
  assert.ok(a2.includes("contas_recentes"));

  // total 120 min > 3 × média (15) = 45 → verificação de integridade antes de publicar
  await rpcAs(db, admin, "close_month", [dia(prev, 1)]);
  assert.equal(
    (await db.query("SELECT integrity_check i FROM monthly_funds WHERE month=$1", [dia(prev, 1)]))
      .rows[0].i,
    true,
  );
  const retidos = (
    await db.query(
      "SELECT count(*)::int n FROM author_scores WHERE month=$1 AND verification_status='em_verificacao'",
      [dia(prev, 1)],
    )
  ).rows[0].n;
  assert.equal(retidos, 2, "todos os extratos ficam retidos");
});

test("sem minutos no período, o fundo de desempenho acumula para o seguinte", async () => {
  const db = await boot({ regrasDaSpec: true });
  const prev = mesAnterior();
  const admin = await person(db, "geral");
  await db.query("INSERT INTO user_roles(user_id,role) VALUES($1,'admin')", [admin.id]);
  await pagamento(db, 1000000, { paga: dia(prev, 10) });
  await rpcAs(db, admin, "close_month", [dia(prev, 1)]);
  const co = (
    await db.query(
      "SELECT performance_cents::int v, equal_cents::int pi, bonus_cents::int b FROM fund_carryover WHERE fund_type='professor'",
    )
  ).rows[0];
  assert.deepEqual([co.v, co.pi, co.b], [170000, 40000, 40000]);
  // o mês seguinte começa com a sobra somada ao fundo novo
  const hoje = new Date();
  const atual = iso(new Date(Date.UTC(hoje.getUTCFullYear(), hoje.getUTCMonth(), 1)));
  const pool = (
    await db.query(
      "SELECT carry_performance_cents::int c, performance_cents::int v FROM fund_pools($1::date) WHERE fund_type='professor'",
      [atual],
    )
  ).rows[0];
  assert.equal(pool.c, 170000);
  assert.equal(pool.v, 170000, "receita do mês atual é zero: só a sobra");
});

test("14: parâmetros não deixam a soma dos fundos passar de 25% (10% nas IES)", async () => {
  const db = await boot({ regrasDaSpec: true });
  await expectError(db.query("UPDATE fund_params SET pct_desempenho = 0.30"), /check/i);
  await expectError(db.query("UPDATE fund_params SET pct_fundo_ies = 0.15"), /check/i);
});
