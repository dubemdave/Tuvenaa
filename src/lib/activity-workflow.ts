import { activities } from "@/lib/activities";
import type { ActivityDraft, ActivityResponse, ActivityType, ReviewDecision, SubmissionStatus } from "@/lib/supabase/database";

export const activityTypeLabels: Record<ActivityType, string> = {
  text: "Text exercise", quiz: "Multiple-choice quiz", written: "Written response",
  audio: "Audio activity", video: "Video activity",
};

export const submissionLabels: Record<SubmissionStatus, string> = {
  submitted: "Submitted", under_review: "Under review", rejected: "Rejected", completed: "Completed",
};

export const lagosDate = new Intl.DateTimeFormat("en-NG", { dateStyle: "medium", timeZone: "Africa/Lagos" });

export function getActivityCategory(id: string) {
  return activities.find((category) => category.id === id);
}

export function isUuid(value: unknown): value is string {
  return typeof value === "string" && /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(value);
}

export function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function text(value: unknown, min: number, max: number) {
  const parsed = typeof value === "string" ? value.trim() : "";
  return parsed.length >= min && parsed.length <= max ? parsed : null;
}

function integer(value: unknown, min: number, max: number): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= min && value <= max;
}

export function isSubmissionStatus(value: unknown): value is SubmissionStatus {
  return typeof value === "string" && Object.hasOwn(submissionLabels, value);
}

export function isReviewDecision(value: unknown): value is ReviewDecision {
  return value === "under_review" || value === "approve" || value === "reject";
}

function isActivityType(value: unknown): value is ActivityType {
  return typeof value === "string" && Object.hasOwn(activityTypeLabels, value);
}

export function isActivityMediaKey(value: unknown): value is string {
  return typeof value === "string" && value.length <= 240 &&
    /^[A-Za-z0-9_-]+(?:\/[A-Za-z0-9_-]+)*\.(?:mp3|m4a|wav|mp4|webm)$/.test(value);
}

export function isActivityMediaType(value: unknown): value is string {
  return typeof value === "string" && ["audio/mpeg", "audio/mp4", "audio/wav", "video/mp4", "video/webm"].includes(value);
}

export function parseActivityDraft(value: unknown): ActivityDraft | null {
  if (!isObject(value)) return null;
  const { category_id, activity_type, reward_points, estimated_minutes, available, service_payment_required,
    is_demo, rights_confirmed, media_key, media_type, questions = [], answer_key = [] } = value;
  const passingPercent = value.passing_percent ?? 100;
  const requirements = value.completion_requirements;
  const expected = value.expected_revision;
  const title = text(value.title, 3, 120);
  const description = text(value.description, 3, 800);
  const instructions = text(value.instructions, 3, 12000);
  if (!title || !description || !instructions || typeof category_id !== "string" || !getActivityCategory(category_id) ||
      !isActivityType(activity_type) || !integer(reward_points, 0, 1000) || !integer(estimated_minutes, 1, 720) ||
      typeof available !== "boolean" || typeof service_payment_required !== "boolean" ||
      typeof is_demo !== "boolean" || typeof rights_confirmed !== "boolean" ||
      !integer(passingPercent, 1, 100) || (!["quiz", "audio", "video"].includes(activity_type) && passingPercent !== 100) ||
      (requirements != null && (typeof requirements !== "string" || requirements.trim().length > 1200)) ||
      (expected !== undefined && !integer(expected, 1, 2147483647)) ||
      !Array.isArray(questions) || !Array.isArray(answer_key)) return null;
  const mediaKey = isActivityMediaKey(media_key) ? media_key : null;
  const mediaType = isActivityMediaType(media_type) ? media_type : null;
  if ((media_key != null || media_type != null) && (!mediaKey || !mediaType ||
      !mediaType.startsWith(`${activity_type}/`))) return null;

  const parsedQuestions: ActivityDraft["questions"] = [];
  const parsedAnswers: number[] = [];
  if (activity_type === "quiz" || ((activity_type === "audio" || activity_type === "video") && questions.length)) {
    if (questions.length < 1 || questions.length > 20 || answer_key.length !== questions.length) return null;
    for (const [index, question] of questions.entries()) {
      if (!isObject(question) || !Array.isArray(question.choices) || question.choices.length > 6) return null;
      const { interaction } = question;
      if (interaction !== undefined && interaction !== "entry" && interaction !== "pictures" && interaction !== "memory") return null;
      if (question.choices.length < (interaction === "entry" ? 1 : 2)) return null;
      const prompt = text(question.prompt, 1, 500);
      const choices = question.choices.map((choice) => text(choice, 1, 300));
      const answer = answer_key[index];
      const cue = interaction === "memory" ? text(question.cue, 1, 300) : null;
      if (interaction === "memory" && !cue) return null;
      if (!prompt || !choices.every((choice): choice is string => choice !== null) || !integer(answer, 0, choices.length - 1)) return null;
      parsedQuestions.push({ prompt, choices, ...(interaction ? { interaction } : {}), ...(cue ? { cue } : {}) });
      parsedAnswers.push(answer);
    }
  } else if (questions.length || answer_key.length || passingPercent !== 100) return null;

  return { category_id, title, description, instructions, activity_type, reward_points, estimated_minutes, available,
    service_payment_required, is_demo, rights_confirmed, media_key: mediaKey, media_type: mediaType,
    questions: parsedQuestions, answer_key: parsedAnswers, completion_requirements: typeof requirements === "string" ? requirements.trim() || null : null,
    passing_percent: passingPercent, ...(typeof expected === "number" ? { expected_revision: expected } : {}) };
}

export function parseSubmission(value: unknown): { requestId: string; revision: number; response: ActivityResponse } | null {
  if (!isObject(value) || !isUuid(value.requestId) || !integer(value.revision, 1, 2147483647) || !isObject(value.response)) return null;
  const { requestId, revision, response } = value;
  if (Array.isArray(response.choices) && response.choices.length >= 1 && response.choices.length <= 20 &&
      response.choices.every((choice) => integer(choice, 0, 5) || text(choice, 1, 300) !== null)) {
    return { requestId, revision, response: { choices: response.choices.map((choice) => typeof choice === "string" ? choice.trim() : choice) } };
  }
  const submittedText = text(response.text, 1, 4000);
  return submittedText ? { requestId, revision, response: { text: submittedText } } : null;
}
