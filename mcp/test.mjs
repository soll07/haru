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
  assert.deepEqual(list.result.tools.map((t) => t.name), ['get_daily_plan', 'add_todo', 'update_todo', 'reschedule_todos', 'move_overdue_todos', 'complete_todo']);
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

// --- OAuth(Supabase 토큰) 인증 ---
import { resetJwksCache } from './src/jwt.js';
const OWNER = '11111111-1111-1111-1111-111111111111';
const ISS = 'https://x.supabase.co/auth/v1';
const oenv = { ...env, HARU_OWNER_UID: OWNER };
const b64u = (buf) => Buffer.from(buf).toString('base64url');
const kp = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
const other = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
const jwk = { ...(await crypto.subtle.exportKey('jwk', kp.publicKey)), kid: 'k1' };
async function sign(claims, { key = kp.privateKey, head = {} } = {}) {
  const h = b64u(JSON.stringify({ alg: 'ES256', typ: 'JWT', kid: 'k1', ...head }));
  const c = b64u(JSON.stringify({ iss: ISS, aud: 'authenticated', role: 'authenticated', sub: OWNER, client_id: 'c1', exp: Math.floor(Date.now() / 1000) + 600, ...claims }));
  const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, new TextEncoder().encode(h + '.' + c));
  return `${h}.${c}.${b64u(sig)}`;
}
const withJwks = async (fn) => { const real = globalThis.fetch; resetJwksCache(); globalThis.fetch = async (u) => (String(u).endsWith('/jwks.json') ? Response.json({ keys: [jwk] }) : real(u)); try { await fn(); } finally { globalThis.fetch = real; } };
const status = async (token) => (await call(rpc('tools/list'), { token, e: oenv })).status;

test('OAuth: 내 UID의 유효한 토큰만 통과', () => withJwks(async () => {
  assert.equal(await status(await sign({})), 200);
  assert.equal(await status(await sign({ sub: '22222222-2222-2222-2222-222222222222' })), 401, '다른 사용자');
  assert.equal(await status(await sign({ client_id: undefined })), 401, '앱 로그인 세션 토큰');
  assert.equal(await status(await sign({ exp: Math.floor(Date.now() / 1000) - 120 })), 401, '만료');
  assert.equal(await status(await sign({ iss: 'https://evil.example/auth/v1' })), 401, '다른 발급자');
  assert.equal(await status(await sign({ aud: 'other' })), 401, '다른 대상');
  assert.equal(await status(await sign({ role: 'anon' })), 401, 'role');
  assert.equal(await status(await sign({}, { key: other.privateKey })), 401, '위조 서명');
  assert.equal(await status(await sign({}, { head: { kid: 'nope' } })), 401, '모르는 kid');
  assert.equal(await status(await sign({}, { head: { alg: 'HS256' } })), 401, '알고리즘 변경');
  assert.equal(await status('not.a.jwt'), 401);
}));
test('OAuth: 소유자 UID 설정이 없으면 JWT는 항상 거부', () => withJwks(async () => {
  assert.equal((await call(rpc('tools/list'), { token: await sign({}), e: env })).status, 401);
}));
test('OAuth 토큰으로도 쓰기 도구가 동작', () => withJwks(async () => {
  const real = globalThis.fetch; const base = globalThis.fetch;
  globalThis.fetch = async (u, i) => (String(u).endsWith('/jwks.json') ? base(u, i) : Response.json({ id: 'z' }));
  try {
    const r = await call(rpc('tools/call', { name: 'add_todo', arguments: { title: 't', date: '2026-12-10' } }), { token: await sign({}), e: oenv });
    assert.equal((await r.json()).result.isError, undefined);
  } finally { globalThis.fetch = real; }
}));
test('401에 인증 서버 위치(resource_metadata)를 알려 주고, 발견용 주소가 응답', async () => {
  const r = await call(rpc('ping'), { token: null, e: oenv });
  assert.equal(r.status, 401);
  assert.match(r.headers.get('WWW-Authenticate'), /resource_metadata="https:\/\/h\.example\/\.well-known\/oauth-protected-resource"/);
  for (const path of ['/.well-known/oauth-protected-resource', '/.well-known/oauth-protected-resource/mcp']) {
    const w = await worker.fetch(new Request('https://h.example' + path), oenv);
    const j = await w.json();
    assert.equal(w.status, 200); assert.equal(j.resource, 'https://h.example/mcp'); assert.deepEqual(j.authorization_servers, [ISS]);
  }
  assert.equal(JSON.stringify(await (await worker.fetch(new Request('https://h.example/.well-known/oauth-protected-resource'), oenv)).json()).includes('db-secret'), false);
});

