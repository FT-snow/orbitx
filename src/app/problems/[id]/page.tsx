import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChooseButton, MissionProvider } from "@/components/mission";
import SiteFooter from "@/components/site-footer";
import { PROBLEMS, SLIDE_TITLES, problemById, problemPath, trackByName } from "@/lib/problems";

type Props = { params: Promise<{ id: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return PROBLEMS.map((p) => ({ id: p.id.toLowerCase() }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const problem = problemById((await params).id);
  return problem ? { title: `${problem.id} ${problem.name}`, description: problem.title } : {};
}

export default async function ProblemPage({ params }: Props) {
  const problem = problemById((await params).id);
  if (!problem) notFound();
  const track = trackByName(problem.track);
  const next = PROBLEMS[(PROBLEMS.indexOf(problem) + 1) % PROBLEMS.length];

  return (
    <MissionProvider>
      <main>
        <header className="flex items-center justify-between px-5 py-4 font-medium md:px-8">
          <Link href="/" className="font-display py-2 text-3xl hover:text-flux">OrbitX</Link>
          <Link href="/#problems" className="py-2 hover:text-flux">All problems</Link>
        </header>

        <section className="px-5 pt-10 md:px-8">
          <h1 className="font-display step-head">{problem.name}</h1>
          <p className="mt-4 text-xl md:text-2xl">{problem.title}</p>
          <p className="mt-2 text-mut">
            {problem.id}, {problem.track}, {problem.difficulty.toLowerCase()} difficulty
          </p>
        </section>
        <div className="relative mt-10 h-[56svh] overflow-hidden">
          <Image src={track.image} alt={track.alt} fill priority sizes="100vw" className="drift object-cover" />
        </div>

        <section className="grid gap-14 px-5 py-20 md:px-8 md:py-28 lg:grid-cols-12 lg:gap-6">
          <div className="space-y-10 text-lg lg:col-span-6">
            <div>
              <h2 className="text-2xl font-semibold">Background</h2>
              <p className="mt-3 max-w-[62ch]">{problem.background}</p>
            </div>
            <div>
              <h2 className="text-2xl font-semibold">The challenge</h2>
              <p className="mt-3 max-w-[62ch]">{problem.challenge}</p>
            </div>
            <div className="bg-flux p-6 text-black">
              <h2 className="text-2xl font-semibold">Plan for Round 2</h2>
              <p className="mt-3 max-w-[62ch]">{problem.headsUp}</p>
            </div>
            <ChooseButton id={problem.id} />
          </div>
          <div className="bg-paper p-6 text-black md:p-10 lg:col-span-5 lg:col-start-8">
            <h2 className="text-2xl font-semibold">What goes in your five slides</h2>
            <ol className="mt-6 space-y-6">
              {problem.slides.map((text, i) => (
                <li key={SLIDE_TITLES[i]}>
                  <p className="font-semibold">{SLIDE_TITLES[i]}</p>
                  <p className="mt-1">{text}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <Link href={problemPath(next.id)} className="block bg-panel px-5 py-14 transition-colors hover:bg-flux hover:text-black md:px-8">
          <span className="text-lg">Next problem</span>
          <span className="font-display step-head mt-2 block">{next.name}</span>
        </Link>
      </main>
      <SiteFooter />
    </MissionProvider>
  );
}
