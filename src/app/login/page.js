"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase";

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  const isLogin = mode === "login";
  const isSignup = mode === "signup";
  const isForgotPassword = mode === "forgot";

  function changeMode(nextMode) {
    setMode(nextMode);
    setMessage("");
    setPassword("");
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setMessage("");
    setLoading(true);

    const supabase = createClient();

    try {
      if (isForgotPassword) {
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: `${window.location.origin}/reset-password`,
        });

        if (error) throw error;

        setMessage(
          "If an account exists for that email, a password reset link has been sent."
        );
        return;
      }

      if (isSignup) {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
        });

        if (error) throw error;

        if (!data.session) {
          setMessage(
            "Account created. Check your email for a confirmation link, then log in."
          );
          setMode("login");
          return;
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email,
          password,
        });

        if (error) throw error;
      }

      router.push("/");
      router.refresh();
    } catch (error) {
      setMessage(error.message || "Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#FAF7F5] px-4 py-10 text-[#282329]">
      <section className="w-full max-w-md rounded-2xl border border-[#F2E6EA] bg-white p-6 shadow-sm sm:p-8">
        <p className="text-sm font-semibold text-[#6F1D3A]">PesaPilot</p>

        <h1 className="mt-2 text-2xl font-bold text-[#4B1028]">
          {isLogin
            ? "Welcome back"
            : isSignup
              ? "Create your account"
              : "Reset your password"}
        </h1>

        <p className="mt-2 text-sm text-[#756A70]">
          {isLogin
            ? "Log in to continue with your budget."
            : isSignup
              ? "Sign up to access your budget across devices."
              : "Enter your email and we’ll send you a password reset link."}
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <label className="block">
            <span className="mb-2 block text-sm font-medium">Email</span>
            <input
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="you@example.com"
              className="w-full rounded-xl border border-[#E4D5DB] px-4 py-3 text-sm outline-none focus:border-[#6F1D3A]"
            />
          </label>

          {!isForgotPassword && (
            <label className="block">
              <span className="mb-2 block text-sm font-medium">Password</span>
              <input
                type="password"
                autoComplete={isLogin ? "current-password" : "new-password"}
                minLength={6}
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="At least 6 characters"
                className="w-full rounded-xl border border-[#E4D5DB] px-4 py-3 text-sm outline-none focus:border-[#6F1D3A]"
              />
            </label>
          )}

          {isLogin && (
            <div className="text-right">
              <button
                type="button"
                onClick={() => changeMode("forgot")}
                className="text-sm font-medium text-[#6F1D3A] hover:underline"
              >
                Forgot password?
              </button>
            </div>
          )}

          {message && (
            <p role="status" className="text-sm text-[#6F1D3A]">
              {message}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-[#6F1D3A] px-4 py-3 text-sm font-semibold text-white transition hover:bg-[#4B1028] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading
              ? "Please wait..."
              : isLogin
                ? "Log in"
                : isSignup
                  ? "Create account"
                  : "Send reset link"}
          </button>
        </form>

        <p className="mt-5 text-center text-sm text-[#756A70]">
          {isForgotPassword ? (
            <button
              type="button"
              onClick={() => changeMode("login")}
              className="font-semibold text-[#6F1D3A] hover:underline"
            >
              Back to log in
            </button>
          ) : (
            <>
              {isLogin ? "New to PesaPilot?" : "Already have an account?"}{" "}
              <button
                type="button"
                onClick={() => changeMode(isLogin ? "signup" : "login")}
                className="font-semibold text-[#6F1D3A] hover:underline"
              >
                {isLogin ? "Sign up" : "Log in"}
              </button>
            </>
          )}
        </p>
      </section>
    </main>
  );
}