# FX Checker

Exchange rates, their history, and what your money would bring.

**Live:** https://fx-checker-amber.vercel.app

## What it does

- Convert between 56 currencies as you type, find one by its name in English or Arabic, and see what is left after a bank's fee
- The rate over a day, a month or five years, with a line you can walk along with the pointer or the arrow keys
- One amount in eight currencies at once, pinned pairs, and a log that says what the same money would bring today
- Rate alerts: the page says when a rate you wait for has been reached
- A conversion has an address, so it can be sent. S swaps, F pins, L logs, and / goes to the amount

## How it is built

- Angular 22 without zones: standalone components, signals, `resource`, signal forms
- Supabase for accounts and data. The key in `environment.ts` is the project's public one, made to be seen: Row Level Security is what protects the data.
- Angular CDK for dialogs and menus, Tailwind CSS 4, Transloco in English and Arabic, light and dark
- **One request holds every pair.** The service gives what a dollar buys of everything, and any other rate is one of those over another
- **Without a network,** the last rates this browser saw are used, and the page says from which day
- **A conversion is a record:** the database lets it be deleted, never changed
- **The design** is a Frontend Mentor challenge, followed closely; the fee, the alerts and the log's "today" are ours. Rates from [Frankfurter](https://frankfurter.dev/)

## Run it

```bash
pnpm install
pnpm dev
```

Put your Supabase project's URL and publishable key in `src/environments`. Run `supabase/migrations` on the project, add the `fx` schema under **Settings → Data API → Exposed schemas**, and turn on **Authentication → Sign In / Up → Allow anonymous sign-ins** for the demo.

`pnpm check` runs the formatting, lint, tests and the build.
