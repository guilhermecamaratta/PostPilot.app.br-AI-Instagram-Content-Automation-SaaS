# Security

This public edition contains no configured credentials, environment files, connected production accounts, customer exports or private Git history. It is a local reference application, not an audited production service. No scan can guarantee the absence of every possible issue.

## Safe defaults

- Server binds to `127.0.0.1`, verifies Host and requires an exact same-origin header for POST requests.
- Browser API calls are limited to local content generation; Instagram publishing is library-only.
- Secrets are read exclusively on the server. Do not prefix credentials with `VITE_` or expose them in frontend code.
- Request sizes, concurrent generation and minimum request intervals are limited.
- Model names are restricted to safe identifiers and upstream calls use timeouts.
- Provider response bodies and arbitrary exception details are not returned by the local server.
- Only explicitly allowed HTTPS media hosts are accepted by the publishing adapter.
- Publishing requires an explicit confirmation flag and is never automatically retried.
- Environment files, credential formats and local output directories are ignored by Git.
- A repository check rejects common credential patterns, environment files and disallowed generated files; CI also runs Gitleaks.

## Before hosting a service

Add application authentication, account-level authorization, CSRF protection appropriate to the deployed origin, encrypted token storage, revocation handling, durable job/idempotency tracking, per-user quotas, request timeouts at the reverse proxy, rate limiting across workers, transport security and redacted monitoring. Review provider terms, privacy requirements and generated content before production use.

Do not reuse secrets from another deployment. If a credential has been committed to any repository or exposed elsewhere, revoke and rotate it at its provider; deleting it from a new edition does not invalidate an old copy.

## Reporting

For a suspected exposure, do not create a public issue containing a token, key or customer data. Contact the maintainer through an appropriate private channel listed on their GitHub profile. Redact evidence and include only the affected file and a description.
