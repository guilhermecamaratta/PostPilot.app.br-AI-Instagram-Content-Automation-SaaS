import test from "node:test";
import assert from "node:assert/strict";
import {
  inputSchema,
  demoCarousel,
  validateCarousel,
  clampWords,
} from "../src/domain.ts";
import { apiGate } from "../server/index.ts";
import { modelId } from "../server/gemini.ts";
import {
  validateMediaUrls,
  publishCarousel,
} from "../server/instagram-publish.ts";
const input = inputSchema.parse({
  topic: "Practical content planning",
  count: 5,
  brand: {
    name: "Example",
    audience: "Creators",
    tone: "Clear",
    color: "#b7f36b",
  },
});
test("carousel structure rejects missing CTA, wrong roles and slide count", () => {
  const c = demoCarousel(input);
  assert.equal(validateCarousel(c, input).slides.length, 5);
  assert.throws(() =>
    validateCarousel({ ...c, slides: c.slides.slice(1) }, input),
  );
  assert.throws(() =>
    validateCarousel(
      { ...c, slides: c.slides.map((s) => ({ ...s, role: "cover" })) },
      input,
    ),
  );
});
test("untrusted provider fields cannot introduce image URLs; chosen title remains fixed", () => {
  const c = demoCarousel(input);
  c.title = "Different topic";
  c.slides[0].imageUrl = "https://example.com/tracking";
  const result = validateCarousel(c, input);
  assert.equal(result.title, input.topic);
  assert.equal(result.slides[0].headline, input.topic);
  assert.equal(result.slides[0].imageUrl, undefined);
  assert.ok(clampWords("One useful word ".repeat(40), 80).length <= 80);
});
test("request gate rejects cross-origin and DNS rebinding hosts", () => {
  assert.equal(
    apiGate("POST", "127.0.0.1:4173", "http://127.0.0.1:4173", 4173),
    true,
  );
  assert.equal(
    apiGate("POST", "127.0.0.1:4173", "https://example.com", 4173),
    false,
  );
  assert.equal(apiGate("POST", "127.0.0.1:4173", undefined, 4173), false);
  assert.equal(apiGate("GET", "attacker.example:4173", undefined, 4173), false);
});
test("reject model path injection and invalid inputs", () => {
  assert.throws(() => modelId("../secret?key=value"));
  assert.equal(modelId("gemini-2.5-pro"), "gemini-2.5-pro");
  assert.throws(() => inputSchema.parse({ ...input, count: 1000 }));
  assert.throws(() =>
    inputSchema.parse({
      ...input,
      brand: { ...input.brand, color: "url(https://example.com)" },
    }),
  );
});
test("publishing requires confirmation before making a request", async () => {
  await assert.rejects(
    () =>
      publishCarousel({
        token: "",
        imageUrls: [],
        caption: "",
        allowedHosts: [],
        confirmPublish: false,
      }),
    /confirmation/,
  );
});
test("media hosts, HTTPS and JPEG format must be explicitly approved", () => {
  const good = [
    "https://media.example.com/1.jpg",
    "https://media.example.com/2.jpeg",
  ];
  validateMediaUrls(good, ["media.example.com"]);
  assert.throws(() => validateMediaUrls(good, []));
  assert.throws(() =>
    validateMediaUrls(
      ["http://media.example.com/1.jpg", good[1]],
      ["media.example.com"],
    ),
  );
  assert.throws(() =>
    validateMediaUrls(
      ["https://media.example.com@evil.example/1.jpg", good[1]],
      ["media.example.com"],
    ),
  );
});
