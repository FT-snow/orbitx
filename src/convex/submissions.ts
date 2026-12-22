import { v } from "convex/values";
import { action, internalMutation, mutation, query } from "./_generated/server";
import { internal } from "./_generated/api";
import { audit, requireAdminByToken, requireTeamByToken } from "./lib/auth";

type Result = { ok: true } | { ok: false; error: string };

export const mine = query({
  args: { token: v.string() },
  handler: async (ctx, args) => {
    const team = await requireTeamByToken(ctx, args.token);
    const cfg = await ctx.db.query("config").first();
    const row = await ctx.db
      .query("submissions")
      .withIndex("by_team", (q) => q.eq("teamId", team._id))
      .unique();
    return {
      open: cfg?.submissionsOpen ?? false,
      submission: row
        ? { deckUrl: row.deckUrl, repoUrl: row.repoUrl, deployUrl: row.deployUrl, updatedAt: row.updatedAt }
        : null,
    };
  },
});

function parseHttps(value: string): URL | null {
  try {
    const url = new URL(value.trim());
    return url.protocol === "https:" ? url : null;
  } catch {
    return null;
  }
}

const fields = {
  token: v.string(),
  teamName: v.string(),
  members: v.array(v.string()),
  problemId: v.string(),
  deckUrl: v.string(),
  repoUrl: v.string(),
  deployUrl: v.string(),
};

export const submit = action({
  args: fields,
  handler: async (ctx, args): Promise<Result> => {
    const deck = parseHttps(args.deckUrl);
    if (!deck || !["drive.google.com", "docs.google.com"].includes(deck.hostname)) {
      return { ok: false, error: "The deck must be a Google Drive or Google Slides link" };
    }
    if (!parseHttps(args.repoUrl)) return { ok: false, error: "Enter the repository link, starting with https://" };
    if (!parseHttps(args.deployUrl)) return { ok: false, error: "Enter the deployment link, starting with https://" };

    // Google sends signed-out visitors of a private file to its login page.
    let res: Response;
    try {
      res = await fetch(deck.toString());
    } catch {
      return { ok: false, error: "We could not open the deck link. Try again." };
    }
    if (!res.ok || new URL(res.url).hostname === "accounts.google.com") {
      return {
        ok: false,
        error: "The deck link is private or broken. In Drive, set access to Anyone with the link, then submit again.",
      };
    }
    return await ctx.runMutation(internal.submissions.save, {
      ...args,
      deckUrl: deck.toString(),
      repoUrl: args.repoUrl.trim(),
      deployUrl: args.deployUrl.trim(),
    });
  },
});

export const save = internalMutation({
  args: fields,
  handler: async (ctx, args): Promise<Result> => {
    const team = await requireTeamByToken(ctx, args.token);
    const cfg = await ctx.db.query("config").first();
    if (!cfg?.submissionsOpen) return { ok: false, error: "Round 2 submissions are closed" };
    if ((team.stage ?? 1) < 2) return { ok: false, error: "Your team is not in Round 2" };

    const teamName = args.teamName.trim().slice(0, 80);
    const members = args.members.map((m) => m.trim().slice(0, 80)).filter(Boolean).slice(0, 10);
    if (!teamName) return { ok: false, error: "Enter your team name" };
    if (!members.length) return { ok: false, error: "Enter your team members" };
    if (!/^OBX-(0[1-9]|1\d|20)$/.test(args.problemId)) return { ok: false, error: "Choose your problem statement" };
    if (team.problemId && team.problemId !== args.problemId) {
      return { ok: false, error: `Your team is locked to ${team.problemId} for all three rounds` };
    }

    await ctx.db.patch(team._id, { teamName, members, problemId: args.problemId });
    const row = {
      deckUrl: args.deckUrl,
      repoUrl: args.repoUrl,
      deployUrl: args.deployUrl,
      updatedAt: Date.now(),
    };
    const existing = await ctx.db
      .query("submissions")
      .withIndex("by_team", (q) => q.eq("teamId", team._id))
      .unique();
    if (existing) await ctx.db.patch(existing._id, row);
    else await ctx.db.insert("submissions", { teamId: team._id, ...row });
    return { ok: true };
  },
});

export const windowAdmin = query({
  args: { token: v.string() },
  handler: async (ctx, args) => {
    await requireAdminByToken(ctx, args.token);
    const cfg = await ctx.db.query("config").first();
    return {
      open: cfg?.submissionsOpen ?? false,
      count: (await ctx.db.query("submissions").collect()).length,
    };
  },
});

export const setWindow = mutation({
  args: { token: v.string(), open: v.boolean() },
  handler: async (ctx, args) => {
    const admin = await requireAdminByToken(ctx, args.token);
    const cfg = await ctx.db.query("config").first();
    if (cfg) await ctx.db.patch(cfg._id, { submissionsOpen: args.open });
    else await ctx.db.insert("config", { submissionsOpen: args.open });
    await audit(ctx, {
      action: "submissions.setWindow",
      adminId: admin._id,
      adminLabel: admin.email,
      details: `Round 2 submissions ${args.open ? "opened" : "closed"}`,
    });
    return { ok: true as const };
  },
});
