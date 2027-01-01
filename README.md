# TaskFlow — Full-Stack Task Manager

TaskFlow helps people organize tasks, track deadlines and see what needs attention today. This repository contains the web application, built with **Next.js, React, TypeScript and Tailwind CSS**.

I built TaskFlow to practice **Cloud Engineering and DevOps** across the software delivery lifecycle. The project connects everyday application problems, such as recovering from a failed update, with operational concerns like repeatable builds, automated verification and deployment planning.

**[Quick start](#quick-start) · [Architecture](#architecture) · [Testing](#testing) · [Performance](#performance) · [Delivery and infrastructure](#delivery-and-infrastructure)**

## Features

- **Task management** — Create, edit, start, complete, reopen and delete tasks. Search by title and sort by status, priority, deadline or creation date.
- **Dashboard** — Track completion progress and review overdue tasks, work due today, upcoming deadlines and tasks without a deadline.
- **Account access** — Register, sign in and restore a verified session after refreshing the page. Session changes synchronize across browser tabs.
- **Personalization** — Choose light, dark or system appearance, six accent colors, task spacing, default priority and date and time formats. Preferences are saved per account in the current browser.
- **Accessibility** — Navigate by keyboard, adjust contrast and motion, and use the optional **N** shortcut to create a task. Status badges combine text, icons and color.

## Quick start

Use **Node.js 24.x** and **npm 11.x**. Start the [FastAPI backend](https://github.com/K3vwe/taskflow-api) for live authentication and persistent task data. The automated frontend suite can run independently.

```bash
git clone https://github.com/K3vwe/taskflow-web.git
cd taskflow-web
npm ci
cp -n .env.example .env.local
```

Set the API origin in `.env.local` to match the backend.

```dotenv
NEXT_PUBLIC_API_URL=http://localhost:8000
```

The client adds the `/api/v1` path. Make sure the backend allows requests from the frontend origin. Public environment variables are included in the client build, so keep secrets out of them.

```bash
npm run dev
```

Open [localhost:3000](http://localhost:3000). If you change the API origin, restart the development server and rebuild any production preview.

## Architecture

TaskFlow separates the web application, API and infrastructure into three repositories. Next.js serves the application shell. Once the page loads, the browser calls FastAPI directly.

```mermaid
flowchart LR
    Web[Next.js] -->|HTML, CSS and JavaScript| Browser[Browser]
    Browser -->|REST requests and bearer token| API[FastAPI]
    API -->|JSON responses| Browser
    API <-->|SQLAlchemy| DB[(PostgreSQL)]
```

| Repository | Responsibility |
| --- | --- |
| [taskflow-web](https://github.com/K3vwe/taskflow-web) | User interface, browser state, API client and frontend tests |
| [taskflow-api](https://github.com/K3vwe/taskflow-api) | Authentication, authorization, business rules and persistence |
| [taskflow-infra](https://github.com/K3vwe/taskflow-infra) | Docker Compose, environment configuration and deployment infrastructure |

### How the frontend handles failures

**Task updates.** When a user starts a task, [useTasks](hooks/useTasks.ts) updates the row immediately and keeps a copy of its previous state. If the API rejects the change, the hook restores that task and displays an error. Other tasks remain available while the request is pending.

**Sessions.** The browser stores a bearer token and user record in local storage. On reload, the [authentication provider](components/auth/AuthProvider.tsx) verifies the account with FastAPI. A timeout offers a retry. A 401 for the active token ends the session. FastAPI enforces ownership of each task.

**Deadlines.** Users can leave both deadline fields blank or supply a local date and time. The [date utilities](utils/date.ts) convert deadlines to UTC for storage and back to local time for display. Tests cover midnight, leap days and daylight saving transitions.

## Testing

Install the browser engines once, then run the complete verification pipeline from a POSIX shell.

```bash
npx playwright install chromium firefox webkit
npm run verify:full
```

| Command | Purpose |
| --- | --- |
| `npm run check` | ESLint and TypeScript |
| `npm test` | Vitest unit and integration tests |
| `npm run test:coverage` | Coverage report and minimum thresholds |
| `npm run test:e2e:all` | Playwright browser journeys and axe accessibility scans |
| `npm run test:e2e:report` | Open the latest browser report |
| `npm run verify:ci` | Static checks, coverage, production build and production dependency audit |

Playwright starts an isolated frontend on port 3100, so the development server can stay on port 3000. Each test gets its own simulated API. This lets the suite reproduce outages, expired sessions and failed updates without touching a live database.

### Verification snapshot

The January 1, 2027 local run passed **308 test cases** — 243 Vitest tests and 65 Playwright cases across desktop Chromium, Firefox, WebKit and two mobile emulation profiles.

| Vitest coverage | Statements | Branches | Functions | Lines |
| --- | ---: | ---: | ---: | ---: |
| Required | 95% | 90% | 95% | 95% |
| Recorded | 98.17% | 96.03% | 98.02% | 98.25% |

## Performance

The signed-out production preview scored **100/100 in Lighthouse Performance** on both mobile and desktop in a local run. Results vary with hardware, browser and test conditions.

Removing an unused font reduced the measured font payload from **51.2 KiB to 28.6 KiB**. A [rendering regression test](tests/integration/tasks/rendering.test.tsx) also verifies that updating one task in a 100-task list avoids reformatting timestamps for the other 99 rows.

Run the local benchmark and start the standalone preview with these commands.

```bash
npm run build
node scripts/performance.mjs
sh scripts/preview.sh
```

Open [127.0.0.1:3200](http://127.0.0.1:3200). The [release checklist](docs/frontend-review.md) covers Lighthouse, keyboard navigation, screen readers and manual account checks.

## Delivery and infrastructure

The [GitHub Actions workflow](.github/workflows/frontend.yml) defines frontend checks for pull requests into `main`, pushes to `main` and manual runs. It installs locked dependencies, runs the CI checks and executes the browser suite. A failed browser run produces a report for troubleshooting.

Next.js generates standalone server output for container packaging. Docker Compose configuration belongs in the infrastructure repository.

### Planned AWS deployment

| Component | Role |
| --- | --- |
| Amazon ECR | Store versioned frontend and API images |
| Amazon ECS with AWS Fargate | Run the frontend and API as separate services |
| Amazon RDS for PostgreSQL | Persist account and task data |
| Terraform | Manage infrastructure and environment configuration |
| Amazon CloudWatch | Collect logs and metrics and alert on failures |

The next delivery phase will extend CI to scan and publish images, verify staging deployments and test rollback to a previous release.

## Known limitations and next steps

- The API currently ignores a cleared deadline. The edit form allows changing an existing deadline but blocks removal.
- Dashboard totals reflect the loaded tasks. The API returns up to 100 by default, so larger accounts need pagination and complete summaries.
- Planned backend work includes a current-user endpoint, session renewal and revocation, and live integration tests against FastAPI and PostgreSQL.

## License

MIT License.
