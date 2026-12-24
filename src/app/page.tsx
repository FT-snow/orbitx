import Image from "next/image";
import Link from "next/link";
import GsapScroller from "@/components/gsap-scroller";
import { MissionProvider } from "@/components/mission";
import ProblemBrowser from "@/components/problem-browser";
import Rounds from "@/components/rounds";
import SiteFooter from "@/components/site-footer";
import { SHOW_LOGIN } from "@/lib/login-visibility";
import earthLimb from "@/images/earth-limb.jpg";

const RUBRIC = [
  { points: 30, label: "Solution concept", detail: "Novelty and fit", size: "text-[7.5rem] md:text-[13rem]" },
  { points: 25, label: "Feasibility", detail: "Can it be built in 48 hours?", size: "text-[6.25rem] md:text-[10.75rem]" },
  { points: 20, label: "Problem clarity", detail: "Correct space science", size: "text-[5rem] md:text-[8.5rem]" },
  { points: 15, label: "Impact", detail: "SaaS potential", size: "text-[3.75rem] md:text-[6.5rem]" },
  { points: 10, label: "The deck itself", detail: "Clear and complete", size: "text-[2.75rem] md:text-[4.5rem]" },
];

const SLIDES = [
  ["The problem", "Who is affected, what fails today and why it matters in space. Include one credible statistic or case study."],
  ["Our solution", "The product in one sentence, with two or three wireframes of the key screens."],
  ["How it works", "An architecture or data-flow diagram. Explain what the algorithms, models, simulation or optimization do."],
  ["Feasibility and team", "Technology stack, datasets and APIs, who owns what, and a realistic 48-hour build plan."],
  ["Impact and beyond", "Target users, measurable value, how it gets adopted or earns recurring revenue, and the roadmap."],
];

const submissionDate = "3 January 2027";

const FAQ = [
  ["When is it?", "OrbitX runs on 13 and 14 January 2027."],
  ["What are the prizes?", "The prize pool is ₹25,000. How it is split has not been announced yet."],
  ["How big can a team be?", "The team size has not been announced yet."],
  ["Can we add a team slide?", "Yes. One optional team introduction can go at the start of the deck, with names, roles and a short introduction. That makes six slides at most, with no appendices."],
  ["Is there a pitch in Round 1?", "No. There is no presentation or Q&A. The PDF you submit is your complete entry, so it has to explain itself."],
  ["Can we switch problems later?", "No. The problem you choose in Round 1 continues into Rounds 2 and 3."],
  ["Can we build during Round 1?", "Do not submit a product or prototype in Round 1. It judges understanding and planning. Exact Round 2 requirements are revealed when that round starts, so design for change."],
  ["Where do we submit?", "Submit your Round 1 deck on Unstop and your Round 2 project on this site."],
  ["Why was our deck link rejected?", "In Round 2, the judges must be able to open your deck. In Google Drive, set access to Anyone with the link, then submit again."],
];

