# Page parity — Dashboard, History, Analytics

Copy and assets come from mobile's source files listed below. Layout is desktop: wide responsive grids and multi-column cards, never a phone-width column.

## Dashboard

**Mobile source:** `app/(tabs)/index.tsx`, `components/dashboard/{greeting,metrics-row,word-of-day-card}.tsx`, `components/ui/{empty-state,loading-block}.tsx`, `helpers/{format,streak-calc}.ts`. **PC source:** `pages/Dashboard.tsx`, `components/dashboard/*`.

| State / section | Strings used                                                                                                                                                                                                               |
| --------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Loading         | `Loading your dashboard…`                                                                                                                                                                                                  |
| Error           | `Dashboard unavailable`; `Could not load your dashboard. Try again.`; `Try again`                                                                                                                                          |
| Greeting        | `{getGreetingLabel()}, {firstName}.` with `Good Morning🌥️` / `Good Morning⛅` / `Good Morning🌤️` / `Good Afternoon☀️` / `Good Evening🌙`; mobile motivation strings; `n day streak`; weekday labels from `buildWeekWindow` |
| Metrics         | `Practices`, `Best Score`, `Accuracy`, `Speed`                                                                                                                                                                             |
| Action          | `Start Practising`                                                                                                                                                                                                         |
| Word empty      | `No word today`; online `The daily word could not load. The rest of your dashboard still works.`; offline `You're offline, so the word can't update. Everything else works.`                                               |
| Word card       | `Word of the Day`, `Previous word`, `Next word`, `No meaning yet.`, `No example yet.`                                                                                                                                      |

**Assets:** `chart.png` (error), `book.png` (word empty), `computer.png`, `tick.png`, `target.png`, `flash.png` (metrics), `mic.png` (word card). **Layout note:** greeting spans the width; metrics use `grid-cols-2 lg:grid-cols-4`; Select Subjects and Word of the Day sit in `lg:grid-cols-2`. `SelectSubjects` moved from `pages/Subjects.tsx` to `components/dashboard/select-subjects.tsx` and is still rendered only on Dashboard (the Subjects page is the full setup screen).

## History

**Mobile source:** `app/(tabs)/history.tsx`, `components/history/{history-empty,practice-history-item}.tsx`, `helpers/format.ts`. **PC source:** `pages/History.tsx`, `components/history/*`.

| State / section | Strings used                                                                                                                                                                                                                            |
| --------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Loading         | `Loading your history…`                                                                                                                                                                                                                 |
| Error           | `History unavailable`; `Could not load your history. Try again.`; `Retry`                                                                                                                                                               |
| Empty           | `Start here`, `No practice history yet`, `Finish a practice session to see your scores, accuracy and speed here.`, `Start Practising`                                                                                                   |
| List item       | `Practice session`, `Completed` / `Saved`, `Score`, `points`, `Subjects`, `{correct}/{total} · {percent}%`, `Strongest:`, `Answered`, `questions`, `Duration`, `total time`, `Speed`, `attempts per second`, `Accuracy`, `correct rate` |
| Detail          | `Coach notes`, `Your review`, `Read` / `Hide`                                                                                                                                                                                           |

**Assets:** `computer.png` (error + session), `calender.png` (empty), `book.png`, `pencil.png`, `clock.png`, `flash.png`, `target.png`, `tick.png`, `flag.png`, `crown.png`. **Layout note:** local SQLite only; practices are grouped with their performances by `practiceId` and rendered in `grid-cols-1 xl:grid-cols-2` cards with inline expandable review.

## Analytics

**Mobile source:** `app/(tabs)/analytics.tsx`, `components/analytics/*`, `helpers/{analytics,format,streak-calc}.ts`. **PC source:** `pages/Analytics.tsx`, `components/analytics/*`.

| State / section | Strings used |
| --- | --- |
| Loading | `Loading your stats…` |
| Error | `Analytics unavailable`; `Could not load your stats. Try again.`; `Retry` |
| Empty | `No stats yet`; `Finish one practice session to see your stats, speed and subject scores.` |
| Top metrics | `Practices` / `Sessions done`; `Best score` / `No data yet`; `Accuracy` / `{correct}/{attempts} correct`; `Attempts` / `{questions} questions`; `Top Subject` / `0%`; `Speed` / `attempts per second` |
| Streak tier | `Active`, tier name, `Current streak`, `Best streak`, `Total days`, `day` / `days` |
| Cards (in order) | `Accuracy` / `Your correct and incorrect answers`; `Questions practised` / `How much of the bank you have done`; `Subject scores` / `Your score in each subject`; `Practice Volume` / `Sessions and questions`; `Time` / `Score and time`; `Subject accuracy` / `Correct and wrong answers by subject`; `Recent sessions` / `Your latest practice sessions` |
| Card insight | `{correct}% of attempts`, `You answered {attempts} of {questions} questions.`, `Top:`, `Avg Score:`, `You practise {subject} the most`, `{sessions} sessions · {attempts} questions`, `Best: {score} points at {speed}.`, `Most accurate in {subject}`, `{correct} correct · {incorrect} incorrect`, `Your recent sessions will show here.` |
| Card empty | `No scores yet.`, `No practice yet.`, `No data yet.` |

**Assets:** `chart.png` (error + empty), `computer.png`, `tick.png`, `target.png`, `pencil.png`, `book.png`, `flash.png`, `crown.png`, `calender.png`, `clock.png`. **Layout note:** shadcn/Recharts charts kept; top metrics use `grid-cols-2 md:grid-cols-3 lg:grid-cols-6`, cards `grid-cols-1 md:grid-cols-2 xl:grid-cols-3`, with Recent sessions spanning the row.

