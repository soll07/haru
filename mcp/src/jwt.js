// Supabase가 서명한 OAuth 액세스 토큰(ES256) 검증. 외부 라이브러리 없이 WebCrypto만 쓴다.
const b64 = s => Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/').padEnd(Math.ceil(s.length/4)*4,'=')), c => c.charCodeAt(0));
const json = s => JSON.parse(new TextDecoder().decode(b64(s)));
let cache = {keys:null, at:0, forced:0};
async function jwks(issuer, force) {
  const now = Date.now();
  if (cache.keys && now - cache.at < 600000 && !force) return cache.keys;
  if (force && now - cache.forced < 60000 && cache.keys) return cache.keys; // 모르는 kid로 계속 두드리는 것 방지
  if (force) cache.forced = now;
  const res = await fetch(issuer + '/.well-known/jwks.json');
  if (!res.ok) throw new Error('jwks');
  cache.keys = (await res.json()).keys || []; cache.at = now;
  return cache.keys;
}
export const resetJwksCache = () => { cache = {keys:null, at:0, forced:0}; };

// 통과하면 claims, 아니면 null. issuer 예: https://<ref>.supabase.co/auth/v1
export async function verifyOAuthToken(token, {issuer, ownerUid, now = Date.now()}) {
  try {
    const parts = token.split('.'); if (parts.length !== 3 || !issuer || !ownerUid) return null;
    const head = json(parts[0]), claims = json(parts[1]);
    if (head.alg !== 'ES256' || !head.kid) return null;
    let key = (await jwks(issuer)).find(k => k.kid === head.kid);
    if (!key) key = (await jwks(issuer, true)).find(k => k.kid === head.kid);
    if (!key || key.kty !== 'EC' || key.crv !== 'P-256') return null;
    const pub = await crypto.subtle.importKey('jwk', {kty:key.kty, crv:key.crv, x:key.x, y:key.y, ext:true}, {name:'ECDSA', namedCurve:'P-256'}, false, ['verify']);
    const ok = await crypto.subtle.verify({name:'ECDSA', hash:'SHA-256'}, pub, b64(parts[2]), new TextEncoder().encode(parts[0] + '.' + parts[1]));
    if (!ok) return null;
    const aud = [].concat(claims.aud || []);
    if (claims.iss !== issuer || !aud.includes('authenticated') || claims.role !== 'authenticated') return null;
    if (typeof claims.exp !== 'number' || claims.exp * 1000 <= now - 30000) return null;
    if (claims.nbf && claims.nbf * 1000 > now + 30000) return null;
    if (claims.sub !== ownerUid) return null;   // 내 계정만
    if (!claims.client_id) return null;         // OAuth로 허용한 앱의 토큰만 (앱 로그인 세션 토큰은 거부)
    return claims;
  } catch { return null; }
}
