# Twiggy Genie

Order food by chatting, with your diet and allergies respected. Built for India AI Open, Round 2 (AI Engineer, Build).

**Live link:** https://twiggy-genie-sepia-rho.vercel.app

**Status:** step 1 of 8. The app skeleton is in place. Accounts, ordering, the MCP server and the chat come next.

## Run it on your computer

You need [Node.js](https://nodejs.org) 20.9 or newer.

```sh
npm install
npm run dev
```

Then open http://localhost:3000. To check the server, open http://localhost:3000/api/health.

## Where things are

| Path | What it does |
| --- | --- |
| `app/page.tsx` | The home page |
| `app/layout.tsx` | The frame around every page: title, fonts and language |
| `app/globals.css` | The colours and fonts |
| `app/api/health/route.ts` | A small address that says the server is running |

## Checks

```sh
npm run lint
npm run typecheck
npm run build
```
