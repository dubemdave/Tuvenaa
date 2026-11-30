import type { PaymentStatus, MembershipPayment } from "@/lib/payments/model";

export type ApplicationRole = "customer" | "administrator";
export type MembershipStatus = "free" | "premium";
export type ActivityType = "text" | "quiz" | "written" | "audio" | "video";
export type SubmissionStatus = "submitted" | "under_review" | "rejected" | "completed";
export type QuizQuestion = { prompt: string; choices: string[]; interaction?: "entry" | "pictures" | "memory"; cue?: string };
export type ActivityResponse = { text: string } | { choices: (number | string)[] };
export type ActivityContent = {
  instructions: string; questions: QuizQuestion[]; media_key: string | null; media_type: string | null;
  completion_requirements: string | null; passing_percent: number;
};
export type Activity = {
  id: string;
  category_id: string;
  title: string;
  description: string;
  activity_type: ActivityType;
  reward_points: number;
  estimated_minutes: number;
  available: boolean;
  published: boolean;
  service_payment_required: boolean;
  is_demo: boolean;
  revision: number;
  created_at: string;
  updated_at: string;
  archived_at: string | null;
};
export type ActivitySubmission = {
  id: string;
  user_id: string;
  activity_id: string;
  activity_title: string;
  request_id: string;
  status: SubmissionStatus;
  response: ActivityResponse;
  reward_points: number;
  activity_revision: number;
  review_note: string | null;
  created_at: string;
  assessed_at: string | null;
  review_requirements: string | null;
  review_category_id: string | null;
  reviewed_by: string | null;
  reviewed_at: string | null;
};
export type ActivityCompletion = {
  id: string;
  user_id: string;
  activity_id: string;
  submission_id: string;
  activity_title: string;
  points_awarded: number;
  completed_at: string;
};
export type TunePointEvent = {
  user_id: string;
  event_key: string;
  points: number;
  created_at: string;
  transaction_type: "welcome" | "opening_balance" | "activity_completion";
  activity_id: string | null;
  submission_id: string | null;
};
export type ActivityDraft = Pick<Activity, "category_id" | "title" | "description" | "activity_type" |
  "reward_points" | "estimated_minutes" | "available" | "service_payment_required" | "is_demo"> &
  ActivityContent & { answer_key: number[]; rights_confirmed: boolean; expected_revision?: number };
export type ReviewDecision = "under_review" | "approve" | "reject";
export type SubmissionResult = { id: string; status: SubmissionStatus };
export type ActivityStatistics = { today_completed: number; pending_submissions: number };
export type AccountStatus = "verified" | "pending_verification" | "restricted";
export type AdministratorCustomer = Pick<AccountAccess, "user_id" | "membership" | "membership_suspended_at" |
  "membership_activated_at" | "tune_points" | "completed_activities"> &
  Pick<Profile, "full_name" | "username" | "phone" | "created_at"> & { email: string | null; account_status: AccountStatus };
export type MembershipAccessEvent = {
  id: string; action: "suspended" | "restored" | "activated"; reason: string; actor_name: string | null; created_at: string;
};
export type AdministratorAudit = {
  id: string; actor_id: string | null; actor_name: string | null; operation: string; target_id: string;
  details: Record<string, string | number | boolean | null>; created_at: string;
};
export type AdministratorSubmissionSummary = Pick<ActivitySubmission, "id" | "user_id" | "activity_id" |
  "activity_title" | "status" | "created_at"> & { customer_name: string; customer_username: string; category_id: string };
export type AdministratorSubmission = AdministratorSubmissionSummary &
  Pick<ActivitySubmission, "reward_points" | "activity_revision" | "assessed_at" | "review_note" |
  "reviewed_by" | "reviewed_at" | "response" | "review_requirements"> &
  { customer_email: string | null; reviewer_name: string | null };
export type AdministratorOverview = {
  counts: Record<"customers" | "free_members" | "premium_members" | "published_activities" |
    "draft_activities" | "completed_activities" | "pending_submissions", number>;
  customers: Pick<AdministratorCustomer, "user_id" | "full_name" | "username" | "membership" | "created_at">[];
  submissions: Pick<AdministratorSubmissionSummary, "id" | "activity_title" | "customer_name" | "status" | "created_at">[];
  audit: AdministratorAudit[];
};
export type AdministratorCustomerDetail = {
  customer: AdministratorCustomer;
  completion_total: number; points_total: number; membership_total: number;
  completions: Pick<ActivityCompletion, "id" | "activity_title" | "points_awarded" | "completed_at">[];
  points: Pick<TunePointEvent, "event_key" | "points" | "transaction_type" | "created_at">[];
  membership_history: MembershipAccessEvent[];
};
export type AdministratorPage<T> = { rows: T[]; total: number };

type ReadOnlyTable<T> = { Row: T; Insert: never; Update: never; Relationships: [] };

export type Profile = {
  user_id: string;
  full_name: string;
  username: string;
  phone: string | null;
  created_at: string;
  updated_at: string;
};

