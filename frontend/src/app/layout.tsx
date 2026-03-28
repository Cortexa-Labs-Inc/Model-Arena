import type { Metadata } from "next";
import { Inter, Playfair_Display } from "next/font/google";
import "./globals.css";
import "katex/dist/katex.min.css";
import { Providers } from "./providers";
import { Nav } from "@/components/Nav";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const playfair = Playfair_Display({
  subsets: ["latin"],
  variable: "--font-playfair",
  weight: ["400", "500", "600", "700", "800"],
  style: ["normal", "italic"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "Model Arena — Adversarial Robustness Benchmarking",
  description:
    "Submit your AI model, survive industry-standard adversarial attacks, and claim the leaderboard. Community-driven. Open source.",
  openGraph: {
    title: "Model Arena",
    description: "Adversarial robustness benchmarking for every AI model.",
    type: "website",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${playfair.variable}`}>
      <body className="min-h-screen font-sans antialiased">
        <Providers>
          <Nav />
          <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
            {children}
          </main>
          <footer className="mt-24 py-10" style={{ borderTop: "1px solid var(--border)" }}>
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-sm" style={{ color: "var(--text-3)" }}>
              <div className="flex items-center gap-2">
                <span className="font-semibold" style={{ color: "var(--text-2)" }}>Model Arena</span>
                <span>·</span>
                <span>Open-source adversarial robustness benchmarking</span>
              </div>
              <div className="flex items-center gap-5">
                <a href="https://github.com/your-org/model-arena" target="_blank" rel="noreferrer" className="transition-colors hover:text-[var(--text)]">GitHub</a>
                <a href="/attacks" className="transition-colors hover:text-[var(--text)]">Attacks</a>
                <a href="/leaderboard" className="transition-colors hover:text-[var(--text)]">Leaderboard</a>
                <span>MIT License</span>
              </div>
            </div>
          </footer>
        </Providers>
      </body>
    </html>
  );
}
