# H22RG Intelligence — Stage 02 Project Folder Architecture

## Runtime & Stack Alignment
- **Frontend**: Vite 8 + React 19 + TypeScript + Tailwind CSS v4
- **Backend / Database (Stage 03+)**: Supabase PostgreSQL (RLS), Supabase Auth, Supabase Storage
- **API & Edge Layer (Stage 07/10)**: Cloudflare Workers (native Worker endpoints + HTMLRewriter SEO layer)
- **Version Control**: GitHub

No Node/Express runtime server (`server.ts`) is introduced. The project remains directly compatible with AI Studio's Vite dev server on port `3000` and portable to Cloudflare Workers Static Assets + Edge Workers.

## Directory Layout
```text
/
├── docs/
│   ├── architecture.md          # Folder layout, boundaries, and security guarantees
│   └── seo-ssr-strategy.md      # Evaluated SEO/SSR/prerendering design & trade-offs
├── src/
│   ├── config/
│   │   └── site.ts              # Brand identity, language specs, nav & 8 core categories
│   ├── context/
│   │   ├── LanguageContext.tsx  # URL-driven EN/FR/AR locale, dir="rtl|ltr", translator
│   │   └── ThemeContext.tsx     # Accessible Light/Dark mode state & persistence
│   ├── i18n/
│   │   ├── index.ts             # Dictionary registry & localized date/number helpers
│   │   ├── en.ts                # English UI dictionary
│   │   ├── fr.ts                # French UI dictionary
│   │   └── ar.ts                # Arabic UI dictionary (RTL verified)
│   ├── types/
│   │   └── editorial.ts         # Shared TypeScript contracts for Stage 02–06
│   ├── components/
│   │   ├── ui/                  # SkipLink, Container, LoadingState, ErrorState, EmptyState, ErrorBoundary
│   │   ├── layout/              # Header (3-zone), MastheadBar, Footer, PageShell
│   │   └── editorial/           # ArticleCard, CategoryCard, SectionHeader
│   ├── pages/
│   │   ├── HomePage.tsx         # Stage 02 editorial foundation homepage
│   │   ├── RoutePlaceholderPage.tsx # Shared scaffold for Stage 04 public routes
│   │   └── NotFoundPage.tsx     # Localized 404 recovery page
│   ├── App.tsx                  # Multilingual /:lang/* router & global providers
│   ├── main.tsx                 # Client mount point
│   └── index.css                # Tailwind v4 + editorial tokens + dark/RTL rules
├── tests/
│   ├── setup.ts                 # Testing Library & matchMedia setup
│   ├── routing.test.tsx         # Multilingual route resolution & 404 tests
│   ├── rtl-i18n.test.tsx        # English/French/Arabic switching & dir="rtl" tests
│   └── components.test.tsx      # Header, Footer, ArticleCard, CategoryCard, states, a11y
├── index.html                   # Editorial font loading & pre-paint theme/dir sync
├── metadata.json                # Platform identity
├── .env.example                 # Safe non-secret template
└── vitest.config.ts             # Unit/component test runner config
```

## Security Boundaries Enforced in Stage 02
1. Zero secrets or credentials in source files.
2. `.env.example` clearly separates client-safe `VITE_*` variables from private Worker secrets (`SUPABASE_SERVICE_ROLE_KEY`).
3. No public `/admin` routes, hardcoded privileged accounts, or unauthenticated CMS interfaces.
4. No database mutations or schema files created prior to Stage 03 migration planning.
