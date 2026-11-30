export const policyVersion = "1.0";
export const passwordMinLength = 12;
export const passwordMaxLength = 72;

export type FormState =
  | { status: "idle"; message: "" }
  | { status: "error" | "success" | "notice"; message: string };

export const initialFormState: FormState = { status: "idle", message: "" };
export const unavailableMessage = "Account services are unavailable until the Supabase connection is configured.";
export const demoRegistrationMessage = "Registration and confirmation emails are unavailable in this demo. Use a provided demo account to sign in.";
export type ConfirmationType = "signup" | "recovery";

export function isConfirmationType(value: unknown): value is ConfirmationType {
  return value === "signup" || value === "recovery";
}

export function isConfirmationToken(value: unknown): value is string {
  return typeof value === "string" && /^[a-zA-Z0-9_-]{16,256}$/.test(value);
}

export function formValue(form: FormData, key: string) {
  const value = form.get(key);
  return typeof value === "string" ? value : "";
}

export function readEmail(form: FormData) {
  const email = formValue(form, "email").trim().toLowerCase();
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : null;
}

export function readProfile(form: FormData): { error: string } | {
  profile: { full_name: string; username: string; phone: string | null };
} {
  const fullName = formValue(form, "fullName").trim();
  const username = formValue(form, "username").trim().toLowerCase();
  const phone = formValue(form, "phone").trim();

  if (fullName.length < 2 || fullName.length > 100 || /[\p{Cc}]/u.test(fullName)) {
    return { error: "Enter a full name between 2 and 100 characters." } as const;
  }
  if (!/^[a-z0-9_]{3,24}$/.test(username)) {
    return { error: "Choose a username with 3–24 letters, numbers or underscores." } as const;
  }
  if (phone && !/^\+[1-9][0-9]{7,14}$/.test(phone)) {
    return { error: "Enter a phone number with its country code, for example +2348012345678." } as const;
  }
  return { profile: { full_name: fullName, username, phone: phone || null } } as const;
}

export function readNewPassword(form: FormData): { error: string } | { password: string } {
  const password = formValue(form, "password");
  if (password.length < passwordMinLength || new TextEncoder().encode(password).length > passwordMaxLength) {
    return { error: "Use at least 12 characters and at most 72 bytes for your password." } as const;
  }
  if (password !== formValue(form, "confirmPassword")) {
    return { error: "The two passwords do not match." } as const;
  }
  return { password } as const;
}
