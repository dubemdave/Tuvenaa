import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Tuvenaa — Discover. Participate. Progress.", template: "%s | Tuvenaa" },
  description: "Discover digital activities, practise new skills and track your progress with virtual TunePoints.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <a className="skip-link" href="#main">Skip to content</a>
        {children}
      </body>
    </html>
  );
}
