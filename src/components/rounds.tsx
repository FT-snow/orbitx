"use client";

import Image from "next/image";
import LaunchVideo from "@/components/launch-video";
import { useMission } from "@/components/mission";
import cleanRoom from "@/images/clean-room.jpg";
import goddard from "@/images/goddard.jpg";
import { deckFileName } from "@/lib/problems";

export default function Rounds() {
  const { mission } = useMission();
  return (
    <>
      <div className="px-5 pt-24 pb-14 md:px-8 md:pt-36 md:pb-20">
        <h2 className="font-display step-head max-w-[18ch]" data-reveal>
          {mission ? mission.title : <>One problem,<br />three rounds</>}
        </h2>
        <p className="mt-6 max-w-[44ch] text-lg md:text-xl" data-reveal>
          {mission
            ? `You chose ${mission.id}. This is how you carry it through all three rounds.`
            : "You’ll work on the same problem in all three rounds."}
        </p>
      </div>

      <Panel
        title="Plan it"
        round="Round 1, online"
        media={<Image src={goddard} alt="Robert Goddard explaining rocket flight at a blackboard in 1924" fill sizes="100vw" className="object-cover object-[50%_20%]" />}
      >
        <p>Explain your idea in a five-slide PDF. Judges score the file on its own, so there is no pitch and no Q&amp;A.</p>
        <p>
          Submit your PDF on Unstop. {mission ? "Name your file" : "Example filename for PS-4:"}{" "}
          <span className="font-semibold whitespace-nowrap">{deckFileName(mission?.id ?? "PS-4")}</span>.
          Do not submit a prototype yet.
        </p>
      </Panel>

      <Panel
        title="Build it"
        round="Round 2, online and offline"
        media={<Image src={cleanRoom} alt="Engineers assembling a satellite instrument in a clean room" fill sizes="100vw" className="object-cover object-[50%_35%]" />}
      >
        <p>
          Up to 40 teams build a working prototype. On the day you get our data, configuration changes, live tests and
          explainability checks.
        </p>
        <p>Submit on this site: a deck of up to 10 slides, your repository and your deployment link.</p>
      </Panel>

      <Panel title="Present it" round="Round 3, offline" media={<LaunchVideo />}>
        <p>The top teams go on stage for the grand finale. Only your slides can change between Round 2 and Round 3.</p>
      </Panel>
    </>
  );
}

function Panel({ title, round, media, children }: { title: string; round: string; media: React.ReactNode; children: React.ReactNode }) {
  return (
    <article className="sticky top-0 flex h-svh min-h-[560px] flex-col justify-end overflow-hidden bg-black px-5 pb-10 md:px-8 md:pb-12">
      {media}
      <div className="absolute inset-0 bg-black/60" />
      <div className="relative grid gap-6 lg:grid-cols-12 lg:items-end">
        <h3 className="font-display text-[22vw] lg:col-span-7 lg:text-[13vw]">{title}</h3>
        <div className="max-w-[46ch] space-y-3 text-lg lg:col-span-5 lg:text-xl">
          <p className="text-2xl font-semibold">{round}</p>
          {children}
        </div>
      </div>
    </article>
  );
}
