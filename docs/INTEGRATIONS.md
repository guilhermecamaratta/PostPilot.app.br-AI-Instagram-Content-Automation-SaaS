# Integration notes

## Gemini

`server/gemini.ts` sends requests to Google's `generateContent` endpoint using a server-only API key in an HTTP header. The model response is requested as JSON and validated against the carousel domain model. Provider bodies are not returned by the application server or written to application logs. The browser receives only content and generated background data URLs.

The original workflow uses separate models for suggestions, copy and backgrounds. This edition implements copy and background generation, preserving the separation between text and imagery. The direct Google REST transport and local UI are adaptations for the public edition.

## Instagram

`server/instagram-account.ts` contains account helpers retained from the original integration. `server/instagram-publish.ts` adapts the original container publishing sequence into an independent library with explicit host validation and publishing confirmation.

The local application intentionally does not expose publishing, account management or OAuth callback routes. A host application must implement an authenticated session, state-bound OAuth callback validation, account ownership checks, secret storage, token encryption, token refresh, revocation and deletion handling before connecting multiple users.

Account helper results may contain access tokens and personal profile information. Keep them server-side. Do not log arguments, return values, full request URLs or provider exceptions. Some official token exchange endpoints use query parameters, so outbound HTTP tracing must also redact them. Review and adapt the helper error handling before connecting it to a hosted application's logging system.

For publishing, supply final JPEG images from a media host you own and explicitly allow. Never use arbitrary user-supplied hosts. The publisher does not fetch those URLs itself; Meta fetches them. Host validation does not verify MIME type, size or dimensions, so validate your media when uploading it to your own storage. Provide 2–10 images, caption, account token and `confirmPublish: true`. The adapter polls container status and does not automatically retry the final non-idempotent publish call. Persist a job/container ID and reconcile uncertain outcomes before retrying in a production integration.

The adapter is not called by the demo and this repository does not contain a configured Instagram account, a production callback URI, media bucket or App ID. Consult current Meta documentation for versioning, permission names, media requirements and app review requirements.

## Public edition boundaries

Included: local content studio, sample carousel, direct Gemini adapter, content validation, JPEG/JSON export, Instagram account and publishing libraries.

Not included: production data, customer content, billing, admin dashboards, mailing integrations, scheduled workers, shared storage, multiuser authentication or production deployment. The public UI is a standalone adaptation, not a copy of the full private application's screens.

The public UI uses the PostPilot logo, the live product's blue–teal–green gradient palette, soft mesh backgrounds, rounded cards and system typography. Demo mode makes no automatic third-party browser requests. No analytics or advertising pixels are included.
