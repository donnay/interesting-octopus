# Contributing to Genesis RPG & Caudex Machina

Thank you for considering contributing to the Genesis Role Playing Game project! Whether you are clarifying rules, fixing typos, adding lore, improving the Caudex Machina engine UI, or building new interactive tools, your contributions make the game better for all players and game masters.

---

## Table of Contents
1. [Code of Conduct](#code-of-conduct)
2. [Project Architecture](#project-architecture)
3. [Prerequisites & Development Setup](#prerequisites--development-setup)
4. [Ways to Contribute & Dossier Templates](#ways-to-contribute--dossier-templates)
5. [Git Workflow & Branching](#git-workflow--branching)
6. [Commit Conventions](#commit-conventions)
7. [Testing & Quality Verification](#testing--quality-verification)
8. [Submitting a Merge Request](#submitting-a-merge-request)
9. [Security & Secrets](#security--secrets)
10. [Licensing & Copyright](#licensing--copyright)

---

## Code of Conduct

We are committed to providing a welcoming, inclusive, and harassment-free environment for everyone. Please be respectful, constructive, and collaborative in all issues, merge requests, and discussions.

---

## Project Architecture

This repository contains two coordinated applications that deploy together:

```text
interesting-octopus/
├── src/                  # Genesis Portal & Rulebooks (Eleventy / Nunjucks)
│   ├── docs/             # Core rules, character generation, combat, lore
│   ├── blog/             # Fiction, short stories, announcements
│   └── _includes/        # Layouts, headers, footers, and templates
├── public/               # Static site build destination (gitignored assets)
├── engine/               # Caudex Machina Engine SPA (React 18 + Vite + Tailwind)
│   ├── src/              # Character generator, vault, teams, dice roller
│   └── public/           # Engine static assets (search index bundle, icons)
├── functions/            # Cloud Functions backend
├── scripts/              # Verification & maintenance utilities
│   └── verify-links.js   # Automated link, anchor, and asset integrity checker
├── .gitlab-ci.yml        # GitLab CI/CD test, deploy, and release pipeline
└── package.json          # Root scripts orchestrating portal and engine builds
```

---

## Prerequisites & Development Setup

### 1. Requirements
- **Node.js**: v20.x or later (LTS recommended)
- **npm**: v10.x or later
- **Git**: Installed and configured

### 2. Fork and Clone
Fork the repository on [GitLab](https://gitlab.com/theengine-public/interesting-octopus) and clone your fork locally:

```bash
git clone https://gitlab.com/<your-username>/interesting-octopus.git
cd interesting-octopus
```

Add the upstream remote:
```bash
git remote add upstream https://gitlab.com/theengine-public/interesting-octopus.git
```

### 3. Install Dependencies
Install root dependencies and engine dependencies:

```bash
npm install
cd engine && npm install && cd ..
```

### 4. Running the Development Servers

#### Main Rulebook Portal (Eleventy):
```bash
npm run serve
```
Open [http://localhost:8080](http://localhost:8080) in your browser. Changes in `src/` will hot-reload automatically.

#### Engine App (React / Vite):
```bash
cd engine
npm run dev
```
Open [http://localhost:5173](http://localhost:5173) in your browser.

---

## Ways to Contribute & Dossier Templates

> **Tip**: For substantial features, rule reworks, or architectural changes, please open an issue on GitLab first using one of our [Issue Templates](.gitlab/issue_templates/) to discuss your idea before investing significant time writing code or prose.

- **Rulebook & Lore**: Clarifying rules, fixing typos or broken table references in `src/`.
  - **Dossier Template**: When authoring a new planet, race, technology, or story dossier, refer to [`docs/dossier_template.md`](docs/dossier_template.md) which illustrates the standard frontmatter, layout choices, and table structure.
- **User Interface & Styling**: Polishing CSS/Tailwind styling across dark and light modes, improving mobile responsiveness, accessibility, and contrast.
- **Engine Features**: Improving character generation formulas, dice roll mechanics, team management, or export tools in `engine/src/`.
- **Bug Fixes**: Resolving reported issues or improving cross-browser compatibility.
- **Documentation & Verification**: Enhancing developer documentation or extending automated checks.

---

## Git Workflow & Branching

1. **Keep in sync**: Ensure your fork is up to date with `upstream/master`:
   ```bash
   git checkout master
   git pull upstream master
   ```
2. **Create a topic branch**: Name your branch descriptively:
   ```bash
   git checkout -b feat/character-export-pdf
   # or
   git checkout -b fix/combat-table-lighting
   # or
   git checkout -b docs/lore-typos
   ```
3. **Make focused, atomic changes**: Keep commits targeted to one feature or fix.

---

## Commit Conventions

We follow [Conventional Commits](https://www.conventionalcommits.org/):

- `feat:` A new feature for the user (e.g., `feat(engine): add export character to JSON`)
- `fix:` A bug fix (e.g., `fix(docs): correct hyperlink anchor for Table #1-3`)
- `docs:` Documentation or rulebook prose only changes (e.g., `docs(lore): expand Sedna rendezvous backstory`)
- `style:` Formatting, white-space, CSS layout adjustments with no logic changes
- `refactor:` Code restructuring that neither fixes a bug nor adds a feature
- `test:` Adding or updating tests or verification scripts
- `chore:` Maintenance, dependency bumps, or build configuration

---

## Testing & Quality Verification

Before submitting changes, ensure your code compiles cleanly and passes all integrity checks:

### 1. Build Verification
Build both the static portal and the engine application:
```bash
npm run build:all
```

### 2. Link & Asset Verification
Run the automated test suite to ensure all internal links, anchor IDs, and media references resolve:
```bash
npm test
```
> **Note**: Merge Requests that fail `npm test` will not pass CI. If you add or modify a header anchor or link, make sure `verify-links.js` reports `0 errors`.

---

## Submitting a Merge Request

1. Push your branch to your GitLab fork:
   ```bash
   git push origin feat/your-feature-name
   ```
2. In GitLab, open a **Merge Request (MR)** targeting `theengine-public/interesting-octopus` branch `master`.
3. Fill out the MR description:
   - **Summary of changes**: What does this change achieve?
   - **Screenshots / GIFs**: Strongly encouraged for any visual or layout modifications.
   - **Issue Reference**: Link any related issue (e.g., `Closes #14`).
   - **Confirmation**: Confirm that `npm run build:all` and `npm test` passed locally.
4. Maintainers will review your MR, run CI checks, and provide feedback or approve the merge.

---

## Security & Secrets

- **NEVER commit API keys or private credentials.**
- Personal Gemini API keys used in the engine are stored client-side in the user's browser `localStorage` and must never be hard-coded into repository files.
- Firebase service account keys, tokens, and environment secrets must remain outside version control.
- If you discover a security vulnerability, please report it privately via [https://genesisrpg.com/contact/](https://genesisrpg.com/contact/) rather than opening a public issue.

---

## Licensing & Copyright

By contributing to this repository:
- All community content, lore, and game rules contributions submitted via merge requests or issues are provided under the **Creative Commons Attribution-NonCommercial-ShareAlike 4.0 International License (CC BY-NC-SA 4.0)** and may be incorporated by Inkeptum Ultra Visio into official digital and print releases of Genesis.
- Software and code contributions in `engine/`, `functions/`, and `scripts/` are licensed under the **MIT License** (see [LICENSE-CODE.md](./LICENSE-CODE.md)).
- All foundational intellectual property, statutory copyright, and exclusive commercial compensation rights for all Genesis materials created prior to online publication — including the 1st Edition (1986), 2nd Edition (1990), and unpublished 3rd Edition manuscripts — are retained in full by Inkeptum Ultra Visio (Kevin D. Clarke & Noel W. Clarke) under the Canadian Copyright Act.
- Commercial reproduction or monetization in whole or in part without express written permission from Inkeptum Ultra Visio is strictly prohibited. For complete terms, see [LICENSE.md](./LICENSE.md) and [Copyright & Licensing](https://genesisrpg.com/regulum/about/copyright/index.html).
