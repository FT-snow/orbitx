"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { ChooseButton, useMission } from "@/components/mission";
import { PROBLEMS, problemPath, type Problem } from "@/lib/problems";

export default function ProblemBrowser() {
  const { mission } = useMission();
  const [openId, setOpenId] = useState(PROBLEMS[0].id);

  return (
    <div className="grid gap-10 lg:grid-cols-12 lg:gap-6">
      <ul className="lg:col-span-6">
        {PROBLEMS.map((p) => {
          const active = openId === p.id;
          return (
            <li key={p.id} data-reveal>
              <button
                type="button"
                aria-expanded={active}
                onClick={() => setOpenId(p.id)}
                className={`flex w-full cursor-pointer items-baseline justify-between gap-4 px-4 py-3 text-left transition-colors duration-200 ${
                  active ? "bg-black text-white" : "hover:bg-[#dcdcdc]"
                }`}
              >
                <span className="font-display text-[1.75rem] sm:text-4xl xl:text-[2.75rem]">{p.title}</span>
                <span className={`shrink-0 font-medium ${mission?.id === p.id ? (active ? "text-flux" : "text-[#b83200]") : ""}`}>
                  {mission?.id === p.id ? "Yours" : p.id}
                </span>
              </button>
              {active && (
                <div className="bg-black px-4 pt-2 pb-6 text-white lg:hidden">
                  <Detail problem={p} />
                </div>
              )}
            </li>
          );
        })}
      </ul>
      <div className="hidden lg:col-span-6 lg:block">
        <div className="sticky top-6 bg-black text-white">
          {PROBLEMS.filter((p) => p.id === openId).map((p) => <Detail key={p.id} problem={p} wide />)}
        </div>
      </div>
    </div>
  );
}

function Detail({ problem, wide = false }: { problem: Problem; wide?: boolean }) {
  return (
    <div className="swap">
      <div className="relative aspect-[16/9] overflow-hidden">
        <Image src={problem.image} alt={problem.alt} fill sizes="(min-width: 1024px) 50vw, 100vw" className="object-cover" />
      </div>
      <div className={wide ? "p-7" : "pt-5"}>
        <h3 className="text-xl font-semibold">{problem.id}: {problem.area}</h3>
        <p className="mt-3 text-lg">{problem.challenge}</p>
        <div className="mt-6 flex flex-wrap gap-3">
          <ChooseButton id={problem.id} />
          <Link href={problemPath(problem.id)} className="btn btn-quiet">Read the brief</Link>
        </div>
      </div>
    </div>
  );
}
