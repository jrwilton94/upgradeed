import { useId, useRef, useState } from "react";
import { Check, Loader2, Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { useBuscaCatalogo, useTermoAtrasado } from "@/hooks/use-catalogo";
import { ROTULO_TIPO, type ResultadoBusca, type TipoCatalogo } from "@/lib/catalogo";

type Props = {
  label: string;
  tipo?: TipoCatalogo;
  valor?: { code: string; name: string } | null;
  onChange: (valor: { code: string; name: string; kind: TipoCatalogo } | null) => void;
  placeholder?: string;
  ajuda?: string;
  required?: boolean;
};

/**
 * Entrada única do catálogo. O usuário digita o nome que conhece — "enfermeiro",
 * "CC", "Excel" — e escolhe uma linha; o código sai daqui. Não existe campo de
 * texto livre apontando para curso ou ocupação: o que não está no catálogo não
 * tem perfil de competência, e sem perfil não há trilha nem matching.
 */
export function BuscaCatalogo({
  label,
  tipo,
  valor,
  onChange,
  placeholder,
  ajuda,
  required,
}: Props) {
  const id = useId();
  const [termo, setTermo] = useState("");
  const [aberto, setAberto] = useState(false);
  const fechar = useRef<ReturnType<typeof setTimeout> | null>(null);
  const atrasado = useTermoAtrasado(termo);
  const { data, isFetching } = useBuscaCatalogo(atrasado, tipo);

  function escolher(r: ResultadoBusca) {
    onChange({ code: r.code, name: r.name, kind: r.kind as TipoCatalogo });
    setTermo("");
    setAberto(false);
  }

  if (valor?.code) {
    return (
      <div className="space-y-1.5">
        <Label htmlFor={id}>{label}</Label>
        <div
          id={id}
          className="flex min-h-11 flex-wrap items-center justify-between gap-2 rounded-md border border-brand bg-brand-soft px-3 py-2"
        >
          <span className="flex min-w-0 items-center gap-2 text-sm">
            <Check className="size-4 shrink-0 text-brand" />
            <span className="truncate font-medium text-foreground">{valor.name}</span>
            <span className="shrink-0 text-xs text-muted-foreground">{valor.code}</span>
          </span>
          <button
            type="button"
            className="shrink-0 text-xs font-medium text-brand underline-offset-2 hover:underline"
            onClick={() => onChange(null)}
          >
            Trocar
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          id={id}
          className="pl-9"
          value={termo}
          autoComplete="off"
          required={required && !valor}
          placeholder={placeholder ?? "Digite para buscar no catálogo"}
          role="combobox"
          aria-expanded={aberto}
          aria-controls={`${id}-lista`}
          onChange={(e) => {
            setTermo(e.target.value);
            setAberto(true);
          }}
          onFocus={() => setAberto(true)}
          onBlur={() => {
            fechar.current = setTimeout(() => setAberto(false), 150);
          }}
        />
        {isFetching && (
          <Loader2 className="absolute right-3 top-1/2 size-4 -translate-y-1/2 animate-spin text-muted-foreground" />
        )}
      </div>
      {ajuda && <p className="text-xs text-muted-foreground">{ajuda}</p>}

      {aberto && atrasado.length >= 2 && (
        <ul
          id={`${id}-lista`}
          role="listbox"
          aria-label={label}
          className="max-h-72 divide-y divide-border overflow-auto rounded-md border border-border bg-card text-sm shadow-soft"
        >
          {data?.length ? (
            data.map((r) => (
              <li key={`${r.kind}-${r.code}`}>
                <button
                  type="button"
                  role="option"
                  aria-selected={false}
                  className="flex w-full items-start justify-between gap-3 px-3 py-2.5 text-left hover:bg-secondary"
                  onMouseDown={() => {
                    if (fechar.current) clearTimeout(fechar.current);
                  }}
                  onClick={() => escolher(r)}
                >
                  <span className="min-w-0">
                    <span className="block truncate font-medium text-foreground">{r.name}</span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {r.extra ?? r.code}
                      {r.match_type === "Sinônimo" && " · encontrado por sinônimo"}
                    </span>
                  </span>
                  {!tipo && (
                    <Badge variant="secondary" className="shrink-0">
                      {ROTULO_TIPO[r.kind as TipoCatalogo]}
                    </Badge>
                  )}
                </button>
              </li>
            ))
          ) : (
            <li className="px-3 py-3 text-xs text-muted-foreground">
              {isFetching
                ? "Procurando…"
                : "Nada com esse nome. Tente o nome popular da profissão ou do curso — o catálogo entende sinônimos."}
            </li>
          )}
        </ul>
      )}
    </div>
  );
}
