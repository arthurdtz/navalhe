# Navalhe — AI Hairstyle Visualizer

A web application that helps barbershop clients explore hairstyle and beard options before an appointment. Users can upload or capture a photo, receive style recommendations based on face shape and lifestyle, and generate AI-powered visual previews while aiming to preserve their facial identity.

> Started as a university project: an in-store totem concept built for a local barbershop. It later became an independent product, Navalhe, and evolved into a virtual visagist experience.

<p align="center">
  <img src="docs/screenshots/home.png" alt="Home screen of Navalhe" width="47%" />
  <img src="docs/screenshots/style-selection.png" alt="Hairstyle selection screen" width="47%" />
</p>

<p align="center">
  <img src="docs/screenshots/result.png" alt="AI-generated hairstyle preview" width="70%" />
</p>


## Features

- **AI-powered hairstyle previews** for hair and beard styles.
- **Face-shape and lifestyle recommendations** to help users narrow down style options.
- **Style variations** for users who want a similar but different result.
- **Before-and-after comparison** to make results easier to evaluate.
- **Photo capture and upload** flow for the source image.
- **Google sign-in** (Supabase Auth); each visitor uses their own Gemini API key, kept only in the browser tab.
- **Favorites** stored per account in Supabase, protected by row-level security (each user can only read their own).
- **Request validation and client-side request pacing** before calls reach the AI provider.
- **Error classification** for temporary provider failures and non-recoverable quota issues.

## Tech Stack

| Area | Technologies |
| --- | --- |
| Frontend | React, Vite, Zustand |
| Auth and persistence | Supabase (Google OAuth, Postgres with RLS, Storage) |
| AI integration | Google Gemini image model, called from the browser with the visitor's key |
| Hosting | GitHub Pages (static build via GitHub Actions) |
| Tooling | npm, Git |

## Architecture

```text
React + Vite client (static site)
 ├─ Google sign-in ─────────────────────► Supabase Auth
 ├─ photo + prompt + visitor's own key ─► Google Gemini image model
 └─ favorites ──────────────────────────► Supabase Postgres + Storage (RLS)
```

There is no project-owned backend: the visitor's Gemini key goes straight from their browser to Google. The earlier Express server (with a shared key and name-only login) was removed before publishing, because a name-only login would let anyone open another person's saved face photos.

## Quality Engineering

The project applies a QA-oriented mindset at the API boundary. Requests are validated before reaching the AI provider, which helps prevent failures caused by missing photos, invalid image formats, or malformed style data. Calls are serialized and spaced to stay within the provider's rate limits. Access to saved favorites is enforced in the database through row-level security, not only in the UI.

The client differentiates between recoverable failures, such as a temporary provider limit, and non-recoverable failures, such as an unavailable quota. This distinction enables the client to show an actionable message instead of a generic error.

The generation prompt includes constraints intended to preserve facial identity, including facial structure, eye color, skin tone, and expression, while changing only hair and beard. Because generative-AI outputs are probabilistic, these constraints are treated as **acceptance criteria to validate**, not as an absolute guarantee.

## Testing Strategy

The project separates deterministic application checks from AI-output evaluation. Deterministic behavior—validation, rate limits, request shape, error mapping, favorites, and UI flows—should be covered by automated tests. AI image quality should be assessed with a documented rubric and controlled test cases, because the same prompt can produce different outputs across model runs.

| Test layer | Scope | Status |
| --- | --- | --- |
| API unit and integration tests | Input validation, provider-error mapping, rate limiting, and response contracts | Planned |
| Frontend component tests | Empty states, upload errors, loading states, and error feedback | Planned |
| End-to-end tests | Upload/capture, style selection, generation request, favorites, and before/after flow | Planned |
| AI behavior validation | Identity preservation and hair/beard-only change evaluated against a documented rubric | Planned |

A detailed, implementation-focused plan is available in [`docs/TEST_STRATEGY.md`](docs/TEST_STRATEGY.md). Update the status table above only after each layer is actually implemented and runnable.

## Getting Started

### Prerequisites

- Node.js (LTS version recommended) and npm
- A Supabase project with Google sign-in enabled
- A Google Gemini API key (each visitor brings their own; create one at [Google AI Studio](https://aistudio.google.com/app/apikey))

### Installation

```bash
git clone https://github.com/arthurdtz/navalhe.git
cd navalhe
npm install
cp .env.example .env.local   # fill in VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY
npm run dev
```

The full setup (Supabase SQL, Google OAuth client, GitHub Pages) is in [`docs/DEPLOY.md`](docs/DEPLOY.md).

> **Security note:** never commit `.env.local`, personal photos, or the Supabase `service_role` key. The Supabase anon key is public by design; data access is enforced by the policies in [`supabase/setup.sql`](supabase/setup.sql).

## Manual Release Checklist

Before demonstrating or publishing a new version, validate these scenarios:

| Scenario | Expected behavior |
| --- | --- |
| Submit without a photo | The request is blocked and a clear validation message is shown. |
| Upload an unsupported file | The file is rejected safely with an actionable message. |
| Open another user's favorites | Row-level security returns nothing and Storage denies the image download. |
| Use an invalid Gemini key | The client shows an invalid-key message and does not retry. |
| Simulate a temporary provider limit | The client receives a retry-oriented message instead of a generic error. |
| Simulate an unavailable provider quota | The client identifies the condition as non-recoverable and does not instruct the user to retry indefinitely. |
| Generate a preview | The output is assessed with the AI validation rubric, checking that changes are limited to hair and/or beard as closely as possible. |

## Roadmap

- [ ] Add automated API tests for validation, rate-limit, and provider-error scenarios.
- [ ] Add component and end-to-end tests for the main user flows.
- [ ] Build a small, consented AI-evaluation dataset and record validation results.
- [ ] Add a CI workflow that runs the automated suite on pull requests.
- [x] Replace JSON persistence with Supabase (Postgres + Storage with RLS).
- [ ] Add a "delete my account and data" option.
- [ ] Publish a live demo.

## Contributors

Navalhe was developed collaboratively as a full-stack project. The responsibilities below describe each contributor's primary focus while recognizing shared work across the application.

| Contributor | Primary focus | Links |
| --- | --- | --- |
| **Arthur Meneses** | Contributed to product and UX, helped define the user flow, and set up the Gemini API key and prompt. | [GitHub](https://github.com/arthurdtz) · [LinkedIn](https://www.linkedin.com/in/arthurdtz/) |
| **Ryan Alves** | Full-stack development with a data-oriented focus: initial product concept, data modeling, and persistence/database-related decisions. | [GitHub](https://github.com/ryan-alvess) · [LinkedIn](https://www.linkedin.com/in/ryan-alves-7092a9324/) |

## License

This project is licensed under the MIT License. See the [LICENSE](LICENSE) file for details.

## Acknowledgments

- [Google Gemini](https://ai.google.dev/) for the AI capabilities used by the project.