import type { NextApiRequest, NextApiResponse } from "next";

import { methodNotAllowed, requireUser } from "@/server/auth";

// POST /api/posts -> creates a new post in dummy-api using the authenticated user's dummyUserId
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== "POST") return methodNotAllowed(res, ["POST"]);

  const user = await requireUser(req, res);
  if (!user) return;

  if (!user.dummyUserId) {
    return res
      .status(400)
      .json({ error: "User is not registered in dummy-api" });
  }

  const text = typeof req.body?.text === "string" ? req.body.text.trim() : "";
  const image = typeof req.body?.image === "string" ? req.body.image.trim() : "";
  const tags = Array.isArray(req.body?.tags)
    ? req.body.tags
        .filter((t: unknown): t is string => typeof t === "string")
        .map((t: string) => t.trim())
        .filter(Boolean)
    : [];

  if (text.length < 6 || text.length > 50) {
    return res
      .status(400)
      .json({ error: "text must be between 6 and 50 characters" });
  }

  if (!image) {
    return res.status(400).json({ error: "image URL is required" });
  }

  const host = process.env.NEXT_PUBLIC_DUMMY_API_HOST;
  const appId = process.env.NEXT_PUBLIC_DUMMY_APP_ID;
  if (!host || !appId) {
    return res.status(500).json({ error: "dummy-api is not configured" });
  }

  try {
    const response = await fetch(`${host.replace(/\/$/, "")}/post/create`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        "app-id": appId,
      },
      body: JSON.stringify({
        text,
        image,
        likes: 0,
        tags,
        owner: user.dummyUserId,
      }),
    });

    const data = await response.json();
    if (!response.ok) {
      return res.status(response.status).json(data);
    }

    return res.status(201).json(data);
  } catch (err) {
    console.error("dummy-api /post/create failed:", err);
    return res.status(500).json({ error: "Failed to create post" });
  }
}
