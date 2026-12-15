# Agent Instructions for Junviglund Frontend

This document provides context and instructions for AI agents working on the Junviglund project.

This file is the single source of truth for all coding agents (Claude Code, Mistral Vibe, and others). `CLAUDE.md` only imports it (`@AGENTS.md`), so edit instructions here, not there. Keep agent-specific tool config out of this file.

## Project Overview

This is a **Nuxt 4** personal webpage project that combines:

- Blog content from **Sanity CMS**
- Interactive geospatial mapping with **Leaflet**
- GeoJSON data stored as static JSON files in `content/`
- Deployed to **Cloudflare Pages** via GitHub Actions

## Tech Stack

- **Framework:** Nuxt 4 (Vue 3, TypeScript), opted into Nuxt 5 defaults via `future.compatibilityVersion: 5`
- **CMS:** Sanity (headless CMS for blog posts)
- **Mapping:** Leaflet via @nuxtjs/leaflet
- **Content:** Direct JSON imports (GeoJSON files)
- **UI/Styling:** Nuxt UI 4 (Tailwind CSS v4, configured in CSS — there is no `tailwind.config`)
- **Deployment:** Cloudflare Pages
- **Node Version:** `^22.22.3 || ^24.15.0 || >=26` (required by Nuxt 4.6+)
- **TypeScript:** pinned to `~6.0` until `vue-tsc` (Volar) and typescript-eslint support TypeScript 7

## Key Configuration Details

### Environment Variables Required

```bash
SANITY_PROJECT_ID=your-project-id
SANITY_DATASET=production
```

These are configured in `nuxt.config.ts` under `runtimeConfig.public`.

### Dev Container

The project includes a dev container configuration (`.devcontainer/`) with:

- **Base Image:** Ubuntu 24.04
- **Node.js:** LTS version via nvm
- **Docker-in-Docker:** For containerized workflows
- **GitHub CLI:** Pre-installed for PR creation and GitHub operations
- **VS Code Extensions:** Markdown linting, error lens

### Development Server

```bash
npm run dev
```

The dev server runs on port 3000 and binds to `0.0.0.0` (`devServer` in `nuxt.config.ts`) so the dev container can forward it. After changing `nuxt.config.ts`, restart the dev server.

## Branch Protection and Pull Request Workflow

**This repository enforces branch protection on the `main` branch.**

### What This Means

- Direct pushes to `main` are blocked
- All changes must go through Pull Requests
- CI checks (linting, build) must pass before merging
- Code review may be required (depending on configuration)

### Workflow for Changes

1. **Create a feature branch:**

   ```bash
   git checkout -b feature/descriptive-name
   ```

2. **Make changes and commit:**

   ```bash
   git add .
   git commit -m "Description of changes"
   ```

3. **Push to the feature branch:**

   ```bash
   git push origin feature/descriptive-name
   ```

4. **Create a Pull Request:**

   ```bash
   gh pr create --title "Title" --body "Description"
   ```

5. **Wait for CI checks and review**

6. **Merge the PR** (via GitHub UI or CLI)

### For Repository Owners

If you need to make quick changes without PR workflow:

1. Temporarily disable branch protection in repository settings
2. Make and push changes
3. Re-enable branch protection

Or use the PR workflow even for your own changes (recommended).

## Project Structure

**This project uses Nuxt 4's new directory structure** with `app/` as the default srcDir.

