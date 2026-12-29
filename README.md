# Homework Helpers

A small directory of browser-based practice tools for homework time.

- **Chinese Listening Match** reads a Mandarin word and asks the learner to match its characters, with an optional configurable timer.
- **Math Adventures** offers untimed, eight-question rounds in addition, subtraction, US money, telling time, or a balanced mix. “Starting out” covers numbers to 10, coins to 20¢, and whole hours; “Next step” covers numbers to 20, money to $1.00, and whole or half hours.
- **Workout of the Day** deals out the day’s exercises as cards, repeats them for each round, and ends with a desk routine plus food and recovery tips.

## Run locally

```bash
npm install
npm run dev
```

Open the local URL shown by Vite. The app uses hash-based routes, so it can be hosted on any static web host without special routing configuration.

## Update the weekly words

Edit `weeklyList.entries` in [`src/data/vocabulary.ts`](src/data/vocabulary.ts). Each word needs simplified and traditional forms:

```ts
{ simplified: "学校", traditional: "學校" }
```

If the characters are the same in both systems, repeat the same text in both fields. Keep at least ten unique entries so the game can always show ten different choices. Changes take effect after rebuilding or redeploying the app.

## Change the workout plan

Exercises, video links, levels and tips live in [`src/workout/plan.ts`](src/workout/plan.ts). The weekly schedule and the rules for lighter days are in [`src/workout/workoutLogic.ts`](src/workout/workoutLogic.ts).

Progress is stored in the browser. “Continue on another device” creates a link that carries recent progress in the part of the URL after `#`, which browsers don’t send to the web host. It is a one-time copy, not automatic syncing.

## Put the workout on an iPhone Home Screen

The workout is an installable web app (PWA) at `/workout/`. It needs to be hosted over HTTPS. In Safari, open `/workout/`, tap Share, then **Add to Home Screen**. After the first online launch it also works offline, apart from the YouTube videos.

iPhones store Home Screen app data separately from Safari. To bring existing progress over, use “Continue on another device” in Safari, copy the link, and paste it under “Paste a progress link” in the installed app.

The icon, name and offline support live in [`public/workout/`](public/workout). Offline support only runs in production builds, so test it with `npm run build && npx vite preview`.

## Commands

```bash
npm run dev        # start the local development server
npm test           # run the automated tests once
npm run typecheck  # check TypeScript
npm run build      # create a production build in dist/
```

Pronunciation uses the browser's Speech Synthesis API. Voice quality depends on the Chinese voices installed on the device.
