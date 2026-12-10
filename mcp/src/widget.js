// 홈 화면 위젯용 읽기 전용 요약. 필요한 것만 돌려준다(할 일 제목·시간, 날짜별 개수). id·일기·가계부·사진은 없음.
const kstDay = (now) => new Intl.DateTimeFormat('sv-SE', {timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).format(now);
export const isMonth = v => typeof v==='string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(v);

export function widgetPayload(data, now = new Date(), ym) {
  const today = kstDay(now);
  const month = ym || today.slice(0,7);
  const weekday = new Date(today+'T00:00:00Z').getUTCDay();
  const todos = Array.isArray(data.todos) ? data.todos.filter(t=>t && typeof t.date==='string') : [];
  const sort = (a,b) => (a.time||'99').localeCompare(b.time||'99');
  const cut = s => String(s||'').slice(0,60);
  const dayTodos = todos.filter(t=>t.date===today);
  const open = dayTodos.filter(t=>!t.done).sort(sort);
  const routines = (Array.isArray(data.routines)?data.routines:[]).filter(r=>r.days?.includes(weekday));
  const days = {};
  for (const t of todos) {
    if (!t.date.startsWith(month+'-')) continue;
    const d = days[t.date] ??= {open:0,done:0};
    t.done ? d.done++ : d.open++;
  }
  return {
    date: today, month,
    today: {open: open.slice(0,5).map(t=>({title:cut(t.title),time:t.time||''})), openCount: open.length, doneCount: dayTodos.length-open.length},
    overdue: todos.filter(t=>!t.done && t.date<today).length,
    routinesLeft: routines.filter(r=>!r.log?.[today]).length,
    routinesTotal: routines.length,
    days,
    generated_at: now.toISOString(),
  };
}
