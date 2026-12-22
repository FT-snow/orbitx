"use client";

import { useMutation, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { FormEvent, useState } from "react";
import { api } from "@/convex/_generated/api";
import { problemById, problemPath } from "@/lib/problems";

type Queue = FunctionReturnType<typeof api.judging.queue>;
type Team = Queue["teams"][number];

export function RoundPicker({ round, onChange }: { round: number; onChange: (round: number) => void }) {
  return (
    <div className="flex gap-1">
      {[1, 2, 3].map((r) => (
        <button
          key={r}
          aria-pressed={round === r}
          onClick={() => onChange(r)}
          className={`btn ${round === r ? "bg-white text-black" : "btn-quiet"}`}
        >
          Round {r}
        </button>
      ))}
    </div>
  );
}

export default function JudgingTab({ token, round1Only }: { token: string; round1Only: boolean }) {
  const [round, setRound] = useState(1);
  const [teamId, setTeamId] = useState("");
  const [query, setQuery] = useState("");
  const [pendingOnly, setPendingOnly] = useState(false);
  const data = useQuery(api.judging.queue, { token, round });

  const teams = data?.teams ?? [];
  const q = query.trim().toLowerCase();
  const shown = teams.filter(
    (t) => (!pendingOnly || !t.mine) && (!q || `${t.teamCode} ${t.teamName} ${t.problemId}`.toLowerCase().includes(q))
  );
  const team = teams.find((t) => t._id === teamId) ?? shown[0];
  const scored = teams.filter((t) => t.mine).length;

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold">
          Round {round} judging{data && `: you scored ${scored} of ${teams.length}`}
        </h1>
        {!round1Only && <RoundPicker round={round} onChange={(r) => { setRound(r); setTeamId(""); }} />}
      </div>
      {data && !data.open && (
        <p className="mt-4 bg-panel p-4">Judging is closed for this round. You can read the submissions, but scores will not save.</p>
      )}
      {!data ? (
        <p className="blink mt-8">Loading teams</p>
      ) : !teams.length ? (
        <p className="mt-8">No teams are in Round {round} yet.</p>
      ) : (
        <div className="mt-6 grid items-start gap-6 lg:grid-cols-[320px_1fr]">
          <div>
            <input value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Search teams" placeholder="Search teams" className="field w-full px-3" />
            <label className="flex min-h-11 items-center gap-2">
              <input type="checkbox" checked={pendingOnly} onChange={(e) => setPendingOnly(e.target.checked)} className="size-4 accent-[#ff5a1f]" />
              Only teams I have not scored
            </label>
            <ul className="max-h-72 overflow-y-auto border border-linesoft lg:max-h-[65vh]">
              {shown.map((t) => (
                <li key={t._id}>
                  <button
                    onClick={() => setTeamId(t._id)}
                    aria-current={team?._id === t._id}
                    className={`flex w-full cursor-pointer items-center justify-between gap-3 px-3 py-2.5 text-left ${team?._id === t._id ? "bg-[#2a2a2a]" : "hover:bg-panel"}`}
                  >
                    <span className="min-w-0">
                      <span className="block truncate font-medium">{t.teamName}</span>
                      <span className="text-sm text-mut">{t.teamCode} {t.problemId}</span>
                    </span>
                    <span className="shrink-0 tabular-nums">{t.mine ? `${t.mine.total}, ${t.mine.go ? "Go" : "No-Go"}` : <span className="text-mut">Not scored</span>}</span>
                  </button>
                </li>
              ))}
              {!shown.length && <li className="px-3 py-3">No teams match.</li>}
            </ul>
          </div>
          {team && <ScoreSheet key={`${round}-${team._id}`} token={token} round={round} team={team} data={data} />}
        </div>
      )}
    </div>
  );
}

