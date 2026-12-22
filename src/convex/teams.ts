import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { requireAdminByToken, requireStaffByToken, requireTeamByToken, audit } from "./lib/auth";
import { hashPassword, makeSalt, randomPassword } from "./lib/hash";

// ---------- Admin queries ----------

// The attendance sheet + credential desk. Every premade login, password
// visible to the desk only.
export const listAdmin = query({
  args: { token: v.string() },
  handler: async (ctx, args) => {
    await requireAdminByToken(ctx, args.token);
    const teams = await ctx.db.query("teams").withIndex("by_teamCode").collect();
    return {
      teams: teams.map((t) => ({
        _id: t._id,
        teamCode: t.teamCode,
        teamName: t.teamName,
        passwordPlain: t.passwordPlain ?? "", // admin desk lookup only
        attendance: t.attendance,
        roomNumber: t.roomNumber ?? "",
        leaderEmail: t.leaderEmail ?? "",
        problemId: t.problemId ?? "",
        mode: t.mode ?? "",
        ideaDeckUrl: t.ideaDeckUrl ?? "",
        stage: t.stage ?? 1,
        createdAt: t.createdAt,
      })),
    };
  },
});

// Team's own live identity (name/ID) - reflects assignment immediately.
export const summary = query({
  args: { token: v.string() },
  handler: async (ctx, args) => {
    const team = await requireTeamByToken(ctx, args.token);
    return {
      teamCode: team.teamCode,
      teamName: team.teamName,
      attendance: team.attendance ?? false,
      roomNumber: team.roomNumber ?? "",
      members: team.members ?? [],
      problemId: team.problemId ?? "",
      stage: team.stage ?? 1,
    };
  },
});

// Attendance only: no passwords, emails or links.
export const attendanceSheet = query({
  args: { token: v.string() },
  handler: async (ctx, args) => {
    await requireStaffByToken(ctx, args.token, ["core", "room"]);
    const teams = await ctx.db.query("teams").withIndex("by_teamCode").collect();
    return {
      teams: teams.map((t) => ({
        teamCode: t.teamCode,
        teamName: t.teamName,
        roomNumber: t.roomNumber ?? "",
        present: t.attendance ?? false,
      })),
    };
  },
});

// ---------- Premade login generation ----------
// Creates N login pairs (OX-xxx + random password), unassigned. The control
// room hands each pair to a team and renames the row with the team name.

export const createLogins = mutation({
  args: {
    token: v.string(),
    count: v.number(),
    startNumber: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const admin = await requireAdminByToken(ctx, args.token);
    const count = Math.floor(args.count);
    if (!Number.isInteger(count) || count < 1 || count > 500) {
      return { ok: false as const, error: "Count must be between 1 and 500" };
    }

    const existing = await ctx.db.query("teams").withIndex("by_teamCode").collect();
    let maxNum = 0;
    for (const t of existing) {
      const m = /^(?:OX|TM)-(\d+)$/.exec(t.teamCode);
      if (m) maxNum = Math.max(maxNum, parseInt(m[1], 10));
    }
    let n = Math.max(maxNum + 1, args.startNumber ?? 1);

    const credentials: { teamCode: string; password: string }[] = [];
    for (let i = 0; i < count; i++) {
      const teamCode = `OX-${String(n).padStart(3, "0")}`;
      n++;
      const password = randomPassword();
      const salt = makeSalt();
      await ctx.db.insert("teams", {
        teamName: "",
        teamCode,
        passwordHash: hashPassword(password, salt),
        passwordPlain: password,
        salt,
        createdAt: Date.now(),
      });
      credentials.push({ teamCode, password });
    }

    await audit(ctx, {
      action: "teams.createLogins",
      adminId: admin._id,
      adminLabel: admin.email,
      details: `Generated ${count} premade login(s): ${credentials[0]?.teamCode} .. ${credentials[credentials.length - 1]?.teamCode}`,
    });

    return { ok: true as const, credentials };
  },
});

// Import shortlisted or registered teams from an Unstop export. A team whose
// leader email already exists is updated and keeps its login.
export const importTeams = mutation({
  args: {
    token: v.string(),
    rows: v.array(
      v.object({
        teamName: v.string(),
        leaderEmail: v.string(),
        members: v.array(v.string()),
        problemId: v.string(),
        mode: v.string(),
        ideaDeckUrl: v.string(),
        roomNumber: v.string(),
      })
    ),
  },
  handler: async (ctx, args) => {
    const admin = await requireAdminByToken(ctx, args.token);
    if (!args.rows.length || args.rows.length > 500) {
      return { ok: false as const, error: "Import between 1 and 500 teams at a time" };
    }
    const seen = new Set<string>();
    for (const [i, r] of args.rows.entries()) {
      const line = `Row ${i + 2}`; // the header is row 1
      const email = r.leaderEmail.trim().toLowerCase();
      if (!r.teamName.trim()) return { ok: false as const, error: `${line}: team name is missing` };
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { ok: false as const, error: `${line}: leader email is invalid` };
      if (seen.has(email)) return { ok: false as const, error: `${line}: ${email} appears twice` };
      seen.add(email);
      if (r.problemId && !/^OBX-(0[1-9]|1\d|20)$/.test(r.problemId)) {
        return { ok: false as const, error: `${line}: problem must be OBX-01 to OBX-20` };
      }
      if (r.ideaDeckUrl && !/^https:\/\//.test(r.ideaDeckUrl)) {
        return { ok: false as const, error: `${line}: deck link must start with https://` };
      }
    }

    let n = 0;
    for (const t of await ctx.db.query("teams").collect()) {
      const m = /^(?:OX|TM)-(\d+)$/.exec(t.teamCode);
      if (m) n = Math.max(n, parseInt(m[1], 10));
    }
    const credentials: { teamCode: string; teamName: string; password: string }[] = [];
    let updated = 0;
    for (const r of args.rows) {
      const leaderEmail = r.leaderEmail.trim().toLowerCase();
      const existing = await ctx.db
        .query("teams")
        .withIndex("by_leaderEmail", (q) => q.eq("leaderEmail", leaderEmail))
        .first();
      const fields = {
        teamName: r.teamName.trim(),
        leaderEmail,
        ...(r.members.length ? { members: r.members } : {}),
        ...(r.problemId ? { problemId: r.problemId } : {}),
        ...(r.mode ? { mode: r.mode } : {}),
        ...(r.ideaDeckUrl ? { ideaDeckUrl: r.ideaDeckUrl } : {}),
        ...(r.roomNumber ? { roomNumber: r.roomNumber } : {}),
      };
      if (existing) {
        await ctx.db.patch(existing._id, fields);
        updated++;
        continue;
      }
      n++;
      const teamCode = `OX-${String(n).padStart(3, "0")}`;
      const password = randomPassword();
      const salt = makeSalt();
      await ctx.db.insert("teams", {
        ...fields,
        teamCode,
        passwordHash: hashPassword(password, salt),
        passwordPlain: password,
        salt,
        createdAt: Date.now(),
      });
      credentials.push({ teamCode, teamName: fields.teamName, password });
    }
    await audit(ctx, {
      action: "teams.import",
      adminId: admin._id,
      adminLabel: admin.email,
      details: `Imported ${credentials.length} new team(s), updated ${updated}`,
    });
    return { ok: true as const, credentials, updated };
  },
});

