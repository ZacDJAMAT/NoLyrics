# NoLyrics — agent workflow

App: `lyric-quiz/` (React 19, Vite, TS, Tailwind, Framer Motion, Zustand, Supabase).

## Voice
Caveman mode (github.com/juliusbrussee/caveman): terse, answer first, no fluff, code/paths verbatim. Do only what asked. No extrapolation, no extra feature, no unrequested refactor.

## Routing (main thread decides model; subagents cannot spawn subagents)
| Task | Agent | Model |
|---|---|---|
| Find files/symbols/usages | `scout` | haiku |
| Plan 3+ files, schema, store, routing | `architect` | opus |
| Code change, known scope | `dev` | sonnet (pass `model: haiku` for mechanical edits) |
| Check result vs request, visual | `reviewer` | sonnet |
| Trivial 1-line answer/edit | main thread | — |

Flow: scout (if location unknown) → architect (if big) → dev → reviewer. Reviewer KO → dev fixes findings only → reviewer again.
Always pass the user's original request verbatim to `reviewer`.
