import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { ArrowLeft, ArrowRight, GraduationCap, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/app-shell";
import { WorkspaceHeader, WorkspaceSection } from "@/components/dashboard-workspace";
import { BuscaCatalogo } from "@/components/busca-catalogo";
import { BuscaLocal } from "@/components/busca-local";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useProfile } from "@/hooks/use-profile";
import { useSalvarCadastro } from "@/hooks/use-catalogo";

export const Route = createFileRoute("/_authenticated/cadastro")({
  head: () => ({
    meta: [
      { title: "Seu cadastro — Upgrade Educação" },
      {
        name: "description",
        content: "Ligue seu perfil ao catálogo: campus, curso e ocupação.",
      },
      { property: "og:title", content: "Seu cadastro — Upgrade Educação" },
      { property: "og:description", content: "Onde você estuda e aonde quer chegar." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: CadastroPage,
});

type Escolha = { code: string; name: string } | null;

const NIVEIS = [
  ["medio", "Ensino médio"],
  ["tecnico", "Técnico"],
  ["graduacao", "Graduação"],
  ["pos", "Pós-graduação"],
] as const;

function CadastroPage() {
  const navigate = useNavigate();
  const { data: profile } = useProfile();
  const salvar = useSalvarCadastro();
  const [etapa, setEtapa] = useState(1);
  const [nivel, setNivel] = useState<string>("graduacao");
  const [campus, setCampus] = useState<Escolha>(null);
  const [escola, setEscola] = useState<Escolha>(null);
  const [curso, setCurso] = useState<Escolha>(null);
  const [ocupacao, setOcupacao] = useState<Escolha>(null);
  const [alvo, setAlvo] = useState<Escolha>(null);
  const [cargo, setCargo] = useState("");

  if (!profile) return <p className="p-8">Carregando…</p>;

  const role = profile.role ?? "geral";
  const estuda = role === "estudante";
  const naEscola = estuda && (nivel === "medio" || nivel === "tecnico");
  const trabalha = role === "geral" || role === "colaborador";

  // O estudante declara onde estuda; quem trabalha declara a ocupação. Só um
  // dos dois é obrigatório, e um estudante que também trabalha preenche os dois.
  const faltaVinculo = estuda && !(naEscola ? escola : campus);
  const faltaDestino = estuda ? !curso : !(ocupacao || alvo);

  async function concluir() {
    try {
      await salvar.mutateAsync({
        role,
        education_level: nivel,
        campus_code: campus?.code ?? null,
        school_inep_code: escola?.code ?? null,
        course_code: curso?.code ?? null,
        occupation_code: ocupacao?.code ?? null,
        target_occupation_code: alvo?.code ?? null,
        current_position: cargo || null,
        step: "concluido",
      });
      toast.success("Cadastro ligado ao catálogo. Sua trilha já tem destino.");
      navigate({ to: "/competencias" });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível salvar o cadastro.");
    }
  }

  return (
    <AppShell role={profile.role} userName={profile.full_name}>
      <div className="workspace-shell">
        <WorkspaceHeader
          icon={GraduationCap}
          eyebrow={`Cadastro / Etapa ${etapa} de 2`}
          title={etapa === 1 ? "Onde você está hoje." : "Aonde você quer chegar."}
          subtitle={
            etapa === 1
              ? "Tudo o que você escolher aqui vem do catálogo oficial — e-MEC, Censo Escolar, CINE e CNCT. É o que permite medir sua competência contra o mesmo padrão que o curso e a vaga usam."
              : "O destino define sua trilha: as dez competências do curso ou da ocupação, com peso 3, 2 ou 1. É contra elas que sua aderência é calculada."
          }
        />

        {etapa === 1 && (
          <WorkspaceSection title="Seu vínculo">
            <div className="max-w-2xl space-y-5">
              <div className="space-y-1.5">
                <Label htmlFor="nivel">Nível de ensino</Label>
                <select
                  id="nivel"
                  className="h-11 w-full rounded-md border border-input bg-background px-3"
                  value={nivel}
                  onChange={(e) => {
                    setNivel(e.target.value);
                    setCampus(null);
                    setEscola(null);
                    setCurso(null);
                  }}
                >
                  {NIVEIS.map(([v, l]) => (
                    <option key={v} value={v}>
                      {l}
                    </option>
                  ))}
                </select>
              </div>

              {estuda &&
                (naEscola ? (
                  <BuscaLocal
                    tipo="escola"
                    label="Sua escola"
                    valor={escola}
                    onChange={setEscola}
                    ajuda="Base do Censo Escolar do INEP, com as escolas de ensino médio, profissional e EJA."
                  />
                ) : (
                  <BuscaLocal
                    tipo="campus"
                    label="Seu campus"
                    valor={campus}
                    onChange={setCampus}
                    ajuda="O cadastro é sempre por campus: é onde você estuda, e é a unidade que a instituição consegue acompanhar no relatório agregado."
                  />
                ))}

              {trabalha && (
                <>
                  <BuscaCatalogo
                    label="Sua ocupação atual"
                    tipo="ocupacao"
                    valor={ocupacao}
                    onChange={setOcupacao}
                    placeholder="Ex.: enfermeiro, analista de dados, soldador"
                    ajuda="Busque pelo nome que você usa. O catálogo entende sinônimos e liga à CBO, à ISCO e à ESCO por trás."
                  />
                  <div className="space-y-1.5">
                    <Label htmlFor="cargo">Cargo na empresa (opcional)</Label>
                    <Input
                      id="cargo"
                      value={cargo}
                      maxLength={160}
                      placeholder="Como está escrito no seu crachá"
                      onChange={(e) => setCargo(e.target.value)}
                    />
                  </div>
                </>
              )}
            </div>
          </WorkspaceSection>
        )}

        {etapa === 2 && (
          <WorkspaceSection title="Seu destino">
            <div className="max-w-2xl space-y-5">
              {estuda && (
                <BuscaCatalogo
                  label="Seu curso"
                  tipo="curso"
                  valor={curso}
                  onChange={setCurso}
                  placeholder="Ex.: ciência da computação, técnico em enfermagem"
                  ajuda="Graduações e pós do CINE Brasil e cursos técnicos do CNCT. O curso traz dez competências com peso — é a sua trilha."
                />
              )}
              <BuscaCatalogo
                label={
                  estuda ? "Ocupação que você pretende (opcional)" : "Ocupação que você pretende"
                }
                tipo="ocupacao"
                valor={alvo}
                onChange={setAlvo}
                placeholder="Ex.: cientista de dados, instrumentador cirúrgico"
                ajuda="Pode ser diferente da atual. É contra ela que medimos a aderência e sugerimos o que estudar primeiro."
              />
              <p className="rounded-xl border border-border bg-secondary/50 p-4 text-xs leading-relaxed text-muted-foreground">
                Você pode trocar de destino quando quiser, e manter mais de um. Nada do que já foi
                verificado se perde na troca: a competência é sua, o destino é só a régua.
              </p>
            </div>
          </WorkspaceSection>
        )}

        <div className="flex flex-wrap gap-3">
          {etapa === 2 && (
            <Button variant="outline" onClick={() => setEtapa(1)}>
              <ArrowLeft className="size-4" />
              Voltar
            </Button>
          )}
          {etapa === 1 ? (
            <Button
              disabled={faltaVinculo}
              onClick={() => {
                if (faltaVinculo) return toast.error("Escolha onde você estuda.");
                setEtapa(2);
              }}
            >
              Continuar
              <ArrowRight className="size-4" />
            </Button>
          ) : (
            <Button disabled={faltaDestino || salvar.isPending} onClick={concluir}>
              {salvar.isPending && <Loader2 className="size-4 animate-spin" />}
              {salvar.isPending ? "Salvando…" : "Concluir cadastro"}
            </Button>
          )}
        </div>
      </div>
    </AppShell>
  );
}
