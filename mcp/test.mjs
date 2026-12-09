import {test} from 'node:test';
import assert from 'node:assert/strict';
import {summarize} from './src/index.js';
test('Korea date, overdue and routine completion',()=>{
 const out=summarize({todos:[{id:'1',date:'2026-12-09',done:true},{id:'2',date:'2026-12-08',done:false},{id:'3',date:'2026-12-08',done:true},{id:'4',date:'2026-12-10'}],routines:[{id:'r',days:[3],log:{'2026-12-09':true}}],diary:{private:true}},new Date('2026-12-08T16:00:00Z'));
 assert.equal(out.date,'2026-12-09');assert.deepEqual(out.today.map(t=>t.id),['1']);assert.deepEqual(out.overdue.map(t=>t.id),['2']);assert.equal(out.routines[0].done,true);assert.equal('diary' in out,false);
});

// --- Worker 요청 처리 (인증·프로토콜·비밀 노출) ---
import worker from './src/index.js';
const TOKEN = 'a'.repeat(40);
const env = { HARU_MCP_TOKEN: TOKEN, HARU_DB_TOKEN: 'db-secret', SUPABASE_URL: 'https://x.supabase.co', SUPABASE_ANON_KEY: 'anon' };
const call = (body, { token = TOKEN, method = 'POST', headers = {}, path = '/mcp', e = env } = {}) =>
  worker.fetch(new Request('https://h.example' + path, { method, headers: { ...(token ? { Authorization: 'Bearer ' + token } : {}), ...headers }, body: method === 'POST' ? JSON.stringify(body) : undefined }), e);
const rpc = (method, params, id = 1) => ({ jsonrpc: '2.0', id, method, params });

test('인증 없음/틀린 토큰/짧은 서버 토큰은 401', async () => {
  assert.equal((await call(rpc('ping'), { token: null })).status, 401);
  assert.equal((await call(rpc('ping'), { token: 'b'.repeat(40) })).status, 401);
  assert.equal((await call(rpc('ping'), { e: { ...env, HARU_MCP_TOKEN: 'short' }, token: 'short' })).status, 401);
});
test('Origin 헤더가 있으면 403, 다른 경로는 404, GET은 405', async () => {
  assert.equal((await call(rpc('ping'), { headers: { Origin: 'https://evil.example' } })).status, 403);
  assert.equal((await call(rpc('ping'), { path: '/other' })).status, 404);
  assert.equal((await call(null, { method: 'GET' })).status, 405);
});
test('initialize·tools/list·알 수 없는 메서드', async () => {
  const init = await (await call(rpc('initialize', {}))).json();
  assert.equal(init.result.serverInfo.name, 'haru-mcp');
  const list = await (await call(rpc('tools/list'))).json();
  assert.deepEqual(list.result.tools.map((t) => t.name), ['get_daily_plan']);
  assert.equal(list.result.tools[0].annotations.readOnlyHint, true);
  assert.equal((await (await call(rpc('tools/delete'))).json()).error.code, -32601);
});
test('tools/call: 인자나 다른 도구명은 거부, 알림(id 없음)은 202', async () => {
  assert.equal((await (await call(rpc('tools/call', { name: 'get_daily_plan', arguments: { x: 1 } }))).json()).error.code, -32602);
  assert.equal((await (await call(rpc('tools/call', { name: 'write_todo' }))).json()).error.code, -32602);
  assert.equal((await call({ jsonrpc: '2.0', method: 'notifications/initialized' })).status, 202);
});
test('tools/call 성공: 일기·가계부·토큰이 응답에 없고 DB 토큰만 RPC로 전달', async () => {
  const real = globalThis.fetch; let sent;
  globalThis.fetch = async (url, init) => { sent = { url, init }; return Response.json({ todos: [{ id: '1', title: '약', date: '2026-01-01', done: false }], routines: [], diary: { x: '비밀일기' }, ledger: [1] }); };
  try {
    const out = await (await call(rpc('tools/call', { name: 'get_daily_plan', arguments: {} }))).json();
    const text = out.result.content[0].text;
    assert.ok(text.includes('"overdue"') && !text.includes('비밀일기') && !text.includes('db-secret') && !text.includes(TOKEN));
    assert.equal(sent.url, 'https://x.supabase.co/rest/v1/rpc/haru_mcp_daily_data');
    assert.equal(JSON.parse(sent.init.body).p_token, 'db-secret');
  } finally { globalThis.fetch = real; }
});
test('DB 오류 시 내부 정보 없이 isError', async () => {
  const real = globalThis.fetch;
  globalThis.fetch = async () => new Response('secret detail db-secret', { status: 500 });
  try {
    const out = await (await call(rpc('tools/call', { name: 'get_daily_plan', arguments: {} }))).json();
    assert.equal(out.result.isError, true);
    assert.ok(!JSON.stringify(out).includes('db-secret'));
  } finally { globalThis.fetch = real; }
});
