"use client";

import { useMutation, useQuery } from "convex/react";
import Papa from "papaparse";
import { ChangeEvent, useState } from "react";
import { api } from "@/convex/_generated/api";
import { downloadCsv } from "@/lib/download";
import { normalizeProblemId } from "@/lib/problems";

type Cred = { teamCode: string; teamName?: string; password: string };

const COLUMNS = ["Team name", "Leader email", "Members", "Problem", "Mode", "Deck link", "Room"];

export default function TeamsTab({ token }: { token: string }) {
  const data = useQuery(api.teams.listAdmin, { token });
  const createLogins = useMutation(api.teams.createLogins);
  const importTeams = useMutation(api.teams.importTeams);
  const assignName = useMutation(api.teams.assignName);
  const deleteLogin = useMutation(api.teams.deleteLogin);
  const resetPassword = useMutation(api.auth.resetPassword);

  const [creds, setCreds] = useState<Cred[]>([]);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [count, setCount] = useState("20");
  const [query, setQuery] = useState("");
  const [names, setNames] = useState<Record<string, string>>({});

  async function onFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setBusy(true);
    setMessage("");
    const { data: rows, meta } = Papa.parse<Record<string, string>>(await file.text(), {
      header: true,
      skipEmptyLines: "greedy",
      transformHeader: (h) => h.trim().toLowerCase(),
    });
    const missing = COLUMNS.slice(0, 2).filter((c) => !meta.fields?.includes(c.toLowerCase()));
    if (missing.length) {
      setMessage(`The file needs these columns: ${missing.join(", ")}`);
      setBusy(false);
      return;
    }
    const cell = (row: Record<string, string>, name: string) => (row[name.toLowerCase()] ?? "").trim();
    try {
      const res = await importTeams({
        token,
        rows: rows.map((r) => ({
          teamName: cell(r, "Team name"),
          leaderEmail: cell(r, "Leader email"),
          members: cell(r, "Members").split(/[;,\n]/).map((m) => m.trim()).filter(Boolean),
          problemId: normalizeProblemId(cell(r, "Problem")),
          mode: cell(r, "Mode").toLowerCase(),
          ideaDeckUrl: cell(r, "Deck link"),
          roomNumber: cell(r, "Room"),
        })),
      });
      if (res.ok) {
        setCreds(res.credentials);
        setMessage(`Added ${res.credentials.length} teams and updated ${res.updated}.`);
      } else setMessage(res.error);
    } catch {
      setMessage("The import failed and nothing was saved. Try again.");
    }
    setBusy(false);
  }

  async function generate() {
    const n = Number(count);
    if (!confirm(`Create ${n} blank team logins?`)) return;
    setBusy(true);
    const res = await createLogins({ token, count: n });
    if (res.ok) setCreds(res.credentials);
    else setMessage(res.error);
    setBusy(false);
  }

  const teams = data?.teams ?? [];
  const q = query.trim().toLowerCase();
  const shown = teams.filter((t) => !q || `${t.teamCode} ${t.teamName} ${t.leaderEmail} ${t.problemId}`.toLowerCase().includes(q));

  return (
    <div className="space-y-10">
      <section>
        <h1 className="text-2xl font-semibold">Add teams</h1>
        <p className="mt-2 max-w-[70ch]">
          Import a CSV from Unstop. Team name and leader email are required. The deck link is what Round 1 judges open. A team that is already here is updated and keeps its password.
        </p>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <label className={`btn btn-signal focus-within:outline-2 ${busy ? "opacity-40" : ""}`}>
            Import CSV
            <input type="file" accept=".csv,text/csv" disabled={busy} onChange={onFile} className="sr-only" />
          </label>
          <button
            className="btn btn-quiet"
            onClick={() => downloadCsv("orbitx-teams-template.csv", [COLUMNS, ["Example Team", "leader@gmail.com", "Asha; Ravi", "PS-4", "online", "https://drive.google.com/...", "AB1-201"]])}
          >
            Download template
          </button>
          <span className="flex gap-2">
            <input type="number" min={1} max={500} value={count} onChange={(e) => setCount(e.target.value)} aria-label="Number of blank logins" className="field w-20 px-3" />
            <button onClick={generate} disabled={busy} className="btn btn-quiet">Create blank logins</button>
          </span>
        </div>
        {message && <p role="status" className="mt-4 bg-panel p-4">{message}</p>}
        {creds.length > 0 && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 bg-panel p-4">
            <p>{creds.length} new logins are in the table below.</p>
            <button className="btn btn-quiet" onClick={() => downloadCsv("orbitx-team-logins.csv", [["Team ID", "Team", "Password"], ...creds.map((c) => [c.teamCode, c.teamName ?? "", c.password])])}>
              Export new logins
            </button>
          </div>
        )}
      </section>

      <section>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl font-semibold">{teams.length} {teams.length === 1 ? "team" : "teams"}</h2>
          <input value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Search teams" placeholder="Search teams" className="field w-64 px-3" />
        </div>
        {!data ? <p className="blink mt-4">Loading teams</p> : (
          <div className="mt-4 max-h-[640px] overflow-auto border border-linesoft">
            <table className="w-full min-w-[980px] text-left">
              <thead className="sticky top-0 z-10 bg-panel">
                <tr>{["Team ID", "Name", "Leader email", "Problem", "Round", "Password", ""].map((h) => <th key={h} className="px-4 py-3 font-medium">{h}</th>)}</tr>
              </thead>
              <tbody>
                {shown.map((t) => {
                  const name = names[t.teamCode] ?? t.teamName;
                  return (
                    <tr key={t._id} className="border-t border-linesoft">
                      <td className="px-4 py-2 whitespace-nowrap">{t.teamCode}</td>
                      <td className="px-4 py-2">
                        <span className="flex gap-2">
                          <input value={name} onChange={(e) => setNames((p) => ({ ...p, [t.teamCode]: e.target.value }))} aria-label={`Name for ${t.teamCode}`} placeholder="Unassigned" className="field w-44 px-3" />
                          {name !== t.teamName && (
                            <button
                              className="btn btn-signal"
                              onClick={async () => {
                                const res = await assignName({ token, teamCode: t.teamCode, newName: name });
                                if (res.ok) setNames(({ [t.teamCode]: _, ...rest }) => rest);
                                else setMessage(res.error);
                              }}
                            >
                              Save
                            </button>
                          )}
                        </span>
                      </td>
                      <td className="px-4 py-2">{t.leaderEmail || <span className="text-mut">None</span>}</td>
                      <td className="px-4 py-2 whitespace-nowrap">{t.problemId || <span className="text-mut">None</span>}</td>
                      <td className="px-4 py-2">{t.stage}</td>
                      <td className="px-4 py-2">{t.passwordPlain}</td>
                      <td className="px-4 py-2 text-right whitespace-nowrap">
                        <button
                          className="btn btn-quiet mr-2"
                          onClick={async () => {
                            if (!confirm(`Reset the password for ${t.teamCode}? The old one stops working now.`)) return;
                            const res = await resetPassword({ token, teamCode: t.teamCode });
                            setMessage(res.ok ? `New password for ${t.teamCode}: ${res.password}` : res.error);
                          }}
                        >
                          Reset password
                        </button>
                        <button
                          className="btn btn-quiet"
                          onClick={async () => {
                            if (!confirm(`Delete ${t.teamCode} with its submission, scores and food order? This cannot be undone.`)) return;
                            const res = await deleteLogin({ token, teamCode: t.teamCode });
                            if (!res.ok) setMessage(res.error);
                          }}
                        >
                          Delete
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