```text
/workspaces/junviglund/
├── app/                       # Application source directory (srcDir)
│   ├── app.vue               # Root application component
│   ├── pages/                # File-based routing
│   │   ├── index.vue         # Home page (blog posts from Sanity)
│   │   └── mapView.vue       # Interactive map with GeoJSON layers
│   ├── components/           # Reusable Vue components
│   │   ├── BlogPost.vue      # Blog post card with image gallery
│   │   └── MainNavigation.vue # Top navigation bar
│   ├── composables/          # Composable functions
│   └── assets/               # Assets (CSS, images)
│       └── css/
│           └── main.css      # Global styles
├── server/                   # Server-side code (resolved from rootDir)
│   ├── api/
│   │   └── post.ts           # Fetches blog posts from Sanity
│   └── utils/
│       └── sanity.ts         # Shared Sanity client
├── content/                  # Static GeoJSON files (resolved from rootDir)
│   ├── buildings.json        # Building polygons
│   ├── cadastral.json        # Parcel boundaries (not generated yet, see below)
│   ├── planning.json         # Planning areas
│   └── planting.json         # Planting zones
├── shared/                   # Code usable by both app and server
│   └── types/                # Shared TypeScript types (auto-imported in app and server)
│       ├── sanity.ts         # Sanity CMS types
│       └── geojson.ts        # GeoJSON types
├── scripts/
│   └── fetch-cadastral.ts    # Regenerates content/cadastral.json
├── public/                   # Static assets (resolved from rootDir)
├── nuxt.config.ts            # Nuxt configuration
└── tsconfig.json             # TypeScript configuration
```

### Path Resolution

- `~` alias points to `app/` (the srcDir)
- `~/components` resolves to `app/components/`
- `~/pages` resolves to `app/pages/`
- `@/assets` resolves to `app/assets/`
- `#shared` resolves to `shared/`; types in `shared/types/` are auto-imported, so no import is needed
- For other files outside `app/` (like `content/`), use relative paths

## Common Tasks

### Development

```bash
# Install dependencies
npm install

# Start dev server (http://localhost:3000)
npm run dev

# Build for production
npm run build

# Generate static site
npm run generate

# Preview production build
npm run preview
```

### Linting

```bash
# Check for issues
npm run lint

# Auto-fix issues
npm run lint:fix

# Markdown linting
npm run mdlint
```

## Data Sources

### Sanity CMS

- **Purpose:** Blog posts with rich text and images
- **API Route:** `/api/post`
- **Client:** `@sanity/client` singleton in `server/utils/sanity.ts` (`getSanityClient()`)
- **Image Optimization:** `@nuxt/image` with the `sanity` provider (`<NuxtImg provider="sanity">`)

### Local GeoJSON Content

- **Location:** `/content/*.json` (root directory, not in `app/`)
- **Access:** Direct JSON imports using relative paths (e.g., `import data from '../../content/planting.json'`)
- **Format:** Standard GeoJSON FeatureCollections with custom properties
- **Note:** We use direct JSON imports (not `@nuxt/content` module) for simplicity and better compatibility with Nuxt 4

### Cadastral Parcels (Datafordeler)

- **Purpose:** Property boundaries for parcels `211255 / 16d` and `211255 / 17a`
- **Storage:** Static GeoJSON in `content/cadastral.json`, imported like the other content files. There is no runtime API call: the old DAWA `/jordstykker` endpoint was retired on 1 October 2026, and the parcels rarely change.
- **Regenerate:** `npm run fetch:cadastral` (script: `scripts/fetch-cadastral.ts`). It queries Datafordeler's Matriklen2 GraphQL endpoint and converts the WKT geometry from EPSG:25832 to GeoJSON in EPSG:4326.
- **Credential:** Needs `DATAFORDELER_API_KEY` in the environment or `.env`. Only the script uses it; the site does not need it, so it is not set in Cloudflare Pages.
- **To change parcels:** edit `PARCELS` in the script and rerun it.
- **Status:** `content/cadastral.json` has not been generated yet (no API key available). The import and layer in `mapView.vue` are commented out, so the map has no parcel boundaries until that's done. Tracked in [#1365](https://github.com/localgod/junviglund/issues/1365).

## Code Patterns and Conventions

### TypeScript

- **Strict typing:** Use explicit types, avoid `any`
- **Shared types:** Located in `shared/types/` (auto-imported; do not add relative imports for them)
- **Composition API:** All components use `<script setup lang="ts">`

### Vue Components

- **Naming:** PascalCase for components; pages are file-routed and routing is case-sensitive (`/mapView`)
- **Props:** Use `defineProps<Type>()` with TypeScript
- **Composables:** Use Nuxt auto-imports (`useFetch`, `useRuntimeConfig`, etc.)

### API Routes

- **Pattern:** Use `defineEventHandler` for all routes, imported explicitly from `nuxt/server` (not `h3`; Nitro helper auto-imports are off under Nuxt 5 defaults)
- **Error Handling:** Use `createError({ status, statusText })` for HTTP errors
- **Validation:** Always validate query parameters and inputs

