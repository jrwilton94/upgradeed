import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, useRef } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { rpcValue } from "@/integrations/supabase/catalog-rpc";
import { WorkspaceSection } from "@/components/dashboard-workspace";
import type { Tables, Json } from "@/integrations/supabase/types";
type Question = { question: string; options: string[] };
export function ModuleLearning({
  module,
  lessons,
  role,
}: {
  module: Tables<"course_modules">;
  lessons: Tables<"lessons">[];
  role?: string | null;
}) {
  const qc = useQueryClient();
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [busy, setBusy] = useState(false);
  const { data: assessment } = useQuery({
    queryKey: ["module-assessment", module.id, role],
    enabled: ["estudante", "geral", "colaborador"].includes(role ?? ""),
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_assessment", { _module: module.id });
      if (error) throw error;
      return data as unknown as { minimum_score: number; questions: Question[] } | null;
    },
  });
  const isLearner = ["estudante", "geral", "colaborador"].includes(role ?? "");
  // 2.2: a prova só abre depois de PCT_LIBERA_PROVA do módulo assistido; o banco decide e recusa.
  const { data: exam } = useQuery({
    queryKey: ["module-exam-status", module.id, role],
    enabled: isLearner,
    queryFn: () => rpcValue("module_exam_status", { _module: module.id }),
  });
  const unlocked = exam?.unlocked ?? false;
  async function submit() {
    if (!assessment || !unlocked) return;
    setBusy(true);
    try {
      const { data, error } = await supabase.rpc("submit_assessment", {
        _module: module.id,
        _answers: assessment.questions.map((_, i) => answers[i] ?? -1),
      });
      if (error) throw error;
      const result = data as unknown as {
        passed: boolean;
        score: number;
        certificate?: boolean;
        course_certificate?: boolean;
      };
      toast[result.passed ? "success" : "error"](
        `Nota: ${Math.round(result.score)}%. ${result.passed ? (result.course_certificate ? "Certificados do módulo e do curso emitidos." : result.certificate ? "Certificado do módulo emitido." : "Módulo aprovado.") : "Revise o conteúdo e tente novamente."}`,
      );
      await qc.invalidateQueries();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível avaliar as respostas.");
    } finally {
      setBusy(false);
    }
  }
  const game = Array.isArray(module.game) ? (module.game as Json[]) : [];
  return (
    <WorkspaceSection title={module.title}>
      <p className="mb-5 text-sm text-muted-foreground">
        {module.hours}h · {lessons.length} aulas
      </p>
      {lessons.map((l) => (
        <div className="workspace-row" key={l.id}>
          <p className="mb-3 font-medium">
            {l.title} · {l.duration_min} min
          </p>
          {l.video_path ? (
            <LessonVideo
              lesson={l}
              learner={isLearner}
              onRecorded={() =>
                qc.invalidateQueries({ queryKey: ["module-exam-status", module.id, role] })
              }
            />
          ) : (
            <p className="text-sm text-muted-foreground">
              Vídeo ainda não disponibilizado pelo autor.
            </p>
          )}
        </div>
      ))}
      {game.length > 0 && (
        <div className="my-6">
          <h3 className="mb-3 font-semibold">Fixação de conteúdo</h3>
          {game.map((item, i) => (
            <details className="workspace-row" key={i}>
              <summary className="cursor-pointer text-sm">
                {typeof item === "object" && item !== null && !Array.isArray(item)
                  ? String(item.question ?? `Atividade ${i + 1}`)
                  : String(item)}
              </summary>
              <p className="mt-3 text-sm text-muted-foreground">
                {typeof item === "object" && item !== null && !Array.isArray(item)
                  ? String(item.answer ?? "")
                  : ""}
              </p>
            </details>
          ))}
        </div>
      )}
      <h3 className="mt-6 mb-4 font-semibold">Avaliação do módulo</h3>
      {!assessment ? (
        <p className="text-sm text-muted-foreground">
          {role
            ? "Avaliação ainda não cadastrada pelo autor."
            : "Entre na sua conta para realizar a avaliação."}
        </p>
      ) : (
        <div className="space-y-5">
          <p className="text-sm text-muted-foreground">Nota mínima: {assessment.minimum_score}%</p>
          {exam && !exam.unlocked && (
            <p className="rounded-md border border-border p-3 text-sm">
              A prova libera ao assistir {Math.round(exam.required * 100)}% do módulo. Você está em{" "}
              {Math.floor(exam.progress * 100)}%.
            </p>
          )}
          {unlocked &&
            assessment.questions.map((q, i) => (
              <fieldset key={i} className="space-y-2">
                <legend className="mb-2 text-sm font-medium">
                  {i + 1}. {q.question}
                </legend>
                {q.options.map((o, n) => (
                  <label className="flex gap-2 rounded-md border border-border p-3 text-sm" key={n}>
                    <input
                      type="radio"
                      name={`module-${module.id}-${i}`}
                      checked={answers[i] === n}
                      onChange={() => setAnswers((a) => ({ ...a, [i]: n }))}
                    />
                    {o}
                  </label>
                ))}
              </fieldset>
            ))}
          <Button
            onClick={submit}
            disabled={
              busy || !unlocked || Object.keys(answers).length !== assessment.questions.length
            }
          >
            {busy ? "Avaliando…" : "Enviar respostas"}
          </Button>
        </div>
      )}
    </WorkspaceSection>
  );
}
/**
 * Envia ao banco o trecho realmente assistido (de, até), em segundos. O banco une os
 * intervalos: reassistir não soma e pular adiante não credita o que não foi visto.
 */
function LessonVideo({
  lesson,
  learner,
  onRecorded,
}: {
  lesson: Tables<"lessons">;
  learner: boolean;
  onRecorded: () => void;
}) {
  const start = useRef<number | null>(null);
  const last = useRef<number | null>(null);
  async function flush() {
    const from = start.current;
    const to = last.current;
    start.current = null;
    last.current = null;
    if (!learner || from === null || to === null) return;
    const a = Math.floor(from);
    const b = Math.floor(to);
    if (b <= a) return;
    try {
      await rpcValue("record_watch_segment", { _lesson: lesson.id, _from: a, _to: b });
      onRecorded();
    } catch {
      /* falha de rede: o trecho se perde, nunca é creditado a mais */
    }
  }
  return (
    <video
      className="w-full rounded-md bg-secondary"
      controls
      src={lesson.video_path ?? undefined}
      onTimeUpdate={(e) => {
        const current = e.currentTarget.currentTime;
        const continuo =
          last.current !== null &&
          !e.currentTarget.seeking &&
          current >= last.current &&
          current - last.current < 2;
        if (continuo) {
          last.current = current;
        } else {
          void flush();
          start.current = current;
          last.current = current;
        }
      }}
      onSeeking={() => void flush()}
      onPause={() => void flush()}
      onEnded={() => void flush()}
    />
  );
}
