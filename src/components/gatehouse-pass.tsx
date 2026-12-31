"use client";

import { useQuery } from "convex/react";
import QRCode from "qrcode";
import { useEffect, useState } from "react";
import { api } from "@/convex/_generated/api";

// One pass per team. Shown only while QR check-in is on and this team has been synced.
export default function GatehousePass({ token, present }: { token: string; present: boolean }) {
  const pass = useQuery(api.gatehouse.myPass, { token });
  const [image, setImage] = useState("");
  const qr = pass?.qr;

  useEffect(() => {
    if (qr) QRCode.toDataURL(qr, { errorCorrectionLevel: "M", margin: 4, width: 720 }).then(setImage, () => setImage(""));
  }, [qr]);

  if (!pass) return null;
  return (
    <section className="mt-10 grid gap-6 bg-panel p-5 sm:grid-cols-[240px_1fr] sm:items-center">
      {image && <img src={image} width={240} height={240} alt="Your team's entry pass as a QR code" className="w-full max-w-[320px] bg-white" />}
      <div>
        <h2 className="text-2xl font-semibold">{present ? "Your team is checked in" : "Your team's entry pass"}</h2>
        <p className="mt-3 text-lg">
          {present
            ? "You do not need to show this again."
            : `One pass lets the whole team in, once. Arrive together and show it at ${pass.gate || "the door"}.`}
        </p>
        <p className="mt-3">Code: <span className="text-xl font-semibold tabular-nums">{pass.code.slice(0, 5)}-{pass.code.slice(5)}</span></p>
        {!present && <p className="mt-3 text-mut">Take a screenshot now, in case the network at the venue is slow. Do not share it.</p>}
      </div>
    </section>
  );
}
