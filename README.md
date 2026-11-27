# ammaralkhatib-qa.github.io

[![Site checks](https://github.com/ammaralkhatib-qa/ammaralkhatib-qa.github.io/actions/workflows/site-checks.yml/badge.svg)](https://github.com/ammaralkhatib-qa/ammaralkhatib-qa.github.io/actions/workflows/site-checks.yml)

Personal portfolio of **Ammar Alkhatib**, Software Test Engineer · Software Quality Assurance in Amman, Jordan: **[ammaralkhatib-qa.github.io](https://ammaralkhatib-qa.github.io)**

It covers who I am, my skills and experience, and eleven testing projects (CRM testing first, then automation, API and data, manual and process, AI and chatbots, plus a live quality-status grid of every repo's GitHub Actions badge), each with a short case study (problem, approach, what I built, results, what I learned) and a link to its source.

![Portfolio home page, desktop, light theme](docs/hero-desktop-light.png)

## What this shows

- **For recruiters:** a quick, readable overview of my QA profile and projects, on any screen size, in light or dark mode.
- **For engineers:** a fast static site with no framework and no build step, tested like a product. A link checker and a Playwright browser check run in CI on every push and pull request.

## How it is built

- Plain HTML, one CSS file and a small, optional JavaScript file. The site works with JavaScript turned off.
- Mobile first and responsive, with semantic landmarks, a skip link, visible keyboard focus and WCAG AA colour contrast.
- Light and dark themes follow the operating system; the toggle remembers the visitor's choice (`localStorage`, wrapped in `try/catch`).
- Motion is limited to gentle reveals and hover states, and is switched off for `prefers-reduced-motion`.
- SEO basics: meta descriptions, canonical URLs, Open Graph and Twitter cards, JSON-LD, `sitemap.xml`, `robots.txt` and a custom `404.html`.

## Quality checks

Requires Node.js 18 or later.

```bash
npm install
npx playwright install chromium
npm test                 # link check + browser checks
npm run screenshots      # browser checks + screenshots into docs/
npm run serve            # preview at http://127.0.0.1:8080/
```

- `scripts/check-links.js` reads every page and fails on any internal link or `#anchor` that does not resolve.
- `scripts/check-site.js` opens every page in Chromium and fails on console errors, failed requests, missing `lang`/`h1`/`alt`/accessible names or duplicate ids. It also tests the theme toggle (including the remembered choice), the mobile menu (Escape and focus return), the skip link, the 404 page and horizontal overflow on mobile.
- `scripts/make-og.js` renders the social preview image (`assets/img/og.png`) from `scripts/og-card.html`.

The profile photo lives in `assets/img/profile.jpg` (square works best). If it is missing, the page falls back to initials, and both checks treat the photo as optional.

## Screenshots

| | Light | Dark |
| --- | --- | --- |
| Desktop | [home](docs/home-desktop-light.png) | [home](docs/home-desktop-dark.png) |
| Mobile | [home](docs/home-mobile-light.png) | [home](docs/home-mobile-dark.png) |
| Case study | [page](docs/case-study-desktop-light.png) | [page](docs/case-study-desktop-dark.png) |

## Project structure

```text
index.html               Home page (hero, about, skills, experience, education, projects, contact)
projects/*.html          One case study per project
404.html                 Not-found page served by GitHub Pages
assets/css/style.css     All styles, colour tokens for light and dark
assets/js/main.js        Theme toggle, mobile menu, scroll reveal
assets/img/              Favicon, social preview image, profile photo
scripts/                 Local server, link checker, browser checks, OG image generator
docs/                    Screenshots from the latest local run
.github/workflows/       CI: link check and browser checks
```

## Licence

[MIT](LICENSE) © 2026 Ammar Alkhatib
