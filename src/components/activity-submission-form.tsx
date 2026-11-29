"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import type { QuizQuestion } from "@/lib/supabase/database";

function MemoryCue({ cue }: { cue: string }) {
  const [stage, setStage] = useState<"ready" | "study" | "recall">("ready");
  return (
    <div className="activity-memory">
      <p aria-live="polite">{stage === "study" ? cue : stage === "recall" ? "Pattern hidden. Choose your answer." : "Study the pattern, then hide it and answer from memory."}</p>
      <button className="button button-outline" type="button" onClick={() => setStage(stage === "study" ? "recall" : "study")}>
        {stage === "study" ? "Hide pattern" : "Show pattern"}
      </button>
    </div>
  );
}

export function ActivitySubmissionForm({ activityId, revision, questions, retry }: {
  activityId: string; revision: number; questions: QuizQuestion[]; retry: boolean;
}) {
  const router = useRouter();
  const requestId = useRef<string | null>(null);
  const busy = useRef(false);
  const [started, setStarted] = useState(false);
  const [pending, setPending] = useState(false);
  const [locked, setLocked] = useState(false);
  const [result, setResult] = useState<{ message: string; error: boolean } | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy.current || locked) return;
    const fields = new FormData(event.currentTarget);
    const response = questions.length
      ? { choices: questions.map(({ interaction }, index) => {
        const value = String(fields.get(`question-${index}`) ?? "");
        return interaction === "entry" ? value.trim() : value === "" ? -1 : Number(value);
      }) }
      : { text: String(fields.get("response") ?? "").trim() };
    if ("choices" in response && response.choices?.some((choice) => choice === "" || choice === -1)) {
      setResult({ error: true, message: "Answer every question before submitting." });
      return;
    }
    requestId.current ??= crypto.randomUUID();
    busy.current = true;
    setPending(true);
    setResult(null);
    try {
      const outcome = await fetch(`/api/activities/${activityId}/submit`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ requestId: requestId.current, revision, response }),
      });
      const data = await outcome.json();
      if (!outcome.ok) {
        if (outcome.status < 500) requestId.current = null;
        setResult({ error: true, message: data.error ?? "The response could not be submitted." });
        return;
      }
      requestId.current = null;
      if (data.status === "rejected") {
        setResult({ error: true, message: "This attempt did not meet the pass mark. You can try again." });
      } else {
        setLocked(true);
        setResult({ error: false, message: data.status === "completed" ? "Activity completed." : "Response submitted for review." });
      }
      router.refresh();
    } catch {
      setResult({ error: true, message: "The connection was interrupted. Try again to confirm your submission." });
    } finally {
      busy.current = false;
      setPending(false);
    }
  }

  return (
    <form className="activity-form" method="post" onSubmit={submit} onChange={() => setStarted(true)} aria-busy={pending}>
      <p className="activity-meta">{pending ? "Submitting…" : started ? "In progress" : retry ? "Ready to try again" : "Not started"}</p>
      <fieldset disabled={pending || locked} className="activity-form-fields">
        <legend className="sr-only">Activity response</legend>
        {questions.length ? questions.map(({ prompt, choices, interaction, cue }, questionIndex) => (
          <fieldset key={questionIndex} className="activity-question">
            <legend>{prompt}</legend>
            {interaction === "entry" ? (
              <label className="field activity-entry">
                <span>Your answer</span><input name={`question-${questionIndex}`} required maxLength={300} autoComplete="off" />
              </label>
            ) : <>
              {interaction === "memory" && cue && <MemoryCue cue={cue} />}
              <div className={interaction === "pictures" || interaction === "memory" ? "activity-picture-choices" : "activity-choices"}>
                {choices.map((choice, choiceIndex) => (
                  <label key={choiceIndex}>
                    <input type="radio" name={`question-${questionIndex}`} value={choiceIndex} required /> <span>{choice}</span>
                  </label>
                ))}
              </div>
            </>}
          </fieldset>
        )) : (
          <div className="field">
            <label htmlFor="activity-response">Your response</label>
            <textarea id="activity-response" name="response" rows={6} maxLength={4000} required aria-describedby="activity-response-hint" />
            <p className="field-hint" id="activity-response-hint">Up to 4,000 characters. Your response will be reviewed.</p>
          </div>
        )}
        <button type="submit" className="button button-primary">{pending ? "Submitting…" : "Submit response"}</button>
      </fieldset>
      <p className={result?.error ? "activity-form-error" : "activity-points"} role="status">{result?.message}</p>
    </form>
  );
}
