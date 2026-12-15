import type { NextApiRequest, NextApiResponse } from "next";
import { and, eq, sql } from "drizzle-orm";

import { db } from "../../db";
import { users, type User } from "../../db/schema";

type Provider = "google" | "facebook";

interface ProviderProfile {
  providerUserId: string;
  email: string | null;
  firstName: string | null;
  lastName: string | null;
  displayName: string | null;
  picture: string | null;
  gender?: "male" | "female" | "other";
  dateOfBirth?: string;
  location?: {
    city?: string;
    country?: string;
  };
}

function normalizeGender(value: unknown): "male" | "female" | "other" | undefined {
  if (typeof value !== "string") return undefined;
  const g = value.toLowerCase().trim();
  if (g === "male" || g === "female" || g === "other") return g;
  return undefined;
}

function parseBirthdayToIso(value: unknown): string | undefined {
  if (typeof value !== "string" || !value.trim()) return undefined;
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return undefined;
  if (parsed.getUTCFullYear() < 1900 || parsed > new Date()) return undefined;
  return parsed.toISOString();
}

async function fetchGoogleProfile(token: string): Promise<ProviderProfile | null> {
  const res = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) return null;
  const p = await res.json();
  if (!p?.sub) return null;
  return {
    providerUserId: String(p.sub),
    email: p.email ?? null,
    firstName: p.given_name ?? null,
    lastName: p.family_name ?? null,
    displayName: p.name ?? null,
    picture: p.picture ?? null,
    gender: normalizeGender(p.gender),
  };
}

async function fetchFacebookProfile(token: string): Promise<ProviderProfile | null> {
  const url = new URL("https://graph.facebook.com/me");
  url.searchParams.set(
    "fields",
    "id,first_name,last_name,name,email,picture.type(large)"
  );
  url.searchParams.set("access_token", token);
  const res = await fetch(url);
  if (!res.ok) return null;
  const p = await res.json();
  if (!p?.id) return null;

  const locationParts =
    typeof p.location?.name === "string"
      ? p.location.name.split(",").map((s: string) => s.trim())
      : [];

  return {
    providerUserId: String(p.id),
    email: p.email ?? null,
    firstName: p.first_name ?? null,
    lastName: p.last_name ?? null,
    displayName: p.name ?? null,
    picture: p.picture?.data?.url ?? null,
    gender: normalizeGender(p.gender),
    dateOfBirth: parseBirthdayToIso(p.birthday),
    location:
      locationParts.length > 0
        ? {
            ...(locationParts[0] ? { city: locationParts[0] } : {}),
            ...(locationParts[1] ? { country: locationParts[1] } : {}),
          }
        : undefined,
  };
}

function normalizeName(value: string | null | undefined, fallback: string): string {
  const trimmed = (value || "").trim();
  return trimmed.length >= 2 ? trimmed.slice(0, 50) : fallback;
}

async function registerDummyApiUser(
  provider: Provider,
  profile: ProviderProfile
): Promise<string | null> {
  const host = process.env.NEXT_PUBLIC_DUMMY_API_HOST;
  const appId = process.env.NEXT_PUBLIC_DUMMY_APP_ID;
  if (!host || !appId) return null;

  const [fallbackFirst, ...rest] = (profile.displayName || "").trim().split(/\s+/);
  const firstName = normalizeName(profile.firstName || fallbackFirst, "User");
  const lastName = normalizeName(profile.lastName || rest.join(" "), "Social");
  const email =
    profile.email || `${provider}.${profile.providerUserId}@dummy.local`;

  try {
    const res = await fetch(`${host.replace(/\/$/, "")}/user/create`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        "app-id": appId,
      },
      body: JSON.stringify({
        firstName,
        lastName,
        email,
        ...(profile.picture ? { picture: profile.picture } : {}),
        ...(profile.gender ? { gender: profile.gender } : {}),
        ...(profile.dateOfBirth ? { dateOfBirth: profile.dateOfBirth } : {}),
        ...(profile.location ? { location: profile.location } : {}),
      }),
    });

    if (!res.ok) {
      console.error("dummy-api /user/create error:", res.status, await res.text());
      return null;
    }

    const created = await res.json();
    return created?.id ? String(created.id) : null;
  } catch (err) {
    console.error("dummy-api /user/create failed:", err);
    return null;
  }
}

/**
 * Verifies the Google/Facebook access token sent by the browser and returns
 * the matching row in `users`, creating (and registering in dummy-api) or
 * refreshing it as needed.
 * Returns null when the request isn't authenticated.
 */
export async function getCurrentUser(req: NextApiRequest): Promise<User | null> {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  const provider = String(req.headers["x-auth-provider"] || "") as Provider;

  if (!token || (provider !== "google" && provider !== "facebook")) return null;

  const profile =
    provider === "google"
      ? await fetchGoogleProfile(token)
      : await fetchFacebookProfile(token);
  if (!profile) return null;

  const [existing] = await db
    .select()
    .from(users)
    .where(
      and(
        eq(users.provider, provider),
        eq(users.providerUserId, profile.providerUserId)
      )
    )
    .limit(1);

  if (existing && existing.dummyUserId) {
    const [updated] = await db
      .update(users)
      .set({
        email: profile.email,
        firstName: profile.firstName,
        lastName: profile.lastName,
        displayName: profile.displayName,
        picture: profile.picture,
        updatedAt: sql`now()`,
      })
      .where(eq(users.id, existing.id))
      .returning();

    return updated;
  }

  const dummyUserId = await registerDummyApiUser(provider, profile);

  const [user] = await db
    .insert(users)
    .values({ provider, ...profile, dummyUserId })
    .onConflictDoUpdate({
      target: [users.provider, users.providerUserId],
      set: {
        email: profile.email,
        firstName: profile.firstName,
        lastName: profile.lastName,
        displayName: profile.displayName,
        picture: profile.picture,
        ...(dummyUserId ? { dummyUserId } : {}),
        updatedAt: sql`now()`,
      },
    })
    .returning();

  return user;
}

/** Same as getCurrentUser, but answers 401 when there's no valid session. */
export async function requireUser(
  req: NextApiRequest,
  res: NextApiResponse
): Promise<User | null> {
  const user = await getCurrentUser(req);
  if (!user) {
    res.status(401).json({ error: "Unauthorized" });
    return null;
  }
  return user;
}

export function methodNotAllowed(res: NextApiResponse, allowed: string[]) {
  res.setHeader("Allow", allowed.join(", "));
  res.status(405).json({ error: "Method not allowed" });
}

export function parsePagination(req: NextApiRequest) {
  const page = Math.max(0, Number(req.query.page) || 0);
  const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
  return { page, limit, offset: page * limit };
}
