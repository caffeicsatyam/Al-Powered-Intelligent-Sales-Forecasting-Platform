import { useState, type FormEvent } from "react";
import {
  Navigate,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from "react-router-dom";
import {
  KeyRound,
  LogIn,
  Mail,
  Sparkles,
  UserPlus,
} from "lucide-react";
import { getApiErrorMessage } from "./api/client";
import { useAuth } from "./auth/AuthContext";
import { useToast } from "./components/ToastProvider";
import ProtectedRoute from "./components/ProtectedRoute";
import WorkspaceLayout from "./components/WorkspaceLayout";
import ConversationsPage from "./pages/ConversationsPage";
import DashboardPage from "./pages/DashboardPage";
import LeadsPage from "./pages/LeadsPage";
import OutreachPage from "./pages/OutreachPage";

function LoginPage() {
  const { login, register, user, isLoading } = useAuth();
  const { notify } = useToast();
  const location = useLocation();
  const navigate = useNavigate();
  const [isRegistering, setIsRegistering] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const destination =
    (location.state as { from?: { pathname?: string } } | null)?.from
      ?.pathname ?? "/leads";

  if (isLoading) {
    return <div className="grid min-h-screen place-items-center">Loading…</div>;
  }
  if (user) return <Navigate to={destination} replace />;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    try {
      if (isRegistering) await register(email, password);
      else await login(email, password);
      navigate(destination, { replace: true });
    } catch (error) {
      notify(getApiErrorMessage(error));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="grid min-h-screen place-items-center bg-slate-50 px-4 py-10">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8"
      >
        <div className="mb-7">
          <p className="flex items-center gap-2 text-sm font-bold uppercase tracking-[0.16em] text-brand">
            <Sparkles className="h-4 w-4" />
            SalesGenie AI
          </p>
          <h1 className="mt-2 text-2xl font-bold text-slate-900">
            {isRegistering ? "Create your account" : "Welcome back"}
          </h1>
          <p className="mt-2 text-sm text-slate-500">
            Sign in to manage your leads and conversations.
          </p>
        </div>
        <label className="mb-4 block text-sm font-medium text-slate-700">
          <span className="mb-1.5 flex items-center gap-2">
            <Mail className="h-4 w-4 text-slate-400" />
            Email
          </span>
          <input
            className="form-input"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
          />
        </label>
        <label className="mb-6 block text-sm font-medium text-slate-700">
          <span className="mb-1.5 flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-slate-400" />
            Password
          </span>
          <input
            className="form-input"
            type="password"
            autoComplete={isRegistering ? "new-password" : "current-password"}
            minLength={8}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
          />
        </label>
        <button className="primary-button w-full" disabled={submitting}>
          {isRegistering ? (
            <UserPlus className="h-4 w-4" />
          ) : (
            <LogIn className="h-4 w-4" />
          )}
          {submitting
            ? "Please wait…"
            : isRegistering
              ? "Create account"
              : "Sign in"}
        </button>
        <button
          className="mt-3 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl px-3 text-sm font-semibold text-slate-600 transition hover:bg-slate-50"
          type="button"
          onClick={() => setIsRegistering((current) => !current)}
        >
          <UserPlus className="h-4 w-4" />
          {isRegistering
            ? "Already have an account? Sign in"
            : "Need an account? Register"}
        </button>
      </form>
    </main>
  );
}

function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route element={<ProtectedRoute />}>
        <Route element={<WorkspaceLayout />}>
          <Route path="/" element={<Navigate to="/leads" replace />} />
          <Route path="/leads" element={<LeadsPage />} />
          <Route path="/outreach" element={<OutreachPage />} />
          <Route path="/conversations" element={<ConversationsPage />} />
          <Route path="/leads/:id/conversations" element={<ConversationsPage />} />
          <Route path="/dashboard" element={<DashboardPage />} />
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/leads" replace />} />
    </Routes>
  );
}

export default App;
