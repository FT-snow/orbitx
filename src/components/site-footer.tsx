import Link from "next/link";
import { SHOW_LOGIN } from "@/lib/login-visibility";

const COMMONS = "https://commons.wikimedia.org/wiki/File:";
const CREDITS = [
  ["Earth's limb, ISS064-E-006316", `${COMMONS}Iss064e006316_(Nov_21,_2020)_---_Earth%27s_limb,_or_horizon,_is_pictured_from_the_International_Space_Station_as_it_orbited_above_the_Pacific_Ocean_off_the_coast_of_Chile.jpg`, "NASA, public domain"],
  ["NanoRacks CubeSat Deployer deploying SHARC", `${COMMONS}NanoRacks_CubeSat_Deployer_deploying_SHARC.jpg`, "NASA, public domain"],
  ["India, the Himalayas and China", `${COMMONS}ISS-64_India,_the_Himalayas_and_China.jpg`, "NASA, public domain"],
  ["Tracking downunder", "https://commons.wikimedia.org/w/index.php?curid=91139446", "D. O'Donnell/ESA, CC BY-SA 3.0 IGO"],
  ["GPS Block IIIA", `${COMMONS}GPS_Block_IIIA.jpg`, "U.S. Air Force, public domain"],
  ["STS-116 spacewalk", `${COMMONS}STS-116_spacewalk_1.jpg`, "NASA, public domain"],
  ["Dr. Robert Goddard at Clark University", "https://commons.wikimedia.org/?curid=6462053", "NASA, public domain"],
  ["Thematic Mapper clean room assembly", "https://commons.wikimedia.org/?curid=175138774", "public domain"],
  ["Cultivating Egypt's Desert", `${COMMONS}Cultivating_Egypt%E2%80%99s_Desert.jpg`, "NASA Goddard, CC BY 2.0"],
  ["Flooding in Pakistan, August 4, 2010 (cropped)", "https://commons.wikimedia.org/w/index.php?curid=68996733", "NASA Goddard, CC BY 2.0"],
  ["Significant solar flare", `${COMMONS}NASA%27s_SDO_Shows_Images_of_Significant_Solar_Flare_(12771341343).jpg`, "NASA/SDO, public domain"],
  ["The VLT's Artificial Star", "https://commons.wikimedia.org/w/index.php?curid=33575383", "ESO/G. Lombardi, CC BY 4.0"],
  ["TROPICS launch, Dellingr release and Artemis I launch footage", "https://images.nasa.gov", "NASA, public domain"],
];

export default function SiteFooter() {
  return (
    <footer className="overflow-hidden bg-black px-5 pt-16 md:px-8">
      <div className="grid gap-10 md:grid-cols-12">
        <nav aria-label="Footer" className="flex flex-col items-start gap-1 md:col-span-3">
          <Link href="/#problems" className="py-1.5 hover:text-flux">Problem statements</Link>
          <Link href="/#rounds" className="py-1.5 hover:text-flux">Rounds</Link>
          {SHOW_LOGIN && (
            <>
              <Link href="/login" className="py-1.5 hover:text-flux">Team login</Link>
              <Link href="/admin/login" className="py-1.5 hover:text-flux">Organizer login</Link>
            </>
          )}
        </nav>
        <div className="md:col-span-9">
          <details className="max-w-[75ch]">
            <summary className="cursor-pointer py-1.5">Picture credits</summary>
            <ul className="mt-3 space-y-1.5 text-sm text-mut">
              {CREDITS.map(([title, href, by]) => (
                <li key={title}>
                  <a href={href} className="text-ink underline underline-offset-4 hover:text-flux">{title}</a>, {by}
                </li>
              ))}
            </ul>
          </details>
          <p className="mt-4 text-mut">A website by Snow.</p>
        </div>
      </div>
      <p aria-hidden="true" className="font-display wordmark mt-24 pb-6 text-flux">OrbitX</p>
    </footer>
  );
}
