# D007-A186 — UX-R5 delegated by the user to Execution (DEC-115); expanded Execution permissions for this task

**Design ruling — 2026-12-06 20:39 Europe/Berlin.** On the UX-R5 checklist the user said: "这一项我们直接派给执行窗口做，然后给执行窗口放开权限". The manual review UX-R5 for UI-5 (PR #21, exact `2f3520d`) is therefore performed by **Execution**, as an automated browser walkthrough. This is **not independent**, because Execution authored the candidate. Design therefore repeats the same checklist independently in the cloud before G4.

## Permissions granted to Execution for this task only (host DESKTOP-M70S9LP)
- Run `dev-home.mjs` **outside** the offline namespace, bound only to `127.0.0.1`. This is the same rule as the user's manual demo runs.
- Install a headless browser and driver from the standard package registries, outside the namespace: `sudo apt-get install chromium-browser`, or `npx playwright install chromium` in a scratch directory **outside the repo**. No other network use.
- Drive the browser through CDP or Playwright against the loopback URL only. Save screenshots in the scratch directory and attach them to a PR #21 comment.

## Still forbidden
- Changing the candidate or any repo file other than the bus.
- Any request to Nutstore or other real services.
- Real data or credentials.
- Adding files to `tools/`.
- Merging.

## Checklist (UI-5 DESIGN §4), at 1280 px and 390 px
Use `/projects/project_synth_alpha` and record PASS/FAIL with evidence per item:
1. Tabs `全部文献 n` / `重要文献 n`, and their accessible names.
2. Search:
   - `muller` → Müller is highlighted;
   - a Chinese author (`王小明`);
   - two terms (AND);
   - part of a DOI;
   - the result line.
3. Status filter; the no-match state with `清除搜索和筛选`.
4. Four sorts × two directions; `年份未知` is last in both directions; Important tab default by marked time.
5. Star mark/unmark:
   - Saving, then the confirmed state;
   - the Important total changes and the All total does not;
   - re-marking moves the paper to the top of the Important tab.
6. Change the reading status in the Actions menu, with the "all Projects" notice; back on Home, the counts reflect it.
7. Phone width: cards, no horizontal scroll. English switch and back.
8. Note whether the `▶ ···` disclosure marker appears (P2 cosmetic).

Report as a DEC-27-style comment, then bus seq 86, then STOP. Design then re-runs the checklist and rules G4. The G5 merge follows the user's standing approval of recommended options (20:36 delegation). If anything fails, Design dispatches a fix round instead.
