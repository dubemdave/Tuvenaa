"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { activities } from "@/lib/activities";
import { activityTypeLabels, isActivityMediaKey } from "@/lib/activity-workflow";
import { adminPost, adminRequest } from "@/lib/admin-client";
import type { Activity, ActivityDraft, ActivityType, QuizQuestion } from "@/lib/supabase/database";

type SavedActivity = Activity & ActivityDraft;
type EditorQuestion = QuizQuestion & { key: number; answer: number };

const blank: ActivityDraft = {
  category_id: "music", title: "", description: "", instructions: "", activity_type: "text",
  reward_points: 0, estimated_minutes: 5, available: false, service_payment_required: true,
  is_demo: false, rights_confirmed: false, media_key: null, media_type: null, questions: [], answer_key: [],
  completion_requirements: null, passing_percent: 100,
};
const fileTypes: Record<string, string> = { mp3: "audio/mpeg", m4a: "audio/mp4", wav: "audio/wav", mp4: "video/mp4", webm: "video/webm" };

export function AdminActivityEditor({ initial }: { initial?: SavedActivity }) {
  const router = useRouter();
  const [draft, setDraft] = useState<ActivityDraft>(initial ?? blank);
  const [questions, setQuestions] = useState<EditorQuestion[]>(() => initial?.questions.map((question, index) =>
    ({ ...question, key: index, answer: initial.answer_key[index] })) ?? []);
  const [file, setFile] = useState<File | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState(Boolean(initial?.archived_at));
  const [busy, setBusy] = useState<"save" | "upload" | null>(null);
  const [notice, setNotice] = useState<{ text: string; error: boolean } | null>(null);
  const locked = useRef(false);
  const nextQuestion = useRef(questions.length);
  const previewHeading = useRef<HTMLHeadingElement>(null);
  const archived = Boolean(initial?.archived_at);
  const quiz = draft.activity_type === "quiz";
  const media = draft.activity_type === "audio" || draft.activity_type === "video";
  const supportsQuestions = quiz || media;
  const category = activities.find((entry) => entry.id === draft.category_id);

  function update<K extends keyof ActivityDraft>(name: K, value: ActivityDraft[K]) {
    setDraft((current) => ({ ...current, [name]: value }));
  }

  function updateQuestion(key: number, patch: Partial<EditorQuestion>) {
    setQuestions((current) => current.map((question) => question.key === key ? { ...question, ...patch } : question));
  }

  function selectType(value: ActivityType) {
    setDraft((current) => ({ ...current, activity_type: value,
      passing_percent: value === "quiz" || value === "audio" || value === "video" ? current.passing_percent : 100,
      ...(current.media_type?.startsWith(`${value}/`) ? {} : { media_key: null, media_type: null }),
    }));
    setFile(null);
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (locked.current || archived) return;
    if (quiz && questions.length === 0) {
      setNotice({ text: "Add at least one quiz question.", error: true });
      return;
    }
    locked.current = true;
    setBusy("save");
    setNotice(null);
    try {
      const { id } = await adminPost<{ id: string }>("/api/admin/activities", {
        operation: "save", activityId: initial?.id ?? null,
        activity: {
          ...draft,
          questions: supportsQuestions ? questions.map(({ prompt, choices, interaction, cue }) => ({ prompt, choices, interaction, cue })) : [],
          answer_key: supportsQuestions ? questions.map(({ answer }) => answer) : [],
          passing_percent: supportsQuestions && questions.length ? draft.passing_percent : 100,
          expected_revision: initial?.revision,
        },
      });
      setNotice({ text: "Activity saved as a draft.", error: false });
      if (initial) router.refresh();
      else router.push(`/admin/activities/${id}`);
    } catch (error) {
      setNotice({ text: error instanceof Error ? error.message : "The draft could not be saved.", error: true });
    } finally {
      locked.current = false;
      setBusy(null);
    }
  }

  async function upload() {
    if (locked.current || !file || archived) return;
    const extension = file.name.toLowerCase().split(".").at(-1) ?? "";
    const type = fileTypes[extension];
    if (!draft.rights_confirmed || !type?.startsWith(`${draft.activity_type}/`) || file.size > 4 * 1024 * 1024) {
      setNotice({ text: "Confirm content rights and choose matching audio or video up to 4 MiB.", error: true });
      return;
    }
    locked.current = true;
    setBusy("upload");
    setNotice(null);
    try {
      const attachment = await adminRequest<{ key: string; type: string }>("/api/admin/activity-media", {
        method: "POST", headers: { "Content-Type": type, "X-Tuvenaa-Media-Rights": "confirmed" }, body: file,
      });
      setDraft((current) => ({ ...current, media_key: attachment.key, media_type: attachment.type }));
      setFile(null);
      if (fileInput.current) fileInput.current.value = "";
      setNotice({ text: "Private media uploaded. Save the draft to attach it.", error: false });
    } catch (error) {
      setNotice({ text: error instanceof Error ? error.message : "Private media could not be uploaded.", error: true });
    } finally {
      locked.current = false;
      setBusy(null);
    }
  }

  const previewUrl = media && isActivityMediaKey(draft.media_key) && draft.media_type
    ? `/api/admin/activity-media?${new URLSearchParams({ key: draft.media_key, type: draft.media_type })}` : null;

  return (
    <>
      <form className="admin-panel admin-stacked-form" method="post" onSubmit={save} aria-busy={Boolean(busy)}>
        <fieldset className="admin-editor-fields" disabled={archived || Boolean(busy)}>
          <legend>Activity details</legend>
          <label>Title<input required minLength={3} maxLength={120} value={draft.title} onChange={(event) => update("title", event.target.value)} /></label>
          <div className="admin-field-grid">
            <label>Category<select value={draft.category_id} onChange={(event) => update("category_id", event.target.value)}>
              {activities.map(({ id, title }) => <option key={id} value={id}>{title}</option>)}
            </select></label>
            <label>Activity type<select value={draft.activity_type} onChange={(event) => selectType(event.target.value as ActivityType)}>
              {Object.entries(activityTypeLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select></label>
            <label>Virtual TunePoints reward<input type="number" min={0} max={1000} required value={draft.reward_points} onChange={(event) => update("reward_points", Number(event.target.value))} /></label>
            <label>Estimated minutes<input type="number" min={1} max={720} required value={draft.estimated_minutes} onChange={(event) => update("estimated_minutes", Number(event.target.value))} /></label>
          </div>
          <p className="admin-muted">Category service fee: {category?.fee}. Virtual TunePoints are separate from service prices.</p>
          <label>Description<textarea rows={3} required minLength={3} maxLength={800} value={draft.description} onChange={(event) => update("description", event.target.value)} /></label>
          <label>Detailed instructions<textarea rows={6} required minLength={3} maxLength={12000} value={draft.instructions} onChange={(event) => update("instructions", event.target.value)} /></label>
          <label>Completion requirements<textarea rows={3} maxLength={1200} value={draft.completion_requirements ?? ""} onChange={(event) => update("completion_requirements", event.target.value)} />
            <small>{supportsQuestions && questions.length ? "Explain what the customer needs to complete." : "Explain how the written response will be reviewed. If left blank, the instructions serve as review criteria."}</small>
          </label>
          {supportsQuestions && (
            <section className="admin-editor-group" aria-labelledby="quiz-editor-heading">
              <h2 id="quiz-editor-heading">Challenge questions</h2>
              {media && <p className="admin-muted">Add questions for automatic assessment. Media activities without questions use the written review workflow.</p>}
              {(quiz || questions.length > 0) && <label>Passing score (%)<input type="number" min={1} max={100} required value={draft.passing_percent} onChange={(event) => update("passing_percent", Number(event.target.value))} /></label>}
              {questions.map((question, index) => (
                <fieldset key={question.key} className="admin-quiz-question">
                  <legend>Question {index + 1}</legend>
                  <label>Question text<input required maxLength={500} value={question.prompt} onChange={(event) => updateQuestion(question.key, { prompt: event.target.value })} /></label>
                  <label>Answer format<select value={question.interaction ?? "choice"} onChange={(event) => {
                    const value = event.target.value;
                    const interaction = value === "entry" || value === "pictures" || value === "memory" ? value : undefined;
                    if (interaction === "entry") updateQuestion(question.key, { interaction, choices: [question.choices[question.answer] ?? ""], answer: 0 });
                    else updateQuestion(question.key, { interaction, choices: question.choices.length === 1 ? [...question.choices, ""] : question.choices });
                  }}>
                    <option value="choice">Multiple choice</option><option value="entry">Typed answer</option>
                    <option value="pictures">Picture choices</option><option value="memory">Memory pattern</option>
                  </select></label>
                  {question.interaction === "memory" && <label>Pattern to study<input required maxLength={300} value={question.cue ?? ""}
                    onChange={(event) => updateQuestion(question.key, { cue: event.target.value })} /></label>}
                  {question.interaction === "entry" ? <label>Expected answer<input required maxLength={300} value={question.choices[0] ?? ""}
                    onChange={(event) => updateQuestion(question.key, { choices: [event.target.value], answer: 0 })} /></label> : <>{question.choices.map((choice, choiceIndex) => (
                    <div className="admin-option" key={choiceIndex}>
                      <label>Option {choiceIndex + 1}<input required maxLength={300} value={choice} onChange={(event) => updateQuestion(question.key, {
                        choices: question.choices.map((value, current) => current === choiceIndex ? event.target.value : value),
                      })} /></label>
                      {question.choices.length > 2 && <button type="button" className="button button-outline" aria-label={`Remove option ${choiceIndex + 1} from question ${index + 1}`}
                        onClick={() => updateQuestion(question.key, { choices: question.choices.filter((_, current) => current !== choiceIndex),
                          answer: question.answer === choiceIndex ? 0 : question.answer - Number(question.answer > choiceIndex) })}>Remove</button>}
                    </div>
                  ))}
                  <label>Correct answer<select value={question.answer} onChange={(event) => updateQuestion(question.key, { answer: Number(event.target.value) })}>
                    {question.choices.map((choice, choiceIndex) => <option key={choiceIndex} value={choiceIndex}>Option {choiceIndex + 1}{choice ? ` · ${choice}` : ""}</option>)}
                  </select></label>
                  </>}
                  <div className="admin-actions">
                    {question.interaction !== "entry" && <button type="button" className="button button-outline" disabled={question.choices.length >= 6} onClick={() => updateQuestion(question.key, { choices: [...question.choices, ""] })}>Add option</button>}
                    <button type="button" className="button button-outline" onClick={() => setQuestions((current) => current.filter((item) => item.key !== question.key))}>Remove question {index + 1}</button>
                  </div>
                </fieldset>
              ))}
              <button type="button" className="button button-outline" disabled={questions.length >= 20} onClick={() => {
                const key = nextQuestion.current++;
                setQuestions((current) => [...current, { key, prompt: "", choices: ["", ""], answer: 0 }]);
              }}>Add question</button>
            </section>
          )}
          <section className="admin-editor-group" aria-labelledby="availability-heading">
            <h2 id="availability-heading">Availability and rights</h2>
            <label className="admin-checkbox"><input type="checkbox" checked={draft.available} onChange={(event) => update("available", event.target.checked)} /> Available when published</label>
            <label className="admin-checkbox"><input type="checkbox" checked={draft.service_payment_required} onChange={(event) => update("service_payment_required", event.target.checked)} /> Requires a separate service payment</label>
            <p className="admin-muted">Fee-bearing activities stay locked. Individual service checkout is unavailable.</p>
            <label className="admin-checkbox"><input type="checkbox" checked={draft.is_demo} onChange={(event) => update("is_demo", event.target.checked)} /> Label as a demonstration activity</label>
            <label className="admin-checkbox"><input type="checkbox" checked={draft.rights_confirmed} onChange={(event) => update("rights_confirmed", event.target.checked)} /> I have confirmed authorization to use this content</label>
          </section>
          {media && (
            <section className="admin-editor-group" aria-labelledby="private-media-heading">
              <h2 id="private-media-heading">Private media</h2>
              <label>Audio or video file<input type="file" ref={fileInput} accept={draft.activity_type === "audio" ? ".mp3,.m4a,.wav" : ".mp4,.webm"} onChange={(event) => setFile(event.target.files?.[0] ?? null)} /></label>
              <button type="button" className="button button-outline" disabled={!file} onClick={upload}>{busy === "upload" ? "Uploading…" : "Upload private media"}</button>
              <p className="admin-muted">Dashboard uploads allow up to 4 MiB. For larger files, upload through the trusted Storage dashboard and enter the private key below.</p>
              <div className="admin-field-grid">
                <label>Private media key<input value={draft.media_key ?? ""} maxLength={240} onChange={(event) => update("media_key", event.target.value || null)} /></label>
                <label>Media type<select value={draft.media_type ?? ""} onChange={(event) => update("media_type", event.target.value || null)}>
                  <option value="">Select a media type</option>
                  {Object.entries(fileTypes).filter(([, type]) => type.startsWith(`${draft.activity_type}/`)).map(([extension, type]) =>
                    <option key={type} value={type}>{extension.toUpperCase()}</option>)}
                </select></label>
              </div>
            </section>
          )}
          <button type="submit" className="button button-primary">{busy === "save" ? "Saving draft…" : "Save draft"}</button>
        </fieldset>
        {!archived && <div className="admin-actions">
          <button type="button" className="button button-outline" aria-expanded={preview} aria-controls="admin-preview" onClick={() => {
            setPreview(!preview);
            if (!preview) requestAnimationFrame(() => previewHeading.current?.focus());
          }}>{preview ? "Hide preview" : "Preview activity"}</button>
        </div>}
        <p role="status" className={notice?.error ? "admin-error" : "admin-success"}>{notice?.text}</p>
      </form>
      <section className="admin-panel admin-preview" id="admin-preview" aria-labelledby="admin-preview-title" hidden={!preview}>
        <h2 ref={previewHeading} id="admin-preview-title" tabIndex={-1}>Activity preview</h2>
        {draft.is_demo && <p className="activity-demo">Demonstration activity</p>}
        <h3>{draft.title || "Untitled activity"}</h3>
        <p>{draft.description}</p>
        <p className="activity-meta">{activityTypeLabels[draft.activity_type]} · {draft.estimated_minutes} min · {draft.reward_points} virtual TP</p>
        <p className="activity-instructions">{draft.instructions}</p>
        {draft.completion_requirements && <p className="activity-instructions">{draft.completion_requirements}</p>}
        {preview && previewUrl && draft.activity_type === "audio" && <audio controls preload="none" src={previewUrl} />}
        {preview && previewUrl && draft.activity_type === "video" && <video controls preload="none" playsInline src={previewUrl} />}
        {supportsQuestions && questions.length > 0 && <>
          <p>Pass mark: {draft.passing_percent}%</p>
          {questions.map((question) => <fieldset key={question.key} className="activity-question" disabled>
            <legend>{question.prompt || "Untitled question"}</legend>
            {question.interaction === "memory" && <p>{question.cue}</p>}
            {question.interaction === "entry" ? <label>Your answer<input /></label> : question.choices.map((choice, index) => <label className="admin-checkbox" key={index}><input type="radio" /> <span>{choice || `Option ${index + 1}`}</span></label>)}
          </fieldset>)}
        </>}
      </section>
    </>
  );
}
