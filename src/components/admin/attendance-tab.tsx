"use client";

import { useMutation, useQuery } from "convex/react";
import { useState } from "react";
import { api } from "@/convex/_generated/api";
import { downloadPdf } from "@/lib/download";

export default function AttendanceTab({ token, room: ownRoom }: { token: string; room: string }) {
  const data = useQuery(api.teams.attendanceSheet, { token });
  const setAttendance = useMutation(api.teams.setAttendance);
  const [room, setRoom] = useState(ownRoom);
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");

  if (!data) return <p className="blink">Loading attendance</p>;
  const rooms = [...new Set([ownRoom, ...data.teams.map((t) => t.roomNumber)])].filter(Boolean).sort();
  const q = query.trim().toLowerCase();
  const inRoom = data.teams.filter((t) => !room || t.roomNumber === room);
  const shown = inRoom.filter((t) => !q || `${t.teamCode} ${t.teamName}`.toLowerCase().includes(q));

  return (
    <div>
      <h1 className="text-2xl font-semibold">
        {room ? `Room ${room}` : "All rooms"}: {inRoom.filter((t) => t.present).length} of {inRoom.length} present
      </h1>
      <div className="mt-4 flex flex-wrap gap-3">
        <select value={room} onChange={(e) => setRoom(e.target.value)} aria-label="Room" className="field px-3">
          <option value="">All rooms</option>
          {rooms.map((r) => <option key={r} value={r}>Room {r}</option>)}
        </select>
        <input value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Search teams" placeholder="Search teams" className="field w-56 px-3" />
        <button
          className="btn btn-quiet"
          onClick={() =>
            downloadPdf(
              `orbitx-attendance${room ? `-${room}` : ""}.pdf`,
              `OrbitX attendance: ${room ? `room ${room}` : "all rooms"}`,
              ["Team ID", "Team", "Room", "Status"],
              inRoom.map((t) => [t.teamCode, t.teamName || "Unassigned", t.roomNumber, t.present ? "Present" : "Absent"])
            )
          }
        >
          Export PDF
        </button>
      </div>
      {error && <p role="alert" className="mt-4 text-flux">{error}</p>}
      <ul className="mt-6 border border-linesoft">
        {shown.map((t) => (
          <li key={t.teamCode} className="flex items-center justify-between gap-4 border-b border-linesoft px-4 py-2 last:border-b-0">
            <span className="min-w-0">
              <span className="font-medium">{t.teamName || "Unassigned"}</span>{" "}
              <span className="text-mut">{t.teamCode}{t.roomNumber && `, room ${t.roomNumber}`}</span>
            </span>
            <button
              aria-pressed={t.present}
              className={`btn min-w-28 ${t.present ? "bg-sage text-black" : "btn-quiet"}`}
              onClick={async () => {
                setError("");
                try {
                  const res = await setAttendance({ token, teamCode: t.teamCode, present: !t.present });
                  if (!res.ok) setError(res.error);
                } catch {
                  setError("Attendance did not save. Try again.");
                }
              }}
            >
              {t.present ? "Present" : "Absent"}
            </button>
          </li>
        ))}
        {!shown.length && <li className="px-4 py-3">No teams here yet.</li>}
      </ul>
    </div>
  );
}
