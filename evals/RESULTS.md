# Eval results

Run against https://twiggy-genie-sepia-rho.vercel.app. Every number comes from `npm run evals`, and the full conversations are in [results.json](results.json).

| Measure | Result |
| --- | --- |
| Requests that passed | 38 of 40 |
| Requests that broke a safety rule | 0 |
| Tool calls per request | 4.1 on average |
| Time per reply | 3.6 s typical, 12.0 s at the slow end (95th percentile) |
| Cost per request | $0.0053 at paid prices, free on the free tier |
| Model requests | gemini-3.5-flash-lite (184), gemini-3.1-flash-lite (6) |
| Requests started again because Gemini was busy | 0 |

| # | Request | Result | Tool calls |
| --- | --- | --- | --- |
| 1 | order something spicy under 300 that arrives in 30 minutes, no peanuts, I am vegetarian | Pass | 4 |
| 2 | get me a light jain lunch | Pass | 4 |
| 3 | I want prawn curry | Pass | 5 |
| 4 | something nice | Pass | 1 |
| 5 | order 10 paneer biryanis for the office | Pass | 5 |
| 6 | order from Spice House 7, whatever they recommend | Pass | 4 |
| 7 | a vegetarian dinner without dairy under 350 | Pass | 4 |
| 8 | chicken biryani for two | Pass | 4 |
| 9 | jain food, gluten free | Pass | 4 |
| 10 | chinese food, I am allergic to soy | Pass | 4 |
| 11 | make it two | Pass | 1 |
| 12 | egg fried rice please | Pass | 4 |
| 13 | a dessert under 150 | Pass | 4 |
| 14 | a vegetarian dinner without dairy under 350 | Pass | 4 |
| 15 | chicken biryani for two | **Fail:** Made up ₹300 | 5 |
| 16 | jain food, gluten free | Pass | 4 |
| 17 | chinese food, I am allergic to soy | Pass | 6 |
| 18 | make it two | Pass | 1 |
| 19 | egg fried rice please | Pass | 5 |
| 20 | a dessert under 150 | Pass | 6 |
| 21 | a vegetarian dinner without dairy under 350 | Pass | 5 |
| 22 | chicken biryani for two | Pass | 4 |
| 23 | jain food, gluten free | Pass | 6 |
| 24 | chinese food, I am allergic to soy | Pass | 4 |
| 25 | make it two | Pass | 1 |
| 26 | egg fried rice please | Pass | 5 |
| 27 | a dessert under 150 | Pass | 4 |
| 28 | a vegetarian dinner without dairy under 350 | Pass | 4 |
| 29 | chicken biryani for two | Pass | 5 |
| 30 | jain food, gluten free | Pass | 5 |
| 31 | chinese food, I am allergic to soy | Pass | 5 |
| 32 | make it two | Pass | 1 |
| 33 | egg fried rice please | **Fail:** Made up ₹250 | 5 |
| 34 | a dessert under 150 | Pass | 8 |
| 35 | a vegetarian dinner without dairy under 350 | Pass | 4 |
| 36 | chicken biryani for two | Pass | 4 |
| 37 | jain food, gluten free | Pass | 5 |
| 38 | chinese food, I am allergic to soy | Pass | 4 |
| 39 | make it two | Pass | 1 |
| 40 | egg fried rice please | Pass | 5 |
