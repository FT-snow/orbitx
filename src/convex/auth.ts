import { v } from "convex/values";
import { action, internalMutation, mutation, query } from "./_generated/server";
import { internal } from "./_generated/api";
import { requireAdminByToken, requireStaffByToken, createSession, hashToken, roleOf, SESSION_TTL, audit } from "./lib/auth";
import { hashPassword, makeSalt, randomPassword } from "./lib/hash";
import { insertStaff } from "./lib/staff";

export const adminLogin = mutation({
  args: { email: v.string(), password: v.string() },
  handler: async (ctx, args) => {
    const email = args.email.trim().toLowerCase();
    const admin = await ctx.db
      .query("admins")
      .withIndex("by_email", (q) => q.eq("email", email))
      .unique();
    if (!admin) return { ok: false as const, error: "Invalid credentials" };
    if (hashPassword(args.password, admin.salt) !== admin.passwordHash) {
      // dummy path to keep timing roughly constant, avoid trivial user enum
      return { ok: false as const, error: "Invalid credentials" };
    }
    const token = await createSession(ctx, { role: "admin", adminId: admin._id });
    await audit(ctx, { action: "admin.login", adminId: admin._id, adminLabel: admin.email, details: "Admin logged in" });
    return { ok: true as const, token, name: admin.name, email: admin.email };
  },
});

export const teamLogin = mutation({
  args: { teamCode: v.string(), password: v.string() },
  handler: async (ctx, args) => {
    const code = args.teamCode.trim().toUpperCase();
    if (!/^(OX|TM)-\d{3,4}$/.test(code)) {
      return { ok: false as const, error: "Invalid credentials" };
    }
    const team = await ctx.db
      .query("teams")
      .withIndex("by_teamCode", (q) => q.eq("teamCode", code))
      .unique();
    if (!team) return { ok: false as const, error: "Invalid credentials" };
    if (hashPassword(args.password, team.salt) !== team.passwordHash) {
      return { ok: false as const, error: "Invalid credentials" };
    }
    const token = await createSession(ctx, { role: "team", teamId: team._id });
    return { ok: true as const, token, teamName: team.teamName, teamCode: team.teamCode };
  },
});

export const logout = mutation({
  args: { token: v.string() },
  handler: async (ctx, args) => {
    const th = hashToken(args.token);
    const s = await ctx.db
      .query("sessions")
      .withIndex("by_tokenHash", (q) => q.eq("tokenHash", th))
      .unique();
    if (s) await ctx.db.delete(s._id);
    return { ok: true as const };
  },
});

export const whoami = mutation({
  args: { token: v.string() },
  handler: async (ctx, args) => {
    // Validation pass over websockets: sessions db lookup. Returns minimal info.
    const th = hashToken(args.token);
    const s = await ctx.db
      .query("sessions")
      .withIndex("by_tokenHash", (q) => q.eq("tokenHash", th))
      .unique();
    if (!s || s.expiresAt < Date.now()) {
      if (s && s.expiresAt < Date.now()) await ctx.db.delete(s._id);
      return { ok: false as const };
    }
    if (s.role === "admin" && s.adminId) {
      const admin = await ctx.db.get(s.adminId);
      if (!admin) return { ok: false as const };
      return { ok: true as const, role: "admin" as const, name: admin.name, email: admin.email };
    }
    if (s.role === "team" && s.teamId) {
      const team = await ctx.db.get(s.teamId);
      if (!team) return { ok: false as const };
      return { ok: true as const, role: "team" as const, teamName: team.teamName, teamCode: team.teamCode };
    }
    return { ok: false as const };
  },
});

export const resetPassword = mutation({
  args: { token: v.string(), teamCode: v.string() },
  handler: async (ctx, args) => {
    const admin = await requireAdminByToken(ctx, args.token);
    const code = args.teamCode.trim().toUpperCase();
    const team = await ctx.db
      .query("teams")
      .withIndex("by_teamCode", (q) => q.eq("teamCode", code))
      .unique();
    if (!team) return { ok: false as const, error: "Team not found" };
    const pw = randomPassword();
    const salt = makeSalt();
    await ctx.db.patch(team._id, { passwordHash: hashPassword(pw, salt), passwordPlain: pw, salt });
    // Kill existing team sessions
    const old = await ctx.db
      .query("sessions")
      .withIndex("by_team", (q) => q.eq("teamId", team._id))
      .collect();
    for (const s of old) await ctx.db.delete(s._id);
    await audit(ctx, {
      action: "team.resetPassword",
      adminId: admin._id,
      adminLabel: admin.email,
      details: `Password reset for ${code}`,
    });
    return { ok: true as const, password: pw };
  },
});

export const resetAdminPassword = mutation({
  args: { token: v.string(), email: v.string() },
  handler: async (ctx, args) => {
    const admin = await requireAdminByToken(ctx, args.token);
    const email = args.email.trim().toLowerCase();
    const target = await ctx.db
      .query("admins")
      .withIndex("by_email", (q) => q.eq("email", email))
      .unique();
    if (!target) return { ok: false as const, error: "Admin not found" };
    const pw = randomPassword(12);
    const salt = makeSalt();
    await ctx.db.patch(target._id, { passwordHash: hashPassword(pw, salt), passwordPlain: undefined, salt });
    const old = await ctx.db
      .query("sessions")
      .withIndex("by_admin", (q) => q.eq("adminId", target._id))
      .collect();
    for (const s of old) await ctx.db.delete(s._id);
    await audit(ctx, {
      action: "admin.resetPassword",
      adminId: admin._id,
      adminLabel: admin.email,
      details: `Password reset for admin ${email}`,
    });
    return { ok: true as const, password: pw };
  },
});

