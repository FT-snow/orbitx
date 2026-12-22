import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import type { Doc } from "./_generated/dataModel";
import {
  AnyCtx,
  audit,
  requireAdminByToken,
  requireStaffByToken,
  roleOf,
  StaffRole,
} from "./lib/auth";

export const ROUND_2_CAPACITY = 40;

// JCC accounts judge Round 1 and nothing else.
function rolesFor(round: number): StaffRole[] {
  return round === 1 ? ["core", "jcc"] : ["core"];
}

function stageOf(team: Doc<"teams">): number {
  return team.stage ?? 1;
}

async function rubricFor(ctx: AnyCtx, round: number) {
  return await ctx.db
    .query("rubrics")
    .withIndex("by_round", (q) => q.eq("round", round))
    .unique();
}

async function teamsIn(ctx: AnyCtx, round: number) {
  const teams = await ctx.db.query("teams").withIndex("by_teamCode").collect();
  return teams.filter((t) => t.teamName && stageOf(t) >= round);
}

export const queue = query({
  args: { token: v.string(), round: v.number() },
  handler: async (ctx, args) => {
    const judge = await requireStaffByToken(ctx, args.token, rolesFor(args.round));
    const rubric = await rubricFor(ctx, args.round);
    const teams = await teamsIn(ctx, args.round);
    return {
      open: rubric?.open ?? false,
      criteria: rubric?.criteria ?? [],
      teams: await Promise.all(
        teams.map(async (t) => {
          const mine = await ctx.db
            .query("scores")
            .withIndex("by_admin_round_team", (q) =>
              q.eq("adminId", judge._id).eq("round", args.round).eq("teamId", t._id)
            )
            .unique();
          const submission =
            args.round === 1
              ? null
              : await ctx.db
                  .query("submissions")
                  .withIndex("by_team", (q) => q.eq("teamId", t._id))
                  .unique();
          return {
            _id: t._id,
            teamCode: t.teamCode,
            teamName: t.teamName,
            members: t.members ?? [],
            problemId: t.problemId ?? "",
            mode: t.mode ?? "",
            deckUrl: args.round === 1 ? (t.ideaDeckUrl ?? "") : (submission?.deckUrl ?? ""),
            repoUrl: submission?.repoUrl ?? "",
            deployUrl: submission?.deployUrl ?? "",
            mine: mine ? { marks: mine.marks, total: mine.total, go: mine.go, note: mine.note } : null,
          };
        })
      ),
    };
  },
});

export const submitScore = mutation({
  args: {
    token: v.string(),
    round: v.number(),
    teamId: v.id("teams"),
    marks: v.array(v.number()),
    go: v.boolean(),
    note: v.string(),
  },
  handler: async (ctx, args) => {
    const judge = await requireStaffByToken(ctx, args.token, rolesFor(args.round));
    const rubric = await rubricFor(ctx, args.round);
    if (!rubric?.open) return { ok: false as const, error: "Judging is closed for this round" };
    const team = await ctx.db.get(args.teamId);
    if (!team || stageOf(team) < args.round) return { ok: false as const, error: "This team is not in the round" };
    if (args.marks.length !== rubric.criteria.length) {
      return { ok: false as const, error: "Score every criterion" };
    }
    for (const [i, c] of rubric.criteria.entries()) {
      const m = args.marks[i];
      if (!Number.isInteger(m) || m < 0 || m > c.max) {
        return { ok: false as const, error: `${c.label}: enter a whole number from 0 to ${c.max}` };
      }
    }
    const row = {
      marks: args.marks,
      total: args.marks.reduce((a, b) => a + b, 0),
      go: args.go,
      note: args.note.trim().slice(0, 1000),
      updatedAt: Date.now(),
    };
    const existing = await ctx.db
      .query("scores")
      .withIndex("by_admin_round_team", (q) =>
        q.eq("adminId", judge._id).eq("round", args.round).eq("teamId", args.teamId)
      )
      .unique();
    if (existing) await ctx.db.patch(existing._id, row);
    else {
      await ctx.db.insert("scores", {
        round: args.round,
        teamId: args.teamId,
        adminId: judge._id,
        ...row,
      });
    }
    await audit(ctx, {
      action: "judging.score",
      adminId: judge._id,
      adminLabel: judge.email,
      details: `Round ${args.round}, ${team.teamCode}: ${row.total}, ${args.go ? "Go" : "No-Go"}`,
    });
    return { ok: true as const, total: row.total };
  },
});

// ---------- Core committee ----------

async function standings(ctx: AnyCtx, round: number) {
  const teams = await teamsIn(ctx, round);
  const scores = await ctx.db
    .query("scores")
    .withIndex("by_round", (q) => q.eq("round", round))
    .collect();
  const roles = new Map((await ctx.db.query("admins").collect()).map((a) => [a._id, roleOf(a)]));
  const names = new Map((await ctx.db.query("admins").collect()).map((a) => [a._id, a.name]));
  return teams
    .map((t) => {
      const own = scores.filter((s) => s.teamId === t._id);
      const go = (role: StaffRole, value: boolean) =>
        own.filter((s) => roles.get(s.adminId) === role && s.go === value).length;
      return {
        _id: t._id,
        teamCode: t.teamCode,
        teamName: t.teamName,
        problemId: t.problemId ?? "",
        mode: t.mode ?? "",
        stage: stageOf(t),
        judges: own.length,
        average: own.length ? own.reduce((a, s) => a + s.total, 0) / own.length : null,
        jcc: { go: go("jcc", true), noGo: go("jcc", false) },
        core: { go: go("core", true), noGo: go("core", false) },
        notes: own
          .filter((s) => s.note)
          .map((s) => ({ judge: names.get(s.adminId) ?? "Removed account", note: s.note })),
      };
    })
    .sort((a, b) => (b.average ?? -1) - (a.average ?? -1) || a.teamCode.localeCompare(b.teamCode));
}

