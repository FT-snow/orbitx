import { v } from "convex/values";
import { internalMutation } from "./_generated/server";
import { insertStaff } from "./lib/staff";
import { audit } from "./lib/auth";

const criteria = v.array(v.object({ label: v.string(), max: v.number() }));

const ROUND_1 = [
  { label: "Problem clarity and space-domain correctness", max: 20 },
  { label: "Solution concept: novelty and fit", max: 30 },
  { label: "Feasibility in a 48-hour build", max: 25 },
  { label: "Impact and SaaS potential", max: 15 },
  { label: "Clarity and completeness of the submitted deck", max: 10 },
];

// Run from the CLI only: bunx convex run seed:setup '{"core":4,"jcc":4}'
// Never deletes anything. The Round 2 rubric is passed in rather than written
// here because this repository is public.
export const setup = internalMutation({
  args: { core: v.number(), jcc: v.number(), round2: v.optional(criteria) },
  handler: async (ctx, args) => {
    const rubrics = [
      { round: 1, criteria: ROUND_1 },
      { round: 2, criteria: args.round2 ?? [] },
      { round: 3, criteria: [] },
    ];
    for (const r of rubrics) {
      const existing = await ctx.db
        .query("rubrics")
        .withIndex("by_round", (q) => q.eq("round", r.round))
        .unique();
      if (!existing) await ctx.db.insert("rubrics", { ...r, open: false });
    }
    const credentials = [
      ...(await insertStaff(ctx, "core", args.core)),
      ...(await insertStaff(ctx, "jcc", args.jcc)),
    ];
    await audit(ctx, {
      action: "seed.setup",
      adminLabel: "system",
      details: `Created ${args.core} core and ${args.jcc} JCC login(s)`,
    });
    return credentials;
  },
});
