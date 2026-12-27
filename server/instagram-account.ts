// Instagram Graph API helpers (server-only).
// Used by OAuth callback, daily refresh job, and profile sync.

const GRAPH_VERSION = "v21.0";
export const FB_GRAPH = `https://graph.facebook.com/${GRAPH_VERSION}`;
export const IG_GRAPH = `https://graph.instagram.com`;
// Authorization code to short-lived token exchange endpoint.
// The official exchange endpoint uses api.instagram.com.
// https://developers.facebook.com/docs/instagram-platform/instagram-api-with-instagram-login/business-login/#step-2--exchange-the-code-for-a-token
export const IG_OAUTH = `https://api.instagram.com`;

/**
 * Typed error wrapper for Meta Graph API failures so callers can branch on
 * common cases (expired token, rate limit, transient server error) instead of
 * matching strings.
 */
export class MetaApiError extends Error {
  code: number | null;
  subcode: number | null;
  type: string | null;
  httpStatus: number;
  isTokenInvalid: boolean;
  isRateLimited: boolean;
  isTransient: boolean;

  constructor(args: {
    message: string;
    code: number | null;
    subcode: number | null;
    type: string | null;
    httpStatus: number;
  }) {
    super(args.message);
    this.name = "MetaApiError";
    this.code = args.code;
    this.subcode = args.subcode;
    this.type = args.type;
    this.httpStatus = args.httpStatus;
    // 190 = expired/invalid token, 102 = session invalid, 10/200 = permission
    this.isTokenInvalid =
      args.code === 190 ||
      args.code === 102 ||
      args.code === 10 ||
      args.code === 200;
    // 4 = app-level throttle, 17 = user-level throttle, 32 = page-level, 613 = custom limit
    this.isRateLimited =
      args.code === 4 ||
      args.code === 17 ||
      args.code === 32 ||
      args.code === 613 ||
      args.httpStatus === 429;
    // 1/2 = transient API errors; 5xx is also worth retrying
    this.isTransient =
      args.code === 1 || args.code === 2 || args.httpStatus >= 500;
  }
}

type MetaErrorPayload = {
  error?: {
    message?: string;
    code?: number;
    error_subcode?: number;
    type?: string;
  };
  error_message?: string;
  error_type?: string;
};

function throwMetaError(
  json: MetaErrorPayload,
  httpStatus: number,
  fallback: string,
): never {
  const err = json.error;
  throw new MetaApiError({
    message:
      err?.message ?? json.error_message ?? `${fallback} (${httpStatus})`,
    code: err?.code ?? null,
    subcode: err?.error_subcode ?? null,
    type: err?.type ?? json.error_type ?? null,
    httpStatus,
  });
}

/**
 * Exchange the short-lived OAuth code for a short-lived user access token.
 * Used right after the user is redirected back from Meta with ?code=...
 */
export async function exchangeCodeForToken(args: {
  code: string;
  redirectUri: string;
}): Promise<{ access_token: string; user_id: string }> {
  const appId = process.env.INSTAGRAM_APP_ID;
  const appSecret = process.env.INSTAGRAM_APP_SECRET;
  if (!appId || !appSecret)
    throw new Error(
      "Configure INSTAGRAM_APP_ID and INSTAGRAM_APP_SECRET on the server.",
    );

  const body = new FormData();
  body.set("client_id", appId);
  body.set("client_secret", appSecret);
  body.set("grant_type", "authorization_code");
  body.set("redirect_uri", args.redirectUri);
  body.set("code", args.code);
  const res = await fetch(`${IG_OAUTH}/oauth/access_token`, {
    method: "POST",
    body,
    signal: AbortSignal.timeout(30_000),
  });
  const json = (await res.json()) as {
    access_token?: string;
    user_id?: string | number;
    data?: Array<{ access_token?: string; user_id?: string | number }>;
    error_message?: string;
    error_type?: string;
    error?: { message?: string };
  };
  const tokenData = json.data?.[0] ?? json;
  if (!res.ok || !tokenData.access_token || !tokenData.user_id) {
    throw new Error(`Authorization code exchange failed (${res.status}).`);
  }
  return {
    access_token: tokenData.access_token,
    user_id: String(tokenData.user_id),
  };
}

/** Trade short-lived for long-lived (≈60 days). */
export async function exchangeForLongLived(shortToken: string): Promise<{
  access_token: string;
  expires_in: number;
}> {
  const appSecret = process.env.INSTAGRAM_APP_SECRET;
  if (!appSecret)
    throw new Error("Configure INSTAGRAM_APP_SECRET on the server.");

  const url = new URL(`${IG_GRAPH}/access_token`);
  url.searchParams.set("grant_type", "ig_exchange_token");
  url.searchParams.set("client_secret", appSecret);
  url.searchParams.set("access_token", shortToken);
  const res = await fetch(url, { signal: AbortSignal.timeout(30_000) });
  const json = (await res.json()) as {
    access_token?: string;
    expires_in?: number;
  } & MetaErrorPayload;
  if (!res.ok || !json.access_token)
    throwMetaError(json, res.status, "Long-lived token exchange failed");
  return {
    access_token: json.access_token,
    expires_in: json.expires_in ?? 60 * 24 * 3600,
  };
}

