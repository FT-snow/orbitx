import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChooseButton, MissionProvider } from "@/components/mission";
import SiteFooter from "@/components/site-footer";
import { PROBLEMS, deckFileName, problemById, problemPath } from "@/lib/problems";

type Props = { params: Promise<{ id: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return PROBLEMS.map((p) => ({ id: p.id.toLowerCase() }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const problem = problemById((await params).id);
  return problem ? { title: `${problem.id} ${problem.title}`, description: problem.challenge } : {};
}

export default async function ProblemPage({ params }: Props) {
  const problem = problemById((await params).id);
  if (!problem) notFound();
  const next = PROBLEMS[(PROBLEMS.indexOf(problem) + 1) % PROBLEMS.length];

  return (
    <MissionProvider>
      <main>
        <header className="flex items-center justify-between px-5 py-4 font-medium md:px-8">
          <Link href="/" className="font-display py-2 text-3xl hover:text-flux">OrbitX</Link>
          <Link href="/#problems" className="py-2 hover:text-flux">All problems</Link>
        </header>

        <section className="px-5 pt-10 md:px-8">
          <h1 className="font-display step-head">{problem.title}</h1>
          <p className="mt-4 text-xl md:text-2xl">{problem.id}: {problem.area}</p>
        </section>
        <div className="relative mt-10 h-[56svh] overflow-hidden">
          <Image src={problem.image} alt={problem.alt} fill priority sizes="100vw" className="drift object-cover" />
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
              <p className="mt-3 max-w-[62ch]">{problem.readiness}</p>
            </div>
            <ChooseButton id={problem.id} />
          </div>
          <div className="bg-paper p-6 text-black md:p-10 lg:self-start lg:col-span-5 lg:col-start-8">
            <h2 className="text-2xl font-semibold">What your deck should address</h2>
            <ul className="mt-6 list-disc space-y-4 pl-5 text-lg">
              {problem.points.map((point) => (
                <li key={point}>{point}</li>
              ))}
            </ul>
            <p className="mt-8">
              Submit five slides as a PDF on Unstop, named <span className="font-semibold whitespace-nowrap">{deckFileName(problem.id)}</span>.
            </p>
          </div>
        </section>

        <Link href={problemPath(next.id)} className="block bg-panel px-5 py-14 transition-colors hover:bg-flux hover:text-black md:px-8">
          <span className="text-lg">Next problem</span>
          <span className="font-display step-head mt-2 block">{next.title}</span>
        </Link>
      </main>
      <SiteFooter />
    </MissionProvider>
  );
}
