import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { Brain, Compass, Sparkles, Target } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import {
  MetricStrip,
  WorkspaceEmpty,
  WorkspaceHeader,
  WorkspaceSection,
} from "@/components/dashboard-workspace";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { useProfile } from "@/hooks/use-profile";
import {
  useDestinos,
  usePlacarDestino,
  useQuadroCompetencias,
  useSugestaoDestinos,
} from "@/hooks/use-catalogo";
import {
  CORES_ESTADO,
  NIVEIS_QUADRO,
  percentualDireto,
  porcentagem,
  type LinhaQuadro,
  type NivelQuadro,
} from "@/lib/catalogo";

export const Route = createFileRoute("/_authenticated/competencias")({
  head: () => ({
    meta: [
      { title: "Minhas competências — Upgrade Educação" },
      {
        name: "description",
        content: "Seu quadro de competências, com nível, percentual e aderência ao destino.",
      },
      { property: "og:title", content: "Minhas competências — Upgrade Educação" },
      { property: "og:description", content: "O que você já prova saber." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: CompetenciasPage,
});

function CompetenciasPage() {
  const { data: profile } = useProfile();
  const quadro = useQuadroCompetencias();
  const destinos = useDestinos();
  const sugestoes = useSugestaoDestinos();
  const [filtro, setFiltro] = useState<NivelQuadro | "Todos">("Todos");

  const principal = destinos.data?.find((d) => d.is_primary) ?? destinos.data?.[0];
  const placar = usePlacarDestino(principal?.kind, principal?.code);

  if (!profile) return <p className="p-8">Carregando…</p>;

  const linhas = quadro.data ?? [];
  const verificadas = linhas.filter((l) => l.state === "Verificada");
  const emCurso = linhas.filter((l) => l.state === "Em curso");
  const visiveis = filtro === "Todos" ? linhas : linhas.filter((l) => l.level === filtro);

  return (
    <AppShell role={profile.role} userName={profile.full_name}>
      <div className="workspace-shell">
        <WorkspaceHeader
          icon={Brain}
          eyebrow="Competências / Seu quadro"
          title="O que você já prova saber."
          subtitle="Cada competência tem um percentual que soma o quanto você assistiu e o quanto acertou na prova. Minuto assistido conta como cobertura; nota conta como desempenho. Nenhum dos dois sozinho fecha 100%."
        />

        <MetricStrip
          items={[
            { label: "Verificadas", value: verificadas.length, icon: Sparkles },
            { label: "Em curso", value: emCurso.length, icon: Brain },
            {
              label: "Aderência ao destino",
              value: porcentagem(placar.data?.adherence),
              hint: principal ? `de ${principal.code}` : "escolha um destino",
              icon: Target,
            },
            {
              label: "Propensão",
              value: porcentagem(placar.data?.propensity),
              hint:
                placar.data && placar.data.propensity === null
                  ? "a partir de 3 verificadas"
                  : "do que você tem, quanto serve",
              icon: Compass,
            },
          ]}
        />

        <WorkspaceSection
          title="Quadro de competências"
          count={linhas.length}
          action={
            <div className="flex flex-wrap gap-1.5">
              {(["Todos", ...NIVEIS_QUADRO] as const).map((n) => (
                <Button
                  key={n}
                  size="sm"
                  variant={filtro === n ? "default" : "outline"}
                  onClick={() => setFiltro(n)}
                >
                  {n}
                </Button>
              ))}
            </div>
          }
        >
          {!linhas.length ? (
            <WorkspaceEmpty
              icon={Sparkles}
              title="Nenhuma competência registrada ainda"
              text="Conclua um vídeo para a primeira competência entrar no quadro. O crédito é do vídeo concluído, não do módulo aberto."
            />
          ) : !visiveis.length ? (
            <p className="text-sm text-muted-foreground">Nenhuma competência neste nível ainda.</p>
          ) : (
            <ul className="space-y-4">
              {visiveis.map((l) => (
                <LinhaCompetencia key={`${l.competency_code}-${l.level}`} linha={l} />
              ))}
            </ul>
          )}
        </WorkspaceSection>

        <WorkspaceSection
          title="Destinos sugeridos"
          count={sugestoes.data?.length ?? 0}
          action={
            <Button variant="outline" size="sm" asChild>
              <Link to="/cadastro">Trocar meu destino</Link>
            </Button>
          }
        >
          {!sugestoes.data?.length ? (
            <p className="text-sm text-muted-foreground">
              A partir de três competências verificadas o sistema passa a sugerir cursos e
              ocupações. Com menos que isso qualquer sugestão sairia alta por falta de base, e um
              número sem lastro é pior do que número nenhum.
            </p>
          ) : (
            <ul className="space-y-3">
              {sugestoes.data.map((s) => (
                <li
                  key={`${s.kind}-${s.code}`}
                  className="workspace-row flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-foreground">{s.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {s.kind === "curso" ? "Curso" : "Ocupação"} · aderência{" "}
                      {porcentagem(s.adherence)} · propensão {porcentagem(s.propensity)}
                    </p>
                  </div>
                  <Button size="sm" variant="outline" asChild>
                    <Link to="/trilha" search={{ kind: s.kind, code: s.code }}>
                      Ver trilha
                    </Link>
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </WorkspaceSection>
      </div>
    </AppShell>
  );
}

function LinhaCompetencia({ linha }: { linha: LinhaQuadro }) {
  return (
    <li>
      <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
        <span className="flex min-w-0 items-center gap-2">
          <span className="truncate font-medium text-foreground">{linha.name}</span>
          <Badge variant="secondary" className="shrink-0 text-[11px]">
            {linha.kind}
          </Badge>
        </span>
        <span className="flex shrink-0 items-center gap-2 text-xs text-muted-foreground">
          <span className={`rounded-full px-2 py-0.5 ${CORES_ESTADO[linha.state]}`}>
            {linha.state}
          </span>
          {linha.level} · {percentualDireto(linha.percent)}
        </span>
      </div>
      <Progress
        value={Math.min(100, Number(linha.percent))}
        className="mt-2 h-1.5"
        aria-label={`${linha.name}: ${percentualDireto(linha.percent)}`}
      />
      {linha.pending_test && (
        <p className="mt-1 text-xs text-muted-foreground">
          Falta a prova. Assistir tudo leva ao teto da cobertura; o restante do percentual vem da
          nota.
        </p>
      )}
    </li>
  );
}
