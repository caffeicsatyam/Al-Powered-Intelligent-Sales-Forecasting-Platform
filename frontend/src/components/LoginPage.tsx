import { useState, type FormEvent } from "react";
import { ArrowLeft, ArrowRight, Lock, Mail } from "lucide-react";
import { useTheme } from "../context/ThemeContext";
import { BrandEmblem } from "./Icons";
import { ThemeToggle } from "./ThemeToggle";
import "./landing/unifiedBrand.css";

interface LoginPageProps {
  initialEmail: string;
  onBack: () => void;
  onContinue: (email: string) => void;
}

export function LoginPage({ initialEmail, onBack, onContinue }: LoginPageProps) {
  const { resolvedTheme } = useTheme();
  const [email, setEmail] = useState(initialEmail);
  const [error, setError] = useState<string | null>(null);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !trimmedEmail.includes("@")) {
      setError("Enter a valid work email address to continue.");
      return;
    }
    onContinue(trimmedEmail);
  }

  const isDark = resolvedTheme === "dark";

  return (
    <main className="sg-unified-page flex min-h-screen flex-col">
      <header className="sg-glass-header sticky top-0 z-20 flex h-16 items-center justify-between px-5 sm:px-8">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2.5 text-sm font-semibold tracking-tight transition-opacity hover:opacity-85"
        >
          <BrandEmblem size={28} variant={isDark ? "cosmic" : "default"} />
          <span>SalesGenie AI</span>
        </button>

        <div className="flex items-center gap-3">
          <ThemeToggle compact />
          <button
            type="button"
            onClick={onBack}
            className="sg-cta-ghost inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium"
          >
            <ArrowLeft size={13} aria-hidden="true" />
            Overview
          </button>
        </div>
      </header>

      <div className="relative z-10 mx-auto flex w-full max-w-6xl flex-1 items-center justify-center px-5 py-10 sm:px-8">
        {/* Cohesive frosted glass sign-in card */}
        <section
          className="sg-glass-panel w-full max-w-md rounded-2xl p-7 sm:p-9"
          aria-labelledby="login-title"
        >
          <div className="flex items-center gap-3">
            <BrandEmblem size={36} variant={isDark ? "cosmic" : "default"} />
            <div className="flex flex-col">
              <strong
                className="text-base font-semibold tracking-tight"
                style={{ color: "var(--ink-primary)" }}
              >
                SalesGenie AI
              </strong>
              <span
                className="text-xs"
                style={{ color: "var(--ink-muted)" }}
              >
                Revenue Forecasting Suite
              </span>
            </div>
          </div>

          <div className="mt-7 mb-6">
            <div
              className="mb-3 inline-flex h-10 w-10 items-center justify-center rounded-xl border"
              style={{
                backgroundColor: "var(--accent-tint)",
                borderColor: "var(--accent-tint-border)",
                color: "var(--accent-ink)",
              }}
            >
              <Lock size={17} aria-hidden="true" />
            </div>
            <h1
              id="login-title"
              className="text-2xl font-semibold tracking-[-0.025em]"
              style={{ color: "var(--ink-primary)" }}
            >
              Enter your workspace
            </h1>
            <p
              className="mt-2 text-sm leading-relaxed"
              style={{ color: "var(--ink-secondary)" }}
            >
              Sign in with your work email to continue. This starts a local demo
              session until authentication is connected.
            </p>
          </div>

          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <div>
              <label
                htmlFor="operator-email"
                className="mb-1.5 block text-xs font-medium"
                style={{ color: "var(--ink-secondary)" }}
              >
                Work email
              </label>
              <div className="relative flex items-center">
                <Mail
                  size={16}
                  aria-hidden="true"
                  className="pointer-events-none absolute left-3.5"
                  style={{ color: "var(--ink-muted)" }}
                />
                <input
                  id="operator-email"
                  type="email"
                  className="h-11 w-full rounded-xl border pl-10 pr-3.5 text-sm outline-none transition-colors"
                  style={{
                    backgroundColor: isDark ? "rgba(5, 12, 16, 0.7)" : "rgba(255, 255, 255, 0.9)",
                    borderColor: error ? "var(--signal-critical)" : "var(--border-strong)",
                    color: "var(--ink-primary)",
                  }}
                  placeholder="name@company.com"
                  value={email}
                  onChange={(event) => {
                    setEmail(event.target.value);
                    setError(null);
                  }}
                  autoComplete="email"
                  autoFocus
                />
              </div>
              {error && (
                <p
                  className="mt-2 text-xs font-medium"
                  style={{ color: "var(--signal-critical)" }}
                  role="alert"
                >
                  {error}
                </p>
              )}
            </div>

            <button
              type="submit"
              className="sg-cta-orange inline-flex h-11 w-full items-center justify-center gap-2 rounded-full text-sm font-semibold"
            >
              Continue to workspace
              <ArrowRight size={16} aria-hidden="true" />
            </button>
          </form>

          <div
            className="mt-6 flex items-center justify-between border-t pt-4 text-xs"
            style={{
              borderColor: "var(--border-hairline)",
              color: "var(--ink-muted)",
            }}
          >
            <span>Local session preview</span>
            <button
              type="button"
              onClick={onBack}
              className="font-medium underline-offset-4 transition-colors hover:underline"
              style={{ color: "var(--signal-positive)" }}
            >
              Back to landing page
            </button>
          </div>
        </section>
      </div>
    </main>
  );
}
