"use client";

import Image, { type StaticImageData } from "next/image";
import { useMission } from "@/components/mission";
import cleanRoom from "@/images/clean-room.jpg";
import goddard from "@/images/goddard.jpg";
import saturnV from "@/images/saturn-v.jpg";
import { SLIDE_TITLES } from "@/lib/problems";

export function Rounds() {
  const { mission } = useMission();
  const file = mission ? `ORBITX_PS${mission.id.slice(4)}_YourTeam.pdf` : "ORBITX_PS04_YourTeam.pdf";
  return (
    <div className="grid gap-y-16 lg:grid-cols-12 lg:gap-x-6 lg:gap-y-0">
      <h2 className="font-display step-head lg:col-span-8 lg:col-start-5 lg:row-start-1" data-reveal>
        {mission ? mission.name : "One problem"},
        <br />
        three rounds
      </h2>

      <Picture image={goddard} alt="Robert Goddard explaining rocket flight at a blackboard in 1924" className="aspect-[3/4] lg:col-span-4 lg:row-span-2 lg:row-start-1" position="35% 50%" />
      <Round title="Round 1, online" className="lg:col-span-4 lg:col-start-5 lg:row-start-2 lg:self-end">
        <p>
          Pitch the idea in exactly five slides. Send one PDF, up to 10 MB, with no appendices. You get four minutes to
          pitch and two for questions.
        </p>
        <p>Do not build anything yet. Submit on Unstop, and name the file {file}.</p>
      </Round>

      <Picture image={cleanRoom} alt="Engineers assembling a satellite instrument in a clean room" className="aspect-square w-4/5 justify-self-end lg:col-span-4 lg:col-start-5 lg:row-start-3 lg:mt-24 lg:w-full" />
      <Round title="Round 2, online and offline" className="lg:col-span-4 lg:col-start-9 lg:row-start-3 lg:mt-24">
        <p>Now build it. Up to 40 teams make a working prototype of the same problem, and new requirements arrive when the round starts.</p>
        <p>Submit on this site: a deck of up to 10 slides, your repository and your deployment link.</p>
      </Round>

      <Round title="Round 3, offline" className="order-last lg:order-none lg:col-span-4 lg:row-start-4 lg:mt-24 lg:self-end">
        <p>The top teams present on stage at the grand finale. The product is frozen, so only your slides can change.</p>
      </Round>
      <Picture image={saturnV} alt="The Apollo 11 Saturn V floodlit on its launch pad at night" className="aspect-[16/10] lg:col-span-8 lg:col-start-5 lg:row-start-4 lg:mt-24" />
    </div>
  );
}

function Picture({ image, alt, className, position }: { image: StaticImageData; alt: string; className: string; position?: string }) {
  return (
    <div className={`relative overflow-hidden ${className}`} data-reveal>
      <Image src={image} alt={alt} fill sizes="(min-width: 1024px) 60vw, 100vw" className="object-cover" style={{ objectPosition: position }} data-drift />
    </div>
  );
}

function Round({ title, className, children }: { title: string; className: string; children: React.ReactNode }) {
  return (
    <div className={`max-w-[40ch] space-y-3 text-lg ${className}`} data-reveal>
      <h3 className="text-2xl font-semibold">{title}</h3>
      {children}
    </div>
  );
}

const DEFAULT_SLIDES = [
  "Who suffers, what breaks today and why it matters in space. Bring one real statistic, incident or case study.",
  "The concept in one sentence, with two or three wireframes of the key screens.",
  "An architecture or data-flow diagram. Show where the intelligence lives, and why.",
  "Tech stack, datasets and APIs, who owns what, and a realistic 48-hour build plan.",
  "Target users, room to scale, why people keep paying for it, and the roadmap.",
];

export function Slides() {
  const { mission } = useMission();
  const slides = mission?.slides ?? DEFAULT_SLIDES;
  return (
    <div>
      <h3 className="text-2xl font-semibold">{mission ? `Your five slides for ${mission.name}` : "The five slides"}</h3>
      <ol className="mt-6 space-y-5">
        {slides.map((text, i) => (
          <li key={SLIDE_TITLES[i]}>
            <p className="font-semibold">{SLIDE_TITLES[i]}</p>
            <p className="mt-1">{text}</p>
          </li>
        ))}
      </ol>
    </div>
  );
}