// --- 날짜 지정 조회 · 할 일 수정 ---
test('get_daily_plan: 날짜를 지정하면 그 날의 할 일·루틴, overdue는 실제 오늘 기준', () => {
  const data = { todos: [{ id: 'a', date: '2026-12-09', done: false }, { id: 'b', date: '2026-12-11', time: '10:00', done: false }, { id: 'c', date: '2026-12-11', done: true }], routines: [{ id: 'r', title: 'x', days: [5], log: { '2026-12-11': true } }] };
  const out = summarize(data, new Date('2026-12-10T03:00:00Z'), '2026-12-11');
  assert.equal(out.date, '2026-12-11'); assert.equal(out.actual_today, '2026-12-10');
  assert.deepEqual(out.today.map((t) => t.id).sort(), ['b', 'c']);
  assert.deepEqual(out.overdue.map((t) => t.id), ['a']);
  assert.equal(out.routines[0].done, true);
});
test('update_todo: 일부 필드만 patch로 전달, 잘못된 값은 거부', async () => {
  const m = mockFetch({ updated: 1 });
  try {
    await callTool('update_todo', { id: 'a1', title: '새 제목', time: '', cat: '건강', done: false });
    assert.ok(m.calls[0].url.endsWith('/rpc/haru_mcp_update_todo'));
    assert.deepEqual(m.calls[0].body, { p_token: 'db-secret', p_id: 'a1', p_patch: { title: '새 제목', time: '', cat: '건강', done: false } });
    const bad = [{ id: 'a' }, { id: 'a', title: ' ' }, { id: 'a', date: '2026-13-01' }, { id: 'a', time: '9:00' }, { id: 'a', cat: 'x' }, { id: 'a', done: 'yes' }, { id: 'a', extra: 1 }, { title: 'x' }];
    for (const a of bad) assert.equal((await callTool('update_todo', a)).error?.code, -32602, JSON.stringify(a));
    assert.equal(m.calls.length, 1);
  } finally { m.restore(); }
});
test('get_daily_plan: 날짜 인자 검사', async () => {
  const m = mockFetch({ todos: [], routines: [] });
  try {
    assert.equal((await callTool('get_daily_plan', { date: '2026-12-11' })).result.isError, undefined);
    assert.equal((await callTool('get_daily_plan', { date: '내일' })).error?.code, -32602);
    assert.equal((await callTool('get_daily_plan', { foo: 1 })).error?.code, -32602);
  } finally { m.restore(); }
});

test('DB 오류는 코드와 메시지만 보여 주고 비밀 값은 가린다', async () => {
  const real = globalThis.fetch;
  globalThis.fetch = async () => Response.json({ code: 'PGRST202', message: 'no function db-secret ' + 'x'.repeat(300) }, { status: 404 });
  try {
    const out = await callTool('add_todo', { title: 'a', date: '2026-12-10' });
    const t = out.result.content[0].text;
    assert.equal(out.result.isError, true);
    assert.ok(t.includes('PGRST202') && !t.includes('db-secret') && t.length < 330);
  } finally { globalThis.fetch = real; }
});

// --- 위젯 읽기 API (/widget) ---
import { widgetPayload } from './src/widget.js';
const WTOKEN = 'w'.repeat(40);
const wenv = { ...env, HARU_WIDGET_TOKEN: WTOKEN };
const wcall = (qs = '', { token = WTOKEN, method = 'GET', headers = {}, e = wenv } = {}) =>
  worker.fetch(new Request('https://h.example/widget' + qs, { method, headers: { ...(token ? { Authorization: 'Bearer ' + token } : {}), ...headers } }), e);

