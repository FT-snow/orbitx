"use client";

import { useMutation, useQuery } from "convex/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import AttendanceTab from "@/components/admin/attendance-tab";
import GatehouseTab from "@/components/admin/gatehouse-tab";
import JudgingTab from "@/components/admin/judging-tab";
import ResultsTab from "@/components/admin/results-tab";
import StaffTab from "@/components/admin/staff-tab";
import TeamsTab from "@/components/admin/teams-tab";
import FoodTab from "@/components/food-tab";
import { api } from "@/convex/_generated/api";
import { GATEHOUSE } from "@/lib/gatehouse";
import { clearSession, getToken } from "@/lib/session";

type Tab = "judging" | "results" | "teams" | "attendance" | "door" | "staff" | "food" | "log";

const TAB_NAMES: Record<Tab, string> = {
  judging: "Judging",
  results: "Results",
  teams: "Teams",
  attendance: "Attendance",
  door: "Door check-in",
  staff: "Organizers",
  food: "Food",
  log: "Activity log",
};

// Convex enforces the same limits on every call; this only decides what to show.
const TABS_BY_ROLE: Record<string, Tab[]> = {
  core: ["judging", "results", "teams", "attendance", ...(GATEHOUSE ? ["door" as const] : []), "staff", "food", "log"],
  jcc: ["judging"],
  room: ["attendance"],
};

export default function AdminPage() {
  const [token, setToken] = useState("");
  useEffect(() => setToken(getToken()), []);
  if (!token) return null;
  return <AdminInner token={token} />;
}

function AdminInner({ token }: { token: string }) {
  const [picked, setPicked] = useState<Tab | null>(null);
  const logout = useMutation(api.auth.logout);
  const router = useRouter();
  const who = useQuery(api.auth.whoamiInternal, { token });

  async function doLogout() {
    await logout({ token }).catch(() => {});
    clearSession();
    router.replace("/admin/login");
  }

  if (!who) return <main className="grid min-h-svh place-items-center"><p className="blink">Loading</p></main>;
  const tabs = TABS_BY_ROLE[who.role] ?? [];
  const tab = picked ?? tabs[0];

  return (
    <main className="min-h-svh">
      <header className="border-b border-linesoft bg-black">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-5 py-2 md:px-8">
          <Link href="/" className="font-display py-2 text-3xl hover:text-flux">OrbitX</Link>
          <div className="flex items-center gap-5">
            <span className="hidden text-mut sm:inline">{who.email}</span>
            <button onClick={doLogout} className="cursor-pointer py-2 font-medium hover:text-flux">Sign out</button>
          </div>
        </div>
        {tabs.length > 1 && (
          <nav aria-label="Organizer sections" className="mx-auto flex max-w-7xl gap-1 overflow-x-auto px-5 pb-2 md:px-8">
            {tabs.map((t) => (
              <button
                key={t}
                aria-current={tab === t ? "page" : undefined}
                onClick={() => setPicked(t)}
                className={`min-h-11 shrink-0 cursor-pointer px-4 font-medium ${tab === t ? "bg-[#2a2a2a] text-white" : "text-mut hover:text-white"}`}
              >
                {TAB_NAMES[t]}
              </button>
            ))}
          </nav>
        )}
      </header>
      <div className="mx-auto max-w-7xl px-5 py-8 md:px-8">
        {tab === "judging" && <JudgingTab token={token} round1Only={who.role === "jcc"} />}
        {tab === "results" && <ResultsTab token={token} />}
        {tab === "teams" && <TeamsTab token={token} />}
        {tab === "attendance" && <AttendanceTab token={token} room={who.room} />}
        {tab === "door" && <GatehouseTab token={token} />}
        {tab === "staff" && <StaffTab token={token} me={who.email} />}
        {tab === "food" && <FoodTab token={token} />}
        {tab === "log" && <LogTab token={token} />}
      </div>
    </main>
  );
}

function LogTab({ token }: { token: string }) {
  const logs = useQuery(api.logs.listAdmin, { token });
  if (!logs) return <p className="blink">Loading activity</p>;
  return (
    <section>
      <h1 className="text-2xl font-semibold">Activity log</h1>
      <ul className="mt-5 border border-linesoft">
        {logs.entries.map((e) => (
          <li key={e._id} className="grid gap-x-6 border-b border-linesoft px-4 py-3 last:border-b-0 md:grid-cols-[190px_210px_1fr]">
            <span className="text-mut tabular-nums">{new Date(e.at).toLocaleString("en-IN")}</span>
            <span>{e.adminLabel}</span>
            <span>{e.details}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
