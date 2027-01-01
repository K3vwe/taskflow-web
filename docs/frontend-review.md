# Frontend release checklist

Record the commit, browser version, test environment and findings in the pull request. Treat any measurements from a different build as reference only.

## Automated checks

- [ ] Run `npm ci` and install Playwright browsers if needed.
- [ ] Run `npm run verify:full` and `npm audit`.
- [ ] Run `node scripts/performance.mjs` and compare the output with the last baseline on the same machine.
- [ ] Check `git diff --check` and review the files in the pull request.
- [ ] Confirm the GitHub Actions job passed for the latest commit.

## Lighthouse

Run `sh scripts/preview.sh` after the production build. Keep it running while you audit the signed-out page. In Chrome DevTools, run Lighthouse in Navigation mode for Mobile and Desktop. Alternatively, with Chrome installed, run the following from a second terminal. The CLI is temporary and the reports stay outside the repository.

```bash
npx --yes lighthouse@13.9.1 http://127.0.0.1:3200/ --chrome-flags="--headless" --output=html --output-path=/tmp/taskflow-mobile.html
npx --yes lighthouse@13.9.1 http://127.0.0.1:3200/ --preset=desktop --chrome-flags="--headless" --output=html --output-path=/tmp/taskflow-desktop.html
open /tmp/taskflow-mobile.html /tmp/taskflow-desktop.html
```

Record performance, accessibility, best practices and SEO. Repeat unexpected measurements and check the diagnostics. A signed-out audit covers the public shell. It cannot tell you how the authenticated dashboard behaves with real data.

## Manual review

Use a test account with a development API for signed-in checks. If the backend is unavailable, mark those items pending and carry them into full-stack verification.

- [ ] Navigate using Tab, Shift+Tab, Enter and Escape. Confirm the focus indicator stays visible and dialogs return focus to their trigger.
- [ ] With VoiceOver, check the main landmark, control names, validation messages and task status announcements.
- [ ] Check narrow screens and 200% zoom for clipped text, overlapping controls and unintended horizontal scrolling.
- [ ] Check light, dark and system modes, reduced motion and contrast. Confirm status labels and priority indicators remain distinguishable across accents.
- [ ] Confirm search accepts N as text. Check the shortcut when enabled and disabled.
- [ ] Create, start, complete, reopen and delete a test task. Check a refresh, an unavailable API and sign-out.

## Merge

Target `main` from `refactor/frontend-optimization`. Review the changed files and CI result. Use a merge commit to preserve individual commits if repository rules permit. Confirm the resulting push to `main` passes CI before tagging a release. Check existing tags and choose a new version according to the repository's release policy.
