import type { NextApiRequest, NextApiResponse } from "next";
import { eq } from "drizzle-orm";

import { db } from "../../../../../db";
import { postMetadata } from "../../../../../db/schema";
import { methodNotAllowed } from "@/server/auth";

// GET  /api/posts/:postId/meta -> { exif, palette }
// POST /api/posts/:postId/meta -> caches { exif?, palette? }
export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse,
) {
  const postId = String(req.query.postId || "").trim();
  if (!postId) return res.status(400).json({ error: "postId is required" });

  if (req.method === "GET") {
    const [row] = await db
      .select()
      .from(postMetadata)
      .where(eq(postMetadata.postId, postId))
      .limit(1);

    let exif = null;
    let palette: string[] = [];

    if (row?.exifJson) {
      try {
        exif = JSON.parse(row.exifJson);
      } catch {
        exif = null;
      }
    }
    if (row?.paletteJson) {
      try {
        const parsed = JSON.parse(row.paletteJson);
        if (Array.isArray(parsed)) palette = parsed;
      } catch {
        palette = [];
      }
    }

    return res.status(200).json({ exif, palette });
  }

  if (req.method === "POST") {
    const exif =
      req.body?.exif && typeof req.body.exif === "object"
        ? req.body.exif
        : null;
    const palette = Array.isArray(req.body?.palette)
      ? req.body.palette
          .filter(
            (c: unknown): c is string =>
              typeof c === "string" && /^#[0-9a-fA-F]{6}$/.test(c),
          )
          .slice(0, 6)
      : [];

    if (!exif && palette.length === 0) {
      return res.status(200).json({ ok: true });
    }

    await db
      .insert(postMetadata)
      .values({
        postId,
        exifJson: exif ? JSON.stringify(exif) : null,
        paletteJson: palette.length > 0 ? JSON.stringify(palette) : null,
      })
      .onConflictDoUpdate({
        target: postMetadata.postId,
        set: {
          ...(exif ? { exifJson: JSON.stringify(exif) } : {}),
          ...(palette.length > 0
            ? { paletteJson: JSON.stringify(palette) }
            : {}),
        },
      });

    return res.status(200).json({ ok: true });
  }

  return methodNotAllowed(res, ["GET", "POST"]);
}
