import Image from "next/image";
import Link from "next/link";
import GsapScroller from "@/components/gsap-scroller";
import { MissionProvider } from "@/components/mission";
import ProblemBrowser from "@/components/problem-browser";
import { Rounds, Slides } from "@/components/rounds";
import SiteFooter from "@/components/site-footer";
import earthLimb from "@/images/earth-limb.jpg";

const RUBRIC: [number, string][] = [
  [30, "Solution concept: novelty and fit"],
  [25, "Feasibility in a 48-hour build"],
  [20, "Problem clarity and correct space science"],
  [15, "Impact and potential as a paid product"],
  [10, "Deck quality and pitch"],
];

const FAQ = [
  ["When is it? What are the prizes?", "Dates, team size and prizes have not been announced yet."],
  ["Can we switch problems later?", "No. The problem statement you pick for your idea deck stays with you in Round 2 and Round 3."],
  ["Can we build during Round 1?", "No. Round 1 judges the idea only, and a built product or demo is not allowed. Round 2 adds requirements you will not have seen, so plan for change instead."],
  ["Where do we submit?", "Round 1 goes through Unstop. Round 2 goes through this site, after you sign in with your team login."],
  ["Why was our deck link rejected?", "The judges could not have opened it. In Google Drive, set access to Anyone with the link, then submit again."],
  ["Do we have to travel for Round 2?", "Round 2 runs online and offline, and both groups are judged together. Round 3 is offline only."],
];

export default function Home() {
  return (
    <MissionProvider>
      <GsapScroller />
      <main>
        <section className="relative h-svh min-h-[620px] overflow-hidden bg-black">
          <div className="absolute inset-x-0 bottom-0 h-[62%] overflow-hidden">
            <Image src={earthLimb} alt="The curve of Earth seen from the International Space Station" fill priority sizes="100vw" className="drift object-cover object-top" />
            <div className="absolute inset-0 bg-linear-to-t from-black/85 via-black/30 to-transparent" />
          </div>

          <header className="relative flex items-center justify-between px-5 py-4 md:px-8">
            <nav aria-label="Main" className="flex gap-6 font-medium">
              <a href="#problems" className="py-2 hover:text-flux">Problems</a>
              <a href="#rounds" className="py-2 hover:text-flux">Rounds</a>
              <a href="#judging" className="py-2 hover:text-flux">Judging</a>
              <a href="#questions" className="hidden py-2 hover:text-flux sm:block">Questions</a>
            </nav>
            <Link href="/login" className="py-2 font-medium hover:text-flux">Team login</Link>
          </header>

          <div className="absolute inset-x-0 bottom-[43%] overflow-hidden px-5 md:px-8">
            <h1 className="font-display wordmark rise pt-[1vw]">OrbitX</h1>
          </div>

          <div className="appear absolute inset-x-5 bottom-8 flex flex-col gap-6 md:inset-x-8 md:flex-row md:items-end md:justify-between">
            <p className="max-w-[34ch] text-xl font-medium md:text-2xl">
              A space hackathon in three rounds. Pick one problem and take it from idea deck to working product to the stage.
            </p>
            <a href="#problems" className="btn btn-signal self-start px-7 text-lg md:self-auto">Pick your problem</a>
          </div>
        </section>

        <section id="problems" className="bg-paper px-5 py-24 text-black md:px-8 md:py-36">
          <div className="mb-12 grid gap-6 lg:grid-cols-12 lg:items-end">
            <h2 className="font-display step-head lg:col-span-7" data-reveal>Pick one problem</h2>
            <p className="max-w-[44ch] text-lg lg:col-span-5" data-reveal>
              There are 20 problem statements. Choose carefully, because the one you pick stays with your team until the finale.
            </p>
          </div>
          <ProblemBrowser />
        </section>

        <section id="rounds" className="px-5 py-24 md:px-8 md:py-36">
          <Rounds />
        </section>

        <section id="judging" className="on-signal bg-flux px-5 py-24 text-black md:px-8 md:py-36">
          <h2 className="font-display step-head" data-reveal>Round 1 is out of 100</h2>
          <div className="mt-14 grid gap-16 lg:grid-cols-12 lg:gap-6">
            <ul className="space-y-6 lg:col-span-7">
              {RUBRIC.map(([points, label]) => (
                <li key={label} className="flex items-center gap-6" data-reveal>
                  <span className="font-display w-[1.15em] shrink-0 text-7xl tabular-nums md:text-8xl">{points}</span>
                  <span className="text-xl font-medium md:text-2xl">{label}</span>
                </li>
              ))}
            </ul>
            <div className="lg:col-span-5" data-reveal>
              <Slides />
            </div>
          </div>
        </section>

        <section id="questions" className="px-5 py-24 md:px-8 md:py-36">
          <h2 className="font-display step-head" data-reveal>Before you launch</h2>
          <div className="mt-14 grid gap-10 lg:grid-cols-12">
            <div className="lg:col-span-4" data-reveal>
              <p className="max-w-[30ch] text-lg">Already registered? Sign in with the team ID and password from the organizers.</p>
              <Link href="/login" className="btn btn-signal mt-6">Team login</Link>
            </div>
            <div className="space-y-3 lg:col-span-8">
              {FAQ.map(([question, answer]) => (
                <details key={question} className="group bg-panel px-5 open:bg-[#1c1c1c]" data-reveal>
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-6 py-5 text-lg font-medium md:text-xl">
                    {question}
                    <span aria-hidden="true" className="text-2xl transition-transform group-open:rotate-45">+</span>
                  </summary>
                  <p className="max-w-[60ch] pb-6 text-lg">{answer}</p>
                </details>
              ))}
            </div>
          </div>
        </section>
      </main>
      <SiteFooter />
    </MissionProvider>
  );
}
