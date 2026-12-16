import type { NextApiRequest, NextApiResponse } from "next";

import { getCurrentUser, methodNotAllowed } from "@/server/auth";
import { getSocialSummary, resolveTargetUser } from "@/server/social";

// GET /api/users/[targetId]/social
export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse,
) {
  if (req.method !== "GET") return methodNotAllowed(res, ["GET"]);

  const targetId = String(req.query.targetId || "").trim();
  if (!targetId) {
    return res.status(400).json({ error: "targetId is required" });
  }

  const viewer = await getCurrentUser(req);

  if (targetId === "me") {
    if (!viewer) return res.status(401).json({ error: "Unauthorized" });
    const summary = await getSocialSummary(viewer, viewer);
    return res.status(200).json(summary);
  }

  const target = await resolveTargetUser(targetId, false);
  if (!target) {
    // Seed DummyAPI profile that has no Luma users row yet (public, 0 followers/following)
    return res.status(200).json({
      userId: "",
      profileId: targetId,
      isPrivate: false,
      isOwnProfile: Boolean(viewer?.dummyUserId && viewer.dummyUserId === targetId),
      followersCount: 0,
      followingCount: 0,
      followStatus: "none",
      followsMe: false,
      canViewContent: true,
    });
  }

  const summary = await getSocialSummary(target, viewer);
  return res.status(200).json(summary);
}