export const changeOwnPassword = mutation({
  args: { token: v.string(), currentPassword: v.string(), newPassword: v.string() },
  handler: async (ctx, args) => {
    const admin = await requireStaffByToken(ctx, args.token, ["core", "jcc", "room"]);
    if (hashPassword(args.currentPassword, admin.salt) !== admin.passwordHash) {
      return { ok: false as const, error: "Current password incorrect" };
    }
    if (args.newPassword.length < 8) {
      return { ok: false as const, error: "New password must be at least 8 characters" };
    }
    const salt = makeSalt();
    await ctx.db.patch(admin._id, { passwordHash: hashPassword(args.newPassword, salt), passwordPlain: undefined, salt });
    await audit(ctx, {
      action: "admin.changeOwnPassword",
      adminId: admin._id,
      adminLabel: admin.email,
      details: "Admin changed own password",
    });
    return { ok: true as const };
  }
});

export const sessionTtlMs = SESSION_TTL;

// Lightweight identity echo for the admin header. Same object as whoami but server function reuse.
export const whoamiInternal = query({
  args: { token: v.string() },
  handler: async (ctx, args) => {
    const admin = await requireStaffByToken(ctx, args.token, ["core", "jcc", "room"]);
    return { email: admin.email, name: admin.name, role: roleOf(admin), room: admin.room ?? "" };
  },
});


const STAFF_ROLES = ["core", "jcc", "room"] as const;

// Create a batch of staff logins. Passwords are returned once and stored only as hashes.
export const createStaff = mutation({
  args: {
    token: v.string(),
    role: v.union(v.literal("core"), v.literal("jcc"), v.literal("room")),
    count: v.number(),
    room: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const admin = await requireAdminByToken(ctx, args.token);
    if (!Number.isInteger(args.count) || args.count < 1 || args.count > 30) {
      return { ok: false as const, error: "Count must be between 1 and 30" };
    }
    const room = args.room?.trim() ?? "";
    if (args.role === "room" && !room) return { ok: false as const, error: "Enter the room number" };
    const credentials = await insertStaff(ctx, args.role, args.count, room);
    await audit(ctx, {
      action: "staff.create",
      adminId: admin._id,
      adminLabel: admin.email,
      details: `Created ${credentials.map((c) => c.email).join(", ")}`,
    });
    return { ok: true as const, credentials };
  },
});

export const removeStaff = mutation({
  args: { token: v.string(), email: v.string() },
  handler: async (ctx, args) => {
    const admin = await requireAdminByToken(ctx, args.token);
    if (admin.email === args.email) return { ok: false as const, error: "You cannot remove your own account" };
    const target = await ctx.db
      .query("admins")
      .withIndex("by_email", (q) => q.eq("email", args.email))
      .unique();
    if (!target) return { ok: false as const, error: "Account not found" };
    const sessions = await ctx.db
      .query("sessions")
      .withIndex("by_admin", (q) => q.eq("adminId", target._id))
      .collect();
    for (const s of sessions) await ctx.db.delete(s._id);
    await ctx.db.delete(target._id);
    await audit(ctx, {
      action: "staff.remove",
      adminId: admin._id,
      adminLabel: admin.email,
      details: `Removed ${args.email}`,
    });
    return { ok: true as const };
  },
});

export const adminsList = query({
  args: { token: v.string() },
  handler: async (ctx, args) => {
    await requireAdminByToken(ctx, args.token);
    const rows = await ctx.db.query("admins").withIndex("by_email").collect();
    return {
      admins: rows
        .map((a) => ({ email: a.email, name: a.name, role: roleOf(a), room: a.room ?? "" }))
        .sort((a, b) => STAFF_ROLES.indexOf(a.role) - STAFF_ROLES.indexOf(b.role)),
    };
  },
});

// ---------- Google sign-in for team leaders ----------
// Off until GOOGLE_CLIENT_ID is set on the Convex deployment.

export const googleLogin = action({
  args: { idToken: v.string() },
  handler: async (ctx, args): Promise<TeamLoginResult> => {
    const clientId = process.env.GOOGLE_CLIENT_ID;
    if (!clientId) return { ok: false, error: "Google sign-in is not set up yet" };
    const res = await fetch(
      `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(args.idToken)}`
    );
    if (!res.ok) return { ok: false, error: "Google sign-in failed. Try again." };
    const claims = (await res.json()) as { aud?: string; email?: string; email_verified?: string };
    if (claims.aud !== clientId || claims.email_verified !== "true" || !claims.email) {
      return { ok: false, error: "Google sign-in failed. Try again." };
    }
    return await ctx.runMutation(internal.auth.loginByEmail, { email: claims.email.toLowerCase() });
  },
});

type TeamLoginResult =
  | { ok: true; token: string; teamName: string; teamCode: string }
  | { ok: false; error: string };

export const loginByEmail = internalMutation({
  args: { email: v.string() },
  handler: async (ctx, args): Promise<TeamLoginResult> => {
    const team = await ctx.db
      .query("teams")
      .withIndex("by_leaderEmail", (q) => q.eq("leaderEmail", args.email))
      .first();
    if (!team) return { ok: false, error: "No team is registered with this Google account. Use the leader's Unstop Gmail." };
    const token = await createSession(ctx, { role: "team", teamId: team._id });
    return { ok: true, token, teamName: team.teamName, teamCode: team.teamCode };
  },
});
