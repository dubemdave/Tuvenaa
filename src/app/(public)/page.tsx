import { Check, ChevronDown, CircleHelp, ClipboardCheck, Compass, Gem, Send, Sparkles, UserRoundPlus } from "lucide-react";
import Link from "next/link";
import { ActivityCollection } from "@/components/activity-collection";
import { PromoCarousel } from "@/components/promo-carousel";
import { SectionHeading } from "@/components/section-heading";
import { SupportLink } from "@/components/support-link";
import { serviceFeeDisclosure } from "@/lib/activities";
import { membership, questions } from "@/lib/site-content";
import { getTelegramSupportUrl } from "@/lib/support";
import "../home.css";

const steps = [
  { icon: UserRoundPlus, title: "Create an account", description: "Set up your Tuvenaa profile." },
  { icon: Gem, title: "Unlock premium", description: "Make one payment to access the activity library." },
  { icon: Compass, title: "Choose an activity", description: "Pick an available activity from the Premium library." },
  { icon: ClipboardCheck, title: "Complete it", description: "Follow the activity prompts at your own pace." },
  { icon: Sparkles, title: "Collect TunePoints", description: "See your progress grow with virtual points." },
];

export default function HomePage() {
  const hasTelegramSupport = Boolean(getTelegramSupportUrl());

  return (
    <main id="main" className="home-page" tabIndex={-1}>
      <section className="hero" aria-labelledby="hero-title">
        <div className="shell hero-frame">
          <div className="hero-copy">
            <p className="eyebrow"><span className="eyebrow-mark" aria-hidden="true" /> The digital activity club</p>
            <h1 id="hero-title">Make your <span>screen time<br className="hero-break" /> count.</span></h1>
            <p className="hero-description">Listen to original music, practise digital skills, solve learning puzzles and explore short animations. Complete eligible Premium activities to earn virtual TunePoints.</p>
            <div className="hero-actions">
              <Link className="button button-primary" href="/register">Get Started</Link>
              <Link className="button button-outline" href="#activities">Explore Activities</Link>
            </div>
            <p className="hero-note">Individual service fees are separate from Premium membership.</p>
          </div>
          <PromoCarousel />
        </div>
      </section>

      <section id="activities" className="section activity-section" aria-labelledby="activities-title">
        <div className="shell">
          <SectionHeading id="activities-title" label="The activity library" title="Follow your curiosity.">
            {serviceFeeDisclosure}
          </SectionHeading>
          <ActivityCollection />
        </div>
      </section>

      <section id="about" className="section about-section" aria-labelledby="about-title">
        <div className="shell about-frame">
          <div className="category-icon violet"><Compass size={24} aria-hidden="true" /></div>
          <SectionHeading id="about-title" label="About" title="What is TUNEVAA?">
            Tuvenaa offers original listening challenges, remote-work practice, educational games and animated shorts. Guided language activities are planned. Premium has a one-time fee with no recurring subscription.
          </SectionHeading>
        </div>
      </section>

      <section id="how-it-works" className="section steps-section" aria-labelledby="steps-title">
        <div className="shell">
          <SectionHeading id="steps-title" label="How it works" title="From first activity to steady progress.">
            Here’s how membership will work when the platform launches.
          </SectionHeading>
          <ol className="step-grid">
            {steps.map(({ title, description, icon: Icon }) => (
              <li className="step" key={title}>
                <div className="step-icon"><Icon size={23} aria-hidden="true" /></div>
                <h3>{title}</h3>
                <p>{description}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section id="membership" className="section membership-section" aria-labelledby="membership-title">
        <div className="shell membership-frame">
          <div className="membership-copy">
            <SectionHeading id="membership-title" label="Premium membership" title="One payment. More to explore.">
              When checkout opens, one payment unlocks eligible activities and progress tracking. There is no subscription or automatic renewal.
            </SectionHeading>
            <aside className="tune-note" aria-label="About TunePoints">
              <Sparkles size={21} aria-hidden="true" />
              <div>
                <p>Track your activity with TunePoints</p>
                <p>TunePoints are virtual. They have no monetary value and cannot be withdrawn or exchanged for cash.</p>
              </div>
            </aside>
          </div>
          <article className="price-card">
            <p className="plan-name"><Gem size={18} aria-hidden="true" /> Tuvenaa Premium</p>
            <div className="price"><strong>{membership.formattedPrice}</strong><span>one-time fee</span></div>
            <ul>
              {membership.benefits.map((benefit) => <li key={benefit}><Check size={18} aria-hidden="true" />{benefit}</li>)}
            </ul>
            <Link className="button button-primary w-full" href="/register">Create an account</Link>
            <p className="price-note">Sign in to check membership and checkout availability.</p>
          </article>
        </div>
      </section>

      <section id="faq" className="section faq-section" aria-labelledby="faq-title">
        <div className="shell split-grid faq-grid">
          <SectionHeading id="faq-title" label="FAQ" title="Good to know.">
            Answers about membership, activities and TunePoints.
          </SectionHeading>
          <div className="faq-list">
            {questions.map(({ question, answer }) => (
              <details key={question} name="tuvenaa-faq">
                <summary>{question}<ChevronDown size={19} aria-hidden="true" /></summary>
                <p>{answer}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section id="support" className="support-section" aria-labelledby="support-title">
        <div className="shell">
          <div className="support-card">
            <div className="category-icon mint">{hasTelegramSupport ? <Send size={22} aria-hidden="true" /> : <CircleHelp size={22} aria-hidden="true" />}</div>
            <div>
              <h2 id="support-title">Contact and support</h2>
              <p>{hasTelegramSupport ? "Questions about Tuvenaa? Contact our support team on Telegram." : "For help with Tuvenaa, see the FAQ."}</p>
            </div>
            <SupportLink className="button button-outline" />
          </div>
        </div>
      </section>
    </main>
  );
}
