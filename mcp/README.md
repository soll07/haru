# Haru MCP (todos: read + add/move/complete; no delete)
Separate Cloudflare Worker; existing app and deployment config unchanged.
## Setup (review before deploying)
1. Generate two independent random secrets locally: `openssl rand -hex 32` twice.
2. In Supabase SQL editor, run setup.sql after replacing placeholders with your Auth user UUID and DB token. Do not commit the edited SQL. The RPC uses a fixed owner and hashed token, returning only todos/routines. It does not use a service-role key.
3. From mcp/ deploy with Wrangler: `npx wrangler deploy`. Set secrets via `npx wrangler secret put HARU_MCP_TOKEN`, `HARU_DB_TOKEN`, `SUPABASE_URL`, `SUPABASE_ANON_KEY` (run each separately). Until configured the endpoint fails closed.
4. Endpoint: https://<worker-host>/mcp. Test POST initialize, tools/list and tools/call with Authorization: Bearer <HARU_MCP_TOKEN>, Content-Type: application/json and Accept: application/json, text/event-stream.
5. This prototype uses static bearer authentication, not OAuth discovery. ChatGPT custom MCP compatibility, plan availability, Origin handling and scheduled-task support must be verified; an OAuth layer may be needed before connecting. Do not disable authentication to work around this.
## Write tools (setup_write.sql)
Run setup.sql first, then setup_write.sql in the Supabase SQL editor (no placeholders). Tools: add_todo, update_todo (title/date/time/cat/done), reschedule_todos, move_overdue_todos, complete_todo; get_daily_plan accepts an optional date. Re-running the whole file is safe (create or replace). Each is one atomic UPDATE that touches only the todos array and bumps updated_at, so an open app detects the change and merges. There is no delete tool. Back up from the app (Settings > backup) before first use; the SQL has not been run against a local Postgres.

## OAuth (Supabase OAuth 2.1 server)
The Worker accepts either the static Bearer token (Claude Code) or a Supabase-issued ES256 access token. OAuth tokens are verified against the project JWKS (iss, aud=authenticated, exp, client_id present) and must belong to the owner: `sub` must equal the `HARU_OWNER_UID` secret. With `HARU_OWNER_UID` unset, OAuth tokens are always rejected. Discovery: `/.well-known/oauth-protected-resource` and the 401 `WWW-Authenticate: Bearer resource_metadata=...` header.
Setup: Supabase Auth > OAuth Server (enable, Authorization Path `/oauth/consent`, dynamic registration), asymmetric JWT signing key current, then `npx wrangler secret put HARU_OWNER_UID` and `npx wrangler deploy`. The consent page lives in the app (`src/consent.jsx`). Turn dynamic registration on only while connecting a new client, then off again. Also run `supabase/block_oauth_clients.sql` so OAuth tokens cannot reach tables or Storage directly.

## Widget API (`GET /widget`)
Read-only JSON for a home-screen widget (e.g. Scriptable): today's open todos (title/time only, max 5), counts for today/overdue/routines, and per-day open/done counts for a month (`?month=YYYY-MM`, default current KST month). It uses its own secret `HARU_WIDGET_TOKEN` (>= 32 chars, `Authorization: Bearer`), which is not accepted by `/mcp`, and the MCP token is not accepted here. No ids, diary, ledger or photos. Set with `npx wrangler secret put HARU_WIDGET_TOKEN`.

## Calendar feed (`GET /calendar.ics?key=...`)
Read-only iCalendar feed of todos (title/date/time/category; done items prefixed with a check mark), from 60 days back to 400 days ahead. Subscription apps cannot send headers, so the secret `HARU_CAL_TOKEN` (>= 32 chars) goes in the URL; rotate it with `wrangler secret put HARU_CAL_TOKEN` if the URL leaks. Not accepted by `/mcp` or `/widget`.

## Tests
Run `node --test mcp/test.mjs` from repository root (also runs in GitHub Actions). These tests do not call the live database. Reading through the deployed server (`get_daily_plan`) was checked by hand on 2026-12-29; the write tools and the ChatGPT connection were not re-checked then.
## Rollback
Delete the separate Worker and revoke/drop public.haru_mcp_daily_data(text), public.haru_mcp_add_todo, haru_mcp_reschedule, haru_mcp_move_overdue, haru_mcp_complete, then drop haru_private.mcp_config. Existing app is unchanged.
