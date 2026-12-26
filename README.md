# Twiggy Genie

Order food by chatting, with your diet and allergies respected. Built for India AI Open, Round 2 (AI Engineer, Build).

**Live link:** https://twiggy-genie-sepia-rho.vercel.app

**Status:** step 2 of 8. You can sign up, log in and set your diet, allergies, address and budget. Ordering, the MCP server and the chat come next.

## Test logins

| Email | Password | Who they are |
| --- | --- | --- |
| `meera@twiggy.demo` | `twiggy-demo-123` | Veg, peanut allergy, Bengaluru, ₹500 budget |
| `farhan@twiggy.demo` | `twiggy-demo-123` | Non-veg, shellfish allergy, Mumbai, ₹800 budget |

## Run it on your computer

You need [Node.js](https://nodejs.org) 22.9 or newer and a Postgres database.

```sh
npm install
cp .env.example .env.local   # then put your database address in it
npm run db:setup             # creates the tables and loads the dataset
npm run dev
```

Then open http://localhost:3000.

## Where things are

| Path | What it does |
| --- | --- |
| `app/` | The pages. `app/actions.ts` handles every form |
| `components/` | Pieces shared by pages, such as the order slip |
| `lib/users.ts` | Creates users, checks logins, reads and saves profiles |
| `lib/password.ts`, `lib/tokens.ts`, `lib/session.ts` | Password hashing, login tokens and the login cookie |
| `lib/profile.ts`, `lib/places.ts` | The allowed diets, allergens, cities and areas |
| `db/schema.sql` | The database tables |
| `data/` | The dataset, unchanged |
| `tests/` | Tests that run against a real Postgres database |

## Checks

```sh
npm run lint
npm run typecheck
npm test        # uses a separate database, set by TEST_DATABASE_URL
```

GitHub runs all three on every pull request.
