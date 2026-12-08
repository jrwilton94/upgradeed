import { Sparkles, Star, X } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { BuscaCatalogo } from "@/components/busca-catalogo";
import { useSugestaoTexto } from "@/hooks/use-catalogo";
import { motivoSugestao, NIVEIS_AULA, type NivelAula } from "@/lib/catalogo";

export type EtiquetaDeclarada = {
  code: string;
  name: string;
  level: NivelAula;
  is_principal: boolean;
};

const MAX = 5;

/**
 * A etiqueta é declarada no vídeo, nunca no módulo.
 *
 * O creator escolhe de uma a cinco competências e marca uma principal. A do
 * módulo ninguém escolhe: ela é derivada depois, no banco, a partir do que os
 * vídeos declararam e de quantos minutos cada competência ocupa. Foi assim que
 * a porcentagem virou mensurável — etiqueta de módulo não teria denominador.
 *
 * A sugestão sai do título, da descrição do curso e da transcrição. Ela só
 * funciona bem quando o texto traz o jargão da área; em texto coloquial ela
 * prefere não sugerir nada a sugerir errado, e a escolha volta a ser do creator.
 */
export function EtiquetaAula({
  titulo,
  transcricao,
  area,
  etiquetas,
  onChange,
}: {
  titulo: string;
  transcricao: string;
  area?: string | null;
  etiquetas: EtiquetaDeclarada[];
  onChange: (valor: EtiquetaDeclarada[]) => void;
}) {
  const sugestoes = useSugestaoTexto(
    [titulo, transcricao].filter(Boolean).join(" . "),
    area,
    etiquetas.map((e) => e.code),
  );

  function adicionar(code: string, name: string) {
    if (etiquetas.some((e) => e.code === code)) return;
    if (etiquetas.length >= MAX) {
      toast.error(`Um vídeo declara no máximo ${MAX} competências.`);
      return;
    }
    onChange([
      ...etiquetas,
      { code, name, level: "Introdutório", is_principal: etiquetas.length === 0 },
    ]);
  }

  function remover(code: string) {
    const restantes = etiquetas.filter((e) => e.code !== code);
    // a principal nunca pode faltar: ao tirar a principal, a primeira assume
    if (restantes.length && !restantes.some((e) => e.is_principal))
      restantes[0] = { ...restantes[0], is_principal: true };
    onChange(restantes);
  }

  const novas = (sugestoes.data ?? []).filter(
    (s) => !etiquetas.some((e) => e.code === s.competency_code),
  );

  return (
    <div className="space-y-4 rounded-xl border border-border bg-secondary/40 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Label className="text-sm font-semibold">Competências deste vídeo</Label>
        <span className="text-xs text-muted-foreground">
          {etiquetas.length} de {MAX} · uma principal
        </span>
      </div>

      {etiquetas.length ? (
        <ul className="space-y-2">
          {etiquetas.map((e) => (
            <li
              key={e.code}
              className="flex flex-wrap items-center gap-2 rounded-lg border border-border bg-card px-3 py-2"
            >
              <button
                type="button"
                aria-label={
                  e.is_principal ? `${e.name} é a principal` : `Tornar ${e.name} a principal`
                }
                aria-pressed={e.is_principal}
                className={`shrink-0 rounded-full p-1 ${e.is_principal ? "text-brand" : "text-muted-foreground hover:text-foreground"}`}
                onClick={() =>
                  onChange(etiquetas.map((x) => ({ ...x, is_principal: x.code === e.code })))
                }
              >
                <Star className={`size-4 ${e.is_principal ? "fill-current" : ""}`} />
              </button>
              <span className="min-w-0 flex-1 truncate text-sm font-medium text-foreground">
                {e.name}
              </span>
              <select
                aria-label={`Nível de ${e.name}`}
                className="h-9 rounded-md border border-input bg-background px-2 text-xs"
                value={e.level}
                onChange={(ev) =>
                  onChange(
                    etiquetas.map((x) =>
                      x.code === e.code ? { ...x, level: ev.target.value as NivelAula } : x,
                    ),
                  )
                }
              >
                {NIVEIS_AULA.map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
              <button
                type="button"
                aria-label={`Remover ${e.name}`}
                className="shrink-0 rounded-full p-1 text-muted-foreground hover:text-destructive"
                onClick={() => remover(e.code)}
              >
                <X className="size-4" />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-xs text-muted-foreground">
          Sem etiqueta o vídeo não publica: é ela que liga a aula à trilha de quem assiste.
        </p>
      )}

      {etiquetas.length < MAX && (
        <BuscaCatalogo
          label="Adicionar competência"
          tipo="competencia"
          valor={null}
          onChange={(v) => v && adicionar(v.code, v.name)}
          placeholder="Busque pelo nome da competência"
        />
      )}

      {novas.length > 0 && (
        <div className="space-y-2">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
            <Sparkles className="size-3.5 text-brand" />
            Sugestões a partir do seu texto
          </p>
          <div className="flex flex-wrap gap-2">
            {novas.map((s) => (
              <button
                key={s.competency_code}
                type="button"
                className="rounded-full border border-border bg-card px-3 py-1.5 text-left text-xs hover:border-brand hover:bg-brand-soft"
                onClick={() => adicionar(s.competency_code, s.name)}
                title={motivoSugestao(s)}
              >
                <span className="font-medium text-foreground">{s.name}</span>
                <span className="ml-1.5 text-muted-foreground">{motivoSugestao(s)}</span>
              </button>
            ))}
          </div>
        </div>
      )}
      {sugestoes.isFetched && !sugestoes.data?.length && transcricao.length >= 40 && (
        <p className="text-xs text-muted-foreground">
          O texto não trouxe termo suficiente para uma sugestão segura. Prefiro não sugerir a
          sugerir errado — escolha pela busca acima.
        </p>
      )}
      {etiquetas.length > 0 && (
        <Badge variant="secondary" className="text-[11px]">
          A competência do módulo não se escolhe: ela é derivada destes vídeos, por minuto.
        </Badge>
      )}
    </div>
  );
}
