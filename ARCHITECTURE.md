# Architecture

Twiggy Genie is one Next.js app on Vercel with a Postgres database on Neon. The website, the shop API, the MCP server and the chat agent all live in it, and they all call the same functions in `lib/`.

## Diagram

```mermaid
flowchart TB
  browser["Website<br/>chat, menus, order slip"]
  assistant["Any AI assistant<br/>Claude Code, Cursor"]

  subgraph app["Next.js app on Vercel (Singapore)"]
    api["Shop API<br/>app/api"]
    chat["Genie, the chat agent<br/>lib/genie.ts"]
    mcp["MCP server<br/>app/mcp"]
    tools["The tools<br/>lib/tools.ts"]
    shop["Search, cart, orders<br/>lib/search.ts, cart.ts, orders.ts"]
    rules["Safety rules<br/>lib/rules.ts"]
  end

  gemini["Google Gemini<br/>chat and speech models"]
  db[("Postgres on Neon")]

  browser -- "login cookie" --> api
  browser -- "login cookie" --> chat
  assistant -- "bearer token" --> mcp
  chat <-- "text and tool requests" --> gemini
  chat --> tools
  mcp --> tools
  tools --> shop
  api --> shop
  shop --> rules
  shop --> db
```

The AI is at the edge. It can ask for a tool, but it never touches the database, and every path to an order goes through the same rules.

## What happens when you order

1. You write "something spicy under ₹300". `lib/genie.ts` sends the conversation and the list of tools to Gemini.
2. Gemini asks for a tool, such as `search_restaurants`. Our code runs it as the logged-in user and sends the result back. This repeats until Gemini answers in words, ten rounds at most.
3. `preview_order` checks every dish again, saves what you were shown, and returns a **confirmation id** that lasts 10 minutes.
4. You say yes. If it is a plain yes, code places that exact order without asking the AI.
5. `place_order` checks the id, checks the dishes again, and compares the cart with the preview. If all is well, it saves the order, marks the id as used and empties the cart, in one transaction.

An outside assistant does steps 2 to 5 over MCP, with the same tools and the same checks.

## Why the confirmation id lives in code

A prompt can ask an AI to wait for a yes, but it can't make it wait. The database can. No order is saved without an id that:

- came from a preview of this user's own cart
- is less than 10 minutes old and hasn't been used
- matches the cart exactly: same dishes, quantities and prices

Above ₹2,000 the first yes places nothing. It returns a second id, and the order needs another yes.

In our own chat there is one more check. The id must come from a message before your latest one, so the AI can't preview an order and approve it in the same breath. During testing the model did try to approve a ₹3,410 order by itself, and this check refused it.

An outside assistant talks to the user where we can't see, so there we can't prove that a person said yes. We can only make sure that a preview came first and that nothing changed after it.

## When Genie asks and when it acts

If a message gives anything to go on, such as a dish, a taste or a price, Genie searches, fills the cart and shows a preview. If it gives nothing, such as "something nice", Genie asks one short question. Acting early is safe because a preview costs nothing and can be changed. Placing the order is the one step it never takes alone.

## Data model

```mermaid
erDiagram
  users ||--o{ tokens : "logs in with"
  users ||--o{ cart_items : "has in cart"
  users ||--o{ previews : "was shown"
  users ||--o{ orders : "placed"
  users ||--o| chats : "talks in"
  restaurants ||--o{ dishes : "serves"
  restaurants ||--o{ orders : "receives"
  dishes ||--o{ cart_items : "is added as"

  users {
    uuid id
    text email
    text password_hash
    text diet
    text[] allergens
    int budget
  }
  tokens {
    text token_hash
    text kind "web or mcp"
    timestamptz expires_at
  }
  previews {
    text id "the confirmation id"
    jsonb lines "what the user was shown"
    int total
    boolean is_second
    timestamptz expires_at
    timestamptz used_at
  }
  orders {
    text id
    jsonb lines "copied when placed"
    text address "copied when placed"
    int total
    timestamptz placed_at
    timestamptz cancelled_at
  }
  cart_items {
    uuid user_id
    text dish_id
    int quantity
  }
  chats {
    jsonb steps
  }
```

The full tables are in [`db/schema.sql`](db/schema.sql). Three choices matter most:

- **Orders copy the dishes, prices and address.** Changing your address later doesn't rewrite an old order.
- **An order has no status column.** The stage is worked out from the time it was placed, so nothing has to run in the background and it can't get stuck.
- **"Your usual" has no table.** It is counted from your past orders, so it can't disagree with them.

## Keeping users apart

- Passwords are hashed with scrypt and a random salt. Login tokens are random, and only their SHA-256 hash is stored.
- The website uses a cookie that page scripts can't read. Assistants use a bearer token. One kind isn't accepted in place of the other on the shop API or the MCP server.
- Every cart and order query includes the user's id. Asking for someone else's order gets the same answer as asking for one that doesn't exist.

## Guardrails

| Risk | What stops it |
| --- | --- |
| A dish with an allergen, or outside the diet | `findProblem` in `lib/rules.ts`, checked when it is added, previewed and ordered |
| The AI orders without a yes | The confirmation id, above |
| Instructions hidden in a restaurant's description | Descriptions are never returned by any tool, so no AI reads them |
| A closed restaurant, or one in another city | `checkDish` in `lib/cart.ts` |
| Going over budget | A warning in the cart that the AI is told to pass on. It is the user's money, so we don't refuse |
| Two requests at the same moment | The user's row is locked while an order is placed, so one id can't place two orders |

## Trade-offs

- **One app instead of three services.** One deploy, one set of rules, and code that is easy to follow. The cost is that the parts can't be scaled separately.
- **Genie calls the tools directly.** It uses the same tool list as the MCP server, but skips the network trip to it. That is faster, and both sides still share every check.
- **The MCP server keeps nothing between requests.** Any copy of the app can answer the next one, which suits Vercel. It means the server can't start a message to the assistant by itself.
- **Free Gemini models.** They cost nothing, but one allowed 500 requests a day when we measured it, and an order takes about six. If a model is busy we try two others. If all fail, menus, previews, a plain yes and MCP ordering still work.
- **Speech goes to Google.** It knows our dish names, which browsers get wrong. The cost is a wait of a few seconds and sending recordings to another company.
- **Live tracking checks every two seconds.** The page gets each update pushed to it, but behind that the server asks the database. That's fine for a demo and wasteful with thousands of open orders.
- **Travel time is a straight line at 20 km/h.** The dataset has no roads or speeds.

## Known limits

- `/api/eval/token` is open to anyone, because the judges' tests need it. It can only create new users, but nothing stops someone creating many.
- There is no limit on how often one user can write to Genie, so one person could use up the day's free AI requests.
- There is no password reset or email check.

With more time, limits per user would come first, then group orders from a shared link.