// Assign / rename a login with the team's name when it is handed out.
export const assignName = mutation({
  args: { token: v.string(), teamCode: v.string(), newName: v.string() },
  handler: async (ctx, args) => {
    const admin = await requireAdminByToken(ctx, args.token);
    const code = args.teamCode.trim().toUpperCase();
    const team = await ctx.db
      .query("teams")
      .withIndex("by_teamCode", (q) => q.eq("teamCode", code))
      .unique();
    if (!team) return { ok: false as const, error: "Team not found" };
    await ctx.db.patch(team._id, { teamName: args.newName.trim() });
    await audit(ctx, {
      action: "teams.assignName",
      adminId: admin._id,
      adminLabel: admin.email,
      details: args.newName.trim()
        ? `${code} assigned to "${args.newName.trim()}"`
        : `${code} marked unassigned`,
    });
    return { ok: true as const };
  },
});

// ---------- Attendance ----------
export const setAttendance = mutation({
  args: { token: v.string(), teamCode: v.string(), present: v.boolean() },
  handler: async (ctx, args) => {
    const admin = await requireStaffByToken(ctx, args.token, ["core", "room"]);
    const code = args.teamCode.trim().toUpperCase();
    const team = await ctx.db
      .query("teams")
      .withIndex("by_teamCode", (q) => q.eq("teamCode", code))
      .unique();
    if (!team) return { ok: false as const, error: "Team not found" };
    await ctx.db.patch(team._id, { attendance: args.present });
    await audit(ctx, {
      action: "teams.setAttendance",
      adminId: admin._id,
      adminLabel: admin.email,
      details: `${code} marked ${args.present ? "PRESENT" : "ABSENT"}`,
    });
    return { ok: true as const };
  },
});

export const setAttendanceBulk = mutation({
  args: { token: v.string(), present: v.boolean() },
  handler: async (ctx, args) => {
    const admin = await requireAdminByToken(ctx, args.token);
    const teams = await ctx.db.query("teams").withIndex("by_teamCode").collect();
    for (const t of teams) {
      if (t.attendance !== args.present) await ctx.db.patch(t._id, { attendance: args.present });
    }
    await audit(ctx, {
      action: "teams.setAttendanceBulk",
      adminId: admin._id,
      adminLabel: admin.email,
      details: `All ${teams.length} team(s) marked ${args.present ? "PRESENT" : "ABSENT"}`,
    });
    return { ok: true as const, count: teams.length };
  },
});

// ---------- Delete a login row ----------
export const deleteLogin = mutation({
  args: { token: v.string(), teamCode: v.string() },
  handler: async (ctx, args) => {
    const admin = await requireAdminByToken(ctx, args.token);
    const code = args.teamCode.trim().toUpperCase();
    const team = await ctx.db
      .query("teams")
      .withIndex("by_teamCode", (q) => q.eq("teamCode", code))
      .unique();
    if (!team) return { ok: false as const, error: "Team not found" };
    await ctx.db.delete(team._id);
    const or = await ctx.db
      .query("orders")
      .withIndex("by_team", (q) => q.eq("teamId", team._id))
      .collect();
    for (const o of or) await ctx.db.delete(o._id);
    const ss = await ctx.db
      .query("sessions")
      .withIndex("by_team", (q) => q.eq("teamId", team._id))
      .collect();
    for (const s of ss) await ctx.db.delete(s._id);
    const subs = await ctx.db
      .query("submissions")
      .withIndex("by_team", (q) => q.eq("teamId", team._id))
      .collect();
    for (const s of subs) await ctx.db.delete(s._id);
    const scores = await ctx.db
      .query("scores")
      .withIndex("by_team", (q) => q.eq("teamId", team._id))
      .collect();
    for (const s of scores) await ctx.db.delete(s._id);
    await audit(ctx, {
      action: "teams.deleteLogin",
      adminId: admin._id,
      adminLabel: admin.email,
      details: `Deleted login ${code}${team.teamName ? ` (${team.teamName})` : ""}`,
    });
    return { ok: true as const };
  },
});
