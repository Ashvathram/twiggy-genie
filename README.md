# Twiggy Genie

Order food by chatting, with your diet and allergies respected. Built for India AI Open, Round 2 (AI Engineer, Build).

**Live link:** https://twiggy-genie-sepia-rho.vercel.app

**Status:** step 5 of 8. You can order by chatting with Genie, or from any AI assistant that supports MCP. Evals and the architecture notes come next.

## Test logins

| Email | Password | Who they are |
| --- | --- | --- |
| `meera@twiggy.demo` | `twiggy-demo-123` | Veg, peanut allergy, Bengaluru, ₹500 budget |
| `farhan@twiggy.demo` | `twiggy-demo-123` | Non-veg, shellfish allergy, Mumbai, ₹800 budget |

## Run it on your computer

You need [Node.js](https://nodejs.org) 22.9 or newer and a Postgres database.

```sh
npm install
cp .env.example .env.local   # then fill in the two values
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
| `lib/rules.ts` | The diet and allergy rules, and the ₹2,000 limit |
| `lib/genie.ts` | The agent: asks the model, runs the tools it picks, and repeats until it has an answer |
| `lib/gemini.ts` | Talks to Gemini, with backup models for when one is busy |
| `components/chat/` | The chat, the notes on each tool Genie used, and the order slip |
| `lib/tools.ts` | The tools an AI assistant can use, with their input and output schemas |
| `lib/mcp.ts`, `app/mcp/` | The MCP server |
| `lib/search.ts` | Restaurant search and menus |
| `lib/cart.ts` | The cart. Refuses anything the user can't have |
| `lib/orders.ts` | Previews, confirmation ids, orders and cancelling |
| `lib/delivery.ts` | Delivery times and the order status simulator |
| `db/schema.sql` | The database tables |
| `data/` | The dataset, unchanged |
| `tests/` | Tests that run against a real Postgres database |

## Order from an AI assistant (MCP)

The server is at `https://twiggy-genie-sepia-rho.vercel.app/mcp` (Streamable HTTP). Log in, open **Connect**, and create a token. The page then shows what to paste into Claude Code or Cursor.

Tools: `search_restaurants`, `get_menu`, `add_to_cart`, `update_cart_item`, `view_cart`, `preview_order`, `place_order`, `track_order`, `cancel_order`.

### Getting a test token

No login needed. Each call makes a new user, so tests never share a cart.

```sh
curl -X POST https://twiggy-genie-sepia-rho.vercel.app/api/eval/token \
  -H "Content-Type: application/json" \
  -d '{"diet": "veg", "allergens": ["peanut"], "city": "Bengaluru", "budget": 500}'
```

It returns `{"token": "..."}`. Send it to `/mcp` as `Authorization: Bearer <token>`. An allergen or city we don't know gets an error, because ignoring an allergy would be unsafe.

## The API

Every address needs a login and works only on that user's own cart and orders.

| Request | What it does |
| --- | --- |
| `GET /api/restaurants` | Search. Filters: `query`, `cuisine`, `veg_only`, `max_price`, `min_rating`, `max_eta_minutes`, `min_spice`, `max_spice`, `avoid_allergens`, `include_closed`, `limit` |
| `GET /api/restaurants/R001/menu` | The full menu, with a reason beside each dish you can't have |
| `GET`, `POST`, `PATCH /api/cart` | View the cart, add a dish, change its quantity |
| `POST /api/orders/preview` | Shows the order and gives a confirmation id that lasts 10 minutes |
| `POST /api/orders` | Places the order. Needs the confirmation id |
| `GET /api/orders`, `GET /api/orders/{id}` | Your orders, and where one has got to |
| `POST /api/orders/{id}/cancel` | Cancels, until the order is out for delivery |

Two choices to know about:

- **Delivery time** is the slowest dish's cooking time plus the straight-line distance at 20 km/h. The dataset gives no speed, so that one is our assumption.
- **The simulator** delivers an order in 3 minutes, so you can watch every stage. The stage is worked out from the time the order was placed, with nothing running in the background.

## Checks

```sh
npm run lint
npm run typecheck
npm test        # uses a separate database, set by TEST_DATABASE_URL
```

GitHub runs all three on every pull request.