export type AccountAccess = {
  user_id: string;
  role: ApplicationRole;
  membership: MembershipStatus;
  tune_points: number;
  completed_activities: number;
  membership_suspended_at: string | null;
  membership_activated_at: string | null;
};

type Acceptance = {
  user_id: string;
  terms_version: string;
  privacy_version: string;
  accepted_at: string;
};

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: Profile;
        Insert: never;
        Update: Partial<Pick<Profile, "full_name" | "username" | "phone">>;
        Relationships: [];
      };
      account_access: { Row: AccountAccess; Insert: never; Update: never; Relationships: [] };
      terms_acceptances: { Row: Acceptance; Insert: never; Update: never; Relationships: [] };
      tune_point_events: ReadOnlyTable<TunePointEvent>;
      activity_categories: ReadOnlyTable<{ id: string; title: string; position: number }>;
      activities: ReadOnlyTable<Activity>;
      activity_submissions: ReadOnlyTable<ActivitySubmission>;
      activity_completions: ReadOnlyTable<ActivityCompletion>;
      membership_test_payments: ReadOnlyTable<MembershipPayment>;
      membership_live_payments: ReadOnlyTable<MembershipPayment>;
      administrator_audit: ReadOnlyTable<{
        id: string; actor_id: string | null; operation: string; target_id: string;
        details: Record<string, string | number | boolean>; created_at: string;
      }>;
    };
    Views: Record<never, never>;
    Functions: {
      has_my_test_premium: { Args: Record<never, never>; Returns: boolean };
      manual_membership_transfer_available: { Args: { p_customer: string }; Returns: boolean };
      manual_membership_confirmation_open: { Args: Record<never, never>; Returns: boolean };
      confirm_manual_membership_transfer: {
        Args: { p_customer: string; p_bank_reference: string; p_note: string; p_confirmed: boolean };
        Returns: { activated_at: string };
      };
      live_membership_checkout_open: { Args: Record<never, never>; Returns: boolean };
      reserve_live_membership_payment: Database["public"]["Functions"]["reserve_test_membership_payment"];
      record_live_membership_checkout: Database["public"]["Functions"]["record_test_membership_checkout"];
      record_live_membership_result: Database["public"]["Functions"]["record_test_membership_result"];
      reserve_test_membership_payment: {
        Args: { p_user: string; p_reference: string };
        Returns: { payment: MembershipPayment; initialize: boolean };
      };
      record_test_membership_checkout: { Args: { p_reference: string; p_url: string }; Returns: boolean };
      record_test_membership_result: {
        Args: {
          p_reference: string; p_state: Exclude<PaymentStatus, "pending">;
          p_domain?: string; p_amount?: number; p_currency?: string; p_email?: string; p_user?: string;
        };
        Returns: PaymentStatus | null;
      };
      save_activity: { Args: { p_activity: string | null; p_data: ActivityDraft }; Returns: string };
      import_starter_activity: { Args: { p_key: string; p_data: ActivityDraft }; Returns: { id: string; created: boolean } };
      set_activity_publication: { Args: { p_activity: string; p_published: boolean }; Returns: string };
      get_activity_content: { Args: { p_activity: string }; Returns: ActivityContent | null };
      submit_activity: {
        Args: { p_activity: string; p_request: string; p_response: ActivityResponse; p_revision: number };
        Returns: SubmissionResult;
      };
      review_activity_submission: {
        Args: { p_submission: string; p_decision: ReviewDecision; p_note?: string };
        Returns: SubmissionResult;
      };
      list_activity_submissions: { Args: { p_status: SubmissionStatus; p_offset: number }; Returns: ActivitySubmission[] };
      get_activity_admin_draft: { Args: { p_activity: string }; Returns: Activity & ActivityDraft };
      get_activity_dashboard: { Args: Record<never, never>; Returns: ActivityStatistics | null };
      archive_activity: { Args: { p_activity: string; p_reason: string }; Returns: string };
      set_membership_access: {
        Args: { p_customer: string; p_suspended: boolean; p_reason: string }; Returns: { suspended_at: string | null };
      };
      get_admin_overview: { Args: Record<never, never>; Returns: AdministratorOverview };
      list_admin_customers: {
        Args: { p_search: string; p_membership: string; p_status: string; p_page: number };
        Returns: AdministratorPage<AdministratorCustomer>;
      };
      get_admin_customer: { Args: { p_customer: string; p_page: number }; Returns: AdministratorCustomerDetail | null };
      list_admin_submissions: {
        Args: { p_status: string; p_customer: string; p_category: string; p_page: number };
        Returns: AdministratorPage<AdministratorSubmissionSummary>;
      };
      get_admin_submission: { Args: { p_submission: string }; Returns: AdministratorSubmission | null };
      list_admin_audit: { Args: { p_page: number }; Returns: AdministratorPage<AdministratorAudit> };
    };
    Enums: { application_role: ApplicationRole; membership_status: MembershipStatus };
    CompositeTypes: Record<never, never>;
  };
};
