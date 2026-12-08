# Haru MCP (read-only prototype)
Separate Cloudflare Worker; existing app and deployment config unchanged.
## Setup (review before deploying)
1. Generate two independent random secrets locally: `openssl rand -hex 32` twice.
2. In Supabase SQL editor, run setup.sql after replacing placeholders with your Auth user UUID and DB token. Do not commit the edited SQL. The RPC uses a fixed owner and hashed token, returning only todos/routines. It does not use a service-role key.
3. From mcp/ deploy with Wrangler: `npx wrangler deploy`. Set secrets via `npx wrangler secret put HARU_MCP_TOKEN`, `HARU_DB_TOKEN`, `SUPABASE_URL`, `SUPABASE_ANON_KEY` (run each separately). Until configured the endpoint fails closed.
4. Endpoint: https://<worker-host>/mcp. Test POST initialize, tools/list and tools/call with Authorization: Bearer <HARU_MCP_TOKEN>, Content-Type: application/json and Accept: application/json, text/event-stream.
5. This prototype uses static bearer authentication, not OAuth discovery. ChatGPT custom MCP compatibility, plan availability, Origin handling and scheduled-task support must be verified; an OAuth layer may be needed before connecting. Do not disable authentication to work around this.
## Tests
Run `node --test mcp/test.mjs` from repository root. Live RPC, deployment and ChatGPT connection are not tested.
## Rollback
Delete the separate Worker and revoke/drop public.haru_mcp_daily_data(text), then drop haru_private.mcp_config. Existing app is unchanged.