## Account (Profile)

**Mobile source:** `app/(tabs)/account.tsx`, `components/account/account-form.tsx`, `components/ui/{empty-state,loading-block,section-heading,pill,button}.tsx`, `helpers/format.ts`. **PC source:** `pages/Profile.tsx`, `components/forms/account.tsx`.

| State / section    | Strings used                                                                                                                                                                                                                                                                                |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Loading            | `Loading your account…`                                                                                                                                                                                                                                                                     |
| Empty              | `Not signed in`; `We could not load your account right now.` or `Sign in to edit your profile.`; `Refresh`                                                                                                                                                                                  |
| Account Settings   | `Account Settings`, `Keep your details up to date.`; fields `Full name`, `Email`, `Birthday`, `Phone`, `Location`, `Gender` with `Male` / `Female`; placeholders `John Doe`, `YYYY-MM-DD`, `08123456789`, `Lagos, Nigeria`                                                                  |
| Validation         | `Enter your full name.`, `Use the format YYYY-MM-DD.`, `Enter a valid phone number.`, `Pick a gender.`, `Enter your location.`, `Pick 4 subjects.`                                                                                                                                          |
| Preferred subjects | `Preferred subjects`, `${n} of 4 selected. Use of English is always included.`                                                                                                                                                                                                              |
| Session            | `Session`, `See you soon! Deleting account instantly and permenantly clear all user data.`; `Sign out`, `Delete account`                                                                                                                                                                    |
| Save               | `Save changes` (shown only with unsaved edits)                                                                                                                                                                                                                                              |
| Feedback           | `Profile updated` / `Your details were saved.`; `Update failed` / message or `Try again.`; `Sign-out failed` / message or `Try again.`; `Delete account?` / `This permanently removes your account and data. This cannot be undone.`; `Error` / `Could not delete your account. Try again.` |

**Assets:** `user.png` (heading + empty), `book.png` (subjects), `trash.png` (session). **Layout note:** the three mobile cards become a wide two-column grid for Account Settings and Preferred subjects, a full-width Session card and a bottom save bar. No payment content.

## Leaderboard

**Mobile source:** `app/(tabs)/leaderboard.tsx`, `components/dashboard/leaderboard-card.tsx`, `hooks/use-leaderboard.ts`, `components/ui/offline-banner.tsx`. **PC source:** `pages/Leaderboard.tsx`, `components/leaderboard/leaderboard-table.tsx`, `components/custom/offline-banner.tsx`, `services/leaderboard.ts`.

| State / section | Strings used                                                                                                                                    |
| --------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| Loading         | `Loading the league…`                                                                                                                           |
| Offline empty   | `You're offline`; `The leaderboard needs internet. Your history, stats and offline practice still work.`; `Retry`                               |
| Error empty     | `Leaderboard unavailable`; `Could not load the leaderboard. Check your connection.`; `Try again`                                                |
| Banner          | `You're offline. Showing the last leaderboard.`                                                                                                 |
| Card            | `League of Champions`, `Top students in Jambite`; empty `No scores yet. Practise to get on the board!`; row fallback `No leaderboard data yet.` |
| Row             | `🥇` / `🥈` / `🥉` / rank number, fullname, `{correct}/{attempts} correct`, `score`                                                             |
| WhatsApp        | `WhatsAppFloat` retained                                                                                                                        |

**Assets:** `trophy.png` (heading), `wifi.png` (offline empty), `flag.png` (error empty); row avatars use the existing `AvatarBadge`. **Layout note:** mobile's single stacked list becomes a `grid-cols-1 md:grid-cols-2 xl:grid-cols-3` row grid. Data fields are mobile's (`rank`, `userId`, `fullname`, `totalScore`, `duration`, `totalCorrect`, `totalAttempts`); PC-only `plays` / `attempts` removed. The service now throws on failure so the retry state is reachable, and reconnect with an empty board refetches as mobile does.

## Coverage check — remaining counterpart work (not changed)

These PC pages/components have mobile counterparts and are outside parts 1–2, the auth screens and the practice screens:

- `pages/Activation.tsx` ↔ `app/activate.tsx`.
- `components/jambite/activation-guide-modal.tsx` ↔ `components/activation/activation-guide-modal.tsx`.
- `components/jambite/annual-edition-update-modal.tsx` ↔ `components/activation/annual-edition-update-modal.tsx`.
- `components/custom/privacy-consent.tsx` ↔ `components/privacy/privacy.tsx`.
- `components/custom/not-found.tsx` ↔ `app/+not-found.tsx`.
- `components/custom/whatsapp-float.tsx` ↔ `components/whatsapp/whatsapp-float.tsx`.

PC-only counterparts with no mobile equivalent were left alone: `components/jambite/product-id-box.tsx`, `components/jambite/update-available-modal.tsx`, `components/custom/status.tsx`, `components/custom/loading*.tsx`.

## Logic matched to mobile (part 1)

- `helpers/format.ts`: `formatSpeed`, `formatDuration`, `formatDateTime`, `getGreetingLabel`, `getDisplaySubject` (`crk` → `Chris. Rel. Know`).
- `helpers/streak-calc.ts`: local-calendar day differences, uppercase tier names, mobile's motivation strings.
- `helpers/analytics/performance.ts`: subject score derived from aggregated totals, attempts floor at correct answers, sort by score → sessions → correct.
- `helpers/analytics/normalize.ts`: `Boolean(completed)` and `feedback` null when empty.