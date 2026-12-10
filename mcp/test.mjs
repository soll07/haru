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
  assert.deepEqual(list.result.tools.map((t) => t.name), ['get_daily_plan', 'add_todo', 'reschedule_todos', 'move_overdue_todos', 'complete_todo']);
  assert.equal(list.result.tools[0].annotations.readOnlyHint, true);
  assert.ok(list.result.tools.slice(1).every((t) => t.annotations.readOnlyHint === false && t.annotations.destructiveHint === false));
  assert.ok(!list.result.tools.some((t) => /delete|remove/.test(t.name)));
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

// --- 쓰기 도구 ---
const callTool = (name, args) => call(rpc('tools/call', { name, arguments: args })).then((r) => r.json());
const mockFetch = (body = { ok: true }) => { const real = globalThis.fetch; const calls = []; globalThis.fetch = async (url, init) => { calls.push({ url, body: JSON.parse(init.body) }); return Response.json(body); }; return { calls, restore: () => { globalThis.fetch = real; } }; };

test('add_todo: DB 토큰과 정리된 인자로 RPC 호출', async () => {
  const m = mockFetch({ id: 'x', title: '수영' });
  try {
    const out = await callTool('add_todo', { title: '수영', date: '2026-12-10', time: '18:00', cat: '건강' });
    assert.equal(out.result.isError, undefined);
    assert.equal(m.calls.length, 1);
    assert.ok(m.calls[0].url.endsWith('/rpc/haru_mcp_add_todo'));
    assert.deepEqual(m.calls[0].body, { p_token: 'db-secret', p_title: '수영', p_date: '2026-12-10', p_time: '18:00', p_cat: '건강' });
  } finally { m.restore(); }
});
test('add_todo: 기본값(시간 없음, 분류 기타)', async () => {
  const m = mockFetch();
  try {
    await callTool('add_todo', { title: '책읽기', date: '2026-12-10' });
    assert.equal(m.calls[0].body.p_time, ''); assert.equal(m.calls[0].body.p_cat, '기타');
  } finally { m.restore(); }
});
test('잘못된 인자는 DB를 호출하지 않고 거부', async () => {
  const m = mockFetch();
  try {
    const bad = [
      ['add_todo', { title: '', date: '2026-12-10' }],
      ['add_todo', { title: 'x'.repeat(201), date: '2026-12-10' }],
      ['add_todo', { title: 'a', date: '2026-02-31' }],
      ['add_todo', { title: 'a', date: '내일' }],
      ['add_todo', { title: 'a', date: '2026-12-10', time: '25:00' }],
      ['add_todo', { title: 'a', date: '2026-12-10', cat: '없는분류' }],
      ['add_todo', { title: 'a', date: '2026-12-10', done: true }],
      ['reschedule_todos', { ids: [], date: '2026-12-11' }],
      ['reschedule_todos', { ids: Array(51).fill('a'), date: '2026-12-11' }],
      ['reschedule_todos', { ids: ['a'], date: 'bad' }],
      ['move_overdue_todos', { to_date: '2026-12-11', from_date: 'bad' }],
      ['move_overdue_todos', {}],
      ['complete_todo', { id: '' }],
      ['complete_todo', { id: 'a', extra: 1 }],
      ['delete_todo', { id: 'a' }],
    ];
    for (const [n, a] of bad) assert.equal((await callTool(n, a)).error?.code, -32602, n + JSON.stringify(a));
    assert.equal(m.calls.length, 0);
  } finally { m.restore(); }
});
test('reschedule·move_overdue·complete 가 알맞은 RPC로 간다', async () => {
  const m = mockFetch({ moved: 2 });
  try {
    await callTool('reschedule_todos', { ids: ['a', 'b'], date: '2026-12-11' });
    await callTool('move_overdue_todos', { to_date: '2026-12-11' });
    await callTool('move_overdue_todos', { to_date: '2026-12-11', from_date: '2026-12-09' });
    await callTool('complete_todo', { id: 'a' });
    assert.deepEqual(m.calls.map((c) => c.url.split('/rpc/')[1]), ['haru_mcp_reschedule', 'haru_mcp_move_overdue', 'haru_mcp_move_overdue', 'haru_mcp_complete']);
    assert.deepEqual(m.calls[0].body, { p_token: 'db-secret', p_ids: ['a', 'b'], p_to: '2026-12-11' });
    assert.deepEqual(m.calls[1].body, { p_token: 'db-secret', p_to: '2026-12-11', p_from: null });
    assert.equal(m.calls[2].body.p_from, '2026-12-09');
  } finally { m.restore(); }
});
test('인증 없는 쓰기 호출은 401, DB 호출 없음', async () => {
  const m = mockFetch();
  try {
    const r = await call(rpc('tools/call', { name: 'add_todo', arguments: { title: 'a', date: '2026-12-10' } }), { token: null });
    assert.equal(r.status, 401); assert.equal(m.calls.length, 0);
  } finally { m.restore(); }
});