function ScoreSheet({ token, round, team, data }: { token: string; round: number; team: Team; data: Queue }) {
  const submitScore = useMutation(api.judging.submitScore);
  const [marks, setMarks] = useState<string[]>(() => data.criteria.map((_, i) => String(team.mine?.marks[i] ?? "")));
  const [go, setGo] = useState<boolean | null>(team.mine?.go ?? null);
  const [note, setNote] = useState(team.mine?.note ?? "");
  const [message, setMessage] = useState({ text: "", ok: false });
  const [busy, setBusy] = useState(false);

  const problem = problemById(team.problemId);
  const total = marks.reduce((sum, m) => sum + (Number(m) || 0), 0);
  const max = data.criteria.reduce((sum, c) => sum + c.max, 0);
  const links = [["Deck", team.deckUrl], ["Repository", team.repoUrl], ["Deployment", team.deployUrl]].filter(([, url]) => url);

  async function save(e: FormEvent) {
    e.preventDefault();
    if (go === null) return setMessage({ text: "Choose Go or No-Go", ok: false });
    setBusy(true);
    try {
      const res = await submitScore({ token, round, teamId: team._id, marks: marks.map(Number), go, note });
      setMessage(res.ok ? { text: `Saved: ${res.total} out of ${max}`, ok: true } : { text: res.error, ok: false });
    } catch {
      setMessage({ text: "The score did not save. Try again.", ok: false });
    }
    setBusy(false);
  }

  return (
    <form onSubmit={save} className="border border-linesoft p-5 md:p-7">
      <h2 className="text-2xl font-semibold">{team.teamName}</h2>
      <p className="mt-1 text-mut">
        {[team.teamCode, team.mode && `${team.mode[0].toUpperCase()}${team.mode.slice(1)}`, team.members.join(", ")].filter(Boolean).join(" | ")}
      </p>
      {problem && (
        <p className="mt-3">
          <a href={problemPath(problem.id)} target="_blank" className="underline underline-offset-4 hover:text-flux">{problem.id}: {problem.title}</a>, {problem.area.toLowerCase()}
        </p>
      )}
      <div className="mt-4 flex flex-wrap gap-2">
        {links.map(([label, url]) => (
          <a key={label} href={url} target="_blank" rel="noreferrer" className="btn btn-quiet">Open {label.toLowerCase()}</a>
        ))}
        {!links.length && <p className="text-amber">This team has no links on file.</p>}
      </div>

      {data.criteria.length === 0 ? (
        <p className="mt-6">The criteria for this round have not been added yet. The core committee can add them under Results.</p>
      ) : (
        <>
          <div className="mt-6 space-y-2">
            {data.criteria.map((c, i) => (
              <label key={c.label} className="flex items-center justify-between gap-4">
                <span>{c.label}</span>
                <span className="flex shrink-0 items-center gap-2 tabular-nums">
                  <input
                    type="number"
                    inputMode="numeric"
                    required
                    min={0}
                    max={c.max}
                    step={1}
                    value={marks[i]}
                    onChange={(e) => setMarks((m) => m.map((v, j) => (j === i ? e.target.value : v)))}
                    className="field w-20 px-3 text-right"
                  />
                  <span className="w-12 text-mut">of {c.max}</span>
                </span>
              </label>
            ))}
          </div>
          <p className="mt-4 text-right text-2xl font-semibold tabular-nums">{total} of {max}</p>

          <fieldset className="mt-5">
            <legend className="font-medium">Should this team go through?</legend>
            <div className="mt-2 flex gap-2">
              {[true, false].map((value) => (
                <button
                  key={String(value)}
                  type="button"
                  aria-pressed={go === value}
                  onClick={() => setGo(value)}
                  className={`btn min-w-28 ${go === value ? (value ? "bg-sage text-black" : "bg-white text-black") : "btn-quiet"}`}
                >
                  {value ? "Go" : "No-Go"}
                </button>
              ))}
            </div>
          </fieldset>
          <label className="mt-5 block">
            <span className="font-medium">Notes for the core committee (optional)</span>
            <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={3} maxLength={1000} className="field mt-2 w-full px-3 py-2" />
          </label>
          <div className="mt-5 flex flex-wrap items-center gap-4">
            <button type="submit" disabled={busy || !data.open} className="btn btn-signal">{team.mine ? "Update score" : "Save score"}</button>
            {message.text && <p role="status" className={message.ok ? "text-sage" : "text-flux"}>{message.text}</p>}
          </div>
        </>
      )}
    </form>
  );
}
