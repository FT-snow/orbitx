import type { StaticImageData } from "next/image";
import antenna from "@/images/antenna.jpg";
import cubesat from "@/images/cubesat.jpg";
import gps from "@/images/gps.jpg";
import himalayas from "@/images/himalayas.jpg";
import moon from "@/images/moon.jpg";
import spacewalk from "@/images/spacewalk.jpg";
import data from "./problems.json";

export type Problem = {
  id: string;
  name: string;
  title: string;
  track: string;
  difficulty: string;
  background: string;
  challenge: string;
  slides: string[];
  headsUp: string;
};

export const PROBLEMS: Problem[] = data;

export const TRACKS: { name: string; image: StaticImageData; alt: string }[] = [
  { name: "Mission Ops & Telemetry", image: cubesat, alt: "A small satellite leaving its deployer on the International Space Station" },
  { name: "Earth Observation & AI", image: himalayas, alt: "The Himalayas and northern India seen from orbit" },
  { name: "Space Comms & RF", image: antenna, alt: "A deep-space tracking antenna lit up under the night sky" },
  { name: "Navigation & GNSS", image: gps, alt: "Illustration of a GPS satellite above Earth" },
  { name: "Human Spaceflight", image: spacewalk, alt: "Two astronauts on a spacewalk outside the space station" },
  { name: "Commerce, Safety & Data", image: moon, alt: "The central peak of Tycho crater on the Moon" },
];

export const SLIDE_TITLES = [
  "The problem",
  "Our solution",
  "How it works",
  "Feasibility and team",
  "Impact and beyond",
];

export function problemById(id: string): Problem | undefined {
  return PROBLEMS.find((p) => p.id === id.toUpperCase());
}

export function trackByName(name: string) {
  return TRACKS.find((t) => t.name === name) ?? TRACKS[0];
}

export function problemPath(id: string): string {
  return `/problems/${id.toLowerCase()}`;
}
