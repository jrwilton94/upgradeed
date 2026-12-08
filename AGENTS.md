<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- Keep profile FAQs in a shared typed content module so public profile pages and the FAQ page use identical answers.
- Use /para/profissional as the canonical professional URL and permanently redirect the former URL to preserve published links.
- Test profile switching must be authorized through a server-managed access table and authenticated database function, never through email checks or client storage.
- Institution reporting must return aggregate values from an authorized database function, never individual student rows to the browser.
- Institutional CSV exports use only the authorized aggregate report and do not claim to be official regulatory documents.
- Refresh user-scoped queries after authorized test-profile switches so every view reflects the selected profile.
- Use shared workspace presentation primitives for role-specific dashboards, while retaining role-specific data access and actions to preserve authorization boundaries.

- Course enrollments and certificates are scoped by profile role via RLS and an insert trigger, so test profiles sharing one login keep separate learning history.
- Organization permissions and scopes live in protected memberships; privileged mutations use authenticated database functions to enforce non-escalation and preserve audit history.
- Share presentation primitives only; persona-specific data access must be independently authorized by database policies, including direct URL access.
- Matching runs only in the database (`create_matches`); the browser reads suggestions from `matches` and never computes scores.
- Certificates are issued by `submit_assessment` after server-side approval, one per module and one per course, always with hours; the student declaration only proves eligibility for the Student profile and never gates certificates.
- Student lifecycle (grace period, warnings, move to General profile and back) lives in `run_student_lifecycle`; history is copied, never deleted. Migrations must stay additive: no DELETE, DROP TABLE or DROP COLUMN.
- Aggregate reports for institutions suppress groups below 5 people, including in CSV; individual rows never reach the browser.
- DB rule tests run with `cd tests/db && npm test` (PGlite, Supabase stubs); they are evidence for database rules, not for screens or mobile layout.

## Catálogo Skills Intelligence (migrações 0027–0031)

- O catálogo (`cat_*`) é dado de referência versionado, carregado por `scripts/seed-catalog.mjs` a partir de `supabase/seed/*.csv.gz`. Nenhuma tela escreve nele.
- Competência, curso e ocupação só entram no perfil por código do catálogo. Não existe campo de texto livre apontando para curso ou ocupação: `save_registration` recusa código que não exista, e o que não está no catálogo não tem perfil de competência — logo não tem trilha nem matching.
- Todo destino (curso ou ocupação) tem exatamente dez competências com peso 3, 2 ou 1, somando 21. O 21 é constante de propósito: é o denominador que torna comparável a aderência a um curso e a uma profissão. Qualquer perfil novo precisa fechar 21.
- A etiqueta de competência é declarada **no vídeo**, de uma a cinco, com exatamente uma principal. A do módulo ninguém escolhe: `derive_module_competencies` a deriva da fração de minutos de cada competência no módulo, com teto de `min(2 × nº de vídeos, 8)`. Repetição vira peso, não linha duplicada.
- Percentual, nível, aderência e propensão são calculados só no banco (`competency_percent`, `my_competency_board`, `my_destination_scores`, `open_track`). O navegador lê e exibe; um cálculo repetido no front seria uma segunda regra livre para divergir da primeira.
- Abaixo de três competências verificadas o banco devolve propensão nula e não sugere destino. Número alto sem lastro é pior que número nenhum.
- O dicionário de evidência (`cat_competency_terms`) e as equivalências CBO/ISCO/ESCO (`cat_occupation_equivalences`) são revogados de `anon` e `authenticated`: expor o dicionário entregaria o gabarito de como ser bem etiquetado.
- A sugestão de competência roda com a área do curso como prior (`suggest_competencies(_text, _catalog_area, _already)`). Sem a área ela acerta muito menos — é o que separa "CPC" contábil de "CPC" processual. Ela prefere não sugerir a sugerir errado: exige dois termos distintos, ou um termo com score ≥ 20.
- Cadastro de estudante é sempre **por campus** (`cat_ies_campus`), nunca por instituição: é a unidade em que a pessoa estuda e a única em que o relatório agregado responde algo. Campus e escola têm busca própria (`search_campus`, `search_schools`), fora da busca unificada, porque não têm perfil de competência.
- Módulo tem formato livre: qualquer número de vídeos, com a duração real de cada arquivo. `guard_course_publication` exige vídeo com duração, etiqueta em todo vídeo, uma principal por vídeo, jogo e prova. A carga do certificado sai da soma dos minutos, nunca de número declarado.
- A regra aditiva vale para histórico (matrícula, certificado, trecho assistido, ciclo de vida). Declaração de autoria é outra coisa: `save_course_content` remove a etiqueta que o próprio autor tirou do vídeo, porque trocar etiqueta errada pela certa é o uso normal da tela.

## Especificação algorítmica (migrações 0032–0034)

- Parâmetros da seção 15 vivem em tabelas (`cat_engine_settings`, `fund_params`, `ranking_params`) e são congelados no fechamento (`monthly_funds.params`) e na ordenação do dia (`module_rankings.params`). Nunca escreva valor de parâmetro no código.
- A duração do vídeo é `lessons.duration_seconds`, lida do arquivo; `duration_min` é derivado (arredondado para cima) e só existe para telas antigas.
- Minuto do fundo é puro. O acréscimo de 30% é só da carga do certificado (`module_workload_hours`).
- A prova final só abre com 80% do módulo assistido (`module_progress`); o player envia trechos por `record_watch_segment`, nunca segundos soltos.
- Fundo: V (minutos) + Pi (igual) + B (cotas) por criador, em `fund_statement`; `calculate_author_fund` apenas reparte por curso. O fechamento roda duas vezes, confere as invariantes e só então grava. Alerta retém o repasse até `release_author_payment`.
- Em Postgres, `LEAST(1, NULL)` devolve 1. Taxa com denominador nulo é 0, nunca 1.
- Derivação do módulo remove por código, não por relógio (`now()` é a hora da transação).