export default function Home() {
  return (
    <MissionProvider>
      <GsapScroller />
      <main>
        <section className="hero relative overflow-hidden bg-black">
          <header className="relative z-20 flex h-[4.5rem] shrink-0 items-center justify-between gap-4 px-5 font-medium whitespace-nowrap md:px-8">
            <nav aria-label="Main" className="flex gap-5 md:gap-7">
              <a href="#problems" className="py-2.5 hover:text-flux">Problems</a>
              <a href="#rounds" className="hidden py-2.5 hover:text-flux min-[380px]:block">Rounds</a>
              <a href="#judging" className="hidden py-2.5 hover:text-flux sm:block">Judging</a>
              <a href="#questions" className="hidden py-2.5 hover:text-flux sm:block">Questions</a>
            </nav>
            {SHOW_LOGIN && (
              <div className="flex gap-5 md:gap-7">
                <Link href="/admin/login" className="py-2.5 hover:text-flux">Organizers</Link>
                <Link href="/login" className="py-2.5 hover:text-flux">Team login</Link>
              </div>
            )}
          </header>

          <div className="hero-earth absolute inset-x-0 bottom-0 overflow-hidden">
            <Image src={earthLimb} alt="The curve of Earth seen from the International Space Station" fill priority sizes="100vw" className="drift object-cover object-top" />
            <div className="absolute inset-0 bg-linear-to-t from-black/85 via-black/30 to-transparent" />
          </div>

          <div className="hero-word relative shrink-0 overflow-hidden px-5 md:px-8">
            <h1 className="font-display wordmark rise">OrbitX</h1>
          </div>

          <div className="appear relative mt-auto flex flex-col gap-5 px-5 pt-8 pb-7 md:px-8 md:flex-row md:items-end md:justify-between">
            <div className="font-medium">
              <p className="font-display text-[2rem] md:text-5xl">13–14 January 2027</p>
              <p className="mt-3 max-w-[48ch] text-lg md:mt-2 md:text-xl">
                A three-round space hackathon with a ₹25,000 prize pool. Pick one problem and take it to the stage.
              </p>
              {!SHOW_LOGIN && (
                <p className="mt-3 text-lg text-flux">Project submissions open on {submissionDate}.</p>
              )}
            </div>
            <a href="#problems" className="btn btn-signal self-start px-7 text-lg md:self-auto">Browse problems</a>
          </div>
        </section>

        <section id="problems" className="bg-paper px-5 py-24 text-black md:px-8 md:py-36">
          <div className="mb-12 grid gap-6 lg:grid-cols-12 lg:items-end">
            <h2 className="font-display step-head lg:col-span-7" data-reveal>Explore problems</h2>
            <p className="max-w-[44ch] text-lg lg:col-span-5" data-reveal>
              Ten space-technology problems, each buildable in a hackathon. The one you pick stays with your team until the finale.
            </p>
          </div>
          <ProblemBrowser />
        </section>

        <section id="rounds">
          <Rounds />
        </section>

        <section id="judging" className="on-signal relative bg-flux px-5 py-24 text-black md:px-8 md:py-36">
          <h2 className="font-display step-head" data-reveal>Round 1 is out of 100</h2>
          <ul className="mt-14 flex flex-wrap items-end gap-x-10 gap-y-8 lg:justify-between">
            {RUBRIC.map(({ points, label, detail, size }) => (
              <li key={label} data-reveal>
                <p className={`font-display tabular-nums ${size}`} style={{ lineHeight: 0.8 }}>{points}</p>
                <p className="mt-4 text-xl font-semibold">{label}</p>
                <p>{detail}</p>
              </li>
            ))}
          </ul>

          <div className="mt-24 grid gap-10 md:mt-32 lg:grid-cols-12 lg:gap-6">
            <div className="lg:col-span-4" data-reveal>
              <h3 className="font-display text-5xl md:text-6xl">Your five slides</h3>
              <p className="mt-5 max-w-[34ch] text-lg">One PDF, up to 10 MB. You can add a team introduction at the start.</p>
            </div>
            <ol className="grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:col-span-8">
              {SLIDES.map(([title, text]) => (
                <li key={title} data-reveal>
                  <p className="text-2xl font-semibold">{title}</p>
                  <p className="mt-2 max-w-[42ch] text-lg">{text}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section id="questions" className="px-5 py-24 md:px-8 md:py-36">
          <h2 className="font-display step-head" data-reveal>Before you launch</h2>
          <div className="mt-14 grid gap-10 lg:grid-cols-12">
            <div className="lg:col-span-4" data-reveal>
              {SHOW_LOGIN ? (
                <>
                  <p className="max-w-[30ch] text-lg">Already registered? Sign in with the team ID and password from the organizers.</p>
                  <Link href="/login" className="btn btn-signal mt-6">Team login</Link>
                </>
              ) : (
                <p className="text-lg">
                  Project submissions open on
                  <time dateTime="2027-01-03" className="font-display mt-2 block text-4xl text-flux">
                    {submissionDate}
                  </time>
                </p>
              )}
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