test('widgetPayload: 오늘 할 일·밀린 일·루틴·월 개수, 불필요한 필드 제외', () => {
  const data = {
    todos: [
      { id: 'a', title: '이력서', date: '2026-12-10', time: '15:30', done: false },
      { id: 'b', title: '수영', date: '2026-12-10', time: '', done: false },
      { id: 'c', title: '끝낸 일', date: '2026-12-10', done: true },
      { id: 'd', title: '밀린', date: '2026-12-08', done: false },
      { id: 'e', title: '내일', date: '2026-12-11', done: false },
      { id: 'f', title: '다른 달', date: '2027-01-02', done: false },
    ],
    routines: [{ id: 'r1', title: '영양제', days: [4], log: {} }, { id: 'r2', title: '운동', days: [4], log: { '2026-12-10': true } }, { id: 'r3', title: '다른 요일', days: [1] }],
    diary: { '2026-12-10': { memo: '비밀' } }, ledger: [{ memo: '비밀' }],
  };
  const out = widgetPayload(data, new Date('2026-12-10T03:00:00Z'));
  assert.equal(out.date, '2026-12-10'); assert.equal(out.month, '2026-12');
  assert.deepEqual(out.today.open, [{ title: '이력서', time: '15:30' }, { title: '수영', time: '' }]);
  assert.equal(out.today.openCount, 2); assert.equal(out.today.doneCount, 1);
  assert.equal(out.overdue, 1); assert.equal(out.routinesLeft, 1); assert.equal(out.routinesTotal, 2);
  assert.deepEqual(out.days['2026-12-10'], { open: 2, done: 1 });
  assert.deepEqual(out.days['2026-12-11'], { open: 1, done: 0 });
  assert.equal('2027-01-02' in out.days, false);
  const text = JSON.stringify(out);
  assert.ok(!text.includes('비밀') && !text.includes('"id"'));
  assert.equal(widgetPayload(data, new Date('2026-12-10T03:00:00Z'), '2027-01').days['2027-01-02'].open, 1);
});
test('widgetPayload: 오늘 할 일은 최대 5개, 제목은 60자로 자름', () => {
  const todos = Array.from({ length: 8 }, (_, i) => ({ title: 'x'.repeat(100), date: '2026-12-10', time: `1${i}:00`, done: false }));
  const out = widgetPayload({ todos }, new Date('2026-12-10T03:00:00Z'));
  assert.equal(out.today.open.length, 5); assert.equal(out.today.openCount, 8); assert.equal(out.today.open[0].title.length, 60);
});
test('/widget: 전용 토큰만 허용 (MCP 토큰·무토큰·틀린 토큰·토큰 미설정은 401)', async () => {
  const m = mockFetch({ todos: [], routines: [] });
  try {
    assert.equal((await wcall()).status, 200);
    assert.equal((await wcall('', { token: TOKEN })).status, 401, 'MCP 토큰은 위젯에 못 씀');
    assert.equal((await wcall('', { token: null })).status, 401);
    assert.equal((await wcall('', { token: 'x'.repeat(40) })).status, 401);
    assert.equal((await wcall('', { e: env, token: WTOKEN })).status, 401, 'HARU_WIDGET_TOKEN 미설정');
    assert.equal((await wcall('', { e: { ...wenv, HARU_WIDGET_TOKEN: 'short' }, token: 'short' })).status, 401);
  } finally { m.restore(); }
});
test('/mcp는 위젯 토큰을 받지 않는다', async () => {
  assert.equal((await call(rpc('ping'), { token: WTOKEN, e: wenv })).status, 401);
});
test('/widget: GET만, Origin 거부, month 검사, DB 오류는 내부 정보 없이 502', async () => {
  const m = mockFetch({ todos: [], routines: [] });
  try {
    assert.equal((await wcall('', { method: 'POST' })).status, 405);
    assert.equal((await wcall('', { headers: { Origin: 'https://evil.example' } })).status, 403);
    assert.equal((await wcall('?month=2026-13')).status, 400);
    assert.equal((await wcall('?month=abc')).status, 400);
    assert.equal((await wcall('?month=2027-01')).status, 200);
    assert.equal(m.calls.length, 1, '거부된 요청은 DB를 부르지 않음');
    assert.equal(m.calls[0].body.p_token, 'db-secret');
  } finally { m.restore(); }
  const real = globalThis.fetch;
  globalThis.fetch = async () => new Response('secret db-secret', { status: 500 });
  try {
    const r = await wcall();
    assert.equal(r.status, 502); assert.ok(!(await r.text()).includes('db-secret'));
  } finally { globalThis.fetch = real; }
});

