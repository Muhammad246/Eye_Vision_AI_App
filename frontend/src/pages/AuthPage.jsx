import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Mail, LockKeyhole, UserRound, Eye, EyeOff } from "lucide-react";
import AuthLayout from "../layouts/AuthLayout";
import { signIn } from "../services/api";

export default function AuthPage({ register = false, initialError = "" }) {
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(initialError);
  const action = register ? "Create account" : "Sign in";
  const input = "h-13 w-full rounded-xl border border-slate-300 bg-white pl-12 pr-3 text-base font-normal text-slate-900 shadow-xs placeholder:text-slate-500 focus:border-emerald-700 focus:ring-4 focus:ring-emerald-700/10 focus:outline-none";
  const icon = "pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-slate-500";
  const focus = "focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-700";

  async function submit(event) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const password = fields.get("password");
    const full_name = fields.get("full_name")?.trim();
    if (register && !full_name) return setError("Enter your full name.");
    if (Array.from(password).length < 12) return setError("Use at least 12 characters.");
    if (register && password !== fields.get("confirm")) return setError("Passwords do not match.");
    setBusy(true);
    setError("");
    try {
      await signIn({ email: fields.get("email").trim(), password, full_name });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthLayout register={register}>
      <div className="w-full max-w-[420px]">
        <h1 className="text-balance text-3xl font-bold leading-tight tracking-[-.04em] text-[#103a29] lg:text-[2.4rem]">
          {register ? "Start your crop intelligence journey." : "Welcome back"}
        </h1>
        <p className="mt-3 text-[15px] leading-relaxed text-slate-600">
          {register
            ? "Create your Eye Vision account to begin analyzing crops and managing your personal crop health assessments."
            : "Sign in to your personal crop intelligence workspace."}
        </p>
        <form className="mt-7 space-y-5 text-sm font-semibold text-slate-800" onSubmit={submit} aria-busy={busy}>
          {register && <div>
            <label htmlFor="full_name">Full name</label>
            <div className="relative mt-2">
              <UserRound className={icon} aria-hidden="true" />
              <input className={input} id="full_name" name="full_name" placeholder="Your full name" autoComplete="name" required maxLength={120} />
            </div>
          </div>}
          <div>
            <label htmlFor="email">Email address</label>
            <div className="relative mt-2">
              <Mail className={icon} aria-hidden="true" />
              <input className={input} id="email" name="email" type="email" placeholder="you@example.com" autoComplete="username" required />
            </div>
          </div>
          {(register ? ["password", "confirm"] : ["password"]).map(name => (
            <div key={name}>
              <label htmlFor={name}>{name === "confirm" ? "Confirm password" : "Password"}</label>
              <div className="relative mt-2">
                <LockKeyhole className={icon} aria-hidden="true" />
                <input className={input + " pr-14"} id={name} name={name} type={visible ? "text" : "password"}
                  placeholder={name === "confirm" ? "Re-enter your password" : register ? "Create a password" : "Enter your password"}
                  aria-describedby={register ? "password-hint" : undefined}
                  autoComplete={register ? "new-password" : "current-password"} required minLength={12} maxLength={1024} />
                {name === "password" && <button type="button" className={focus + " absolute right-1 top-1 grid size-11 place-items-center rounded-lg text-slate-600 hover:bg-emerald-50"}
                  aria-label={(visible ? "Hide" : "Show") + (register ? " both passwords" : " password")}
                  aria-controls={register ? "password confirm" : "password"} onClick={() => setVisible(!visible)}>
                  {visible ? <EyeOff size={20} /> : <Eye size={20} />}
                </button>}
              </div>
              {register && name === "password" && <p id="password-hint" className="mt-2 text-xs font-normal text-slate-600">At least 12 characters</p>}
            </div>
          ))}
          {error && <p role="alert" className="rounded-xl bg-rose-50 p-3 font-medium text-rose-800">{error}</p>}
          <button type="submit" disabled={busy} className={focus + " flex h-13 w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 text-base font-semibold text-white shadow-sm hover:bg-emerald-800 disabled:cursor-wait disabled:opacity-75"}>
            <span aria-live="polite">{busy ? "Please wait..." : action}</span>
            {!busy && <ArrowRight aria-hidden="true" size={18} />}
          </button>
        </form>
        <p className="mt-6 text-center text-sm text-slate-600">{register ? "Already have an account?" : "New to Eye Vision?"}{" "}
          <Link className={focus + " font-bold text-emerald-800 hover:underline"} to={register ? "/login" : "/register"}>
            {register ? "Sign in" : "Create an account"}
          </Link>.
        </p>
        <p className="mt-8 flex items-center justify-center gap-2 border-t border-slate-200 pt-6 text-xs text-slate-600">
          <LockKeyhole aria-hidden="true" size={14} /> Your personal analysis workspace.
        </p>
      </div>
    </AuthLayout>
  );
}
