import { v } from "convex/values";
import { action, internalMutation, internalQuery, mutation, query, QueryCtx } from "./_generated/server";
import { internal } from "./_generated/api";
import { audit, requireAdminByToken, requireTeamByToken } from "./lib/auth";

// QR check-in through Gatehouse. OrbitX stays the source of teams; Gatehouse only learns each
// team's code, name and size. Off until a core organizer turns it on.
//
// Convex environment: GATEHOUSE_API_URL, GATEHOUSE_TOKEN, GATEHOUSE_SECRET.

type Pass = { ref: string; code: string; qr: string; gate: string | null };
type SyncResult = { ok: true; sent: number } | { ok: false; error: string };

export async function isOn(ctx: QueryCtx): Promise<boolean> {
  return (await ctx.db.query("config").first())?.gatehouseEnabled ?? false;
}

export const status = query({
  args: { token: v.string() },
  handler: async (ctx, args) => {
    await requireAdminByToken(ctx, args.token);
    const teams = await ctx.db.query("teams").withIndex("by_teamCode").collect();
    const passes = await ctx.db.query("gatehouse_passes").collect();
    const withPass = new Set(passes.map((p) => p.teamId));
    const named = teams.filter((t) => t.teamName);
    return {
      enabled: await isOn(ctx),
      configured: !!(process.env.GATEHOUSE_API_URL && process.env.GATEHOUSE_TOKEN && process.env.GATEHOUSE_SECRET),
      teams: named.length,
      withPass: named.filter((t) => withPass.has(t._id)).length,
      present: teams.filter((t) => t.attendance).length,
      lastSync: passes.reduce((latest, p) => Math.max(latest, p.syncedAt), 0) || null,
    };
  },
});

export const setEnabled = mutation({
  args: { token: v.string(), enabled: v.boolean() },
  handler: async (ctx, args) => {
    const admin = await requireAdminByToken(ctx, args.token);
    const cfg = await ctx.db.query("config").first();
    if (cfg) await ctx.db.patch(cfg._id, { gatehouseEnabled: args.enabled });
    else await ctx.db.insert("config", { gatehouseEnabled: args.enabled });
    await audit(ctx, {
      action: "gatehouse.setEnabled",
      adminId: admin._id,
      adminLabel: admin.email,
      details: `QR check-in turned ${args.enabled ? "ON" : "OFF"}`,
    });
    return { ok: true as const };
  },
});

// The team's own pass. Null while the feature is off or before the team is synced.
export const myPass = query({
  args: { token: v.string() },
  handler: async (ctx, args) => {
    const team = await requireTeamByToken(ctx, args.token);
    if (!(await isOn(ctx))) return null;
    const pass = await ctx.db
      .query("gatehouse_passes")
      .withIndex("by_team", (q) => q.eq("teamId", team._id))
      .unique();
    return pass ? { code: pass.code, qr: pass.qr, gate: pass.gate ?? "" } : null;
  },
});

// Exactly what leaves OrbitX: code, name and head count. No emails, member names or passwords.
export const teamsToSend = internalQuery({
  args: { token: v.string() },
  handler: async (ctx, args) => {
    await requireAdminByToken(ctx, args.token);
    const teams = await ctx.db.query("teams").withIndex("by_teamCode").collect();
    return teams
      .filter((t) => t.teamName)
      .map((t) => ({
        ref: t.teamCode,
        name: t.teamName,
        partySize: Math.min(50, Math.max(1, t.members?.length ?? 1)),
      }));
  },
});

