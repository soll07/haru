// 읽기 전용 iCalendar(.ics) 피드. 할 일 제목·날짜·시간·분류만 담는다(일기·가계부·사진 없음).
const esc = (s) => String(s ?? '').replace(/\\/g, '\\\\').replace(/;/g, '\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
const fold = (line) => { // 75바이트 기준 줄 접기(UTF-8 문자 경계 유지)
  const enc = new TextEncoder(); if (enc.encode(line).length <= 75) return line;
  const out = []; let cur = '';
  for (const ch of line) { if (enc.encode(cur + ch).length > (out.length ? 74 : 75)) { out.push(cur); cur = ch; } else cur += ch; }
  out.push(cur); return out.join('\r\n ');
};
const ymd = (d) => d.replaceAll('-', '');
const addDay = (d) => { const t = new Date(d + 'T00:00:00Z'); t.setUTCDate(t.getUTCDate() + 1); return t.toISOString().slice(0, 10); };
const stamp = (now) => now.toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
const okDate = (d) => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d);
const okTime = (t) => typeof t === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(t);

export function buildIcs(data, now = new Date()) {
  const lo = new Date(now.getTime() - 60 * 864e5).toISOString().slice(0, 10);
  const hi = new Date(now.getTime() + 400 * 864e5).toISOString().slice(0, 10);
  const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//haru//todos//KO', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    'X-WR-CALNAME:하루 할 일', 'X-WR-TIMEZONE:Asia/Seoul', 'REFRESH-INTERVAL;VALUE=DURATION:PT1H', 'X-PUBLISHED-TTL:PT1H'];
  const todos = Array.isArray(data.todos) ? data.todos : [];
  for (const t of todos) {
    if (!t || !okDate(t.date) || t.date < lo || t.date > hi || typeof t.id !== 'string') continue;
    const title = (t.done ? '✓ ' : '') + String(t.title || '(제목 없음)').slice(0, 200);
    L.push('BEGIN:VEVENT', `UID:${esc(t.id)}@haru`, `DTSTAMP:${stamp(now)}`);
    if (okTime(t.time)) {
      const s = ymd(t.date) + 'T' + t.time.replace(':', '') + '00';
      const [h, m] = t.time.split(':').map(Number); const e = new Date(Date.UTC(2000, 0, 1, h, m + 30));
      const endT = String(e.getUTCHours()).padStart(2, '0') + String(e.getUTCMinutes()).padStart(2, '0') + '00';
      const endD = e.getUTCDate() === 1 ? ymd(t.date) : ymd(addDay(t.date));
      L.push(`DTSTART;TZID=Asia/Seoul:${s}`, `DTEND;TZID=Asia/Seoul:${endD}T${endT}`);
    } else L.push(`DTSTART;VALUE=DATE:${ymd(t.date)}`, `DTEND;VALUE=DATE:${ymd(addDay(t.date))}`, 'TRANSP:TRANSPARENT');
    L.push(`SUMMARY:${esc(title)}`);
    if (t.cat) L.push(`CATEGORIES:${esc(t.cat)}`);
    if (t.done) L.push('STATUS:CONFIRMED');
    L.push('END:VEVENT');
  }
  L.push('END:VCALENDAR');
  return L.map(fold).join('\r\n') + '\r\n';
}