export const results = query({
  args: { token: v.string(), round: v.number() },
  handler: async (ctx, args) => {
    await requireAdminByToken(ctx, args.token);
    const rubric = await rubricFor(ctx, args.round);
    return {
      open: rubric?.open ?? false,
      criteria: rubric?.criteria ?? [],
      rows: await standings(ctx, args.round),
    };
  },
});

export const setOpen = mutation({
  args: { token: v.string(), round: v.number(), open: v.boolean() },
  handler: async (ctx, args) => {
    const admin = await requireAdminByToken(ctx, args.token);
    const rubric = await rubricFor(ctx, args.round);
    if (!rubric?.criteria.length) return { ok: false as const, error: "Add judging criteria first" };
    await ctx.db.patch(rubric._id, { open: args.open });
    await audit(ctx, {
      action: "judging.setOpen",
      adminId: admin._id,
      adminLabel: admin.email,
      details: `Round ${args.round} judging ${args.open ? "opened" : "closed"}`,
    });
    return { ok: true as const };
  },
});

export const setCriteria = mutation({
  args: {
    token: v.string(),
    round: v.number(),
    criteria: v.array(v.object({ label: v.string(), max: v.number() })),
  },
  handler: async (ctx, args) => {
    const admin = await requireAdminByToken(ctx, args.token);
    if (![1, 2, 3].includes(args.round)) return { ok: false as const, error: "Unknown round" };
    const criteria = args.criteria.map((c) => ({ label: c.label.trim(), max: c.max }));
    if (!criteria.length || criteria.some((c) => !c.label || !Number.isInteger(c.max) || c.max < 1)) {
      return { ok: false as const, error: "Every criterion needs a name and a maximum" };
    }
    const scored = await ctx.db
      .query("scores")
      .withIndex("by_round", (q) => q.eq("round", args.round))
      .first();
    if (scored) return { ok: false as const, error: "Scoring has started, so the criteria are fixed" };
    const existing = await rubricFor(ctx, args.round);
    if (existing) await ctx.db.patch(existing._id, { criteria });
    else await ctx.db.insert("rubrics", { round: args.round, criteria, open: false });
    await audit(ctx, {
      action: "judging.setCriteria",
      adminId: admin._id,
      adminLabel: admin.email,
      details: `Round ${args.round} criteria updated`,
    });
    return { ok: true as const };
  },
});

async function roomInRound2(ctx: AnyCtx, adding: Doc<"teams">[]) {
  const already = await teamsIn(ctx, 2);
  const incoming = adding.filter((t) => stageOf(t) < 2).length;
  return already.length + incoming <= ROUND_2_CAPACITY;
}

export const setStage = mutation({
  args: { token: v.string(), teamId: v.id("teams"), stage: v.number() },
  handler: async (ctx, args) => {
    const admin = await requireAdminByToken(ctx, args.token);
    const team = await ctx.db.get(args.teamId);
    if (!team || ![1, 2, 3].includes(args.stage)) return { ok: false as const, error: "Team not found" };
    if (args.stage >= 2 && !(await roomInRound2(ctx, [team]))) {
      return { ok: false as const, error: `Round 2 is full at ${ROUND_2_CAPACITY} teams` };
    }
    await ctx.db.patch(team._id, { stage: args.stage });
    await audit(ctx, {
      action: "judging.setStage",
      adminId: admin._id,
      adminLabel: admin.email,
      details: `${team.teamCode} moved to Round ${args.stage}`,
    });
    return { ok: true as const };
  },
});

export const advanceTop = mutation({
  args: { token: v.string(), round: v.number(), count: v.number() },
  handler: async (ctx, args) => {
    const admin = await requireAdminByToken(ctx, args.token);
    if (args.round !== 1 && args.round !== 2) return { ok: false as const, error: "Unknown round" };
    if (!Number.isInteger(args.count) || args.count < 1) return { ok: false as const, error: "Enter how many teams" };
    const top = (await standings(ctx, args.round)).filter((r) => r.average !== null).slice(0, args.count);
    if (!top.length) return { ok: false as const, error: "No team has been scored yet" };
    const teams = (await Promise.all(top.map((r) => ctx.db.get(r._id)))).filter((t) => t !== null);
    if (args.round === 1 && !(await roomInRound2(ctx, teams))) {
      return { ok: false as const, error: `Round 2 holds ${ROUND_2_CAPACITY} teams at most` };
    }
    for (const t of teams) {
      if (stageOf(t) <= args.round) await ctx.db.patch(t._id, { stage: args.round + 1 });
    }
    await audit(ctx, {
      action: "judging.advanceTop",
      adminId: admin._id,
      adminLabel: admin.email,
      details: `Top ${teams.length} of Round ${args.round} moved to Round ${args.round + 1}`,
    });
    return { ok: true as const, count: teams.length };
  },
});
