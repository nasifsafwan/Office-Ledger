"use client";

import { Suspense, useEffect, useState } from "react";
import { signIn } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { getDashboardPathForRole } from "@/lib/navigation";
import { SESSION_PENDING_LOGIN_KEY, SESSION_READY_KEY, markSessionReady } from "@/lib/session-lifecycle";

type LoginRole = "manager" | "employee";

function LoginPageContent() {
  const [form, setForm] = useState({ email: "", password: "" });
  const [loginRole, setLoginRole] = useState<LoginRole>("manager");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  const searchParams = useSearchParams();
  const registered = searchParams.get("registered");
  const requestedRole = searchParams.get("role");

  useEffect(() => {
    if (requestedRole === "manager" || requestedRole === "employee") {
      setLoginRole(requestedRole);
    }

    if (registered) {
      setError(""); // Optionally show a success message
    }
  }, [registered, requestedRole]);

  const selectedRoleLabel = loginRole === "manager" ? "manager" : "employee";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      window.sessionStorage.setItem(SESSION_PENDING_LOGIN_KEY, "1");
      window.sessionStorage.removeItem(SESSION_READY_KEY);

      const result = await signIn("credentials", {
        redirect: false,
        email: form.email,
        password: form.password,
        role: loginRole,
      });

      if (result?.error) {
        window.sessionStorage.removeItem(SESSION_PENDING_LOGIN_KEY);
        setError(result.error === "CredentialsSignin" ? "Email or password is incorrect." : result.error);
        return;
      }

      window.sessionStorage.removeItem(SESSION_PENDING_LOGIN_KEY);
      markSessionReady();
      router.push(getDashboardPathForRole(loginRole));
      router.refresh();
    } catch {
      window.sessionStorage.removeItem(SESSION_PENDING_LOGIN_KEY);
      setError("An unexpected error occurred");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[80vh] flex items-center justify-center p-4">
      <div className="w-full max-w-md animate-fadeInUp">
        <div className="text-center mb-10">
          <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-white border border-slate-200 shadow-sm text-2xl mb-4">
            🏢
          </div>
          <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight">Sign In</h1>
          <p className="text-slate-500 mt-2">Manage your office ledger efficiently</p>
        </div>

        <div className="rounded-3xl border border-slate-200 bg-white p-8 shadow-xl shadow-slate-200/50">
          {registered && (
            <div className="mb-6 rounded-xl bg-emerald-50 p-4 border border-emerald-100 flex items-center gap-3 text-emerald-700 text-sm font-semibold">
              <span className="text-lg">✅</span> Registration successful! Please log in.
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="space-y-2">
              <label className="text-xs font-bold uppercase tracking-widest text-slate-400">Login Option</label>
              <div className="grid grid-cols-2 gap-2 rounded-2xl border border-slate-200 bg-slate-50 p-1">
                {(["manager", "employee"] as LoginRole[]).map((role) => (
                  <button
                    key={role}
                    type="button"
                    onClick={() => setLoginRole(role)}
                    className={`rounded-xl px-3 py-2 text-sm font-bold capitalize transition-all ${
                      loginRole === role
                        ? "bg-slate-950 text-white shadow-sm"
                        : "text-slate-500 hover:bg-white hover:text-slate-950"
                    }`}
                  >
                    {role}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold uppercase tracking-widest text-slate-400">Email Address</label>
              <input
                required
                type="email"
                placeholder="name@office.com"
                className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 outline-none transition-all"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold uppercase tracking-widest text-slate-400">Password</label>
                <a href="#" className="text-[10px] font-bold text-slate-400 hover:text-emerald-600 transition-colors">Forgot Password?</a>
              </div>
              <input
                required
                type="password"
                placeholder="••••••••"
                className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 outline-none transition-all"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
              />
            </div>

            {error && <p className="text-xs font-bold text-rose-500 animate-pulse">{error}</p>}

            <button
              disabled={loading}
              type="submit"
              className="w-full rounded-xl bg-emerald-600 py-4 text-sm font-bold text-white shadow-lg shadow-emerald-100 hover:bg-emerald-700 transition-all flex items-center justify-center gap-2"
            >
              {loading ? "Signing in..." : `Login as ${selectedRoleLabel} →`}
            </button>
          </form>

          <div className="mt-8 text-center">
            <p className="text-sm text-slate-500">
              New here?{" "}
              <Link href={`/register?role=${loginRole}`} className="font-bold text-slate-900 hover:text-emerald-600 transition-colors">
                Create an account
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-[80vh]" />}>
      <LoginPageContent />
    </Suspense>
  );
}
