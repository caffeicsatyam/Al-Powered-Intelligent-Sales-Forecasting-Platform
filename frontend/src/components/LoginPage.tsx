import { useState, type FormEvent } from "react";
import { ArrowLeft, ArrowRight, CheckCircle2, Eye, EyeOff, Lock, Mail, User } from "lucide-react";
import { api, ApiError } from "../api/client";
import { useTheme } from "../context/ThemeContext";
import type { AuthUser } from "../types/sales";
import { BrandEmblem } from "./Icons";
import { ThemeToggle } from "./ThemeToggle";
import "./landing/unifiedBrand.css";

interface LoginPageProps {
  initialEmail: string;
  onBack: () => void;
  onAuthenticated: (user: AuthUser) => void;
}

type AuthMode = "login" | "register";

export function LoginPage({
  initialEmail,
  onBack,
  onAuthenticated,
}: LoginPageProps) {
  const { resolvedTheme } = useTheme();
  const [mode, setMode] = useState<AuthMode>("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState(initialEmail);
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [createdEmail, setCreatedEmail] = useState<string | null>(null);
  const [signupNotice, setSignupNotice] = useState<string | null>(null);

  const isDark = resolvedTheme === "dark";
  const isRegister = mode === "register";

  const switchMode = (nextMode: AuthMode): void => {
    setMode(nextMode);
    setError(null);
    if (nextMode === "register") {
      setSignupNotice(null);
      setCreatedEmail(null);
    }
    if (nextMode === "login" && createdEmail) {
      setEmail(createdEmail);
      setPassword("");
      setSignupNotice(`Account created for ${createdEmail}. Sign in to continue.`);
      setCreatedEmail(null);
    }
  };

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    const trimmedName = name.trim();
    const trimmedEmail = email.trim().toLowerCase();

    if (isRegister && trimmedName.length < 2) {
      setError("Enter your full name (at least 2 characters).");
      return;
    }
    if (!trimmedEmail || !trimmedEmail.includes("@")) {
      setError("Enter a valid work email address.");
      return;
    }
    if (isRegister && password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    if (!password) {
      setError("Enter your password to continue.");
      return;
    }

    setSubmitting(true);
    setError(null);
    setSignupNotice(null);

    try {
      if (isRegister) {
        const created = await api.register({
          name: trimmedName,
          email: trimmedEmail,
          password,
        });
        setName("");
        setPassword("");
        setShowPassword(false);
        setCreatedEmail(created.email);
        return;
      }
      const session = await api.login({
        email: trimmedEmail,
        password,
      });
      onAuthenticated(session.user);
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.detail);
      } else {
        setError("Unable to reach the authentication server. Please try again.");
      }
    } finally {
      setSubmitting(false);
    }
  }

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
              <span className="text-xs" style={{ color: "var(--ink-muted)" }}>
                Revenue Forecasting Suite
              </span>
            </div>
          </div>

          <div
            className="mt-6 grid grid-cols-2 rounded-xl border p-1"
            style={{
              backgroundColor: isDark ? "rgba(5, 12, 16, 0.55)" : "var(--bg-surface-subtle)",
              borderColor: "var(--border-hairline)",
            }}
            role="tablist"
            aria-label="Authentication mode"
          >
            <button
              type="button"
              role="tab"
              aria-selected={!isRegister}
              onClick={() => switchMode("login")}
              className="rounded-lg py-2 text-xs font-semibold transition-colors"
              style={{
                backgroundColor: !isRegister
                  ? isDark
                    ? "rgba(22, 43, 55, 0.95)"
                    : "var(--bg-surface)"
                  : "transparent",
                color: !isRegister ? "var(--ink-primary)" : "var(--ink-muted)",
              }}
            >
              Sign in
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={isRegister}
              onClick={() => switchMode("register")}
              className="rounded-lg py-2 text-xs font-semibold transition-colors"
              style={{
                backgroundColor: isRegister
                  ? isDark
                    ? "rgba(22, 43, 55, 0.95)"
                    : "var(--bg-surface)"
                  : "transparent",
                color: isRegister ? "var(--ink-primary)" : "var(--ink-muted)",
              }}
            >
              Create account
            </button>
          </div>

          <div className="mt-6 mb-5">
            <div
              className="mb-3 inline-flex h-10 w-10 items-center justify-center rounded-xl border"
              style={{
                backgroundColor: createdEmail
                  ? "var(--signal-positive-bg)"
                  : "var(--accent-tint)",
                borderColor: createdEmail
                  ? "var(--signal-positive-border)"
                  : "var(--accent-tint-border)",
                color: createdEmail ? "var(--signal-positive)" : "var(--accent-ink)",
              }}
            >
              {createdEmail ? (
                <CheckCircle2 size={18} aria-hidden="true" />
              ) : (
                <Lock size={17} aria-hidden="true" />
              )}
            </div>
            <h1
              id="login-title"
              className="text-2xl font-semibold tracking-[-0.025em]"
              style={{ color: "var(--ink-primary)" }}
            >
              {createdEmail
                ? "Account created"
                : isRegister
                  ? "Create your workspace account"
                  : "Sign in to your workspace"}
            </h1>
            <p
              className="mt-2 text-sm leading-relaxed"
              style={{ color: "var(--ink-secondary)" }}
            >
              {createdEmail
                ? `Your account for ${createdEmail} is ready. Go to sign in to access your workspace.`
                : isRegister
                  ? "Register with your work email to access live scoring, forecasts, and CRM sync."
                  : "Use your registered email and password to continue to SalesGenie AI."}
            </p>
          </div>

          {createdEmail ? (
            <div className="space-y-4" role="status" aria-live="polite">
              <div
                className="rounded-xl border px-4 py-3 text-sm"
                style={{
                  backgroundColor: "var(--signal-positive-bg)",
                  borderColor: "var(--signal-positive-border)",
                  color: "var(--signal-positive)",
                }}
              >
                Registration complete. You can now sign in with your email and password.
              </div>
              <button
                type="button"
                onClick={() => switchMode("login")}
                className="sg-cta-orange inline-flex h-11 w-full items-center justify-center gap-2 rounded-full text-sm font-semibold"
              >
                Go to sign in
                <ArrowRight size={16} aria-hidden="true" />
              </button>
            </div>
          ) : (
          <form onSubmit={(e) => void handleSubmit(e)} noValidate className="space-y-4">
            {signupNotice && !isRegister && (
              <div
                className="rounded-xl border px-3.5 py-2.5 text-xs font-medium"
                style={{
                  backgroundColor: "var(--signal-positive-bg)",
                  borderColor: "var(--signal-positive-border)",
                  color: "var(--signal-positive)",
                }}
                role="status"
                aria-live="polite"
              >
                {signupNotice}
              </div>
            )}
            {isRegister && (
              <div>
                <label
                  htmlFor="operator-name"
                  className="mb-1.5 block text-xs font-medium"
                  style={{ color: "var(--ink-secondary)" }}
                >
                  Full name
                </label>
                <div className="relative flex items-center">
                  <User
                    size={16}
                    aria-hidden="true"
                    className="pointer-events-none absolute left-3.5"
                    style={{ color: "var(--ink-muted)" }}
                  />
                  <input
                    id="operator-name"
                    type="text"
                    className="h-11 w-full rounded-xl border pl-10 pr-3.5 text-sm outline-none transition-colors"
                    style={{
                      backgroundColor: isDark ? "rgba(5, 12, 16, 0.7)" : "rgba(255, 255, 255, 0.9)",
                      borderColor: "var(--border-strong)",
                      color: "var(--ink-primary)",
                    }}
                    placeholder="Alex Rivera"
                    value={name}
                    onChange={(event) => {
                      setName(event.target.value);
                      setError(null);
                    }}
                    autoComplete="name"
                    required
                  />
                </div>
              </div>
            )}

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
                    borderColor: "var(--border-strong)",
                    color: "var(--ink-primary)",
                  }}
                  placeholder="name@company.com"
                  value={email}
                  onChange={(event) => {
                    setEmail(event.target.value);
                    setError(null);
                  }}
                  autoComplete="email"
                  autoFocus={!isRegister}
                  required
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="operator-password"
                className="mb-1.5 block text-xs font-medium"
                style={{ color: "var(--ink-secondary)" }}
              >
                Password
              </label>
              <div className="relative flex items-center">
                <Lock
                  size={16}
                  aria-hidden="true"
                  className="pointer-events-none absolute left-3.5"
                  style={{ color: "var(--ink-muted)" }}
                />
                <input
                  id="operator-password"
                  type={showPassword ? "text" : "password"}
                  className="h-11 w-full rounded-xl border pl-10 pr-10 text-sm outline-none transition-colors"
                  style={{
                    backgroundColor: isDark ? "rgba(5, 12, 16, 0.7)" : "rgba(255, 255, 255, 0.9)",
                    borderColor: "var(--border-strong)",
                    color: "var(--ink-primary)",
                  }}
                  placeholder={isRegister ? "At least 8 characters" : "Enter your password"}
                  value={password}
                  onChange={(event) => {
                    setPassword(event.target.value);
                    setError(null);
                  }}
                  autoComplete={isRegister ? "new-password" : "current-password"}
                  minLength={isRegister ? 8 : 1}
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-3 p-1 transition-opacity hover:opacity-100"
                  style={{ color: "var(--ink-muted)" }}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? (
                    <EyeOff size={16} aria-hidden="true" />
                  ) : (
                    <Eye size={16} aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            {error && (
              <p
                className="text-xs font-medium"
                style={{ color: "var(--signal-critical)" }}
                role="alert"
              >
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="sg-cta-orange inline-flex h-11 w-full items-center justify-center gap-2 rounded-full text-sm font-semibold disabled:opacity-60"
            >
              {submitting
                ? isRegister
                  ? "Creating account..."
                  : "Signing in..."
                : isRegister
                  ? "Create account"
                  : "Sign in"}
              <ArrowRight size={16} aria-hidden="true" />
            </button>
          </form>
          )}

          <div
            className="mt-6 flex items-center justify-between border-t pt-4 text-xs"
            style={{
              borderColor: "var(--border-hairline)",
              color: "var(--ink-muted)",
            }}
          >
            <span>JWT session · Argon2id</span>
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
