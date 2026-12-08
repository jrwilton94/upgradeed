# Conferência com a Especificação Algorítmica (migrações 0032–0034)

Cada ponto levantado na conferência, o que foi feito e como está provado. Os testes rodam em PGlite
(`tests/db`): provam as regras do banco, não o Supabase real nem as telas.

| # | Ponto | Situação | Onde | Teste |
|---|-------|----------|------|-------|
| 1 | Fundos (seção 10) | Implementado: 17% desempenho por minutos, 4% parcela igual, 4% bônus por cotas, alertas, retenção, compensação, valor mínimo, sobra acumulada, duas rodadas e invariantes no fechamento | 0033 | `spec-fundos.test.mjs` |
| 2 | Certificado ×1,30 (2.3) | Implementado: carga = soma real dos vídeos × `certificate_uplift`; o fundo segue com minuto puro | 0032 | `spec-nucleo.test.mjs` |
| 3 | Prova a 80% (2.2) | Implementado no banco (`submit_assessment`) e na tela (`module_exam_status`) | 0032 | `spec-nucleo.test.mjs` |
| 4 | Ranking (seção 9) | Implementado: nota 0,45/0,35/0,20, estreia, rodízio 1 em 4, motivo, exposição, recálculo diário | 0034 | `spec-ranking.test.mjs` |
| 5 | Refação de testes (seção 7) | Implementado para comportamental, raciocínio e vocacional (180 dias, vale a melhor nota) | 0032 | `spec-nucleo.test.mjs` |
| 6 | Duração em segundos | Implementado: `lessons.duration_seconds`; o estúdio lê a duração do arquivo | 0032 | `spec-nucleo.test.mjs` |
| 7 | Derivação sem resíduo | Corrigido: remoção por código, não por relógio. Bug reproduzido no banco 0031 antes da correção | 0032 | `spec-nucleo.test.mjs` |

## Achados novos nesta rodada

- O player da aula chamava `record_lesson_view` com segundos soltos e nunca `record_watch_segment`: segmentos,
  progresso do módulo e competência por vídeo concluído não eram alimentados pela tela. O player agora envia trechos.
- `LEAST(1, NULL)` devolve 1 no Postgres: sem concluintes ou sem iniciantes a taxa viraria 100%. Corrigido no ranking.

## Decisões minhas, que o documento não fixa (revisar)

- **Fundo das IES:** 10% no total, repartido 17:4:4 entre desempenho, parcela igual e bônus (6,8% / 1,6% / 1,6%).
- **`VALOR_MINIMO_PAGAMENTO`:** sem valor no documento; padrão 0 (nada acumula). Ajustável em `fund_params`.
- **Aprovação pela curadoria:** não existia data. `courses.approved_at` é gravada na transição para `publicado`
  (e preenchida com `created_at` nos cursos já publicados). A produção `P` usa o curso, não o módulo.
- **Tema do ranking:** categoria do curso; sem categoria, a área do catálogo; por fim "Geral".
- **Contas recentes:** conta criada menos de `dias_conta_nova` dias antes da visualização (usa `auth.users.created_at`).

## Ainda fora (não implementado)

- Calendário do fechamento (publicação no dia 5, janela de contestação, pagamento no dia 10, resposta no dia 20):
  o banco calcula, retém e compensa, mas não controla esses prazos.
- Teste técnico avulso por competência (só existe a refação dos três testes de perfil).
- Aprovação por módulo (`modulo_aprovado`, por versão): hoje é por curso.
- `record_lesson_view` continua chamável pelo navegador com segundos soltos (limitado a uma duração por aluno por dia no fundo).
- Agendamento diário do ranking depende de `pg_cron`; sem ele, chame `recompute_module_ranking(current_date)` por um agendador externo.
