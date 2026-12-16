import type { NextApiRequest, NextApiResponse } from "next";

import { getCurrentUser, methodNotAllowed } from "@/server/auth";
import {
  getSocialSummary,
  listFollowRelation,
  resolveTargetUser,
} from "@/server/social";

// GET /api/users/[targetId]/followers
export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse,
) {
  if (req.method !== "GET") return methodNotAllowed(res, ["GET"]);

  const targetId = String(req.query.targetId || "").trim();
  const page = Math.max(0, Number(req.query.page) || 0);
  const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 30));

  const viewer = await getCurrentUser(req);
  const target =
    targetId === "me" ? viewer : await resolveTargetUser(targetId, false);

  if (!target) {
    if (targetId === "me") {
      return res.status(401).json({ error: "Unauthorized" });
    }
    return res.status(200).json({ data: [] });
  }

  const summary = await getSocialSummary(target, viewer);
  if (!summary.canViewContent) {
    return res.status(403).json({ error: "Private account" });
  }

  const data = await listFollowRelation({
    target,
    viewer,
    relation: "followers",
    page,
    limit,
  });

  return res.status(200).json({ data });
}
