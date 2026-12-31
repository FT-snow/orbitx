import { httpRouter } from "convex/server";
import { httpAction } from "./_generated/server";
import { internal } from "./_generated/api";

const http = httpRouter();
const MAX_AGE_SECONDS = 5 * 60;
const text = new TextEncoder();

async function signedByGatehouse(secret: string, timestamp: string, body: string, signature: string): Promise<boolean> {
  if (!/^[0-9a-f]{64}$/.test(signature)) return false;
  const key = await crypto.subtle.importKey("raw", text.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["verify"]);
  const bytes = Uint8Array.from(signature.match(/../g)!, (pair) => parseInt(pair, 16));
  return crypto.subtle.verify("HMAC", key, bytes, text.encode(`${timestamp}.${body}`)); // constant-time
}

// Gatehouse calls this once per admitted team and repeats it until it gets a 2xx.
http.route({
  path: "/gatehouse/admission",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    const secret = process.env.GATEHOUSE_SECRET;
    if (!secret) return new Response("Not connected", { status: 503 });
    const body = await request.text();
    const timestamp = request.headers.get("X-Gatehouse-Timestamp") ?? "";
    const signature = request.headers.get("X-Gatehouse-Signature") ?? "";
    const age = Math.abs(Date.now() / 1000 - Number(timestamp));
    if (!/^\d{1,12}$/.test(timestamp) || age > MAX_AGE_SECONDS || !(await signedByGatehouse(secret, timestamp, body, signature))) {
      return new Response("Bad signature", { status: 401 });
    }
    let message: { id?: unknown; ref?: unknown };
    try {
      message = JSON.parse(body);
    } catch {
      return new Response("Bad body", { status: 400 });
    }
    if (typeof message?.id !== "string" || typeof message.ref !== "string") return new Response("Bad body", { status: 400 });
    const result = await ctx.runMutation(internal.gatehouse.recordAdmission, { deliveryId: message.id, teamCode: message.ref });
    return Response.json({ result }, { status: result === "off" ? 503 : 200 });
  }),
});

export default http;
