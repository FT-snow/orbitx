import type { StaticImageData } from "next/image";
import antenna from "@/images/antenna.jpg";
import crops from "@/images/crops.jpg";
import cubesat from "@/images/cubesat.jpg";
import flood from "@/images/flood.jpg";
import gps from "@/images/gps.jpg";
import himalayas from "@/images/himalayas.jpg";
import laser from "@/images/laser.jpg";
import launch from "@/images/launch.jpg";
import release from "@/images/release.jpg";
import solarFlare from "@/images/solar-flare.jpg";
import data from "./problems.json";

export type Problem = {
  id: string; // "PS-4"
  title: string;
  area: string;
  background: string;
  challenge: string;
  points: string[];
  readiness: string;
  image: StaticImageData;
  alt: string;
};

const PICTURES: Record<string, { image: StaticImageData; alt: string }> = {
  "PS-1": { image: cubesat, alt: "A small satellite leaving its deployer on the International Space Station" },
  "PS-2": { image: launch, alt: "A rocket climbing away from its coastal launch pad in New Zealand" },
  "PS-3": { image: himalayas, alt: "The Himalayas and northern India seen from orbit" },
  "PS-4": { image: crops, alt: "Circular irrigated fields in the Egyptian desert seen from space" },
  "PS-5": { image: flood, alt: "False-colour satellite image of the 2010 floods in Pakistan, with vegetation in red" },
  "PS-6": { image: laser, alt: "A laser beam from an observatory pointing into the Milky Way" },
  "PS-7": { image: antenna, alt: "A deep-space tracking antenna lit up under the night sky" },
  "PS-8": { image: gps, alt: "Illustration of a GPS satellite above Earth" },
  "PS-9": { image: solarFlare, alt: "One solar flare seen in six wavelengths of light" },
  "PS-10": { image: release, alt: "A small satellite drifting away from the space station above Earth" },
};

export const PROBLEMS: Problem[] = data.map((p) => ({ ...p, ...PICTURES[p.id] }));

export function problemById(id: string): Problem | undefined {
  return PROBLEMS.find((p) => p.id === id.toUpperCase());
}

export function problemPath(id: string): string {
  return `/problems/${id.toLowerCase()}`;
}

// Round 1 file names use two digits: ORBITX_PS04_TeamName.pdf
export function deckFileName(id: string): string {
  return `ORBITX_PS${id.slice(3).padStart(2, "0")}_TeamName.pdf`;
}

// Accepts the ways organizers write an ID in a spreadsheet: 4, PS4, PS-04, ps 4.
export function normalizeProblemId(value: string): string {
  const m = /^(?:PS)?[\s_-]*0*(\d{1,2})$/i.exec(value.trim());
  return m ? `PS-${m[1]}` : value.trim();
}
