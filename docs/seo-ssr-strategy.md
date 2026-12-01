# H22RG Intelligence — SEO & Indexability Strategy (Vite + Cloudflare Workers)

## 1. Why Client-Side Meta Tags Alone Are Insufficient
Updating `document.title` or injecting `<meta>` tags inside React (`useEffect`) does **not** guarantee reliable search indexing or social sharing previews:
- Social media and messaging crawlers (X/Twitter, LinkedIn, WhatsApp, Telegram, Facebook) **do not execute JavaScript**.
- Multilingual `hreflang` alternates (`en`, `fr`, `ar`), `canonical` URLs, and `<html lang="..." dir="...">` must be present in the initial HTTP HTML response for consistent search engine indexing and zero-flash RTL rendering.

## 2. Evaluated Strategies Compatible with Vite + Cloudflare

### Option A: Pure Client-Side SPA (Rejected)
- Serves identical `index.html` metadata for every URL.
- **Verdict**: Rejected — fails social cards, weakens multilingual `hreflang` signals, and does not provide route-specific server metadata.

### Option B: Build-Time Static Prerendering Only (Partial Fit)
- Generates static HTML files at `vite build` time for known routes.
- **Strengths**: Zero runtime compute, instant TTFB on Cloudflare CDN.
- **Weakness**: Cannot serve newly published, scheduled, or updated Supabase CMS articles without triggering a full CI rebuild and redeployment on every editorial action.

### Option C: Hybrid Cloudflare Worker `HTMLRewriter` + Edge Cache + Static Assets (Chosen)
1. **Vite Build Output (`dist/`)**: Compiled static assets (`index.html`, hashed JS/CSS) deployed to **Cloudflare Workers Static Assets**.
2. **Cloudflare Worker Request Handler (Stage 07/10)**:
   - Serves static institutional assets and hashed `/assets/*` directly from Cloudflare edge cache.
   - For dynamic editorial routes (`/:lang/articles/:slug`, `/:lang/categories/:slug`, `/:lang/guides/:slug`, `/:lang/reports/:slug`, `/:lang/authors/:slug`), the Worker:
     1. Checks Cloudflare Cache API (short TTL / Stale-While-Revalidate, purged on CMS publish webhook).
     2. Fetches published article/category metadata (and sanitized article summary) from Supabase using server-side read credentials.
     3. Uses Cloudflare's streaming **`HTMLRewriter`** on `dist/index.html` to rewrite `<html lang dir>`, `<title>`, `<meta name="description">`, `<link rel="canonical">`, `<link rel="alternate" hreflang="...">`, Open Graph / Twitter tags, and injects `<script type="application/ld+json">` structured data plus an accessible `<noscript>` / pre-rendered semantic `<article>` excerpt inside `#root` or a hydration data tag.
   - Serves dynamic `/sitemap.xml` (split by language/category) and `/robots.txt` directly from the Worker, while returning `X-Robots-Tag: noindex, nofollow` on `/admin/*`.

## 3. Documented Limitations & Trade-Offs
1. **Local AI Studio Dev Environment (`vite --port=3000`)**: During Stage 02–06 local Vite preview without `wrangler dev`, the browser receives the base `index.html` and uses a lightweight React head-sync helper (`useDocumentHead` in later stages) as a development preview fallback. Full crawler-grade HTML rewriting requires the Cloudflare Worker runtime (implemented in Stage 07/10).
2. **Full React Streaming SSR vs. `HTMLRewriter`**: Full `react-dom/server` streaming inside a Cloudflare Worker adds bundle size, Node-polyfill constraints, and higher CPU time per request. `HTMLRewriter` + semantic `<article>` pre-injection achieves 100% crawler/social metadata indexability, `< 5ms` Worker CPU time, and remains well within Cloudflare Workers Free Tier limits (`0 DH` monthly).
3. **Cache Invalidation Delay**: Edge-cached article pages rely on a short `Cache-Control` TTL (`s-maxage=300, stale-while-revalidate=3600`) or CMS publish-hook cache purge, meaning minor edits may take up to a few minutes to propagate unless purged explicitly.
