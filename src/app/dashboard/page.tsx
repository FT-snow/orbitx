"use client";

import { useAction, useMutation, useQuery } from "convex/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useEffect, useState } from "react";
import GatehousePass from "@/components/gatehouse-pass";
import { api } from "@/convex/_generated/api";
import { GATEHOUSE } from "@/lib/gatehouse";
import { PROBLEMS, problemById, problemPath } from "@/lib/problems";
import { clearSession, getToken } from "@/lib/session";

const ROUNDS = ["Idea deck", "Prototype", "Grand finale"];

export default function DashboardPage() {
  const [token, setToken] = useState("");
  useEffect(() => setToken(getToken()), []);
  if (!token) return null;
  return <DashboardInner token={token} />;
}

function DashboardInner({ token }: { token: string }) {
  const summary = useQuery(api.teams.summary, { token });
  const submission = useQuery(api.submissions.mine, { token });
  const logout = useMutation(api.auth.logout);
  const router = useRouter();

  async function doLogout() {
    await logout({ token }).catch(() => {});
    clearSession();
    router.replace("/login");
  }

  if (!summary || !submission) {
    return <main className="grid min-h-svh place-items-center"><p className="blink">Loading your team</p></main>;
  }
  const problem = problemById(summary.problemId);

  return (
    <main className="mx-auto max-w-6xl px-5 pb-20 md:px-8">
      <header className="flex items-center justify-between py-4 font-medium">
        <Link href="/" className="font-display py-2 text-3xl hover:text-flux">OrbitX</Link>
        <div className="flex gap-6">
          <Link href="/food" className="py-2 hover:text-flux">Food</Link>
          <button onClick={doLogout} className="cursor-pointer py-2 hover:text-flux">Sign out</button>
        </div>
      </header>

      <h1 className="font-display mt-10 text-6xl break-words md:text-8xl">{summary.teamName || "Your team"}</h1>
      <p className="mt-4 text-lg">
        {summary.teamCode}. {summary.attendance ? "Checked in" : "Not checked in yet"}
        {summary.roomNumber && `, room ${summary.roomNumber}`}.
      </p>

      {GATEHOUSE && <GatehousePass token={token} present={summary.attendance} />}

      <ol className="mt-10 grid gap-2 sm:grid-cols-3">
        {ROUNDS.map((name, i) => {
          const round = i + 1;
          const current = summary.stage === round;
          return (
            <li key={name} aria-current={current ? "step" : undefined} className={`p-5 ${current ? "bg-flux text-black" : "bg-panel"}`}>
              <p className="text-xl font-semibold">Round {round}: {name}</p>
              <p className="mt-1">{current ? "You are here" : summary.stage > round ? "Cleared" : "Not reached"}</p>
            </li>
          );
        })}
      </ol>

      <div className="mt-14 grid gap-12 lg:grid-cols-12">
        <section className="lg:col-span-5">
          <h2 className="text-2xl font-semibold">{problem ? `${problem.id}: ${problem.title}` : "Your problem statement"}</h2>
          {problem ? (
            <>
              <p className="mt-3 text-lg">{problem.challenge}</p>
              <Link href={problemPath(problem.id)} className="btn btn-quiet mt-5">Read the full brief</Link>
            </>
          ) : (
            <>
              <p className="mt-3 text-lg">No problem is linked to your team yet. If you already chose one on Unstop, ask an organizer to add it.</p>
              <Link href="/#problems" className="btn btn-quiet mt-5">See all problems</Link>
            </>
          )}
        </section>

        <section className="lg:col-span-7">
          <h2 className="text-2xl font-semibold">Round 2 submission</h2>
          {summary.stage < 2 ? (
            <p className="mt-3 text-lg">This opens if your team is shortlisted. Your Round 1 deck goes through Unstop.</p>
          ) : submission.open ? (
            <SubmissionForm token={token} summary={summary} current={submission.submission} />
          ) : (
            <p className="mt-3 text-lg">
              {submission.submission ? "Submissions are closed. The judges have your work." : "Submissions are not open right now."}
            </p>
          )}
          {submission.submission && (
            <dl className="mt-6 space-y-3 bg-panel p-5">
              {([["Deck", submission.submission.deckUrl], ["Repository", submission.submission.repoUrl], ["Deployment", submission.submission.deployUrl]] as const).map(([label, url]) => (
                <div key={label}>
                  <dt className="text-mut">{label}</dt>
                  <dd><a href={url} target="_blank" rel="noreferrer" className="break-all underline underline-offset-4 hover:text-flux">{url}</a></dd>
                </div>
              ))}
              <div>
                <dt className="text-mut">Last saved</dt>
                <dd>{new Date(submission.submission.updatedAt).toLocaleString("en-IN")}</dd>
              </div>
            </dl>
          )}
        </section>
      </div>
    </main>
  );
}

function SubmissionForm({
  token,
  summary,
  current,
}: {
  token: string;
  summary: { teamName: string; members: string[]; problemId: string };
  current: { deckUrl: string; repoUrl: string; deployUrl: string } | null;
}) {
  const submit = useAction(api.submissions.submit);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const text = (name: string) => String(form.get(name) ?? "").trim();
    setBusy(true);
    setError("");
    setSaved(false);
    try {
      const res = await submit({
        token,
        teamName: text("teamName"),
        members: text("members").split("\n"),
        problemId: summary.problemId || text("problemId"),
        deckUrl: text("deckUrl"),
        repoUrl: text("repoUrl"),
        deployUrl: text("deployUrl"),
      });
      if (res.ok) setSaved(true);
      else setError(res.error);
    } catch {
      setError("We could not save your submission. Try again.");
    }
    setBusy(false);
  }

  return (
    <form onSubmit={onSubmit} className="mt-5 space-y-5">
      <Field label="Team name" name="teamName" defaultValue={summary.teamName} />
      <label className="block">
        <span className="font-medium">Team members, one per line</span>
        <textarea name="members" required rows={4} defaultValue={summary.members.join("\n")} className="field mt-2 w-full px-4 py-3" />
      </label>
      {!summary.problemId && (
        <label className="block">
          <span className="font-medium">Problem statement from Round 1</span>
          <select name="problemId" required defaultValue="" className="field mt-2 w-full px-4 py-3">
            <option value="" disabled>Choose one</option>
            {PROBLEMS.map((p) => <option key={p.id} value={p.id}>{p.id}: {p.title}</option>)}
          </select>
          <span className="mt-2 block text-mut">You cannot change this after you submit.</span>
        </label>
      )}
      <Field label="Deck on Google Drive, up to 10 slides" name="deckUrl" type="url" defaultValue={current?.deckUrl} hint="Set access to Anyone with the link. Private links are rejected." />
      <Field label="Repository link" name="repoUrl" type="url" defaultValue={current?.repoUrl} />
      <Field label="Deployment link" name="deployUrl" type="url" defaultValue={current?.deployUrl} />
      {error && <p role="alert" className="text-flux">{error}</p>}
      {saved && <p role="status" className="text-sage">Submitted. You can update it until submissions close.</p>}
      <button type="submit" disabled={busy} className="btn btn-signal w-full text-lg sm:w-auto">
        {busy ? "Checking your links" : current ? "Update submission" : "Submit to the judges"}
      </button>
    </form>
  );
}

function Field({ label, hint, ...props }: { label: string; hint?: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="block">
      <span className="font-medium">{label}</span>
      <input {...props} required className="field mt-2 w-full px-4 py-3" />
      {hint && <span className="mt-2 block text-mut">{hint}</span>}
    </label>
  );
}