### Data Fetching

```typescript
// Client-side: Use useFetch with error handling
const { data, error, pending } = await useFetch<Type>('/api/endpoint')

// Server-side: Use $fetch or Sanity client
const data = await $fetch('https://external-api.com/data')
```

### GeoJSON Structure

All GeoJSON files follow this pattern:

```json
{
  "type": "FeatureCollection",
  "features": [{
    "type": "Feature",
    "properties": {
      "name": "Feature name",
      "stroke": "#555555",
      "stroke-width": 2,
      "fill": "#555555",
      "fill-opacity": 0.5
    },
    "geometry": { ... }
  }]
}
```

## Important Notes for Agents

1. **NEVER commit or push changes unless explicitly asked to do so by the user.** This is critical - always wait for explicit permission before committing.

2. **This repository uses branch protection rules.** Direct pushes to the `main` branch are not allowed. All changes must go through Pull Requests. When the user asks to commit changes, remind them that they'll need to create a PR or temporarily disable branch protection.

3. **Type Safety:** Always use shared types from `shared/types/`. Do not duplicate type definitions.

4. **Error Handling:** All data fetching operations must include error handling and loading states.

5. **Accessibility:** Always provide descriptive `alt` text for images and proper ARIA labels.

6. **Environment Variables:** Never hardcode sensitive data. Use `runtimeConfig` for configuration.

## Common Issues and Solutions

### Issue: "queryContent is not defined" error (RESOLVED)

**Symptom:** Error when accessing pages that use `queryContent`.

**Cause:** Nuxt Content's `queryContent` auto-import not working with Nuxt 4 structure.

**Solution:** Changed to direct JSON imports instead of using Nuxt Content's query API.

The GeoJSON files are now imported directly in `mapView.vue` using relative paths:

```typescript
import plantingData from '../../content/planting.json'
import buildingsData from '../../content/buildings.json'
import planningData from '../../content/planning.json'
```

From `app/pages/mapView.vue`, we go up two directories (`../../`) to reach the root, then into `content/`.

This is simpler and more reliable for static JSON files.

### Issue: "Cannot find module" errors

**Solution:** Run `npm install` and `nuxt prepare` to regenerate type definitions.

### Issue: Sanity images not loading

**Solution:** Verify `SANITY_PROJECT_ID` and `SANITY_DATASET` environment variables are set.

### Issue: Map not rendering

**Solution:** Check that all GeoJSON files in `/content` are valid and properly formatted.

### Issue: TypeScript errors in components

**Solution:** Ensure shared types live in `shared/types/` and run `npx nuxt prepare` to regenerate auto-import declarations.

## Resources

- [Nuxt 4 Documentation](https://nuxt.com/docs/4.x)
- [Sanity Documentation](https://www.sanity.io/docs)
- [Leaflet Documentation](https://leafletjs.com/)
- [GeoJSON Specification](https://geojson.org/)
- [Cloudflare Pages](https://developers.cloudflare.com/pages/)

## Repository Information

- **Repository:** <https://github.com/localgod/junviglund>
- **Owner:** localgod

## Deployment

### Cloudflare Pages

- **Production:** Automatic deployment on merge to `main` branch
- **Preview:** Automatic deployment on pull requests
- **Build Command:** `npm run build` (server-rendered, deployed as a Pages Function via the `cloudflare_pages` Nitro preset)
- **Output Directory:** `dist`
- **Required Pages settings (dashboard):** the `nodejs_compat` compatibility flag must be enabled for both Production and Preview, because Nitro emits native `node:*` imports (`node:buffer`, `node:process`, …). Without it the deploy fails with `No such module "node:buffer"`.
- **Build Node version:** must match Nuxt's supported range (`^22.22.3 || ^24.15.0 || >=26`). A `NODE_VERSION` variable in the dashboard overrides `.nvmrc`.

### CI/CD Pipeline

GitHub Actions runs:

1. ESLint checks
2. Build verification
3. Deployment to Cloudflare Pages

All checks must pass before merging to `main`.

## Last Updated

2026-12-15
