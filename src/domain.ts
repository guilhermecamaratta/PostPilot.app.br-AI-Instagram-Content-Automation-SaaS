import { z } from "zod";
export const brandSchema = z.object({
  name: z.string().trim().min(1).max(100),
  audience: z.string().max(300),
  tone: z.string().max(100),
  color: z.string().regex(/^#[0-9a-f]{6}$/i),
});
export const inputSchema = z.object({
  topic: z.string().trim().min(3).max(180),
  count: z.number().int().min(3).max(10),
  brand: brandSchema,
});
export const slideSchema = z.object({
  role: z.enum(["cover", "content", "cta"]),
  headline: z.string().max(180),
  body: z.string().max(500),
  visualPrompt: z.string().max(1500),
  imageUrl: z.string().optional(),
});
export const carouselSchema = z.object({
  title: z.string().max(180),
  caption: z.string().max(2200),
  slides: z.array(slideSchema).min(3).max(10),
});
export type Carousel = z.infer<typeof carouselSchema>;
export type Input = z.infer<typeof inputSchema>;
export type Slide = z.infer<typeof slideSchema>;
// Adapted from the original carousel pipeline: cap text at a word boundary.
export function clampWords(text: string, maxChars: number) {
  const trimmed = text.trim();
  if (trimmed.length <= maxChars) return trimmed;
  const cut = trimmed.slice(0, maxChars - 1);
  const lastSpace = cut.lastIndexOf(" ");
  return (
    (lastSpace > maxChars * 0.6 ? cut.slice(0, lastSpace) : cut).replace(
      /[\s,;:.—-]+$/u,
      "",
    ) + "…"
  );
}
export function validateCarousel(value: unknown, input: Input): Carousel {
  const parsed = carouselSchema.parse(value);
  if (
    parsed.slides.length !== input.count ||
    parsed.slides[0].role !== "cover" ||
    parsed.slides.at(-1)?.role !== "cta" ||
    parsed.slides.slice(1, -1).some((s) => s.role !== "content")
  )
    throw new Error("Invalid carousel structure. Please try again.");
  return {
    title: input.topic,
    caption: parsed.caption,
    slides: parsed.slides.map((s, i) => ({
      role: s.role,
      headline: i === 0 ? input.topic : clampWords(s.headline, 80),
      body: clampWords(s.body, s.role === "content" ? 240 : 180),
      visualPrompt: s.visualPrompt,
    })),
  };
}
export function demoCarousel(input: Input): Carousel {
  return {
    title: input.topic,
    caption: `${input.topic}\nA sample draft from PostPilot. Review and adapt before publishing. #ContentCreation`,
    slides: Array.from({ length: input.count }, (_, i) => ({
      role: i === 0 ? "cover" : i === input.count - 1 ? "cta" : "content",
      headline:
        i === 0
          ? input.topic
          : i === input.count - 1
            ? "Make your next post count"
            : [
                "Start with one clear idea",
                "Show a practical example",
                "Give your audience a next step",
                "Keep your message focused",
                "Review before you publish",
                "Make the lesson actionable",
                "Design for mobile reading",
                "Build a consistent voice",
              ][i - 1],
      body:
        i === 0
          ? `A practical guide for ${input.brand.audience || "your audience"}.`
          : i === input.count - 1
            ? "Save this guide and turn one idea into a useful conversation."
            : "Explain one useful idea in plain language. Add a concrete example and show how your audience can apply it.",
      visualPrompt:
        "Clean editorial composition, abstract shapes, soft studio lighting. No text, letters, numbers or logos.",
    })),
  };
}
