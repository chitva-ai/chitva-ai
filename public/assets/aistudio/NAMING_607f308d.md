# NAMING.md — Chitváài Brand & Engineering Naming Specification

> **Purpose:** Maintain strict consistency across human-facing brand touchpoints, public domains, and engineering infrastructure from MVP to multi-product scale.

---

## 1. The Three Canonical Tiers

Every reference to the brand, product, or codebase must map to one of three canonical formats:

| Tier | Format | Canonical String | Where to Use |
| :--- | :--- | :--- | :--- |
| **1. Brand Tier** (Human-Facing) | Accented UTF-8 | **Chitváài** / **Chitvá ài** | Logos, pitch decks, landing page headlines, UI headers, brand docs. |
| **2. Public Web Tier** (Search & URLs) | Unhyphenated ASCII | `chitvaai` | Primary domain (`chitvaai.dev`), social handles (`@chitvaai`), app store metadata. |
| **3. Engineering Tier** (Code & Infra) | Hyphenated Kebab-Case | `chitva-ai` | GitHub orgs/repos, local folders, NPM scopes, GCP/Firebase IDs, Docker images. |

---

## 2. Brand & Editorial Rules

1. **Logotype vs. Body Text:**
   * Use **Chitváài** (merged) for visual wordmarks, favicons, and hero headlines.
   * Use **Chitvá ài** (two words) in body paragraphs, blog posts, and press releases for effortless readability.
2. **Plain-Text ASCII Fallback:**
   * Where UTF-8 accents are unsupported or risky (plain-text emails, SMS, legacy CLI output), write **Chitva AI** (two words, capitalized `AI`).
   * **Never** write `Chitvaai` in running prose.
3. **Sub-Product Naming Convention:**
   * Follow `[Master Brand] + [Functional Noun]`:
     * **Foundation Product:** `Chitváài Map` (Engineering slug: `chitva-ai-map`)
     * **Future Modules:** `Chitváài Canvas` (`chitva-ai-canvas`), `Chitváài Graph` (`chitva-ai-graph`), `Chitváài Core` (`chitva-ai-core`)

---

## 3. Domain, Subdomain & Email Architecture

Anchor the master brand on `chitvaai.dev` and isolate applications onto subdomains:

* **Primary Brand & Marketing:** `https://chitvaai.dev`
* **Defensive Typo Redirect:** `https://chitva-ai.dev` → `301` permanent redirect to `https://chitvaai.dev`
* **Foundation App (Conversation Map):** `https://map.chitvaai.dev` (or `https://app.chitvaai.dev`)
* **API & Webhooks:** `https://api.chitvaai.dev`
* **Documentation & Specs:** `https://docs.chitvaai.dev`
* **Official Email:** `*@chitvaai.dev` (e.g., `hello@chitvaai.dev`, `founders@chitvaai.dev`) — unhyphenated for easy verbal sharing.

---

## 4. Engineering, Repository & Cloud Conventions

**Rule:** Never use accents (`á`, `à`) or spaces in file paths, repositories, package names, or cloud identifiers.

### Version Control & Local Workspace
* **GitHub Organization:** `github.com/chitva-ai`
* **Primary Monorepo:** `chitva-ai` (or `chitva-ai-platform`)
* **Standalone Repositories:** `chitva-ai-map`, `chitva-ai-docs`, `chitva-ai-sdk`
* **Local Dev Directory:** `~/projects/chitva-ai` (or `~/workspace/chitva-ai`)

### Packages & Code Identifiers
* **NPM / TypeScript Scope:** `@chitva-ai/core`, `@chitva-ai/ui`, `@chitva-ai/map-engine`
* **Python Packages & Modules:** `chitva_ai` (`snake_case` — e.g., `import chitva_ai`)
* **Environment Variables:** `SCREAMING_SNAKE_CASE` prefixed with `CHITVA_AI_`:
  * `CHITVA_AI_ENV`
  * `CHITVA_AI_GEMINI_API_KEY`
  * `NEXT_PUBLIC_CHITVA_AI_APP_URL`

### Cloud Infrastructure (GCP, Firebase, Vercel)
Follow `[org]-[product]-[env]`:
* **Production:** `chitva-ai-prod`
* **Staging:** `chitva-ai-staging`
* **Development:** `chitva-ai-dev`
* **Storage Buckets / Registries:** `chitva-ai-assets-prod`, `chitva-ai-artifacts`

---

## 5. Quick Reference Checklist

| Context | Do | Don't |
| :--- | :--- | :--- |
| **Hero Headline** | Welcome to **Chitváài** | Welcome to Chitva-AI |
| **Body Paragraph** | Built with **Chitvá ài** to structure live dialogue. | Built with Chitvaai to structure live dialogue. |
| **Primary URL** | `https://chitvaai.dev` | `https://chitváài.dev` (punycode hurts trust & SEO) |
| **GitHub Repo / Folder** | `chitva-ai` | `Chitváài` or `chitvaai` |
| **Python Import** | `import chitva_ai` | `import chitvaai` |
| **Environment Variable** | `CHITVA_AI_API_KEY` | `CHITVAAI_API_KEY` |
