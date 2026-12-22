"use client";

import { useAction } from "convex/react";
import Script from "next/script";
import { useRef } from "react";
import { api } from "@/convex/_generated/api";

type GoogleId = {
  initialize(options: { client_id: string; callback: (r: { credential: string }) => void }): void;
  renderButton(el: HTMLElement, options: Record<string, string | number>): void;
};

export const googleClientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;

export default function GoogleButton({
  onLogin,
  onError,
}: {
  onLogin: (r: { token: string; teamName: string; teamCode: string }) => void;
  onError: (message: string) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const login = useAction(api.auth.googleLogin);
  if (!googleClientId) return null;

  function render() {
    const id = (window as unknown as { google?: { accounts: { id: GoogleId } } }).google?.accounts.id;
    if (!id || !ref.current || !googleClientId) return;
    id.initialize({
      client_id: googleClientId,
      callback: async ({ credential }) => {
        try {
          const res = await login({ idToken: credential });
          if (res.ok) onLogin(res);
          else onError(res.error);
        } catch {
          onError("Google sign-in failed. Try again.");
        }
      },
    });
    id.renderButton(ref.current, { theme: "filled_black", size: "large", width: 320, text: "signin_with" });
  }

  return (
    <div className="mb-8">
      <Script src="https://accounts.google.com/gsi/client" onReady={render} />
      <div ref={ref} className="min-h-11" />
      <p className="mt-3 text-mut">Team leaders: use the Gmail account you registered with on Unstop.</p>
    </div>
  );
}
