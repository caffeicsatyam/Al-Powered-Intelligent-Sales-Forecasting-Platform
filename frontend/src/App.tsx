import { useState, type FormEvent } from "react";
import {
  Navigate,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from "react-router-dom";
import { getApiErrorMessage } from "./api/client";
import { useAuth } from "./auth/AuthContext";
import { useToast } from "./components/ToastProvider";
import ProtectedRoute from "./components/ProtectedRoute";
import ConversationsPage from "./pages/ConversationsPage";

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
      ?.pathname ?? "/conversations";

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
          <p className="text-sm font-bold uppercase tracking-[0.16em] text-brand">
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
          Email
          <input
            className="form-input mt-1.5"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
          />
        </label>
        <label className="mb-6 block text-sm font-medium text-slate-700">
          Password
          <input
            className="form-input mt-1.5"
            type="password"
            autoComplete={isRegistering ? "new-password" : "current-password"}
            minLength={8}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
          />
        </label>
        <button className="primary-button w-full" disabled={submitting}>
          {submitting
            ? "Please wait…"
            : isRegistering
              ? "Create account"
              : "Sign in"}
        </button>
        <button
          className="mt-3 min-h-11 w-full rounded-lg px-3 text-sm font-semibold text-slate-600 hover:bg-slate-50"
          type="button"
          onClick={() => setIsRegistering((current) => !current)}
        >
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
        <Route path="/" element={<Navigate to="/conversations" replace />} />
        <Route path="/conversations" element={<ConversationsPage />} />
        <Route
          path="/leads/:id/conversations"
          element={<ConversationsPage />}
        />
      </Route>
      <Route path="*" element={<Navigate to="/conversations" replace />} />
    </Routes>
  );
}

export default App;
