"use client";

import React from "react";
import { clearSession } from "@/lib/session";

// Last line of defense: any thrown error (Convex subscription error, render
// error, transport failure) is caught here and replaced with a quiet recovery
// screen. No stack traces, no technical text, no Convex internals.
type Props = { children: React.ReactNode };
type State = { failed: boolean };

class QuietBoundary extends React.Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { failed: false };
  }

  static getDerivedStateFromError(): State {
    return { failed: true };
  }

  componentDidCatch(_error: unknown) {
    // Intentionally silent. Technical detail never reaches the screen;
    // the session watchdog handles credential expiry separately.
  }

  render() {
    if (this.state.failed) {
      return (
        <main className="min-h-screen flex items-center justify-center px-6">
          <div className="text-center max-w-md">
            <p className="text-base text-flux mb-3">
              Something went wrong
            </p>
            <p className="font-display text-3xl md:text-4xl mb-6">
              We lost your session
            </p>
            <p className="text-base text-mut leading-relaxed mb-10">
              Go back to the home page and sign in again.
            </p>
            <button
              onClick={() => {
                clearSession();
                window.location.replace("/");
              }}
              className="bg-ink text-bg text-base px-8 py-4 hover:bg-white transition-colors active:scale-[0.98]"
            >
              Go to the home page
            </button>
          </div>
        </main>
      );
    }
    return this.props.children;
  }
}

export default QuietBoundary;
