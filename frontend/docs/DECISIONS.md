# Agentica Frontend (P5) — Engineering Decisions Register

## 1. Review Threshold Default (`0.7`)
- **Decision:** `DEFAULT_REVIEW_THRESHOLD` in `src/lib/config.ts` and `VITE_REVIEW_THRESHOLD` in `.env.example` are set to `0.7` (env-configurable within `[0, 1]`).
- **Conflict Record:** `"Conflict: Phase A Initial Task Brief=0.85 vs Plan=0.7, resolved to Plan, needs P1/P3 confirmation."`
- **Authoritative Evidence:** `Agentica_Phase1_Plan.pdf` `p. 14 / 43` (`.env.example`: `REVIEW_THRESHOLD=0.7`) and `p. 23 / 43` (`backend/app/agents/supervisor.py`: `REVIEW_THRESHOLD = 0.7`), corroborated by `21_Phase1_Agentica_Overrides.md` §2 & §3.1. (Note: `85%` in the Plan refers to the `Extraction F1 >= 85%` evaluation exit gate on `pp. 4, 38, 41`, not `REVIEW_THRESHOLD`.)

## 2. Single API Base URL Variable (`VITE_API_URL`) & `"/api"` Fallback
- **Decision:** Standardized exclusively on `VITE_API_URL` (all `VITE_API_BASE_URL` references removed). When unset, `parseApiBaseUrl` defaults to `"/api"`, accepts both valid `http://`/`https://` URLs and root-relative paths starting with a single `/`, and strips trailing slashes (preserving `"/"`).
- **Reason & Plan Reference:** `Agentica_Phase1_Plan.pdf` `p. 34 / 43` (`frontend/Dockerfile`: `ARG VITE_API_URL=/api`, `ENV VITE_API_URL=$VITE_API_URL VITE_USE_MOCK=false`), `p. 35 / 43` (`frontend/nginx.conf`: `location /api/ { proxy_pass http://backend:8000/; }`), and `p. 37 / 43` (`T21`: production base URL `/api`). Local Vite dev uses `frontend/.env.development` (`VITE_API_URL=http://localhost:8000`, `VITE_USE_MOCK=true`), while production builds without `.env` default safely to `useMock: false` and `apiBaseUrl: "/api"`.

## 3. CSS `:dir(rtl)` Selector & Browser Support Baseline
- **Decision:** `src/styles/globals.css` keeps `:lang(ar), [dir="rtl"], :dir(rtl) { letter-spacing: 0; }` unlayered and omits `[dir="auto"]` so Latin copy inside `dir="auto"` retains standard letter-spacing while `:dir(rtl)` protects RTL/Arabic runs resolved dynamically inside `dir="auto"`.
- **Browser Compatibility:** `:dir()` requires **Chrome/Edge 120+, Firefox 49+, Safari 16.4+**. Inspection of `Agentica_Phase1_Plan.pdf` (`pp. 1–43`) and Design System `v1.2.3` confirms no conflicting legacy browser-support target exists, and Tailwind CSS v4 (`@tailwindcss/vite`) already requires an evergreen browser baseline (Safari 16.4+, Chrome/Edge 111+, Firefox 128+).

## 4. Token Validation Script (`pnpm check:tokens`) vs. CI Independence
- **Decision:** `pnpm check:tokens` (`scripts/check-tokens.mjs`) is a **manual local developer check**, not a CI dependency. When `AGENTICA_VALIDATOR_PATH` is set locally, it runs `validate-tokens.py --scan-src` against `frontend/src`; when unset, it prints the expected local command and exits `0`.
- **Reason:** `agentica-handoff/` lives outside the `AGENTICA-AI/` Git repository. For CI-safe regression coverage without copying `design-tokens.json` into `src/`, `src/App.test.tsx` asserts all 7 documented `layout.*` constants and `icon.*` scales directly in Vitest, while `eslint-rules/no-hardcoded-hex.js` enforces token color hygiene during `pnpm lint`.

## 5. Form Controller Library Lock
- **Decision:** `"Form library: react-hook-form + @hookform/resolvers — approved by P5 Lead (2026-11-29)."` Retained in `package.json` alongside `zod` for upcoming Phase B/C authentication and upload forms.
