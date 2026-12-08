import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Save, Wallet, Check } from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/app-shell";
import { WorkspaceHeader, WorkspaceSection } from "@/components/dashboard-workspace";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useProfile } from "@/hooks/use-profile";
import { useIsAdmin } from "@/hooks/use-plans";
import { AdminGate } from "@/components/admin-gate";
import { supabase } from "@/integrations/supabase/client";
import {
  lerExtratos,
  lerParametrosFundo,
  rpcValue,
  salvarParametrosFundo,
} from "@/integrations/supabase/catalog-rpc";
export const Route = createFileRoute("/_authenticated/gestao/fundos")({
  head: () => ({
    meta: [
      { title: "Fundos e apuração — Upgrade Educação" },
      {
        name: "description",
        content: "Configuração autorizada de pesos e fechamentos mensais dos fundos.",
      },
      { property: "og:title", content: "Fundos e apuração — Upgrade Educação" },
      { property: "og:description", content: "Apuração e registro administrativo de repasses." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: FundsPage,
});
function FundsPage() {
  const { data: profile } = useProfile();
  const { data: admin } = useIsAdmin();
  const qc = useQueryClient();
  const [nota, setNota] = useState("");
  const [month, setMonth] = useState("");
  const [reference, setReference] = useState("");
  const allowed = admin && ["estudante", "geral"].includes(profile?.role ?? "");
  const { data } = useQuery({
    queryKey: ["fund-admin"],
    enabled: Boolean(allowed),
    queryFn: async () => {
      const [params, funds, scores] = await Promise.all([
        lerParametrosFundo(),
        supabase.from("monthly_funds").select("*").order("month", { ascending: false }),
        lerExtratos(),
      ]);
      if (funds.error) throw funds.error;
      return { params, funds: funds.data ?? [], scores };
    },
  });
  async function save(
    campo: "pct_desempenho" | "pct_igual" | "pct_bonus" | "pct_fundo_ies",
    v: number,
  ) {
    try {
      await salvarParametrosFundo({ [campo]: v });
      await qc.invalidateQueries();
      toast.success("Parâmetro atualizado. Vale a partir do próximo fechamento.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível salvar.");
    }
  }
  async function liberar(id: string) {
    try {
      await rpcValue("release_author_payment", { _id: id, _note: nota });
      await qc.invalidateQueries();
      toast.success("Repasse liberado.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível liberar.");
    }
  }
  async function close() {
    const { error } = await supabase.rpc("close_month", { _month: `${month}-01` });
    if (error) return toast.error(error.message);
    await qc.invalidateQueries();
    toast.success("Mês fechado.");
  }
  async function paid(id: string) {
    const { error } = await supabase.rpc("mark_author_payment", { _id: id, _reference: reference });
    if (error) return toast.error(error.message);
    await qc.invalidateQueries();
    toast.success("Pagamento registrado.");
  }
  if (!profile) return <p>Carregando…</p>;
  return (
    <AppShell role={profile.role} userName={profile.full_name}>
      {!allowed ? (
        <AdminGate>
          <p>Acesso não autorizado.</p>
        </AdminGate>
      ) : (
        <AdminGate>
          <div>
            <WorkspaceHeader
              icon={Wallet}
              eyebrow="Upgrade / Financeiro"
              title="Fundos e apuração mensal."
              subtitle="Desempenho 17% · Parcela igual 4% · Bônus 4% · Instituições 10%"
            />
            <WorkspaceSection title="Parâmetros dos fundos">
              <p className="mb-4 text-sm text-muted-foreground">
                Congelados no fechamento de cada mês. A soma das três linhas não passa de 25% da
                receita (10% no fundo das instituições).
              </p>
              {data?.params && (
                <div className="grid gap-3 sm:grid-cols-2">
                  {(
                    [
                      ["pct_desempenho", "Desempenho (minutos)"],
                      ["pct_igual", "Parcela igual"],
                      ["pct_bonus", "Bônus por produção"],
                      ["pct_fundo_ies", "Fundo das instituições"],
                    ] as const
                  ).map(([campo, rotulo]) => (
                    <div key={campo}>
                      <Label htmlFor={campo}>{rotulo} (%)</Label>
                      <Input
                        id={campo}
                        type="number"
                        step="0.1"
                        min={0}
                        max={25}
                        defaultValue={Number(data.params[campo]) * 100}
                        onBlur={(e) => {
                          const v = Number(e.target.value) / 100;
                          if (v !== Number(data.params[campo])) void save(campo, v);
                        }}
                      />
                    </div>
                  ))}
                </div>
              )}
            </WorkspaceSection>
            <WorkspaceSection title="Fechamento">
              <Label htmlFor="fund-month">Mês encerrado</Label>
              <div className="mt-2 flex flex-wrap gap-3">
                <Input
                  id="fund-month"
                  className="max-w-xs"
                  type="month"
                  value={month}
                  onChange={(e) => setMonth(e.target.value)}
                />
                <Button disabled={!month} onClick={close}>
                  Fechar mês
                </Button>
              </div>
              {data?.funds.map((f) => (
                <div className="workspace-row" key={f.month}>
                  <p>
                    {f.month} · Receita{" "}
                    {(Number(f.total_revenue_cents) / 100).toLocaleString("pt-BR", {
                      style: "currency",
                      currency: "BRL",
                    })}
                  </p>
                </div>
              ))}
            </WorkspaceSection>
            <WorkspaceSection title="Repasses">
              <Label htmlFor="payment-reference">Referência de pagamento realizado</Label>
              <Input
                id="payment-reference"
                value={reference}
                onChange={(e) => setReference(e.target.value)}
                maxLength={160}
              />
              {data?.scores.map((s) => (
                <div className="workspace-row" key={s.id}>
                  <p>
                    {s.month} · {s.fund_type} ·{" "}
                    {(Number(s.amount_cents) / 100).toLocaleString("pt-BR", {
                      style: "currency",
                      currency: "BRL",
                    })}{" "}
                    · {s.payment_status}
                  </p>
                  {s.alerts && s.alerts.length > 0 && (
                    <p className="mt-1 text-xs text-muted-foreground">
                      Alertas: {s.alerts.join(", ")}
                    </p>
                  )}
                  {s.verification_status === "em_verificacao" && (
                    <div className="mt-3 flex flex-wrap items-center gap-3">
                      <Input
                        aria-label="Decisão da verificação"
                        className="max-w-sm"
                        placeholder="Decisão da verificação manual"
                        value={nota}
                        onChange={(e) => setNota(e.target.value)}
                        maxLength={300}
                      />
                      <Button
                        variant="outline"
                        disabled={nota.length < 3}
                        onClick={() => liberar(s.id)}
                      >
                        Liberar repasse
                      </Button>
                    </div>
                  )}
                  {s.payment_status === "pendente" && s.verification_status === "liberado" && (
                    <Button
                      className="mt-3"
                      variant="outline"
                      disabled={reference.length < 3}
                      onClick={() => paid(s.id)}
                    >
                      <Check className="size-4" />
                      Registrar pagamento
                    </Button>
                  )}
                </div>
              ))}
            </WorkspaceSection>
          </div>
        </AdminGate>
      )}
    </AppShell>
  );
}
