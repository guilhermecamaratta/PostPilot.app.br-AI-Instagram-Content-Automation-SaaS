import test from "node:test";
import assert from "node:assert/strict";
import { generateCarousel, generateImage } from "../server/gemini.ts";
import { publishCarousel } from "../server/instagram-publish.ts";
import { demoCarousel } from "../src/domain.ts";

const input = {
  topic: "Useful content planning",
  count: 3,
  brand: {
    name: "Example",
    audience: "Creators",
    tone: "Clear",
    color: "#b7f36b",
  },
};
test("Gemini credentials stay in server headers; fallback and structured output are validated", async () => {
  const fetchBefore = globalThis.fetch;
  const keyBefore = process.env.GEMINI_API_KEY;
  const copyBefore = process.env.GEMINI_COPY_MODEL;
  const fastBefore = process.env.GEMINI_FAST_MODEL;
  process.env.GEMINI_API_KEY = "unit-test-placeholder";
  process.env.GEMINI_COPY_MODEL = "test-copy";
  process.env.GEMINI_FAST_MODEL = "test-fast";
  const calls: string[] = [];
  globalThis.fetch = (async (url, init) => {
    calls.push(String(url));
    assert.equal(
      (init?.headers as Record<string, string>)["x-goog-api-key"],
      "unit-test-placeholder",
    );
    assert.ok(!String(url).includes("unit-test-placeholder"));
    const body = JSON.parse(String(init?.body));
    assert.equal(body.generationConfig.responseMimeType, "application/json");
    return calls.length === 1
      ? new Response("{}", { status: 429 })
      : Response.json({
          candidates: [
            {
              content: {
                parts: [{ text: JSON.stringify(demoCarousel(input)) }],
              },
            },
          ],
        });
  }) as typeof fetch;
  try {
    const result = await generateCarousel(input);
    assert.equal(result.slides.length, 3);
    assert.match(calls[0], /test-copy:generateContent$/);
    assert.match(calls[1], /test-fast:generateContent$/);
  } finally {
    globalThis.fetch = fetchBefore;
    for (const [name, value] of Object.entries({
      GEMINI_API_KEY: keyBefore,
      GEMINI_COPY_MODEL: copyBefore,
      GEMINI_FAST_MODEL: fastBefore,
    })) {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
  }
});
test("image generation rejects unsafe provider MIME types", async () => {
  const before = globalThis.fetch;
  const keyBefore = process.env.GEMINI_API_KEY;
  process.env.GEMINI_API_KEY = "unit-test-placeholder";
  globalThis.fetch = (async () =>
    Response.json({
      candidates: [
        {
          content: {
            parts: [
              { inlineData: { mimeType: "image/svg+xml", data: "PHN2Zz4=" } },
            ],
          },
        },
      ],
    })) as typeof fetch;
  try {
    await assert.rejects(
      () => generateImage("Clean editorial background"),
      /supported image/,
    );
  } finally {
    globalThis.fetch = before;
    if (keyBefore === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = keyBefore;
  }
});
test("Instagram assembles ready containers before a single final publish call", async () => {
  const before = globalThis.fetch;
  const requests: { path: string; fields: URLSearchParams }[] = [];
  let id = 100;
  globalThis.fetch = (async (url, init) => {
    const u = new URL(String(url));
    assert.equal(u.hostname, "graph.instagram.com");
    assert.ok(!u.searchParams.has("access_token"));
    assert.equal(
      (init?.headers as Record<string, string>).Authorization,
      "Bearer unit-test-placeholder",
    );
    const fields = new URLSearchParams(String(init?.body || ""));
    requests.push({ path: u.pathname, fields });
    return Response.json(
      init?.method === "GET"
        ? { status_code: "FINISHED" }
        : { id: String(++id) },
    );
  }) as typeof fetch;
  try {
    const result = await publishCarousel({
      token: "unit-test-placeholder",
      imageUrls: [
        "https://media.example.com/1.jpg",
        "https://media.example.com/2.jpg",
      ],
      caption: "A useful guide",
      allowedHosts: ["media.example.com"],
      confirmPublish: true,
    });
    assert.equal(result, "104");
    const album = requests.find(
      (r) => r.fields.get("media_type") === "CAROUSEL",
    );
    assert.equal(album?.fields.get("children"), "101,102");
    assert.equal(
      requests.filter((r) => r.path === "/me/media_publish").length,
      1,
    );
    assert.equal(requests.at(-1)?.fields.get("creation_id"), "103");
  } finally {
    globalThis.fetch = before;
  }
});
