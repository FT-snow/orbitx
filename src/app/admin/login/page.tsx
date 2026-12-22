"use client";

import { useMutation } from "convex/react";
import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import LoginShell, { LoginField } from "@/components/login-shell";
import { api } from "@/convex/_generated/api";
import antenna from "@/images/antenna.jpg";
import { saveSession } from "@/lib/session";

export default function AdminLoginPage() {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const login = useMutation(api.auth.adminLogin);
  const router = useRouter();

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setError("");
    setBusy(true);
    try {
      const res = await login({ email: String(form.get("email")), password: String(form.get("password")).trim() });
      if (res.ok) {
        saveSession(res.token, "admin", res.email);
        router.replace("/admin");
        return;
      }
      setError("That login ID and password do not match. Check both and try again.");
    } catch {
      setError("We could not sign you in. Check your connection and try again.");
    }
    setBusy(false);
  }

  return (
    <LoginShell
      image={antenna}
      alt="A deep-space tracking antenna lit up under the night sky"
      title="Organizers"
      lead="For judges, room heads and the core committee."
    >
      <form onSubmit={onSubmit} className="space-y-5">
        <LoginField label="Login ID" name="email" placeholder="jcc1@orbitx.event" autoComplete="username" />
        <LoginField label="Password" name="password" type="password" autoComplete="current-password" />
        {error && <p role="alert" className="text-flux">{error}</p>}
        <button type="submit" disabled={busy} className="btn btn-signal w-full text-lg">
          {busy ? "Signing in" : "Sign in"}
        </button>
      </form>
    </LoginShell>
  );
}
