"use client";

import { useMutation } from "convex/react";
import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import GoogleButton from "@/components/google-button";
import LoginShell, { LoginField } from "@/components/login-shell";
import { api } from "@/convex/_generated/api";
import spacewalk from "@/images/spacewalk.jpg";
import { saveSession } from "@/lib/session";

export default function TeamLoginPage() {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const login = useMutation(api.auth.teamLogin);
  const router = useRouter();

  function enter(res: { token: string; teamName: string; teamCode: string }) {
    saveSession(res.token, "team", `${res.teamCode} ${res.teamName}`.trim());
    router.replace("/dashboard");
  }

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setError("");
    setBusy(true);
    try {
      const res = await login({ teamCode: String(form.get("teamCode")), password: String(form.get("password")).trim() });
      if (res.ok) return enter(res);
      setError("That team ID and password do not match. Check both and try again.");
    } catch {
      setError("We could not sign you in. Check your connection and try again.");
    }
    setBusy(false);
  }

  return (
    <LoginShell
      image={spacewalk}
      alt="Two astronauts on a spacewalk outside the space station"
      title="Team login"
      lead="Sign in to see your problem statement and submit your Round 2 work."
    >
      <GoogleButton onLogin={enter} onError={setError} />
      <form onSubmit={onSubmit} className="space-y-5">
        <LoginField label="Team ID" name="teamCode" placeholder="OX-001" autoComplete="username" />
        <LoginField label="Password" name="password" type="password" autoComplete="current-password" />
        {error && <p role="alert" className="text-flux">{error}</p>}
        <button type="submit" disabled={busy} className="btn btn-signal w-full text-lg">
          {busy ? "Signing in" : "Sign in"}
        </button>
      </form>
      <p className="mt-6 text-mut">Lost your password? Ask an organizer to reset it.</p>
    </LoginShell>
  );
}
