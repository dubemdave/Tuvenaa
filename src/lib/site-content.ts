export const navigation = [
  { href: "/#activities", label: "Activities" },
  { href: "/#about", label: "About" },
  { href: "/#how-it-works", label: "How it works" },
  { href: "/#membership", label: "Membership" },
  { href: "/#faq", label: "FAQ" },
] as const;

export const membership = {
  formattedPrice: "₦6,500",
  benefits: ["Access to all five activity categories when available", "Virtual TunePoints for completed activities", "A record of your activity progress"],
} as const;

export const questions = [
  { question: "What are TunePoints?", answer: "TunePoints are virtual progress points. New customer accounts receive a one-time welcome reward of 20 TunePoints. Points have no monetary value and cannot be withdrawn or exchanged for cash." },
  { question: "Is the membership fee recurring?", answer: "Premium costs ₦6,500 as a single payment, with no subscription or automatic renewal. Sign in to check checkout availability." },
  { question: "Does membership include individual service fees?", answer: "Individual services have separate fees, listed on the activity cards. These fees are separate from the ₦6,500 one-time Premium membership. Service bookings and payments are currently unavailable." },
  { question: "Does the Remote Job category offer jobs?", answer: "Remote Job contains practice activities for developing remote-work skills. Tuvenaa does not provide job placements or paid work." },
  { question: "How do I create an account?", answer: "When registration is open, select Get Started and verify your email address after registering." },
] as const;
