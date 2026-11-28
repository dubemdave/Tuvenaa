"use client";

import { useActionState } from "react";
import { FormFeedback, ProfileFields } from "@/components/account-form";
import { updateProfile } from "@/lib/account/actions";
import { initialFormState } from "@/lib/account/validation";
import type { Profile } from "@/lib/supabase/database";

export function ProfileForm({ profile }: { profile: Pick<Profile, "full_name" | "username" | "phone"> }) {
  const [state, submit, pending] = useActionState(updateProfile, initialFormState);

  return (
    <form className="auth-form portal-profile-form" action={submit} aria-busy={pending}>
      <ProfileFields initial={profile} />
      <button type="submit" className="button button-primary" disabled={pending}>
        {pending ? "Saving…" : "Save profile"}
      </button>
      <FormFeedback state={state} />
    </form>
  );
}