/** Refresh a still-valid long-lived token (must be older than 24h, younger than 60d). */
export async function refreshLongLivedToken(longToken: string): Promise<{
  access_token: string;
  expires_in: number;
}> {
  const url = new URL(`${IG_GRAPH}/refresh_access_token`);
  url.searchParams.set("grant_type", "ig_refresh_token");
  url.searchParams.set("access_token", longToken);
  const res = await fetch(url, { signal: AbortSignal.timeout(30_000) });
  const json = (await res.json()) as {
    access_token?: string;
    expires_in?: number;
  } & MetaErrorPayload;
  if (!res.ok || !json.access_token)
    throwMetaError(json, res.status, "Token refresh failed");
  return {
    access_token: json.access_token,
    expires_in: json.expires_in ?? 60 * 24 * 3600,
  };
}

/** Fetch profile fields available with instagram_business_basic scope. */
export async function fetchProfile(
  igUserId: string,
  accessToken: string,
): Promise<{
  id: string;
  username: string | null;
  name: string | null;
  profile_picture_url: string | null;
  followers_count: number | null;
  media_count: number | null;
  biography: string | null;
}> {
  const url = new URL(`${IG_GRAPH}/me`);
  url.searchParams.set(
    "fields",
    "user_id,username,name,biography,profile_picture_url,followers_count,media_count",
  );
  url.searchParams.set("access_token", accessToken);
  const res = await fetch(url, { signal: AbortSignal.timeout(30_000) });
  const json = (await res.json()) as Record<string, unknown> & MetaErrorPayload;
  if (!res.ok) throwMetaError(json, res.status, "Profile request failed");
  return {
    id: String(json.user_id ?? json.id ?? igUserId),
    username: (json.username as string) ?? null,
    name: (json.name as string) ?? null,
    profile_picture_url: (json.profile_picture_url as string) ?? null,
    followers_count:
      typeof json.followers_count === "number" ? json.followers_count : null,
    media_count: typeof json.media_count === "number" ? json.media_count : null,
    biography: (json.biography as string) ?? null,
  };
}

/** Fetch insights for a single published media (carousel album). */
export async function fetchMediaInsights(
  mediaId: string,
  accessToken: string,
): Promise<{
  reach: number;
  likes: number;
  comments: number;
  saves: number;
  shares: number;
  total_interactions: number;
  raw: unknown;
}> {
  const metrics = "reach,likes,comments,saved,shares,total_interactions";
  const url = new URL(`${IG_GRAPH}/${mediaId}/insights`);
  url.searchParams.set("metric", metrics);
  url.searchParams.set("access_token", accessToken);
  const res = await fetch(url, { signal: AbortSignal.timeout(30_000) });
  const json = (await res.json()) as {
    data?: Array<{ name: string; values: Array<{ value: number }> }>;
  } & MetaErrorPayload;
  if (!res.ok) throwMetaError(json, res.status, "Insights request failed");
  const map = new Map<string, number>();
  for (const m of json.data ?? []) {
    map.set(m.name, m.values?.[0]?.value ?? 0);
  }
  return {
    reach: map.get("reach") ?? 0,
    likes: map.get("likes") ?? 0,
    comments: map.get("comments") ?? 0,
    saves: map.get("saved") ?? 0,
    shares: map.get("shares") ?? 0,
    total_interactions: map.get("total_interactions") ?? 0,
    raw: json,
  };
}

/** Media item returned by /me/media. Mirrors Instagram Graph fields. */
export type RecentMedia = {
  id: string;
  caption: string | null;
  media_type: "IMAGE" | "VIDEO" | "CAROUSEL_ALBUM" | string;
  media_url: string | null;
  thumbnail_url: string | null;
  permalink: string | null;
  timestamp: string | null;
};

/**
 * Fetch the most recent media for the authenticated IG user.
 * Uses instagram_business_basic scope (no insights required).
 */
export async function fetchRecentMedia(
  accessToken: string,
  limit = 9,
): Promise<RecentMedia[]> {
  const url = new URL(`${IG_GRAPH}/me/media`);
  url.searchParams.set(
    "fields",
    "id,caption,media_type,media_url,thumbnail_url,permalink,timestamp",
  );
  url.searchParams.set("limit", String(limit));
  url.searchParams.set("access_token", accessToken);
  const res = await fetch(url, { signal: AbortSignal.timeout(30_000) });
  const json = (await res.json()) as {
    data?: RecentMedia[];
  } & MetaErrorPayload;
  if (!res.ok) throwMetaError(json, res.status, "Recent media request failed");
  return (json.data ?? []).slice(0, limit);
}

/**
 * Fetch core fields for a single published media. Used as a fallback for
 * the cover image (when our local render URL is missing or expired) and
 * for like/comment counts (which the /insights endpoint can return as 0
 * for very fresh posts).
 */
export async function fetchMediaNode(
  mediaId: string,
  accessToken: string,
): Promise<{
  id: string;
  media_type: string | null;
  media_url: string | null;
  thumbnail_url: string | null;
  permalink: string | null;
  like_count: number | null;
  comments_count: number | null;
}> {
  const url = new URL(`${IG_GRAPH}/${mediaId}`);
  url.searchParams.set(
    "fields",
    "id,media_type,media_url,thumbnail_url,permalink,like_count,comments_count",
  );
  url.searchParams.set("access_token", accessToken);
  const res = await fetch(url, { signal: AbortSignal.timeout(30_000) });
  const json = (await res.json()) as Record<string, unknown> & MetaErrorPayload;
  if (!res.ok) throwMetaError(json, res.status, "Media request failed");
  return {
    id: String(json.id ?? mediaId),
    media_type: (json.media_type as string) ?? null,
    media_url: (json.media_url as string) ?? null,
    thumbnail_url: (json.thumbnail_url as string) ?? null,
    permalink: (json.permalink as string) ?? null,
    like_count: typeof json.like_count === "number" ? json.like_count : null,
    comments_count:
      typeof json.comments_count === "number" ? json.comments_count : null,
  };
}
