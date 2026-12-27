import React, { useState, useEffect } from "react";
import { createRoot } from "react-dom/client";
import { demoCarousel, type Carousel, type Slide } from "./domain";
import "./styles.css";
const initial = {
  topic: "Build a content strategy that lasts",
  count: 5,
  brand: {
    name: "Your brand",
    audience: "creators and small businesses",
    tone: "Practical and friendly",
    color: "#00bf96",
  },
};
async function api(path: string, data: unknown) {
  const response = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  const body = await response.json();
  if (!response.ok) throw new Error(body.error || "Request failed.");
  return body;
}
function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
export async function renderSlide(
  slide: Slide,
  brand: { name: string; color: string },
  index: number,
  total: number,
) {
  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 1350;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#071b32";
  ctx.fillRect(0, 0, 1080, 1350);
  if (slide.imageUrl) {
    const img = new Image();
    img.src = slide.imageUrl;
    await img.decode();
    const scale = Math.max(1080 / img.width, 1350 / img.height);
    ctx.drawImage(
      img,
      (1080 - img.width * scale) / 2,
      (1350 - img.height * scale) / 2,
      img.width * scale,
      img.height * scale,
    );
  }
  const gradient = ctx.createLinearGradient(0, 0, 1080, 1350);
  gradient.addColorStop(0, "#087dc4cc");
  gradient.addColorStop(0.5, "#071b3299");
  gradient.addColorStop(1, "#005b51");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 1080, 1350);
  ctx.fillStyle = brand.color;
  ctx.fillRect(76, 160, 120, 10);
  ctx.font = "bold 27px Arial";
  ctx.fillText(brand.name, 76, 110, 850);
  function text(
    value: string,
    y: number,
    size: number,
    color: string,
    maxLines: number,
  ) {
    ctx.font = `${size > 40 ? "bold " : ""}${size}px Arial`;
    ctx.fillStyle = color;
    let line = "";
    let n = 0;
    for (const word of value.split(/\s+/)) {
      const next = line ? line + " " + word : word;
      if (ctx.measureText(next).width > 910 && line) {
        ctx.fillText(line, 76, y);
        y += size * 1.22;
        n++;
        line = word;
        if (n >= maxLines - 1) break;
      } else line = next;
    }
    ctx.fillText(line, 76, y);
    return y + size * 1.4;
  }
  const y = text(slide.headline, 310, 72, "#ffffff", 5);
  text(slide.body, y + 45, 34, "#edf6ee", 7);
  ctx.font = "26px Arial";
  ctx.fillStyle = brand.color;
  ctx.fillText(
    `POSTPILOT  /  ${String(index + 1).padStart(2, "0")} — ${total}`,
    76,
    1250,
  );
  const blob = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error("Export failed."))),
      "image/jpeg",
      0.94,
    ),
  );
  return blob;
}
function App() {
  const [input, setInput] = useState(initial);
  const [carousel, setCarousel] = useState<Carousel>(() =>
    demoCarousel(initial),
  );
  const [selected, setSelected] = useState(0);
  const [live, setLive] = useState(false);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  useEffect(() => {
    fetch("/api/status")
      .then((r) => r.json())
      .then((s) => setLive(s.live))
      .catch(() => setError("The local server is unavailable."));
  }, []);
  const slide = carousel.slides[selected];
  function edit(key: "headline" | "body", value: string) {
    setCarousel((c) => ({
      ...c,
      slides: c.slides.map((s, i) =>
        i === selected ? { ...s, [key]: value } : s,
      ),
    }));
  }
  async function run(label: string, task: () => Promise<void>) {
    setBusy(label);
    setError("");
    setMessage("");
    try {
      await task();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Request failed.");
    } finally {
      setBusy("");
    }
  }
  return (
    <div className="app">
      <header>
        <a className="wordmark" href="/">
          <img src="/postpilot-logo.webp" alt="PostPilot" />
        </a>
        <nav>
          <a
            href="https://github.com/guilhermecamaratta/PostPilot.app.br-AI-Instagram-Content-Automation-SaaS"
            target="_blank"
            rel="noreferrer"
          >
            Explore the source ↗
          </a>
          <span className="pill">
            <i />
            {live ? "Gemini enabled" : "Demo mode · no credentials"}
          </span>
        </nav>
      </header>
      <main>
        <section className="intro">
          <p className="eyebrow">FROM ONE IDEA TO YOUR NEXT GREAT POST</p>
          <h1>
            Your ideas.
            <br />
            <span>A carousel worth saving.</span>
          </h1>
          <p className="lede">
            An AI-powered Instagram content studio for turning a topic and a
            brand voice into a visual story. Create, refine and export — one
            slide at a time.
          </p>
          <p>
            <a
              className="live-link"
              href="https://postpilot.app.br"
              target="_blank"
              rel="noreferrer"
            >
              Try the live app ↗
            </a>
          </p>
          <div className="credits">
            Independently developed by <strong>Guilherme Camaratta</strong> ·
            Solo project
          </div>
        </section>
        <section className="workspace">
          <aside className="controls">
            <div className="section-title">
              <span className="step">01</span>
              <h2>Set the direction</h2>
            </div>
            <label>
              Your topic
              <textarea
                maxLength={180}
                value={input.topic}
                onChange={(e) => setInput({ ...input, topic: e.target.value })}
              />
            </label>
            <div className="row">
              <label>
                Brand name
                <input
                  maxLength={100}
                  value={input.brand.name}
                  onChange={(e) =>
                    setInput({
                      ...input,
                      brand: { ...input.brand, name: e.target.value },
                    })
                  }
                />
              </label>
              <label className="color">
                Accent
                <input
                  aria-label="Brand color"
                  type="color"
                  value={input.brand.color}
                  onChange={(e) =>
                    setInput({
                      ...input,
                      brand: { ...input.brand, color: e.target.value },
                    })
                  }
                />
              </label>
            </div>
            <label>
              Who is this for?
              <input
                maxLength={300}
                value={input.brand.audience}
                onChange={(e) =>
                  setInput({
                    ...input,
                    brand: { ...input.brand, audience: e.target.value },
                  })
                }
              />
            </label>
            <label>
              Voice
              <input
                maxLength={100}
                value={input.brand.tone}
                onChange={(e) =>
                  setInput({
                    ...input,
                    brand: { ...input.brand, tone: e.target.value },
                  })
                }
              />
            </label>
            <label>
              Number of slides
              <select
                value={input.count}
                onChange={(e) =>
                  setInput({ ...input, count: Number(e.target.value) })
                }
              >
                {Array.from({ length: 8 }, (_, i) => (
                  <option key={i} value={i + 3}>
                    {i + 3} slides
                  </option>
                ))}
              </select>
            </label>
            <button
              className="primary"
              disabled={
                !!busy ||
                input.topic.trim().length < 3 ||
                !input.brand.name.trim()
              }
              onClick={() =>
                run("Building your story…", async () => {
                  setCarousel(await api("/api/generate", input));
                  setSelected(0);
                })
              }
            >
              {busy ||
                (live ? "Generate with Gemini ↗" : "Create sample carousel ↗")}
            </button>
            <p className="hint">
              {live
                ? "Uses your server-side Gemini configuration. API usage may incur charges."
                : "Sample content works locally. Bring your own Gemini configuration for AI text and image generation."}
            </p>
          </aside>
          <div className="preview-area">
            <div className="section-title">
              <span className="step">02</span>
              <h2>Make it yours</h2>
              <span className="counter">
                {carousel.slides.length} slides · 4:5
              </span>
            </div>
            <div
              className="slide"
              style={
                {
                  "--accent": input.brand.color,
                  backgroundImage: slide.imageUrl
                    ? `linear-gradient(180deg,#071b3280,#071b32),url("${slide.imageUrl}")`
                    : undefined,
                } as React.CSSProperties
              }
            >
              <div className="slide-brand">✳ {input.brand.name}</div>
              <div className="slide-content">
                <div className="accent-line" />
                <span className="slide-role">
                  {slide.role === "cover"
                    ? "THE BIG IDEA"
                    : slide.role === "cta"
                      ? "YOUR NEXT STEP"
                      : `CHAPTER ${selected}`}
                </span>
                <h3>{slide.headline}</h3>
                <p>{slide.body}</p>
              </div>
              <div className="slide-bottom">
                <span>POSTPILOT STUDIO</span>
                <span>
                  {String(selected + 1).padStart(2, "0")} /{" "}
                  {carousel.slides.length}
                </span>
              </div>
            </div>
            <div className="thumbnails">
              {carousel.slides.map((s, i) => (
                <button
                  key={i}
                  className={i === selected ? "active" : ""}
                  onClick={() => setSelected(i)}
                  aria-label={`Select slide ${i + 1}`}
                >
                  <span>{String(i + 1).padStart(2, "0")}</span>
                  <small>{s.role}</small>
                </button>
              ))}
            </div>
          </div>
          <aside className="editor">
            <div className="section-title">
              <span className="step">03</span>
              <h2>Refine & export</h2>
            </div>
            <label>
              Headline
              <textarea
                maxLength={180}
                value={slide.headline}
                onChange={(e) => edit("headline", e.target.value)}
              />
            </label>
            <label>
              Body
              <textarea
                rows={5}
                maxLength={240}
                value={slide.body}
                onChange={(e) => edit("body", e.target.value)}
              />
            </label>
            <button
              disabled={!!busy || !live}
              onClick={() =>
                run("Creating your visual…", async () => {
                  const image = await api("/api/image", {
                    prompt: slide.visualPrompt,
                  });
                  setCarousel((c) => ({
                    ...c,
                    slides: c.slides.map((s, i) =>
                      i === selected ? { ...s, imageUrl: image.imageUrl } : s,
                    ),
                  }));
                })
              }
            >
              ✦ Generate background
            </button>
            <button
              disabled={!!busy}
              onClick={() =>
                run("Exporting slide…", async () =>
                  download(
                    await renderSlide(
                      slide,
                      input.brand,
                      selected,
                      carousel.slides.length,
                    ),
                    `postpilot-slide-${selected + 1}.jpg`,
                  ),
                )
              }
            >
              ↓ Download slide · JPEG
            </button>
            <button
              onClick={() =>
                download(
                  new Blob([JSON.stringify(carousel, null, 2)], {
                    type: "application/json",
                  }),
                  "postpilot-carousel.json",
                )
              }
            >
              ↓ Export carousel · JSON
            </button>
            <label>
              Caption
              <textarea
                rows={5}
                maxLength={2200}
                value={carousel.caption}
                onChange={(e) =>
                  setCarousel({ ...carousel, caption: e.target.value })
                }
              />
            </label>
            <button
              onClick={() =>
                run("Copying…", async () => {
                  await navigator.clipboard.writeText(carousel.caption);
                  setMessage("Caption copied.");
                })
              }
            >
              Copy caption
            </button>
          </aside>
        </section>
        {(error || message) && (
          <p className={error ? "notice error" : "notice"} role="status">
            {error || message}
          </p>
        )}
        <section className="integrations">
          <div>
            <span className="integration-number">01 / INTELLIGENCE</span>
            <h2>Google Gemini</h2>
            <p>
              Structured editorial copy and visual backgrounds, handled
              separately so your text stays editable.
            </p>
          </div>
          <div>
            <span className="integration-number">02 / DISTRIBUTION</span>
            <h2>Official Instagram API</h2>
            <p>
              Server-side adapters for account authorization, carousel
              publishing and insights. Connect your own infrastructure.
            </p>
          </div>
          <div>
            <span className="integration-number">03 / OWNERSHIP</span>
            <h2>Built independently</h2>
            <p>
              A solo product project, from the content workflow and brand system
              to API orchestration and export.
            </p>
          </div>
        </section>
      </main>
      <footer>
        <span>PostPilot · Public edition</span>
        <span>
          Review AI-generated content before publishing. Instagram publishing is
          a server-side integration example.
        </span>
      </footer>
    </div>
  );
}
createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