export const syncTeams = action({
  args: { token: v.string() },
  handler: async (ctx, args): Promise<SyncResult> => {
    const guests = await ctx.runQuery(internal.gatehouse.teamsToSend, { token: args.token });
    const base = process.env.GATEHOUSE_API_URL;
    const token = process.env.GATEHOUSE_TOKEN;
    if (!base || !token) return { ok: false, error: "Gatehouse is not connected yet. Set its address and token on Convex first." };
    if (!guests.length) return { ok: false, error: "No team has a name yet" };

    // A free server sleeps when idle and needs a minute or two to wake, so keep trying for four minutes.
    // Sending the same teams twice is safe.
    const giveUpAt = Date.now() + 4 * 60_000;
    for (;;) {
      let res: Response | null = null;
      try {
        res = await fetch(`${base.replace(/\/$/, "")}/api/integration/guests`, {
          method: "POST",
          headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
          body: JSON.stringify({ guests }),
          signal: AbortSignal.timeout(90_000),
        });
      } catch {
        // No answer. Try again below.
      }
      if (res?.ok) {
        const { passes }: { passes: Pass[] } = await res.json();
        await ctx.runMutation(internal.gatehouse.savePasses, {
          token: args.token,
          passes: passes.map(({ ref, code, qr, gate }) => ({ ref, code, qr, gate })),
        });
        return { ok: true, sent: guests.length };
      }
      if (res && res.status < 500 && res.status !== 429) {
        const problem = await res.json().catch(() => null);
        return { ok: false, error: `Gatehouse refused the list: ${problem?.message ?? `error ${res.status}`}` };
      }
      if (Date.now() > giveUpAt) return { ok: false, error: "Gatehouse did not answer. Check that it is running, then try again." };
      await new Promise((resolve) => setTimeout(resolve, 5_000));
    }
  },
});

export const savePasses = internalMutation({
  args: {
    token: v.string(),
    passes: v.array(v.object({ ref: v.string(), code: v.string(), qr: v.string(), gate: v.union(v.string(), v.null()) })),
  },
  handler: async (ctx, args) => {
    const admin = await requireAdminByToken(ctx, args.token);
    const syncedAt = Date.now();
    for (const p of args.passes) {
      const team = await ctx.db
        .query("teams")
        .withIndex("by_teamCode", (q) => q.eq("teamCode", p.ref))
        .unique();
      if (!team) continue; // deleted while the request was out
      const row = { teamId: team._id, code: p.code, qr: p.qr, ...(p.gate ? { gate: p.gate } : {}), syncedAt };
      const existing = await ctx.db
        .query("gatehouse_passes")
        .withIndex("by_team", (q) => q.eq("teamId", team._id))
        .unique();
      if (existing) await ctx.db.replace(existing._id, row);
      else await ctx.db.insert("gatehouse_passes", row);
    }
    await audit(ctx, {
      action: "gatehouse.syncTeams",
      adminId: admin._id,
      adminLabel: admin.email,
      details: `Synced ${args.passes.length} team pass(es) with Gatehouse`,
    });
  },
});

// Called by http.ts after the signature is checked. "off" makes Gatehouse keep the message and try later.
export const recordAdmission = internalMutation({
  args: { deliveryId: v.string(), teamCode: v.string() },
  handler: async (ctx, args): Promise<"applied" | "repeated" | "unknown_team" | "off"> => {
    if (!(await isOn(ctx))) return "off";
    const seen = await ctx.db
      .query("gatehouse_deliveries")
      .withIndex("by_deliveryId", (q) => q.eq("deliveryId", args.deliveryId))
      .unique();
    if (seen) return "repeated";
    await ctx.db.insert("gatehouse_deliveries", { deliveryId: args.deliveryId, at: Date.now() });
    const team = await ctx.db
      .query("teams")
      .withIndex("by_teamCode", (q) => q.eq("teamCode", args.teamCode))
      .unique();
    if (team && !team.attendance) await ctx.db.patch(team._id, { attendance: true });
    await audit(ctx, {
      action: "gatehouse.admission",
      adminLabel: "gatehouse",
      details: team ? `${args.teamCode} marked PRESENT at the door` : `${args.teamCode} was let in at the door but has no login here`,
    });
    return team ? "applied" : "unknown_team";
  },
});
