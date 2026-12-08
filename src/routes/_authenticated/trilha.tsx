import { createFileRoute, Link } from "@tanstack/react-router";
import { Route as RouteIcon, Target } from "lucide-react";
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
import { useDestinos, usePlacarDestino, useTrilha } from "@/hooks/use-catalogo";
import {
  CORES_ESTADO,
  CORES_PESO,
  percentualDireto,
  porcentagem,
  type TipoCatalogo,
} from "@/lib/catalogo";

export const Route = createFileRoute("/_authenticated/trilha")({
  validateSearch: (search: Record<string, unknown>) => ({
    kind: search.kind === "ocupacao" ? ("ocupacao" as const) : ("curso" as const),
    code: typeof search.code === "string" ? search.code : "",
  }),
  head: () => ({
    meta: [
      { title: "Minha trilha — Upgrade Educação" },
      {
        name: "description",
        content: "As competências do seu destino, por peso, com os módulos que as desenvolvem.",
      },
      { property: "og:title", content: "Minha trilha — Upgrade Educação" },
      { property: "og:description", content: "O que estudar primeiro, e por quê." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: TrilhaPage,
});

function TrilhaPage() {
  const { kind, code } = Route.useSearch();
  const { data: profile } = useProfile();
  const destinos = useDestinos();

  // Sem destino na URL, abre o principal do cadastro.
  const principal = destinos.data?.find((d) => d.is_primary) ?? destinos.data?.[0];
  const destinoKind: TipoCatalogo | undefined = code ? kind : principal?.kind;
  const destinoCode = code || principal?.code;

  const trilha = useTrilha(destinoKind, destinoCode);
  const placar = usePlacarDestino(destinoKind, destinoCode);

  if (!profile) return <p className="p-8">Carregando…</p>;

  const linhas = trilha.data ?? [];
  const verificadas = linhas.filter((l) => l.state === "Verificada").length;
  const centrais = linhas.filter((l) => l.weight === 3);

  return (
    <AppShell role={profile.role} userName={profile.full_name}>
      <div className="workspace-shell">
        <WorkspaceHeader
          icon={RouteIcon}
          eyebrow={`Trilha / ${destinoKind === "ocupacao" ? "Ocupação" : "Curso"} ${destinoCode ?? ""}`}
          title="O caminho até o seu destino."
          subtitle="Dez competências, com peso 3 para as centrais, 2 para as importantes e 1 para as complementares. A soma dos pesos é sempre 21 — é o que permite comparar sua aderência a um curso com a sua aderência a uma profissão."
        />

        {!destinoCode ? (
          <WorkspaceEmpty
            icon={Target}
            title="Você ainda não escolheu um destino"
            text="Escolha um curso ou uma ocupação no cadastro: é ele que define contra quais competências sua aderência é medida."
            to="/cadastro"
            label="Escolher destino"
          />
        ) : (
          <>
            <MetricStrip
              items={[
                {
                  label: "Aderência",
                  value: porcentagem(placar.data?.adherence),
                  hint: "pesos obtidos sobre 21",
                  icon: Target,
                },
                {
                  label: "Competências verificadas",
                  value: `${verificadas} de ${linhas.length}`,
                  icon: RouteIcon,
                },
                {
                  label: "Centrais cobertas",
                  value: `${centrais.filter((c) => c.state === "Verificada").length} de ${centrais.length}`,
                  hint: "peso 3 vale o triplo",
                  icon: Target,
                },
              ]}
            />

            <WorkspaceSection title="Competências do destino" count={linhas.length}>
              {!linhas.length ? (
                <p className="text-sm text-muted-foreground">
                  Este destino ainda não tem perfil de competência publicado.
                </p>
              ) : (
                <ul className="space-y-5">
                  {linhas.map((l) => (
                    <li key={l.competency_code} className="workspace-row">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <span className="flex min-w-0 items-center gap-2">
                          <span
                            className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${CORES_PESO[l.weight]}`}
                          >
                            {l.weight_label}
                          </span>
                          <span className="truncate text-sm font-semibold text-foreground">
                            {l.name}
                          </span>
                        </span>
                        <span className="flex shrink-0 items-center gap-2 text-xs text-muted-foreground">
                          <span className={`rounded-full px-2 py-0.5 ${CORES_ESTADO[l.state]}`}>
                            {l.state}
                          </span>
                          {percentualDireto(l.percent)}
                        </span>
                      </div>
                      <Progress
                        value={Math.min(100, Number(l.percent))}
                        className="mt-2 h-1.5"
                        aria-label={`${l.name}: ${percentualDireto(l.percent)}`}
                      />
                      <div className="mt-3 flex flex-wrap gap-2">
                        {l.modules.length ? (
                          l.modules.slice(0, 4).map((m) => (
                            <Button key={m.module_id} size="sm" variant="outline" asChild>
                              <Link to="/meus-cursos">{m.title}</Link>
                            </Button>
                          ))
                        ) : (
                          <Badge variant="secondary">
                            Sem conteúdo publicado para esta competência ainda
                          </Badge>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </WorkspaceSection>
          </>
        )}
      </div>
    </AppShell>
  );
}
