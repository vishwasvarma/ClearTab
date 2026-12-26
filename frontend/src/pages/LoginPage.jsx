import { useState } from "react";
import { GoogleLogin } from "@react-oauth/google";
import { Wallet, Mail, Lock, User, ArrowRight } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";

export default function LoginPage() {
  const { login, register, googleLogin } = useAuth();
  const toast = useToast();
  const [mode, setMode] = useState("login");
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const onChange = (e) =>
    setForm((f) => ({ ...f, [e.target.name]: e.target.value }));

  const validate = () => {
    if (mode === "register" && form.name.trim().length < 2)
      return "Name must be at least 2 characters.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email))
      return "Enter a valid email address.";
    if (form.password.length < 6)
      return "Password must be at least 6 characters.";
    return "";
  };

  const submit = async (e) => {
    e.preventDefault();
    const msg = validate();
    if (msg) {
      setError(msg);
      return;
    }
    setError("");
    setBusy(true);
    try {
      if (mode === "login") {
        await login(form.email, form.password);
        toast.success("Welcome back!");
      } else {
        await register(form.name, form.email, form.password);
        toast.success("Account created. Welcome to ClearTab!");
      }
    } catch (err) {
      setError(
        err?.response?.data?.message ||
          "Something went wrong. Please try again.",
      );
    } finally {
      setBusy(false);
    }
  };

  const onGoogle = async (cred) => {
    setError("");
    setBusy(true);
    try {
      await googleLogin(cred.credential);
      toast.success("Signed in with Google.");
    } catch (err) {
      setError(err?.response?.data?.message || "Google sign-in failed.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 flex items-center justify-center px-4 py-10 relative overflow-hidden">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,_rgba(99,102,241,0.18),_transparent_45%),radial-gradient(circle_at_bottom,_rgba(16,185,129,0.12),_transparent_40%)]" />
      <div className="relative w-full max-w-md">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-indigo-500/15 border border-indigo-500/30 text-indigo-400 mb-4">
            <Wallet size={28} />
          </div>
          <h1 className="text-3xl font-bold tracking-tight">ClearTab</h1>
          <p className="text-zinc-400 mt-2 text-sm">
            Split roommate & trip expenses, clearly.
          </p>
        </div>

        <div className="glass border border-zinc-800 rounded-2xl p-6 shadow-2xl">
          <div className="grid grid-cols-2 gap-1 bg-zinc-950/70 p-1 rounded-lg mb-6 border border-zinc-800">
            {["login", "register"].map((m) => (
              <button
                key={m}
                onClick={() => {
                  setMode(m);
                  setError("");
                }}
                className={`py-2 text-sm font-medium rounded-md transition-all ${mode === m ? "bg-zinc-800 text-white shadow" : "text-zinc-400 hover:text-zinc-200"}`}
              >
                {m === "login" ? "Sign In" : "Create Account"}
              </button>
            ))}
          </div>

          <form onSubmit={submit} className="space-y-4">
            {mode === "register" && (
              <label className="block">
                <span className="text-sm text-zinc-300 mb-1.5 block">
                  Full name
                </span>
                <div className="relative">
                  <User
                    size={16}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500"
                  />
                  <input
                    name="name"
                    value={form.name}
                    onChange={onChange}
                    placeholder="Alex Morgan"
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-lg pl-9 pr-3 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 transition"
                  />
                </div>
              </label>
            )}
            <label className="block">
              <span className="text-sm text-zinc-300 mb-1.5 block">Email</span>
              <div className="relative">
                <Mail
                  size={16}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500"
                />
                <input
                  name="email"
                  type="email"
                  value={form.email}
                  onChange={onChange}
                  placeholder="you@example.com"
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-lg pl-9 pr-3 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 transition"
                />
              </div>
            </label>
            <label className="block">
              <span className="text-sm text-zinc-300 mb-1.5 block">
                Password
              </span>
              <div className="relative">
                <Lock
                  size={16}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500"
                />
                <input
                  name="password"
                  type="password"
                  value={form.password}
                  onChange={onChange}
                  placeholder="At least 6 characters"
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-lg pl-9 pr-3 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 transition"
                />
              </div>
            </label>

            {error && (
              <div className="text-sm text-rose-300 bg-rose-500/10 border border-rose-500/20 rounded-lg px-3 py-2">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              className="w-full bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 disabled:cursor-not-allowed text-white font-medium rounded-lg py-2.5 text-sm transition flex items-center justify-center gap-2"
            >
              {busy
                ? "Please wait..."
                : mode === "login"
                  ? "Sign in"
                  : "Create account"}
              {!busy && <ArrowRight size={16} />}
            </button>
          </form>

          <div className="flex items-center gap-3 my-5">
            <div className="h-px bg-zinc-800 flex-1" />
            <span className="text-xs text-zinc-500 uppercase tracking-wide">
              or
            </span>
            <div className="h-px bg-zinc-800 flex-1" />
          </div>

          <div className="flex justify-center">
            <GoogleLogin
              onSuccess={onGoogle}
              onError={() =>
                setError("Google sign-in was cancelled or failed.")
              }
              theme="filled_black"
              shape="pill"
              width="320"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
