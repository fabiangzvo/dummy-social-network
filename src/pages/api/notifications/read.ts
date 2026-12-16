import type { NextApiRequest, NextApiResponse } from "next";
import { and, eq, isNull } from "drizzle-orm";

import { db } from "../../../../db";
import { notifications } from "../../../../db/schema";
import { methodNotAllowed, requireUser } from "@/server/auth";

// PATCH /api/notifications/read  body: { id?: string; all?: boolean }
export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse,
) {
  if (req.method !== "PATCH") return methodNotAllowed(res, ["PATCH"]);

  const me = await requireUser(req, res);
  if (!me) return;

  const { id, all } = req.body ?? {};
  const now = new Date();

  if (all) {
    await db
      .update(notifications)
      .set({ readAt: now })
      .where(
        and(
          eq(notifications.recipientId, me.id),
          isNull(notifications.readAt),
        ),
      );
    return res.status(200).json({ ok: true });
  }

  if (typeof id === "string" && id.trim()) {
    await db
      .update(notifications)
      .set({ readAt: now })
      .where(
        and(
          eq(notifications.id, id.trim()),
          eq(notifications.recipientId, me.id),
        ),
      );
    return res.status(200).json({ ok: true });
  }

  return res.status(400).json({ error: "Provide `id` or `all: true`" });
}
