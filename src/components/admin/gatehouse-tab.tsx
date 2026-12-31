"use client";

import { useAction, useMutation, useQuery } from "convex/react";
import { useState } from "react";
import { api } from "@/convex/_generated/api";

export default function GatehouseTab({ token }: { token: string }) {
  const status = useQuery(api.gatehouse.status, { token });
  const setEnabled = useMutation(api.gatehouse.setEnabled);
  const syncTeams = useAction(api.gatehouse.syncTeams);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  if (!status) return <p className="blink">Loading door check-in</p>;

  async function run(job: () => Promise<string>) {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      setMessage(await job());
    } catch (e) {
      setError(e instanceof Error && e.message && !e.message.includes("[CONVEX") ? e.message : "That did not work. Try again.");
    }
    setBusy(false);
  }

  return (
    <section>
      <h1 className="text-2xl font-semibold">Door check-in is {status.enabled ? "on" : "off"}</h1>
      <p className="mt-3 max-w-2xl text-lg">
        Gatehouse scans each team&rsquo;s QR pass at the door and marks the team present here. The Attendance tab keeps
        working either way, and is the fallback if scanning fails.
      </p>
      {!status.configured && (
        <p className="mt-4 text-flux">Not connected yet. Set GATEHOUSE_API_URL, GATEHOUSE_TOKEN and GATEHOUSE_SECRET on Convex.</p>
      )}
      <p className="mt-6">
        {status.withPass} of {status.teams} named teams have a pass. {status.present} marked present.
        {status.lastSync && ` Last synced ${new Date(status.lastSync).toLocaleString("en-IN")}.`}
      </p>
      <div className="mt-6 flex flex-wrap gap-3">
        <button
          className="btn btn-signal"
          disabled={busy || !status.configured}
          onClick={() =>
            run(async () => {
              const res = await syncTeams({ token });
              if (!res.ok) throw new Error(res.error);
              return `Sent ${res.sent} teams and saved their passes.`;
            })
          }
        >
          {busy ? "Working, this can take a few minutes" : "Sync teams"}
        </button>
        <button
          className="btn btn-quiet"
          disabled={busy || (!status.enabled && !status.configured)}
          onClick={() =>
            run(async () => {
              await setEnabled({ token, enabled: !status.enabled });
              return status.enabled ? "Turned off. Teams no longer see a pass." : "Turned on. Synced teams now see their pass.";
            })
          }
        >
          {status.enabled ? "Turn off" : "Turn on"}
        </button>
      </div>
      {message && <p role="status" className="mt-4 text-sage">{message}</p>}
      {error && <p role="alert" className="mt-4 text-flux">{error}</p>}
      <p className="mt-6 max-w-2xl text-mut">
        Sync sends each team&rsquo;s code, name and number of members. It does not send emails, member names or passwords.
        Sync again after adding or renaming teams.
      </p>
    </section>
  );
}
