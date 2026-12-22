"use client";

import { useMutation, useQuery } from "convex/react";
import { FormEvent, useState } from "react";
import { api } from "@/convex/_generated/api";
import { downloadCsv } from "@/lib/download";

type Role = "core" | "jcc" | "room";
const ROLES: Record<Role, string> = {
  core: "Core committee: full access",
  jcc: "JCC: Round 1 judging only",
  room: "Room head: attendance only",
};

export default function StaffTab({ token, me }: { token: string; me: string }) {
  const data = useQuery(api.auth.adminsList, { token });
  const createStaff = useMutation(api.auth.createStaff);
  const removeStaff = useMutation(api.auth.removeStaff);
  const resetPassword = useMutation(api.auth.resetAdminPassword);
  const [role, setRole] = useState<Role>("jcc");
  const [created, setCreated] = useState<{ email: string; password: string }[]>([]);
  const [error, setError] = useState("");

  async function create(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setError("");
    const res = await createStaff({ token, role, count: Number(form.get("count")), room: String(form.get("room") ?? "") });
    if (res.ok) setCreated(res.credentials);
    else setError(res.error);
  }

  return (
    <div className="space-y-10">
      <section>
        <h1 className="text-2xl font-semibold">Create organizer logins</h1>
        <form onSubmit={create} className="mt-4 flex flex-wrap items-end gap-3">
          <label>
            <span className="block">Access</span>
            <select value={role} onChange={(e) => setRole(e.target.value as Role)} className="field mt-1 px-3">
              {Object.entries(ROLES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          {role === "room" && (
            <label>
              <span className="block">Room number</span>
              <input name="room" required placeholder="AB1-201" className="field mt-1 w-36 px-3" />
            </label>
          )}
          <label>
            <span className="block">How many</span>
            <input name="count" type="number" min={1} max={30} defaultValue={1} required className="field mt-1 w-24 px-3" />
          </label>
          <button className="btn btn-signal">Create logins</button>
        </form>
        {error && <p role="alert" className="mt-3 text-flux">{error}</p>}
        {created.length > 0 && (
          <div className="mt-5 max-w-2xl bg-panel p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="font-medium">Save these now. The passwords are not shown again.</p>
              <button className="btn btn-quiet" onClick={() => downloadCsv("orbitx-staff-logins.csv", [["Login ID", "Password"], ...created.map((c) => [c.email, c.password])])}>Export CSV</button>
            </div>
            <ul className="mt-3 space-y-1">
              {created.map((c) => <li key={c.email} className="flex justify-between gap-4"><span>{c.email}</span><span className="select-all">{c.password}</span></li>)}
            </ul>
          </div>
        )}
      </section>

      <section>
        <h2 className="text-xl font-semibold">Accounts</h2>
        {!data ? <p className="blink mt-4">Loading accounts</p> : (
          <div className="mt-4 overflow-x-auto border border-linesoft">
            <table className="w-full min-w-[640px] text-left">
              <thead className="bg-panel"><tr><th className="px-4 py-3 font-medium">Login ID</th><th className="px-4 py-3 font-medium">Access</th><th className="px-4 py-3 font-medium">Room</th><th /></tr></thead>
              <tbody>
                {data.admins.map((a) => (
                  <tr key={a.email} className="border-t border-linesoft">
                    <td className="px-4 py-2">{a.email}</td>
                    <td className="px-4 py-2">{ROLES[a.role]}</td>
                    <td className="px-4 py-2">{a.room}</td>
                    <td className="px-4 py-2 text-right whitespace-nowrap">
                      {a.email === me ? <span className="text-mut">You</span> : (
                        <>
                          <button
                            className="btn btn-quiet mr-2"
                            onClick={async () => {
                              if (!confirm(`Reset the password for ${a.email}? They will be signed out.`)) return;
                              const res = await resetPassword({ token, email: a.email });
                              if (res.ok) setCreated([{ email: a.email, password: res.password }]);
                              else setError(res.error);
                            }}
                          >
                            Reset password
                          </button>
                          <button
                            className="btn btn-quiet"
                            onClick={async () => {
                              if (!confirm(`Remove ${a.email}? Scores they gave are kept.`)) return;
                              const res = await removeStaff({ token, email: a.email });
                              if (!res.ok) setError(res.error);
                            }}
                          >
                            Remove
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
