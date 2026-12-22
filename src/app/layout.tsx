import type { Metadata, Viewport } from "next";
import { Archivo } from "next/font/google";
import ConvexClientProvider from "@/components/convex-provider";
import "./globals.css";

const archivo = Archivo({
  subsets: ["latin"],
  axes: ["wdth"],
  variable: "--font-archivo",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://orbitx-hackathon.vercel.app"),
  title: { default: "OrbitX | A three-round space hackathon", template: "%s | OrbitX" },
  description:
    "A space hackathon on 13–14 January 2027 with a ₹25,000 prize pool. Pick one problem and carry it through three rounds.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#000000",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={archivo.variable}>
      <body className="antialiased bg-bg text-ink font-ui">
        <ConvexClientProvider>{children}</ConvexClientProvider>
      </body>
    </html>
  );
}
