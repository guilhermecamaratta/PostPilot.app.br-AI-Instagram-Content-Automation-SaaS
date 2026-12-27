// Adapted from the original PostPilot container -> poll -> publish pipeline.
// Library only: deliberately not exposed as an unauthenticated HTTP endpoint.
const GRAPH = "https://graph.instagram.com";
export class InstagramApiError extends Error {
  constructor(
    public status: number,
    public code?: number,
  ) {
    super(
      `Instagram request failed (${status}). Check account permissions, media and token validity.`,
    );
  }
}
async function graph(
  path: string,
  token: string,
  fields: Record<string, string> = {},
  method = "GET",
) {
  if (!/^(me|[0-9]+)(\/(media|media_publish|insights))?$/.test(path))
    throw new Error("Invalid Graph resource.");
  const url = new URL(`${GRAPH}/${path}`);
  const options: RequestInit = {
    method,
    headers: { Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(30_000),
  };
  if (method === "GET") url.search = new URLSearchParams(fields).toString();
  else options.body = new URLSearchParams(fields);
  const res = await fetch(url, options);
  if (!res.ok) {
    await res.body?.cancel();
    throw new InstagramApiError(res.status);
  }
  return res.json();
}
async function ready(id: string, token: string) {
  for (let n = 0; n < 30; n++) {
    const result = await graph(id, token, { fields: "status_code" });
    if (result.status_code === "FINISHED") return;
    if (["ERROR", "EXPIRED"].includes(result.status_code))
      throw new Error("Instagram media processing failed.");
    await new Promise((resolve) => setTimeout(resolve, 2000));
  }
  throw new Error(
    "Instagram media processing timed out. Do not retry publishing without checking container status.",
  );
}
export function validateMediaUrls(urls: string[], allowedHosts: string[]) {
  if (urls.length < 2 || urls.length > 10)
    throw new Error("Provide 2 to 10 final JPEG URLs.");
  for (const value of urls) {
    const url = new URL(value);
    if (
      url.protocol !== "https:" ||
      url.username ||
      url.password ||
      url.port ||
      !allowedHosts.includes(url.hostname) ||
      !/\.jpe?g$/i.test(url.pathname)
    )
      throw new Error(
        "Use HTTPS JPEGs on your explicitly allowed media hosts.",
      );
  }
}
export async function publishCarousel(args: {
  token: string;
  imageUrls: string[];
  caption: string;
  allowedHosts: string[];
  confirmPublish: boolean;
}) {
  if (args.confirmPublish !== true)
    throw new Error("Explicit publishing confirmation required.");
  if (!args.token || args.caption.length > 2200)
    throw new Error("Missing token or invalid caption.");
  validateMediaUrls(args.imageUrls, args.allowedHosts);
  const children: string[] = [];
  for (const image_url of args.imageUrls) {
    const child = await graph(
      "me/media",
      args.token,
      { image_url, is_carousel_item: "true" },
      "POST",
    );
    if (!/^\d+$/.test(String(child.id)))
      throw new Error("Missing media container.");
    children.push(child.id);
  }
  await Promise.all(children.map((id) => ready(id, args.token)));
  const parent = await graph(
    "me/media",
    args.token,
    {
      media_type: "CAROUSEL",
      children: children.join(","),
      caption: args.caption,
    },
    "POST",
  );
  await ready(String(parent.id), args.token);
  // Never automatically retry this non-idempotent operation.
  const published = await graph(
    "me/media_publish",
    args.token,
    { creation_id: parent.id },
    "POST",
  );
  if (!published.id)
    throw new Error(
      "Publish result is unknown. Check Instagram before retrying.",
    );
  return String(published.id);
}
