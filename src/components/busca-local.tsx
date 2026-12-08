import { useId, useRef, useState } from "react";
import { Check, Loader2, MapPin } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useBuscaCampus, useBuscaEscola, useTermoAtrasado } from "@/hooks/use-catalogo";

const UFS = [
  "AC",
  "AL",
  "AM",
  "AP",
  "BA",
  "CE",
  "DF",
  "ES",
  "GO",
  "MA",
  "MG",
  "MS",
  "MT",
  "PA",
  "PB",
  "PE",
  "PI",
  "PR",
  "RJ",
  "RN",
  "RO",
  "RR",
  "RS",
  "SC",
  "SE",
  "SP",
  "TO",
];

type Escolhido = { code: string; name: string } | null;

/**
 * Campus do e-MEC ou escola do Censo. O cadastro é sempre por campus: é onde a
 * pessoa de fato estuda, e é a unidade que o relatório agregado da instituição
 * consegue responder. Uma universidade inteira como "USP" não diria em qual
 * unidade o aluno está, e o relatório por campus sairia errado.
 *
 * O filtro por UF vem primeiro de propósito: existem 3.216 campi e 178 mil
 * escolas, e quase ninguém procura fora do próprio estado.
 */
export function BuscaLocal({
  tipo,
  label,
  valor,
  onChange,
  ajuda,
}: {
  tipo: "campus" | "escola";
  label: string;
  valor: Escolhido;
  onChange: (valor: Escolhido) => void;
  ajuda?: string;
}) {
  const id = useId();
  const [uf, setUf] = useState("");
  const [termo, setTermo] = useState("");
  const [aberto, setAberto] = useState(false);
  const fechar = useRef<ReturnType<typeof setTimeout> | null>(null);
  const atrasado = useTermoAtrasado(termo);

  const campus = useBuscaCampus(tipo === "campus" ? atrasado : "", uf);
  const escola = useBuscaEscola(tipo === "escola" ? atrasado : "", uf);
  const carregando = tipo === "campus" ? campus.isFetching : escola.isFetching;
  const linhas =
    tipo === "campus"
      ? (campus.data ?? []).map((c) => ({ code: c.code, name: c.name, nota: c.ies_name }))
      : (escola.data ?? []).map((e) => ({
          code: e.inep_code,
          name: e.name,
          nota: e.dependency ?? "",
        }));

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
      <div className="flex gap-2">
        <select
          aria-label="Estado"
          className="h-11 w-24 shrink-0 rounded-md border border-input bg-background px-2 text-sm"
          value={uf}
          onChange={(e) => setUf(e.target.value)}
        >
          <option value="">UF</option>
          {UFS.map((u) => (
            <option key={u} value={u}>
              {u}
            </option>
          ))}
        </select>
        <div className="relative flex-1">
          <MapPin className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            id={id}
            className="pl-9"
            value={termo}
            autoComplete="off"
            placeholder={tipo === "campus" ? "Nome da instituição" : "Nome da escola"}
            role="combobox"
            aria-expanded={aberto}
            onChange={(e) => {
              setTermo(e.target.value);
              setAberto(true);
            }}
            onFocus={() => setAberto(true)}
            onBlur={() => {
              fechar.current = setTimeout(() => setAberto(false), 150);
            }}
          />
          {carregando && (
            <Loader2 className="absolute right-3 top-1/2 size-4 -translate-y-1/2 animate-spin text-muted-foreground" />
          )}
        </div>
      </div>
      {ajuda && <p className="text-xs text-muted-foreground">{ajuda}</p>}

      {aberto && atrasado.length >= 3 && (
        <ul
          role="listbox"
          aria-label={label}
          className="max-h-72 divide-y divide-border overflow-auto rounded-md border border-border bg-card text-sm shadow-soft"
        >
          {linhas.length ? (
            linhas.map((l) => (
              <li key={l.code}>
                <button
                  type="button"
                  role="option"
                  aria-selected={false}
                  className="w-full px-3 py-2.5 text-left hover:bg-secondary"
                  onMouseDown={() => {
                    if (fechar.current) clearTimeout(fechar.current);
                  }}
                  onClick={() => {
                    onChange({ code: l.code, name: l.name });
                    setTermo("");
                    setAberto(false);
                  }}
                >
                  <span className="block truncate font-medium text-foreground">{l.name}</span>
                  {l.nota && (
                    <span className="block truncate text-xs text-muted-foreground">{l.nota}</span>
                  )}
                </button>
              </li>
            ))
          ) : (
            <li className="px-3 py-3 text-xs text-muted-foreground">
              {carregando
                ? "Procurando…"
                : uf
                  ? "Nada com esse nome nesse estado."
                  : "Nada com esse nome. Escolher a UF costuma resolver."}
            </li>
          )}
        </ul>
      )}
    </div>
  );
}
