<p align="center"><img src="public/postpilot-logo.webp" alt="PostPilot" width="240" /></p>

# PostPilot.app.br - AI-Powered Instagram Content Automation SaaS

### Automate Instagram content creation and publishing with AI and the official Instagram API.

**[Try the live app → postpilot.app.br](https://postpilot.app.br)** · [Explore the API workflow](#the-ai-workflow) · [Run the public edition locally](#run-locally)

PostPilot is a **SaaS platform for AI-powered Instagram content automation**, from branded content creation to publishing through the **official Instagram API**. It uses **Google Gemini AI for editorial copy and image generation**, alongside account integration, carousel publishing and performance insights.

**Independently developed by Guilherme Camaratta as a solo, full-stack project**, covering product design, the content workflow, brand customization, **frontend and backend development**, and integrations with **Google Gemini AI and the official Instagram API**.

![PostPilot public edition](docs/postpilot-preview.jpg)

The live app is the hosted product. The source in this repository is a separately prepared public edition; its local demo is not connected to the live application's accounts or infrastructure.

## What you can do

- Turn a topic into a structured carousel: cover, content slides and a call to action.
- Apply a brand name, audience, tone of voice and accent color.
- Edit each headline, body and caption before exporting.
- Generate visual backgrounds separately from copy, keeping text editable and readable.
- Export individual slides as **1080 × 1350 JPEGs**, copy captions or download the carousel as JSON.
- Explore server-side Instagram adapters for OAuth token exchange, profile information, media insights and carousel publishing.
- Try the workflow locally without credentials using clearly labeled sample content.

## The AI workflow

### Google Gemini AI

Gemini powers the carousel generation pipeline: **Gemini Pro** develops editorial copy, **Gemini Flash** handles faster tasks and copy fallback, and **Gemini image models** generate slide backgrounds from visual prompts. Topic and brand preferences guide the output. Copy is returned as structured data, validated and kept separate from the background image so users can edit headlines and body text before exporting.

This public edition adapts the core workflow to **direct Gemini REST calls**. It implements structured copy generation, a bounded fallback to a faster model on timeout or provider throttling, and background image generation. Topic suggestion, automated scheduling and the commercial application infrastructure are outside this edition.

| Component            | How it works                                                                                                           | Implementation                                    |
| -------------------- | ---------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------- |
| Editorial copy       | Brand context and the selected topic become a structured JSON response; the result is validated before rendering.      | [Gemini adapter](server/gemini.ts)                |
| Model routing        | Pro handles copy; Flash is a fallback on timeout, throttling or server errors. Model names are configurable.           | [Gemini adapter](server/gemini.ts)                |
| Visual backgrounds   | An image-capable Gemini model generates a background without baked-in headlines; editable text is rendered separately. | [Studio UI](src/main.tsx)                         |
| Content constraints  | Slide roles, count and field sizes are validated; copy is capped at word boundaries.                                   | [Domain logic](src/domain.ts)                     |
| Instagram account    | Authorization-code exchange, long-lived token exchange/refresh, account profile and media insights.                    | [Account adapter](server/instagram-account.ts)    |
| Instagram publishing | Create child containers → wait for processing → create a carousel container → wait → publish.                          | [Publishing adapter](server/instagram-publish.ts) |

```mermaid
flowchart LR
    A[Topic + brand preferences] --> B[Server-side Gemini call]
    B --> C[Validated carousel JSON]
    C --> D[Editable slides + caption]
    E[Gemini background generation] --> D
    D --> F[JPEG + JSON export]
    F -. own media hosting .-> G[Instagram media containers]
    G --> H[Processing checks]
    H --> I[Explicit publish operation]
    I --> J[Media insights]
```

The browser never receives an API key or an Instagram access token. Instagram adapters are library code, not public HTTP endpoints in this edition. The dashed step requires your own integration and hosting.

### Backend development and API orchestration

The solo development work includes **both the frontend and the backend**. The backend coordinates AI requests, validates inputs and model responses, manages timeouts and fallback behavior, and integrates with Instagram account authorization, token refresh, publishing containers and insights. The frontend handles brand preferences, slide editing, previews and export.

The public edition exposes the reviewed local generation server and standalone Instagram adapters. Credentials and connected production services remain outside the repository.

## Run locally

Use **Node.js 22.12 or later** and npm.

```sh
npm ci --ignore-scripts
npm run dev
```

Open **http://127.0.0.1:4173**. Without credentials, PostPilot runs in demo mode using sample content. No account signup, database or paid API request is required for the demo.

```sh
npm test
npm run scan
npm run build
npm start
```

`npm start` serves the production build locally. The server binds to the loopback interface and rejects requests from other origins. This is a local reference application; deploying a public service requires authentication, per-user authorization, durable rate limiting and usage controls.

## Configure your own Gemini access

Supply credentials through your operating system environment or a secret manager **on the server only**. No environment files, credential examples containing values, production keys or tenant identifiers are included.

| Variable             | Purpose                                                  | Default                  |
| -------------------- | -------------------------------------------------------- | ------------------------ |
| `GEMINI_API_KEY`     | Your own Google API credential, read only by the server. | Not provided; demo mode  |
| `GEMINI_COPY_MODEL`  | Model for editorial copy.                                | `gemini-2.5-pro`         |
| `GEMINI_FAST_MODEL`  | Fallback for timeout, throttling or server errors.       | `gemini-2.5-flash`       |
| `GEMINI_IMAGE_MODEL` | Image-capable model for backgrounds.                     | `gemini-2.5-flash-image` |
| `PORT`               | Local server port.                                       | `4173`                   |

These defaults preserve the model families used in the project; they are not a claim that they are the latest models. Availability, billing and lifecycle depend on your Google project. Choose models available to your account. Live requests may incur charges.

## How the Instagram integration works

PostPilot uses the official **Instagram API with Instagram Login**. It does not ask for an Instagram password or automate browser sessions.

1. Your application obtains authorization from a professional Instagram account.
2. The server exchanges the authorization code and manages token refresh.
3. Final, text-composited JPEG slides are hosted on your own approved public media host.
4. The publishing adapter creates media containers, checks processing status, assembles the carousel and publishes after explicit confirmation.
5. The account adapter can retrieve profile information and media insights, subject to the permissions granted to your application.

Publishing requires your own Meta app, an eligible account, valid authorization and the permissions required for your login flow. Access for accounts outside your app roles may require App Review and Advanced Access. No Meta approval or partner status is implied by this repository.

See [integration notes](docs/INTEGRATIONS.md) for the boundary between runnable UI and adapter examples.

## About this public edition

This is a separately prepared public edition of PostPilot, with a fresh Git history. It retains the core carousel concepts and reviewed account helpers, and adapts the UI and Gemini integration into a self-contained local application.

It is **not a production database export or a full SaaS deployment**. Customer data, commercial operations, billing, admin tools, campaign automation, production endpoints, media assets and deployment configuration are excluded. No production account is connected.

Build, tests and demo checks can be reproduced without credentials. Live Gemini generation and Instagram publishing require your own credentials and have not been validated against a production account as part of this public release. See [security guidance](SECURITY.md).

## Technical stack

React · TypeScript · Vite · Node.js · Zod · Google Gemini REST API · Instagram Graph API

## Author

**Guilherme Camaratta** — independently developed as a solo, full-stack product project, including frontend, backend and API integrations.

[GitHub profile](https://github.com/guilhermecamaratta)

## Official API references

- [Gemini structured output](https://ai.google.dev/gemini-api/docs/structured-output)
- [Gemini image generation](https://ai.google.dev/gemini-api/docs/image-generation)
- [Instagram content publishing](https://developers.facebook.com/docs/instagram-platform/instagram-api-with-instagram-login/content-publishing)
- [Instagram Login authorization](https://developers.facebook.com/docs/instagram-platform/instagram-api-with-instagram-login/business-login)

## License

No open-source license is granted at this time. Public visibility allows inspection; it does not by itself grant permission to reuse, redistribute or commercialize the code. Third-party dependencies retain their own licenses.
