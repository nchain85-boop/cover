# Cover 顶班

A staff rota for small teams. Staff swap shifts, pick up open ones and ask for time off on their phones. The manager sees every gap on a desktop, and both sides update each other live.

A working concept designed and built by Tidewright. Small Hours Coffee, its cafés, staff and pay are invented.

| Page | What it is |
|---|---|
| `index.html` | Start page with both apps running side by side |
| `manager.html` | Today, rota, requests and team |
| `staff.html` | The staff phone app. Switch person at the top right |

## How it works

- No build step. Plain HTML, CSS and JavaScript, so any static host will do.
- `js/rules.js` holds every scheduling rule, with no page code: cover by the half hour, training, rest (11 hours), contract hours, 48 hours a week, keyholders, holiday and who could cover. These are the invented cafés' house rules, not legal advice.
- `js/data.js` holds the cafés, the team and the rota generator. `js/store.js` saves changes and tells the other page about them.
- Data stays in the visitor's browser. A real version would need a server, sign-in and notifications.
- The demo's day starts at 09:40. Add `?now=2027-01-13T09:40` to hold the clock still.

## Tests

```
npm test                               # the rules
python3 -m http.server 8123            # then, in another window:
python3 tests/flows.py                 # every journey across both apps (needs Playwright)
```

The typeface is Archivo, under the SIL Open Font Licence (`fonts/OFL.txt`).
