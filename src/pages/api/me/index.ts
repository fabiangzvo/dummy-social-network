import type { NextApiRequest, NextApiResponse } from "next";
import { eq } from "drizzle-orm";

import { db } from "../../../../db";
import { users } from "../../../../db/schema";
import { methodNotAllowed, requireUser } from "@/server/auth";

// GET  /api/me  -> signs the user in (creates the row on first visit) and returns it
// PATCH /api/me -> updates editable profile fields (bio, displayName)
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== "GET" && req.method !== "PATCH")
    return methodNotAllowed(res, ["GET", "PATCH"]);

  const user = await requireUser(req, res);
  if (!user) return;

  if (req.method === "GET") return res.status(200).json(user);

  const { bio, displayName } = req.body ?? {};
  const [updated] = await db
    .update(users)
    .set({
      ...(typeof bio === "string" ? { bio: bio.slice(0, 500) } : {}),
      ...(typeof displayName === "string" && displayName.trim()
        ? { displayName: displayName.trim().slice(0, 100) }
        : {}),
      updatedAt: new Date(),
    })
    .where(eq(users.id, user.id))
    .returning();

  return res.status(200).json(updated);
}
