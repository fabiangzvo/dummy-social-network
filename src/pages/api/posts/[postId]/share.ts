import type { NextApiRequest, NextApiResponse } from "next";

import { db } from "../../../../../db";
import { postShares } from "../../../../../db/schema";
import { methodNotAllowed, requireUser } from "@/server/auth";

const CHANNELS = new Set(["link", "facebook", "whatsapp", "x", "email", "other"]);

// POST /api/posts/:postId/share  body: { channel?: "link" | "facebook" | ... }
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== "POST") return methodNotAllowed(res, ["POST"]);

  const user = await requireUser(req, res);
  if (!user) return;

  const postId = String(req.query.postId);
  const requested = String(req.body?.channel || "link");
  const channel = CHANNELS.has(requested) ? requested : "other";

  const [share] = await db
    .insert(postShares)
    .values({ userId: user.id, postId, channel })
    .returning();

  return res.status(201).json(share);
}