// --- 캘린더 구독 (/calendar.ics) ---
import { buildIcs } from './src/ics.js';
const CKEY = 'c'.repeat(40);
const cenv = { ...env, HARU_CAL_TOKEN: CKEY };
const ccall = (qs = '?key=' + CKEY, { method = 'GET', e = cenv } = {}) => worker.fetch(new Request('https://h.example/calendar.ics' + qs, { method }), e);
test('buildIcs: 시간 있는/없는 할 일, 이스케이프, 범위 밖 제외, 비공개 필드 없음', () => {
  const data = { todos: [
    { id: 'a1', title: '병원, 검진; 접수', date: '2026-12-10', time: '23:45', done: false, cat: '건강' },
    { id: 'b2', title: '종일 일', date: '2026-12-11', done: true },
    { id: 'c3', title: '옛날', date: '2020-01-01' },
    { id: 'd4', title: '잘못된 날짜', date: 'x' },
  ], diary: { x: { memo: '비밀' } } };
  const ics = buildIcs(data, new Date('2026-12-10T00:00:00Z'));
  assert.ok(ics.startsWith('BEGIN:VCALENDAR\r\n') && ics.endsWith('END:VCALENDAR\r\n'));
  assert.ok(ics.includes('DTSTART;TZID=Asia/Seoul:20261210T234500'));
  assert.ok(ics.includes('DTEND;TZID=Asia/Seoul:20261211T001500'), '자정 넘김');
  assert.ok(ics.includes('SUMMARY:병원\\, 검진\; 접수'));
  assert.ok(ics.includes('DTSTART;VALUE=DATE:20261211') && ics.includes('DTEND;VALUE=DATE:20261212'));
  assert.ok(ics.includes('SUMMARY:✓ 종일 일'));
  assert.equal((ics.match(/BEGIN:VEVENT/g) || []).length, 2);
  assert.ok(!ics.includes('비밀'));
  for (const line of ics.split('\r\n')) assert.ok(new TextEncoder().encode(line).length <= 75);
});
test('/calendar.ics: key 필요, 위젯·MCP 토큰은 안 됨, GET만, 오류는 502', async () => {
  const m = mockFetch({ todos: [{ id: 'a', title: '수영', date: '2026-12-10' }] });
  try {
    const ok = await ccall(); assert.equal(ok.status, 200);
    assert.ok(ok.headers.get('Content-Type').startsWith('text/calendar'));
    assert.ok((await ok.text()).includes('SUMMARY:수영'));
    assert.equal((await ccall('')).status, 401);
    assert.equal((await ccall('?key=' + 'x'.repeat(40))).status, 401);
    assert.equal((await ccall('?key=' + TOKEN)).status, 401);
    assert.equal((await ccall('', { e: env })).status, 401, 'HARU_CAL_TOKEN 미설정');
    assert.equal((await ccall(undefined, { method: 'POST' })).status, 405);
    assert.equal(m.calls.length, 1);
  } finally { m.restore(); }
  const real = globalThis.fetch; globalThis.fetch = async () => new Response('db-secret', { status: 500 });
  try { const r = await ccall(); assert.equal(r.status, 502); assert.ok(!(await r.text()).includes('db-secret')); } finally { globalThis.fetch = real; }
});
