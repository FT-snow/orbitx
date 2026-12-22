"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { ChooseButton, useMission } from "@/components/mission";
import { PROBLEMS, TRACKS, problemPath, trackByName, type Problem } from "@/lib/problems";

export default function ProblemBrowser() {
  const { mission } = useMission();
  const [track, setTrack] = useState("");
  const [query, setQuery] = useState("");
  const [openId, setOpenId] = useState("OBX-04");

  const q = query.trim().toLowerCase();
  const shown = PROBLEMS.filter(
    (p) =>
      (!track || p.track === track) &&
      (!q || `${p.id} ${p.name} ${p.title} ${p.challenge}`.toLowerCase().includes(q))
  );
  const open = shown.find((p) => p.id === openId) ?? shown[0];

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2" data-reveal>
        {["", ...TRACKS.map((t) => t.name)].map((name) => (
          <button
            key={name || "all"}
            type="button"
            aria-pressed={track === name}
            onClick={() => setTrack(name)}
            className={`min-h-11 px-4 font-medium transition-colors ${
              track === name ? "bg-black text-white" : "bg-[#dedede] hover:bg-[#cfcfcf]"
            }`}
          >
            {name || "All tracks"}
          </button>
        ))}
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label="Search problem statements"
          placeholder="Search"
          className="min-h-11 w-full bg-white px-4 placeholder:text-[#5f5f5f] focus:outline-2 focus:outline-black sm:w-56"
        />
      </div>

      <div className="mt-10 grid gap-10 lg:grid-cols-12">
        <ul className="lg:col-span-7">
          {shown.map((p) => {
            const active = open?.id === p.id;
            return (
              <li key={p.id}>
                <button
                  type="button"
                  aria-expanded={active}
                  onClick={() => setOpenId(p.id)}
                  className={`grid w-full gap-x-4 px-4 py-3 text-left transition-colors sm:grid-cols-[1.1fr_1.4fr] sm:items-baseline ${
                    active ? "bg-black text-white" : "hover:bg-[#dedede]"
                  }`}
                >
                  <span className="text-xl font-semibold md:text-2xl">
                    {p.name}
                    {mission?.id === p.id && <span className="ml-3 text-base font-medium text-flux">Yours</span>}
                  </span>
                  <span className={active ? "text-white" : "text-[#3d3d3d]"}>{p.title}</span>
                </button>
                {active && (
                  <div className="bg-black px-4 pb-6 text-white lg:hidden">
                    <Detail problem={p} />
                  </div>
                )}
              </li>
            );
          })}
          {!shown.length && <li className="px-4 py-3">Nothing matches that search. Try another word or track.</li>}
        </ul>
        {open && (
          <div className="hidden lg:col-span-5 lg:block">
            <div className="sticky top-6 bg-black p-6 text-white">
              <Detail problem={open} />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function Detail({ problem }: { problem: Problem }) {
  const track = trackByName(problem.track);
  return (
    <>
      <div className="relative aspect-[16/9] overflow-hidden">
        <Image src={track.image} alt={track.alt} fill sizes="(min-width: 1024px) 40vw, 100vw" className="object-cover" />
      </div>
      <h3 className="mt-5 text-xl font-semibold">
        {problem.id}: {problem.name}
      </h3>
      <p className="mt-1 text-mut">
        {problem.track}, {problem.difficulty.toLowerCase()} difficulty
      </p>
      <p className="mt-4">{problem.challenge}</p>
      <div className="mt-6 flex flex-wrap gap-3">
        <ChooseButton id={problem.id} />
        <Link href={problemPath(problem.id)} className="btn btn-quiet">
          Read the brief
        </Link>
      </div>
    </>
  );
}
