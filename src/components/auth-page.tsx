import { ArrowLeft, KeyRound, LogIn, UserRoundPlus } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { AccountForm, type AuthMode } from "@/components/account-form";
import { unavailableMessage } from "@/lib/account/validation";
import { promotionalImages } from "@/lib/promotional-images";

const authContent = {
  login: { title: "Welcome back.", description: "Sign in to your Tuvenaa account.", icon: LogIn },
  register: { title: "Create your account.", description: "Start with a free account. You’ll confirm your email after registering.", icon: UserRoundPlus },
  "forgot-password": { title: "Forgot your password?", description: "Enter your email address to request a password reset link.", icon: KeyRound },
  "reset-password": { title: "Set a new password.", description: "Choose a new password for your Tuvenaa account.", icon: KeyRound },
} as const;

export function AuthPage({ mode, enabled, notice }: { mode: AuthMode; enabled: boolean; notice?: string }) {
  const { title, description, icon: Icon } = authContent[mode];

  return (
    <main id="main" tabIndex={-1} className="auth-main">
      <div className="shell auth-shell">
        <Link className="back-link" href="/"><ArrowLeft size={17} aria-hidden="true" /> Back to home</Link>
        <div className="auth-grid">
          <aside className="auth-aside auth-image-panel" aria-label="About Tuvenaa">
            <Image src={promotionalImages.music.src} alt={promotionalImages.music.alt} fill sizes="430px" />
            <div className="auth-image-copy"><p>Make your <span>screen time count.</span></p></div>
          </aside>
          <section className="auth-card" aria-labelledby="auth-title">
            <div className="category-icon violet"><Icon size={22} aria-hidden="true" /></div>
            <h1 id="auth-title">{title}</h1>
            <p className="auth-description">{description}</p>
            {notice && <p className="auth-notice" role="status">{notice}</p>}
            {!enabled && !notice && <p className="auth-notice">{unavailableMessage}</p>}
            <AccountForm mode={mode} enabled={enabled} />
            <div className="auth-links">
              {mode === "login" && <Link href="/forgot-password">Forgot password?</Link>}
              {mode === "reset-password" && !enabled && <Link href="/forgot-password">Request a new reset link</Link>}
              {mode === "login" ? <p>New to Tuvenaa? <Link href="/register">Sign up</Link></p> : <p>{mode === "register" && "Already a member? "}<Link href="/login">{mode === "register" ? "Sign in" : "Back to sign in"}</Link></p>}
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}
