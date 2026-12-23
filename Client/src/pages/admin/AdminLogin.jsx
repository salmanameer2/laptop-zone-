import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  ArrowRight,
  BarChart3,
  Boxes,
  Eye,
  EyeOff,
  LockKeyhole,
  Mail,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import Logo from "../../components/common/Logo";
import Notice from "../../components/admin/Notice";
import usePageTitle from "../../hooks/usePageTitle";
import useAuth from "../../hooks/useAuth";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const HIGHLIGHTS = [
  {
    icon: Boxes,
    title: "Catalogue at a glance",
    text: "Track stock, retail and wholesale pricing for every laptop and accessory.",
  },
  {
    icon: BarChart3,
    title: "Inquiries in one inbox",
    text: "Review product, wholesale and general questions from customers.",
  },
  {
    icon: ShieldCheck,
    title: "Wholesale stays private",
    text: "Wholesale prices are visible here only — never on the public storefront.",
  },
];

/**
 * Real admin login backed by POST /api/auth/login.
 * Sessions are stored in sessionStorage for this browser tab only; every
 * password check happens on the Express server.
 */
export default function AdminLogin() {
  usePageTitle("Admin Login");

  const navigate = useNavigate();
  const location = useLocation();
  const {
    admin,
    initializing,
    login,
    sessionMessage,
    clearSessionMessage,
  } = useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState(
    () => location.state?.reason || "",
  );
  const [submitting, setSubmitting] = useState(false);

  const requestedPath =
    typeof location.state?.from === "string" &&
    location.state.from.startsWith("/admin") &&
    !location.state.from.startsWith("/admin/login")
      ? location.state.from
      : "/admin";

  // If an admin is already signed in, skip the login form.
  useEffect(() => {
    if (!initializing && admin) {
      navigate(requestedPath, { replace: true });
    }
  }, [admin, initializing, navigate, requestedPath]);

  function validate() {
    const next = {};

    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      next.email = "Email address is required.";
    } else if (!EMAIL_PATTERN.test(trimmedEmail)) {
      next.email = "Enter a valid email address, e.g. admin@laptopzone.pk.";
    }

    if (!password) {
      next.password = "Password is required.";
    }

    setErrors(next);
    return Object.keys(next).length === 0;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (submitting) return;
    setFormError("");
    clearSessionMessage();
    if (!validate()) return;

    setSubmitting(true);
    try {
      await login({ email: email.trim(), password });
      navigate(requestedPath, { replace: true });
    } catch (error) {
      const detail =
        Array.isArray(error?.errors) && error.errors.length > 0
          ? ` ${error.errors.join(" ")}`
          : "";
      setFormError(
        `${error?.message || "Unable to sign in. Please try again."}${detail}`,
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-white lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.08fr)]">
      {/* Brand panel */}
      <aside className="relative isolate flex overflow-hidden bg-linear-to-br from-navy via-[#111c2e] to-dark px-6 py-8 text-white sm:px-10 lg:min-h-screen lg:flex-col lg:justify-between lg:px-12 lg:py-10">
        <div
          className="pointer-events-none absolute -right-24 top-10 -z-10 size-80 rounded-full bg-brand/30 blur-3xl"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute -bottom-24 -left-16 -z-10 size-80 rounded-full bg-violet/25 blur-3xl"
          aria-hidden="true"
        />

        <div>
          <Logo inverse to="/admin/login" compact className="lg:hidden" />
          <div className="hidden lg:block">
            <Logo inverse to="/" />
            <span className="mt-5 inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[10.5px] font-extrabold uppercase tracking-[0.16em] text-[#9db8ff] ring-1 ring-white/10">
              <Sparkles className="size-3" aria-hidden="true" />
              Admin Dashboard
            </span>
            <p className="mt-5 max-w-md text-[30px] font-extrabold leading-[1.12] tracking-[-0.035em] sm:text-[36px]">
              Run your store,{" "}
              <span className="bg-linear-to-r from-[#7ea6ff] to-[#b79cff] bg-clip-text text-transparent">
                minus the clutter.
              </span>
            </p>
            <p className="mt-4 max-w-md text-[13.5px] leading-relaxed text-white/60">
              One calm workspace for Laptop Zone products, inventory, categories
              and customer inquiries.
            </p>
          </div>
        </div>

        <ul className="mt-8 hidden space-y-4 lg:block">
          {HIGHLIGHTS.map((item) => {
            const Icon = item.icon;
            return (
              <li key={item.title} className="flex items-start gap-3">
                <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-white/10 text-[#9db8ff] ring-1 ring-white/10">
                  <Icon className="size-[17px]" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-[12.5px] font-bold text-white">
                    {item.title}
                  </p>
                  <p className="mt-0.5 max-w-sm text-[11.5px] leading-relaxed text-white/50">
                    {item.text}
                  </p>
                </div>
              </li>
            );
          })}
        </ul>

        <p className="mt-8 hidden text-[11px] text-white/35 lg:block">
          © {new Date().getFullYear()} Laptop Zone By JK · Lahore, Pakistan
        </p>
      </aside>

      {/* Login form */}
      <main className="flex items-center justify-center px-4 py-10 sm:px-8 lg:px-12">
        <div className="w-full max-w-[420px]">
          <p className="text-[10.5px] font-extrabold uppercase tracking-[0.2em] text-brand">
            Welcome back
          </p>
          <h1 className="mt-2 text-[26px] font-extrabold leading-tight tracking-[-0.03em] text-ink">
            Sign in to Admin
          </h1>
          <p className="mt-2 text-[13px] leading-relaxed text-ink-500">
            Enter your credentials to open the Laptop Zone dashboard.
          </p>

          <div className="mt-6 flex items-start gap-3 rounded-2xl border border-line bg-surface/70 p-3.5">
            <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-white text-brand shadow-soft">
              <ShieldCheck className="size-4" aria-hidden="true" />
            </span>
            <div>
              <p className="text-[11.5px] font-bold text-ink-700">
                Authorised administrators only
              </p>
              <p className="mt-0.5 text-[11px] leading-relaxed text-ink-500">
                Your session is verified by the Laptop Zone server and kept for
                this browser tab only.
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
            {(formError || sessionMessage) && (
              <Notice tone="error">{formError || sessionMessage}</Notice>
            )}

            <div>
              <label htmlFor="admin-email" className="field-label">
                Email address
              </label>
              <div className="relative">
                <Mail
                  className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-ink-400"
                  aria-hidden="true"
                />
                <input
                  id="admin-email"
                  name="email"
                  type="email"
                  autoComplete="username"
                  value={email}
                  onChange={(event) => {
                    setEmail(event.target.value);
                    if (errors.email) {
                      setErrors((current) => ({ ...current, email: undefined }));
                    }
                    if (formError) setFormError("");
                    if (sessionMessage) clearSessionMessage();
                  }}
                  placeholder="admin@laptopzone.pk"
                  aria-invalid={Boolean(errors.email)}
                  aria-describedby={errors.email ? "admin-email-error" : undefined}
                  className={`field h-12 pl-10 text-[13px] ${
                    errors.email
                      ? "border-danger focus:border-danger focus:shadow-[0_0_0_4px_rgba(239,68,68,0.1)]"
                      : ""
                  }`}
                />
              </div>
              {errors.email && (
                <p
                  id="admin-email-error"
                  role="alert"
                  className="mt-1.5 text-[11.5px] font-medium text-danger"
                >
                  {errors.email}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="admin-password" className="field-label">
                Password
              </label>
              <div className="relative">
                <LockKeyhole
                  className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-ink-400"
                  aria-hidden="true"
                />
                <input
                  id="admin-password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  value={password}
                  onChange={(event) => {
                    setPassword(event.target.value);
                    if (errors.password) {
                      setErrors((current) => ({
                        ...current,
                        password: undefined,
                      }));
                    }
                    if (formError) setFormError("");
                    if (sessionMessage) clearSessionMessage();
                  }}
                  placeholder="Enter your password"
                  aria-invalid={Boolean(errors.password)}
                  aria-describedby={
                    errors.password ? "admin-password-error" : undefined
                  }
                  className={`field h-12 pl-10 pr-12 text-[13px] ${
                    errors.password
                      ? "border-danger focus:border-danger focus:shadow-[0_0_0_4px_rgba(239,68,68,0.1)]"
                      : ""
                  }`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((value) => !value)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  aria-pressed={showPassword}
                  className="absolute right-2 top-1/2 grid size-9 -translate-y-1/2 place-items-center rounded-full text-ink-500 transition-colors hover:bg-surface hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
                >
                  {showPassword ? (
                    <EyeOff className="size-4" aria-hidden="true" />
                  ) : (
                    <Eye className="size-4" aria-hidden="true" />
                  )}
                </button>
              </div>
              {errors.password && (
                <p
                  id="admin-password-error"
                  role="alert"
                  className="mt-1.5 text-[11.5px] font-medium text-danger"
                >
                  {errors.password}
                </p>
              )}
            </div>

            <p className="pt-0.5 text-[11.5px] leading-relaxed text-ink-500">
              For security, admin sessions end when this browser tab is closed.
            </p>

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-[12px] bg-brand text-[13.5px] font-bold text-white shadow-[0_14px_28px_-14px_rgba(29,91,240,0.9)] transition-all duration-200 hover:bg-brand-dark active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/50 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-60"
            >
              {submitting ? "Signing in…" : "Sign in to Dashboard"}
              {!submitting && (
                <ArrowRight className="size-4" aria-hidden="true" />
              )}
            </button>
          </form>

          <p className="mt-5 text-center text-[11.5px] text-ink-500">
            <Link
              to="/"
              className="font-bold text-brand transition-colors hover:text-brand-dark"
            >
              ← Back to customer website
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}
