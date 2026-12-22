import { MutationCtx } from "../_generated/server";
import type { StaffRole } from "./auth";
import { hashPassword, makeSalt, randomPassword } from "./hash";

const LABEL: Record<StaffRole, string> = { core: "Core", jcc: "JCC", room: "Room head" };

export async function insertStaff(ctx: MutationCtx, role: StaffRole, count: number, room = "") {
  const existing = await ctx.db.query("admins").collect();
  let n = 0;
  for (const a of existing) {
    const m = new RegExp(`^${role}(\\d+)@`).exec(a.email);
    if (m) n = Math.max(n, parseInt(m[1], 10));
  }
  const credentials: { email: string; password: string; role: StaffRole }[] = [];
  for (let i = 0; i < count; i++) {
    n++;
    const email = `${role}${n}@orbitx.event`;
    const password = randomPassword(12);
    const salt = makeSalt();
    await ctx.db.insert("admins", {
      email,
      name: `${LABEL[role]} ${n}`,
      role,
      room: room || undefined,
      passwordHash: hashPassword(password, salt),
      salt,
      createdAt: Date.now(),
    });
    credentials.push({ email, password, role });
  }
  return credentials;
}
