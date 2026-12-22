"use client";

import { useMutation, useQuery } from "convex/react";
import { useState } from "react";
import { RoundPicker } from "@/components/admin/judging-tab";
import { api } from "@/convex/_generated/api";
import { downloadCsv } from "@/lib/download";

type Criterion = { label: string; max: number };

export default function ResultsTab({ token }: { token: string }) {
  const [round, setRound] = useState(1);
  const [message, setMessage] = useState("");
  const [count, setCount] = useState("40");
  const [draft, setDraft] = useState<Criterion[] | null>(null);
  const data = useQuery(api.judging.results, { token, round });
  const window = useQuery(api.submissions.windowAdmin, { token });
  const setOpen = useMutation(api.judging.setOpen);
  const setWindow = useMutation(api.submissions.setWindow);
  const setCriteria = useMutation(api.judging.setCriteria);
  const setStage = useMutation(api.judging.setStage);
  const advanceTop = useMutation(api.judging.advanceTop);

  async function run(action: Promise<{ ok: boolean; error?: string }>, done: string) {
    try {
      const res = await action;
      setMessage(res.ok ? done : (res.error ?? "That did not work"));
      return res.ok;
    } catch {
      setMessage("That did not work. Try again.");
      return false;
    }
  }

  if (!data || !window) return <p className="blink">Loading results</p>;
  const advanced = data.rows.filter((r) => r.stage > round).length;
  const criteria = draft ?? data.criteria;

  return (
    <div className="space-y-10">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold">
          Round {round}: {data.rows.length} {data.rows.length === 1 ? "team" : "teams"}
          {round < 3 && `, ${advanced} through to Round ${round + 1}`}
        </h1>
        <RoundPicker round={round} onChange={(r) => { setRound(r); setDraft(null); setMessage(""); }} />
      </div>
      {message && <p role="status" className="bg-panel p-4">{message}</p>}

      <div className="flex flex-wrap gap-3">
        <button
          className={`btn ${data.open ? "btn-quiet" : "btn-signal"}`}
          onClick={() => run(setOpen({ token, round, open: !data.open }), `Round ${round} judging is ${data.open ? "closed" : "open"}`)}
        >
          {data.open ? `Close Round ${round} judging` : `Open Round ${round} judging`}
        </button>
        {round === 2 && (
          <button
            className={`btn ${window.open ? "btn-quiet" : "btn-signal"}`}
            onClick={() => run(setWindow({ token, open: !window.open }), `Round 2 submissions are ${window.open ? "closed" : "open"}`)}
          >
            {window.open ? "Close submissions" : "Open submissions"} ({window.count} received)
          </button>
        )}
        {round < 3 && (
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (confirm(`Move the top ${count} scored teams to Round ${round + 1}?`)) {
                run(advanceTop({ token, round, count: Number(count) }), `Moved the top teams to Round ${round + 1}`);
              }
            }}
          >
            <input type="number" min={1} max={40} value={count} onChange={(e) => setCount(e.target.value)} aria-label="Number of teams" className="field w-20 px-3" />
            <button className="btn btn-quiet">Move top teams to Round {round + 1}</button>
          </form>
        )}
        <button
          className="btn btn-quiet"
          onClick={() =>
            downloadCsv(`orbitx-round-${round}.csv`, [
              ["Rank", "Team ID", "Team", "Problem", "Mode", "Average", "Judges", "JCC Go", "JCC No-Go", "Core Go", "Core No-Go", "Current round"],
              ...data.rows.map((r, i) => [i + 1, r.teamCode, r.teamName, r.problemId, r.mode, r.average?.toFixed(1) ?? "", r.judges, r.jcc.go, r.jcc.noGo, r.core.go, r.core.noGo, r.stage]),
            ])
          }
        >
          Export CSV
        </button>
      </div>

      {data.rows.length > 0 && (
        <div className="overflow-x-auto border border-linesoft">
          <table className="w-full min-w-[820px] text-left">
            <thead className="bg-panel">
              <tr>
                {["Team", "Problem", "Average", "Judges", "JCC", "Core", round < 3 ? `Round ${round + 1}` : ""].map((h, i) => (
                  <th key={i} className={`px-4 py-3 font-medium ${i === 2 || i === 3 ? "text-right" : ""}`}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.rows.map((r) => (
                <tr key={r._id} className="border-t border-linesoft align-top">
                  <td className="px-4 py-3">
                    <p className="font-medium">{r.teamName} <span className="font-normal text-mut">{r.teamCode}</span></p>
                    {r.notes.length > 0 && (
                      <details className="mt-1 max-w-md">
                        <summary className="cursor-pointer text-mut">Judge notes ({r.notes.length})</summary>
                        {r.notes.map((n, i) => <p key={i} className="mt-2"><strong className="font-medium">{n.judge}:</strong> {n.note}</p>)}
                      </details>
                    )}
                  </td>
                  <td className="px-4 py-3">{r.problemId || "None"}</td>
                  <td className="px-4 py-3 text-right font-semibold tabular-nums">{r.average?.toFixed(1) ?? <span className="font-normal text-mut">Not scored</span>}</td>
                  <td className="px-4 py-3 text-right tabular-nums">{r.judges}</td>
                  <td className="px-4 py-3 whitespace-nowrap">{r.jcc.go} Go, {r.jcc.noGo} No-Go</td>
                  <td className="px-4 py-3 whitespace-nowrap">{r.core.go} Go, {r.core.noGo} No-Go</td>
                  <td className="px-4 py-2">
                    {round < 3 && (
                      <button
                        className={`btn ${r.stage > round ? "bg-sage text-black" : "btn-quiet"}`}
                        onClick={() => {
                          const out = r.stage > round;
                          if (out && !confirm(`Move ${r.teamName} back to Round ${round}?`)) return;
                          run(setStage({ token, teamId: r._id, stage: out ? round : round + 1 }), `${r.teamName} is now in Round ${out ? round : round + 1}`);
                        }}
                      >
                        {r.stage > round ? "Through" : "Move up"}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <section className="max-w-3xl">
        <h2 className="text-xl font-semibold">Round {round} criteria, {criteria.reduce((s, c) => s + (c.max || 0), 0)} points</h2>
        <p className="mt-1 text-mut">These cannot change once a judge has scored a team in this round.</p>
        <div className="mt-4 space-y-2">
          {criteria.map((c, i) => (
            <div key={i} className="flex gap-2">
              <input value={c.label} onChange={(e) => setDraft(criteria.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))} aria-label="Criterion" className="field min-w-0 flex-1 px-3" />
              <input type="number" min={1} value={c.max || ""} onChange={(e) => setDraft(criteria.map((x, j) => (j === i ? { ...x, max: Number(e.target.value) } : x)))} aria-label="Maximum points" className="field w-20 px-3" />
              <button className="btn btn-quiet" onClick={() => setDraft(criteria.filter((_, j) => j !== i))}>Remove</button>
            </div>
          ))}
        </div>
        <div className="mt-3 flex gap-2">
          <button className="btn btn-quiet" onClick={() => setDraft([...criteria, { label: "", max: 10 }])}>Add criterion</button>
          {draft && (
            <button
              className="btn btn-signal"
              onClick={async () => { if (await run(setCriteria({ token, round, criteria: draft }), "Criteria saved")) setDraft(null); }}
            >
              Save criteria
            </button>
          )}
        </div>
      </section>
    </div>
  );
}
