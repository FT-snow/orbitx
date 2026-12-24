"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { problemById, type Problem } from "@/lib/problems";
import { SHOW_LOGIN } from "@/lib/login-visibility";

// The visitor's chosen problem statement. A bookmark in this browser, not a registration.
const KEY = "obx.mission";

const MissionContext = createContext<{ mission: Problem | null; choose: (id: string | null) => void }>({
  mission: null,
  choose: () => {},
});

export function MissionProvider({ children }: { children: React.ReactNode }) {
  const [mission, setMission] = useState<Problem | null>(null);

  useEffect(() =>
  {
    if (SHOW_LOGIN)
    {
      const id = localStorage.getItem(KEY) ?? "";
      setMission(problemById(id) ?? null);
    }
  }, []);

  function choose(id: string | null) {
    if (id) localStorage.setItem(KEY, id);
    else localStorage.removeItem(KEY);
    setMission(id ? (problemById(id) ?? null) : null);
  }

  return <MissionContext.Provider value={{ mission, choose }}>{children}</MissionContext.Provider>;
}

export const useMission = () => useContext(MissionContext);

export function ChooseButton({ id, className = "btn-signal" }: { id: string; className?: string }) {
  const { mission, choose } = useMission();

  if (!SHOW_LOGIN)
  {
    return null;
  }

  const chosen = mission?.id === id;
  return (
    <button type="button" aria-pressed={chosen} onClick={() => choose(chosen ? null : id)} className={`btn ${className}`}>
      {chosen ? "Chosen. Clear it" : `Choose ${id}`}
    </button>
  );
}
