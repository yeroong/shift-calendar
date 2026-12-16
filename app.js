'use strict';
/* ===== 공통 도구 ===== */
const KEY = 'shiftcal.v2';
const VER = '12.16-4'; // 올릴 때마다 바꾼다: 폰에 새 버전이 떴는지 메뉴에서 확인하는 용도
const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = n => String(n).padStart(2, '0');
const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parse = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const dayDiff = (a, b) => Math.round((Date.UTC(b.getFullYear(), b.getMonth(), b.getDate()) - Date.UTC(a.getFullYear(), a.getMonth(), a.getDate())) / 864e5);
const uid = () => Math.random().toString(36).slice(2, 9);
const mins = t => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
const won = n => Math.round(n).toLocaleString('ko-KR') + '원';
const hrs = n => (Math.round(n * 10) / 10).toLocaleString('ko-KR') + '시간';
const DOW = ['일', '월', '화', '수', '목', '금', '토'];
const COLORS = ['#3a3f4b', '#2f6fed', '#e5484d', '#f59e0b', '#10b981', '#8b5cf6', '#db2777', '#64748b'];
const WHO = { tw: '태원', yr: '예린' }, WHOS = ['tw', 'yr'];
const newCal = id => ({ id, name: WHO[id], color: id === 'tw' ? '#2f6fed' : '#db2777', pattern: null, pushes: [], overrides: {} });
const STICKERS = ['😀', '😴', '🥳', '😷', '🤒', '💪', '🏃', '🍔', '🍺', '☕', '🎂', '🎉', '✈️', '🏖️', '⛳', '🎬', '🏥', '💊', '💰', '🛒', '🚗', '📚', '❤️', '⭐', '☀️', '🌧️', '⛄', '🐶', '🐱', '🏠', '📞', '✅'];
function textOn(hex) {
  const n = parseInt(hex.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  return (r * 299 + g * 587 + b * 114) / 1000 > 150 ? '#111' : '#fff';
}
function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('show');
  clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), 2200);
}
function download(name, data, type) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(data instanceof Blob ? data : new Blob([data], { type }));
  a.download = name; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
const b64enc = s => btoa(String.fromCharCode(...new TextEncoder().encode(s)));
const b64dec = s => new TextDecoder().decode(Uint8Array.from(atob(s), c => c.charCodeAt(0)));

/* ===== 데이터 ===== */
const PRESETS = [
  { name: '주야비휴', seq: 'DNBO' }, { name: '주주야야비휴', seq: 'DDNNBO' }, { name: '주주야야휴휴', seq: 'DDNNOO' }, { name: '주주야야비비', seq: 'DDNNBB' },
  { name: '2근 2휴', seq: 'DDOO' }, { name: '주야비', seq: 'DNB' }, { name: '주야휴', seq: 'DNO' }, { name: '주당비', seq: 'DTB' },
  { name: '주3 야3 휴3', seq: 'DDDNNNOOO' }, { name: '주4 휴2 야4 휴2', seq: 'DDDDOONNNNOO' },
  { name: '4조 2교대 (주주휴휴야야휴휴)', seq: 'DDOONNOO' }, { name: '4조 3교대 (주주오오야야휴휴)', seq: 'DDEENNOO' },
  { name: '3교대 5일씩 (주5휴2 오5휴2 야5휴2)', seq: 'DDDDDOOEEEEEOONNNNNOO' }, { name: '2교대 주 단위 (주5휴2 야5휴2)', seq: 'DDDDDOONNNNNOO' },
  { name: '2교대 주 6일 (주6휴1 야6휴1)', seq: 'DDDDDDONNNNNNO' },
  { name: '당비휴', seq: 'TBO' }, { name: '당비비', seq: 'TBB' }, { name: '당비 (격일)', seq: 'TB' }, { name: '주 5일 (월~금)', seq: 'DDDDDOO' },
].map(p => ({ name: p.name, seq: p.seq.split('') }));
function defaults() {
  const T = (id, name, short, color, start, end, breakMin, off) => ({ id, name, short, color, start, end, breakMin, off, plain: !!off, hidden: false, wage: '', allow: '', daily: '' });
  return {
    types: [
      T('D', '주간', '주', '#f59e0b', '07:00', '15:00', 60, false), T('E', '오후', '오', '#10b981', '15:00', '23:00', 60, false),
      T('N', '야간', '야', '#4f46e5', '23:00', '07:00', 60, false), T('T', '당직', '당', '#ffd400', '09:00', '09:00', 120, false),
      T('B', '비번', '비', '#e5484d', '00:00', '00:00', 0, true), T('O', '휴무', '휴', '#e5484d', '00:00', '00:00', 0, true),
    ],
    calendars: WHOS.map(newCal), // 태원, 예린 각자의 근무표
    uiVer: 2,
    days: { tw: {}, yr: {} }, // 사람별 · 날짜별: { ot:{종류:시간}, leave:근태id, sticker, extra:[{id,name,amount}] }
    memos: [],       // { id,who(tw|yr|all),date,text,color,url,todo,done:{날짜:true},label,allDay,start,end,alarm,repeat:{kind,ids,dows} }
    monthMemo: {},   // 'YYYY-MM' -> 글
    alarms: [],      // { id,time,on,shiftIds,dows,cond,day,memo }
    leaveTypes: [{ id: 'L1', name: '연차', days: 1, paid: true }, { id: 'L2', name: '반차', days: 0.5, paid: true }, { id: 'L4', name: '반반차', days: 0.25, paid: true }, { id: 'L3', name: '병가', days: 0, paid: false }],
    otTypes: [{ id: 'ot1', name: '오버타임 1', rate: 1.5 }, { id: 'ot2', name: '오버타임 2', rate: 2 }],
    items: [],       // 장보기·할 일: { id,list(shop|todo),who,text,done(끝낸 때, 아니면 0),at }
    meals: [],       // 함께 먹은 것: { id,date,text(한 줄 메모),img(사진 판 번호, 없으면 0),at }
    ddays: [],       // 디데이: { id,name,date,kind(up 며칠째|year 매년|lyear 매년 음력|once 한 번),at }
    fridge: [],      // 우리집 냉장고: { id,name,zone(cold 냉장|frz 냉동|room 실온),exp(날짜 또는 ''),at }
    notes: [],       // 공용 메모장: { id,who,title,body,pin,at,upd }
    coupons: [],     // { id,name,shop,exp,code,memo,img(사진 판 번호, 없으면 0),used(사용한 때, 아니면 0),at }
    settings: {
      weekStart: 0, lunar: true, lunarAlways: false, holidays: true, theme: 'auto', firstTab: 'cal', sixWeeks: false, showPayday: true, showMonthMemo: true,
      showAdjacent: true, showOt: true, showWeekNo: false, showChanged: true, shape: 'circle', fontScale: 1, textSize: 2,
      wage: 10320, nightRate: 0.5, holRate: 0.5, allowance: 0, leaveTotal: 15, payday: 25, periodStart: 1, alarms: false,
    },
  };
}
let S = load();
function load() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY));
    if (s && Array.isArray(s.types) && Array.isArray(s.calendars)) {
      const d = defaults();
      if (!s.uiVer) { // 예전 버전에서 저장된 색·모양을 새 화면에 맞춘다
        for (const t of s.types) {
          if (t.plain === undefined) t.plain = !!t.off;
          if (t.off && ['#9ca3af', '#fca5a5'].includes(t.color)) t.color = '#e5484d';
          if (t.id === 'T' && t.color === '#db2777') t.color = '#ffd400';
        }
        s.settings = { ...s.settings, shape: 'circle' }; s.uiVer = 1;
      }
      if (!s.calendars.some(c => c.id === 'yr')) { // 한 사람용 데이터를 태원·예린 두 사람용으로 바꾼다
        const old = s.calendars[0], had = !!(old.pattern || Object.keys(old.overrides || {}).length || (s.memos || []).length);
        s.calendars = [newCal('tw'), { ...newCal('yr'), pattern: old.pattern || null, pushes: old.pushes || [], overrides: old.overrides || {} }];
        s.days = { tw: {}, yr: s.days || {} };
        if (had) s.settings = { ...s.settings, mine: (s.settings || {}).mine || 'yr' };
      }
      s.calendars = WHOS.map(id => s.calendars.find(c => c.id === id) || newCal(id));
      s.days = { tw: (s.days || {}).tw || {}, yr: (s.days || {}).yr || {} };
      for (const m of s.memos || []) if (!WHO[m.who] && m.who !== 'all') m.who = 'yr';
      if ((s.uiVer || 0) < 2) { // 근태 종류에 반반차(0.25일)를 한 번 넣어 준다
        if (Array.isArray(s.leaveTypes) && !s.leaveTypes.some(x => x.id === 'L4' || x.name === '반반차')) { const i = s.leaveTypes.findIndex(x => x.id === 'L2'); s.leaveTypes.splice(i < 0 ? s.leaveTypes.length : i + 1, 0, { id: 'L4', name: '반반차', days: 0.25, paid: true }); }
        s.uiVer = 2;
      }
      return yrSetup({ ...d, ...s, settings: { ...d.settings, ...s.settings } }); }
  } catch (e) { /* 손상된 데이터는 기본값으로 */ }
  return yrSetup(defaults());
}
// 예린 근무: 월~금 주간(08:30~17:30), 토·일 휴무. '함께'와 '태원' 화면은 태원 근무, '예린' 화면에서만 이 근무가 보인다
function yrSetup(s) {
  if (!s.types.some(t => t.id === 'Y')) s.types.push({ id: 'Y', name: '주간', short: '주', color: '#0ea5e9', start: '08:30', end: '17:30', breakMin: 60, off: false, plain: false, hidden: false, wage: '', allow: '', daily: '' });
  const c = s.calendars.find(x => x.id === 'yr'), off = (s.types.find(t => t.id === 'O') || s.types.find(t => t.off) || {}).id || null;
  if (c && !(c.pattern && c.pattern.seq && c.pattern.seq.length)) c.pattern = { seq: ['Y', 'Y', 'Y', 'Y', 'Y', off, off], start: '2020-01-06', startIndex: 0 }; // 2020-01-06 은 월요일
  return s;
}
function store() { localStorage.setItem(KEY, JSON.stringify(S)); }
function save() { store(); if (SY) { track(); schedulePush(); flushImgs(); } }

const today = new Date();
const ui = { sheet: false, tab: ['team', 'alarm'].includes(S.settings.firstTab) ? 'cal' : S.settings.firstTab, y: today.getFullYear(), m: today.getMonth(), sel: ymd(today), who: S.settings.view || 'all', ed: '', edit: false, dayTab: 'shift', repTab: 'work', q: '', label: '' };
let draft = null, draftKind = '', modalKind = '';

const typeById = id => S.types.find(t => t.id === id);
const calOf = id => S.calendars.find(c => c.id === id) || S.calendars[0];
const mine = () => S.settings.mine || 'yr';              // 이 폰을 쓰는 사람
const edId = () => ui.who === 'yr' ? 'yr' : 'tw';                                 // 근무는 태원 근무 하나만 쓴다
const memoWho = () => ui.who !== 'all' ? ui.who : mine(); // 새 메모의 기본 주인
const curCal = () => calOf(edId());
const me = () => calOf('tw');
const D = id => S.days[id] || (S.days[id] = {});
const viewIds = () => [edId()];

/* ===== 근무 계산 ===== */
function patternShift(cal, ds) {
  const p = cal.pattern;
  if (!p || !p.seq.length) return null;
  const d = parse(ds);
  let n = dayDiff(parse(p.start), d);
  if (n < 0) return null;
  for (const ps of cal.pushes) {
    const k = dayDiff(parse(ps.date), d);
    if (k >= 0) { if (k < ps.days) return null; n -= ps.days; }
  }
  if (n < 0) return null;
  return p.seq[(n + (p.startIndex || 0)) % p.seq.length] || null;
}
// 우선순위: 날짜별 직접 지정 > 미루기 구간(근무 없음) > 패턴
const offId = () => (S.types.find(t => t.id === 'O') || S.types.find(t => t.off) || {}).id || null;
// 예린 근무는 평일 공휴일을 쉬는 날로 본다
const shiftOf = (cal, ds) => ds in cal.overrides ? (cal.overrides[ds] || null) : cal.id === 'yr' && patternShift(cal, ds) === 'Y' && holidayName(parse(ds)) ? offId() : patternShift(cal, ds);
// 근무 1회의 실근무 분, 야간(22~06시) 분
function typeMinutes(t) {
  if (!t || t.off) return { work: 0, night: 0 };
  const s = mins(t.start);
  let dur = (mins(t.end) - s + 1440) % 1440;
  if (dur === 0) dur = 1440;
  const e = s + dur;
  let night = 0;
  for (const [a, b] of [[-120, 360], [1320, 1800], [2760, 3240]]) night += Math.max(0, Math.min(e, b) - Math.max(s, a));
  const work = Math.max(0, dur - (t.breakMin || 0));
  return { work, night: Math.min(night, work) };
}
// 하루치 근무시간과 급여
function dayInfo(cal, ds) {
  const t = typeById(shiftOf(cal, ds)), day = D(cal.id)[ds] || {}, st = S.settings, W = +st.wage || 0;
  const lt = S.leaveTypes.find(x => x.id === day.leave);
  const f = lt ? Math.max(0, 1 - lt.days) : 1, leaveDays = lt ? +lt.days : 0, leaveH = lt && lt.paid ? 8 * lt.days : 0;
  const m = typeMinutes(t), work = m.work * f / 60, night = m.night * f / 60, w = +(t && t.wage) || W;
  const hol = work > 0 && holidaysOf(+ds.slice(0, 4))[ds] ? work : 0;
  let ot = 0, otPay = 0;
  for (const o of S.otTypes) { const h = +(day.ot || {})[o.id] || 0; ot += h; otPay += h * W * o.rate; }
  const extra = (day.extra || []).reduce((a, e) => a + (+e.amount || 0), 0);
  const base = w * work + W * leaveH, nightPay = w * st.nightRate * night, holPay = w * st.holRate * hol;
  const fixed = t && work > 0 ? (+t.allow || 0) + (+t.daily || 0) : 0;
  return { t, lt, work, night, hol, ot, leaveDays, leaveH, base, otPay, nightPay, holPay, fixed, extra, total: base + otPay + nightPay + holPay + fixed + extra };
}
function stats(cal, dates) {
  const r = { counts: {}, dates: {}, leaves: {}, work: 0, night: 0, ot: 0, hol: 0, leaveH: 0, leaveDays: 0, days: 0, base: 0, otPay: 0, nightPay: 0, holPay: 0, fixed: 0, extra: 0 };
  for (const d of dates) {
    const ds = ymd(d), i = dayInfo(cal, ds);
    if (i.t) { r.counts[i.t.id] = (r.counts[i.t.id] || 0) + 1; (r.dates[i.t.id] = r.dates[i.t.id] || []).push(d); }
    if (i.lt) (r.leaves[i.lt.id] = r.leaves[i.lt.id] || []).push(d);
    if (i.work > 0) r.days++;
    for (const k of ['work', 'night', 'ot', 'hol', 'leaveH', 'leaveDays', 'base', 'otPay', 'nightPay', 'holPay', 'fixed', 'extra']) r[k] += i[k];
  }
  r.allowance = +S.settings.allowance || 0;
  r.total = r.base + r.otPay + r.nightPay + r.holPay + r.fixed + r.extra + r.allowance;
  return r;
}
const monthDates = (y, m) => Array.from({ length: new Date(y, m + 1, 0).getDate() }, (_, i) => new Date(y, m, i + 1));
// 합산기간: 시작일이 1이면 이달 1일~말일, 아니면 전달 시작일~이달 (시작일-1)일
function periodDates(y, m) {
  const ps = Math.min(28, Math.max(1, +S.settings.periodStart || 1));
  if (ps === 1) return monthDates(y, m);
  const out = [];
  for (let d = new Date(y, m - 1, ps), e = new Date(y, m, ps - 1); d <= e; d = addDays(d, 1)) out.push(d);
  return out;
}

/* ===== 음력 · 공휴일 ===== */
const lunarFmt = new Intl.DateTimeFormat('ko-KR-u-ca-dangi', { month: 'numeric', day: 'numeric' });
function lunar(d) {
  const p = lunarFmt.formatToParts(d);
  const ms = p.find(x => x.type === 'month').value, ds = p.find(x => x.type === 'day').value;
  return { m: parseInt(ms.replace(/\D/g, ''), 10), d: parseInt(ds, 10), leap: /\D/.test(ms) };
}
const holCache = {};
function holidaysOf(y) {
  if (holCache[y]) return holCache[y];
  const map = {};
  const add = (d, name) => { const k = ymd(d); (map[k] = map[k] || []).push(name); };
  const fixed = [[1, 1, '신정'], [3, 1, '삼일절'], [5, 5, '어린이날'], [6, 6, '현충일'], [8, 15, '광복절'], [10, 3, '개천절'], [10, 9, '한글날'], [12, 25, '성탄절']];
  if (y >= 2026) fixed.push([7, 17, '제헌절']);
  for (const [m, d, n] of fixed) add(new Date(y, m - 1, d), n);
  const blocks = [];
  for (let d = new Date(y, 0, 1); d.getFullYear() === y; d = addDays(d, 1)) {
    const l = lunar(d);
    if (l.leap) continue;
    if (l.m === 1 && l.d === 1) blocks.push(['설날', d]);
    if (l.m === 8 && l.d === 15) blocks.push(['추석', d]);
    if (l.m === 4 && l.d === 8) add(d, '부처님오신날');
  }
  for (const [n, d] of blocks) { add(addDays(d, -1), n + ' 연휴'); add(d, n); add(addDays(d, 1), n + ' 연휴'); }
  const nextFree = d => { let x = addDays(d, 1); while (x.getDay() === 0 || x.getDay() === 6 || map[ymd(x)]) x = addDays(x, 1); return x; };
  const subs = [];
  for (const [, d] of blocks) {
    const ds = [-1, 0, 1].map(i => addDays(d, i));
    if (ds.some(x => x.getDay() === 0 || map[ymd(x)].length > 1)) subs.push(ds[2]);
  }
  const weekendSub = ['삼일절', '어린이날', '광복절', '개천절', '한글날', '부처님오신날', '성탄절', '제헌절'];
  for (const k of Object.keys(map).sort()) {
    if (!map[k].some(n => weekendSub.includes(n))) continue;
    const d = parse(k);
    if (d.getDay() === 0 || d.getDay() === 6 || map[k].length > 1) subs.push(d);
  }
  subs.sort((a, b) => a - b).forEach(d => add(nextFree(d), '대체공휴일'));
  return holCache[y] = map;
}
const holidayName = d => S.settings.holidays ? (holidaysOf(d.getFullYear())[ymd(d)] || [])[0] : null;
function weekNo(d) { // ISO 주차
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())); const n = t.getUTCDay() || 7;
  t.setUTCDate(t.getUTCDate() + 4 - n);
  return Math.ceil(((t - Date.UTC(t.getUTCFullYear(), 0, 1)) / 864e5 + 1) / 7);
}

/* ===== 메모 ===== */
const lunarMemo = new Map();
function lunarOf(ds) { let v = lunarMemo.get(ds); if (!v) { v = lunar(parse(ds)); lunarMemo.set(ds, v); } return v; }
function memoOn(m, ds) {
  if (m.date === ds) return true;
  const r = m.repeat;
  if (ds < m.date || !r || r.kind === 'none') return false;
  const d = parse(ds);
  if (r.kind === 'shift') return (r.ids || []).includes(shiftOf(me(), ds));
  if (r.kind === 'dow') return (r.dows || []).includes(d.getDay());
  if (r.kind === 'date') return d.getDate() === parse(m.date).getDate();
  if (r.kind === 'year') { const o = parse(m.date); return d.getMonth() === o.getMonth() && d.getDate() === o.getDate(); }
  if (r.kind === 'lyear') { const o = lunarOf(m.date), l = lunarOf(ds); return !l.leap && l.m === o.m && l.d === o.d; } // 음력 생일·제사: 윤달은 건너뛴다
  return false;
}
const memosOn = (ds, who = ui.who) => S.memos.filter(m => (who === 'all' || m.who === 'all' || m.who === who) && memoOn(m, ds)).sort((a, b) => (a.allDay ? '' : a.start).localeCompare(b.allDay ? '' : b.start));
const memoTime = m => m.allDay ? '종일' : m.start + (m.end ? '~' + m.end : '');
function memoHtml(m, ds) {
  const done = m.todo && m.done && m.done[ds];
  return `<div class="memo ${done ? 'done' : ''}" style="border-left-color:${esc(m.color)}">
    ${m.todo ? `<input type="checkbox" class="fit" data-ch="todo" data-id="${m.id}" data-x="${ds}" ${done ? 'checked' : ''} aria-label="완료">` : ''}
    <span class="grow" data-act="memo-edit" data-id="${m.id}" style="cursor:pointer"><span class="t">${esc(m.text)}</span>
      <div class="sub">${esc(memoTime(m))}${m.repeat && m.repeat.kind !== 'none' ? ' · 반복' : ''}${m.alarm !== '' && m.alarm != null ? ' · 🔔' : ''} <span class="tag">${m.who === 'all' ? '함께' : WHO[m.who]}</span> ${m.label ? `<span class="tag">${esc(m.label)}</span>` : ''}
      ${m.url ? `<a href="${esc(/^https?:\/\//i.test(m.url) ? m.url : 'https://' + m.url)}" target="_blank" rel="noopener" data-act="noop">링크</a>` : ''}</div></span>
    <button class="fit" data-act="memo-edit" data-id="${m.id}">수정</button></div>`;
}

/* ===== 화면 ===== */
const TS = [.84, .89, .94, 1, 1.07, 1.15]; // 앱 글자 크기 배율 (2 = 기본)
function badge(id, quiet) {
  const t = typeById(id);
  if (!t) return quiet ? '' : '<span class="badge none">-</span>';
  return t.plain ? `<span class="badge plain" style="color:${esc(t.color)}">${esc(t.short)}</span>` : `<span class="badge" style="background:${esc(t.color)};color:${textOn(t.color)}">${esc(t.short)}</span>`;
}
const SUBS = ['memos', 'coupon', 'list', 'note', 'dday', 'fridge'], VIEWS = { cal: 1, now: 1, alarm: 1, menu: 1, set: 1, memos: 1, coupon: 1, list: 1, note: 1, dday: 1, fridge: 1 }, seen = { tab: '', key: '', ready: false };
// 줄이 접히며 사라진 뒤에 실제로 지운다
function fxOut(el, done) {
  if (!el || matchMedia('(prefers-reduced-motion:reduce)').matches) { done(); render(); return; }
  el.style.height = el.offsetHeight + 'px'; void el.offsetHeight; el.classList.add('fx-out'); el.style.height = '0px';
  setTimeout(() => { done(); render(); }, 230);
}
function render() {
  const r = document.documentElement, st = S.settings;
  r.dataset.theme = st.theme === 'auto' ? '' : st.theme; r.dataset.shape = st.shape; r.style.setProperty('--fs', 1 + (st.fontScale - 1) * 0.15); r.style.setProperty('--ts', TS[st.textSize] || TS[2]);
  document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.id === ui.tab || (b.dataset.id === 'cal' && ['memos', 'coupon', 'list', 'note'].includes(ui.tab)) || (b.dataset.id === 'set' && ui.tab === 'alarm')));
  if (!VIEWS[ui.tab]) ui.tab = 'cal';
  if (mealDirty) { mealDirty = false; mealMigrate(); }
  const app = $('#app'), key = [ui.who, ui.liTab, ui.cpTab, ui.ntTab, ui.mlTab, ui.mlScope].join('|'), sub = t => SUBS.includes(t);
  const fx = ui.tab !== seen.tab ? (sub(ui.tab) && !sub(seen.tab) ? 'fx-r' : sub(seen.tab) && ui.tab === 'cal' ? 'fx-l' : 'fx-up') : key !== seen.key && ui.tab !== 'cal' ? 'fx-fade' : '';
  seen.tab = ui.tab; seen.key = key;
  const pv = fxSnap();
  app.innerHTML = ({ cal: viewCal, now: viewNow, alarm: viewAlarm, menu: viewMenu, set: viewSet, memos: viewMemos, coupon: viewCoupon, list: viewList, note: viewNote, dday: viewDday, fridge: viewFridge })[ui.tab]();
  app.classList.remove('fx-r', 'fx-l', 'fx-up', 'fx-fade');
  if (fx && seen.ready) { void app.offsetWidth; app.classList.add(fx); }
  if (fx && fx !== 'fx-fade' && seen.ready) fxEnter();
  tabMark(); fxCal(pv);
  seen.ready = true; ui.fx = null;
  const pg = $('#pager'); if (pg) { pg.style.transition = 'none'; pg.style.height = $('#grid').offsetHeight + 'px'; }
  const mp = $('#mpager'); if (mp) { mp.style.transition = 'none'; mp.style.height = $('#mtrack').children[1].offsetHeight + 'px'; }
  fitDayList();
  const d = $('#dlg');
  if (ui.sheet && ui.tab === 'cal' && !ui.edit) { modal('<div class="shh" aria-hidden="true"><i></i></div>' + dayPanel(curCal()) + '<button style="width:100%;margin-top:10px" data-act="close">닫기</button>'); modalKind = 'sheet'; d.classList.add('sheet'); }
  else if (modalKind === 'sheet') { ui.sheet = false; closeModal(); }
}
// 접힌 달력 아래 목록이 화면 나머지를 채우고 그 안에서만 스크롤되게 한다
function fitDayList() {
  const dl = $('#daylist'); if (!dl) return;
  dl.style.height = ui.split ? Math.max(140, innerHeight - dl.getBoundingClientRect().top - parseFloat(getComputedStyle(document.body).paddingBottom)) + 'px' : '';
}
function monthNav(extra = '') {
  return `<div class="top">
    <button class="ghost" data-act="month" data-id="-1" aria-label="이전 달">◀</button>
    <div class="title">${ui.y}년 ${ui.m + 1}월</div>
    <button class="ghost" data-act="month" data-id="1" aria-label="다음 달">▶</button>
    <button class="fit" data-act="today">오늘</button>${extra}
  </div>`;
}
const backBar = title => `<div class="top"><button class="ghost" data-act="tab" data-id="cal" aria-label="뒤로">←</button><div class="title">${title}</div><span style="width:34px"></span></div>`;
function calSelect() {
  return `<select data-ch="ed" aria-label="사람 선택">${WHOS.map(id => `<option value="${id}" ${id === edId() ? 'selected' : ''}>${WHO[id]}</option>`).join('')}</select>`;
}
function gridDates(y, m) {
  const ws = S.settings.weekStart, first = new Date(y, m, 1), start = addDays(first, -((first.getDay() - ws + 7) % 7));
  const need = Math.ceil((dayDiff(start, new Date(y, m + 1, 0)) + 1) / 7);
  return Array.from({ length: (S.settings.sixWeeks ? 6 : need) * 7 }, (_, i) => addDays(start, i));
}
function monthPanel(y, m, cur) {
  const st = S.settings, tds = ymd(new Date()), dates = gridDates(y, m), ids = viewIds(), two = ids.length > 1;
  let cells = '';
  dates.forEach((d, i) => {
    const ds = ymd(d), hn = holidayName(d), out = d.getMonth() !== m;
    const cls = ['cell', out && 'out', ds === ui.sel && 'sel', ds === tds && 'today', d.getDay() === 0 && 'sun', d.getDay() === 6 && 'sat', hn && 'hol'].filter(Boolean).join(' ');
    const l = st.lunar ? lunar(d) : null, showL = l && (st.lunarAlways || l.d === 1 || l.d === 15);
    let bd = '', stk = '', ex = [], changed = false;
    for (const id of ids) {
      const cal = calOf(id), day = D(id)[ds] || {}, sid = out && !st.showAdjacent ? null : shiftOf(cal, ds);
      bd += badge(sid, true) || (two ? '<span class="badge gap"></span>' : '');
      if (day.sticker) stk += esc(day.sticker);
      const lt = S.leaveTypes.find(x => x.id === day.leave), ot = st.showOt ? S.otTypes.reduce((a, o) => a + (+(day.ot || {})[o.id] || 0), 0) : 0;
      if (lt || ot) ex.push((two ? WHO[id][0] + ' ' : '') + (lt ? esc(lt.name) : '') + (ot ? ' +' + ot + 'h' : ''));
      if (st.showChanged && ds in cal.overrides && cal.pattern && (cal.overrides[ds] || null) !== patternShift(cal, ds)) changed = true;
    }
    const ms = memosOn(ds);
    if (cpOn(ds).length) stk += '🎟️';
    if (ms.length) bd += `<span class="dots">${ms.slice(0, 5).map(m => `<i style="background:${esc(m.color)}"></i>`).join('')}</span>`;
    cells += `<div class="${cls}" data-act="pick" data-id="${ds}">
      <div class="hd"><span class="n">${d.getDate()}</span>${st.showWeekNo && i % 7 === 0 ? `<span class="wk">${weekNo(d)}주</span>` : ''}<span class="rt">${hn ? esc(hn) : showL ? (l.leap ? '윤' : '') + l.m + '.' + l.d : ''}</span></div>
      <div class="bd ${two ? 'two' : ''}">${bd}${stk ? `<span class="stk">${stk}</span>` : ''}${changed ? '<span class="chg"></span>' : ''}</div>
      ${ex.length ? `<div class="ex">${ex.join(' · ')}</div>` : ''}
      ${ms.slice(0, 2).map(m => `<div class="mm" style="background:${esc(m.color)};color:${textOn(m.color)}">${esc(m.text)}</div>`).join('')}${ms.length > 2 ? `<div class="ex">+${ms.length - 2}</div>` : ''}
    </div>`;
  });
  return `<div class="grid full" ${cur ? 'id="grid"' : 'aria-hidden="true"'} style="--rows:${dates.length / 7}">${cells}</div>`;
}
function viewCal() {
  const cal = curCal(), st = S.settings;
  const P = off => { const d = new Date(ui.y, ui.m + off, 1); return monthPanel(d.getFullYear(), d.getMonth(), !off); };
  const dow = Array.from({ length: 7 }, (_, i) => { const w = (i + st.weekStart) % 7; return `<div class="dow" style="${w === 0 ? 'color:var(--red)' : w === 6 ? 'color:var(--blue)' : ''}">${DOW[w]}</div>`; }).join(''), mk = `${ui.y}-${pad(ui.m + 1)}`;
  return `<div class="top caltop">
    <button class="ghost" data-act="menu-open" aria-label="메뉴">☰</button>
    <div class="title" data-act="today" title="오늘로 이동">${ui.y}. ${ui.m + 1}</div>
    <button class="ghost" data-act="month" data-id="-1" aria-label="이전 달">‹</button><button class="ghost" data-act="month" data-id="1" aria-label="다음 달">›</button>
    <button class="ghost" data-act="tab" data-id="memos" aria-label="메모 모아보기" title="메모 모아보기">📄</button>
    <button class="ghost" data-act="share-open" aria-label="함께 보기 · 공유" title="함께 보기 · 공유">🔗</button></div>
  <div class="who">${[['all', '함께'], ['tw', '태원'], ['yr', '예린']].map(([k, n]) => `<button class="${ui.who === k ? 'on' : ''}" data-act="who" data-id="${k}">${n}</button>`).join('')}${syBadge()}</div>
  <div class="grid">${dow}</div>
  <div id="pager" class="${ui.split ? 'fx' : ''}" style="--p:${ui.split ? 1 : 0}"><div id="track">${P(-1)}${P(0)}${P(1)}</div></div>
  <button class="handle" data-act="split" aria-label="달력 접기 · 펴기" title="달력 접기 · 펴기"></button>
  <div id="daylist" class="${ui.split ? '' : 'hid'}">${dayList()}</div>
  ${st.showMonthMemo && !ui.split ? `<input class="mmemo" data-ch="monthMemo" placeholder="월별 메모" aria-label="월별 메모" value="${esc(S.monthMemo[mk] || '')}">` : ''}
  ${ui.edit ? dayPanel(cal) + '<button class="pri" style="margin:0 10px 10px;width:calc(100% - 20px)" data-act="edit-mode">빠른 입력 끝내기</button>' : ''}`;
}
// 달력을 위로 올려 접으면 아래에 보이는, 고른 날의 근무와 메모
function dayList() {
  const cal = me(), ds = ui.sel, d = parse(ds), hn = holidayName(d), l = lunar(d), day = D(cal.id)[ds] || {}, t = typeById(shiftOf(cal, ds)), ms = memosOn(ds);
  const lt = S.leaveTypes.find(x => x.id === day.leave), ot = S.otTypes.reduce((a, o) => a + (+(day.ot || {})[o.id] || 0), 0);
  const extra = [lt && esc(lt.name), ot && '연장 ' + ot + '시간', day.sticker && esc(day.sticker)].filter(Boolean).join(' · ');
  return `<div class="dlh"><b>${d.getMonth() + 1}. ${d.getDate()}. ${DOW[d.getDay()]}</b><span class="sub">음력 ${l.leap ? '윤' : ''}${l.m}. ${l.d}.${hn ? ' · ' + esc(hn) : ''}</span><button class="fit" data-act="memo-new">+ 메모</button></div>
  <div class="dl" data-act="day-open"><div class="dlt">근무</div><i style="background:${t ? esc(t.color) : 'var(--line)'}"></i><div class="dlb"><b>${t ? esc(t.name) : '근무 없음'}</b>${t && !t.off ? `<div class="sub">${t.start} ~ ${t.end}</div>` : ''}${extra ? `<div class="sub">${extra}</div>` : ''}</div></div>
  ${ms.map(m => `<div class="dl" data-act="memo-edit" data-id="${m.id}"><div class="dlt">${m.allDay ? '종일' : esc(m.start) + (m.end ? `<span>${esc(m.end)}</span>` : '')}</div><i style="background:${esc(m.color)}"></i><div class="dlb"><b class="${m.todo && m.done && m.done[ds] ? 'done' : ''}">${esc(m.text)}</b><div class="sub">${m.who === 'all' ? '함께' : WHO[m.who]}${m.label ? ' · ' + esc(m.label) : ''}${m.repeat && m.repeat.kind !== 'none' ? ' · 반복' : ''}</div></div></div>`).join('') || (cpOn(ds).length ? '' : '<div class="dl none"><div class="sub">메모가 없습니다</div></div>')}${cpRows(ds)}`;
}
function dayPanel(cal) {
  const d = parse(ui.sel), ds = ui.sel, cur = shiftOf(cal, ds), day = D(cal.id)[ds] || {}, all = false;
  const l = lunar(d), hn = holidayName(d), isOv = ds in cal.overrides, info = dayInfo(cal, ds), t = info.t;
  let h = `<div class="card">
    <div class="row"><button class="ghost fit" data-act="day" data-id="-1" aria-label="이전 날">‹</button>
      <h2 style="margin:0">${d.getMonth() + 1}월 ${d.getDate()}일 (${DOW[d.getDay()]}) ${all ? '' : badge(cur) + ' ' + esc(day.sticker || '')}</h2>
      <button class="fit" data-act="sticker-open" aria-label="스티커">🙂</button>
      <button class="ghost fit" data-act="day" data-id="1" aria-label="다음 날">›</button></div>
    <div class="sub">음력 ${l.leap ? '윤' : ''}${l.m}월 ${l.d}일${hn ? ' · ' + esc(hn) : ''}${t && !t.off ? ` · 🕒 ${t.start}~${t.end}` : ''}${isOv ? ' · 직접 지정' : ''}</div>`;
  if (all) h += `<div class="both">${WHOS.map(id => `<span>${WHO[id]} ${badge(shiftOf(calOf(id), ds))} ${esc((D(id)[ds] || {}).sticker || '')}</span>`).join('')}</div>`;
  if (ui.edit || ui.dayTab === 'pay') ui.dayTab = 'shift';
  if (!ui.edit) h += `<div class="subtabs">${[['memo', '메모'], ['shift', '근무']].map(([k, n]) => `<button class="${ui.dayTab === k ? 'on' : ''}" data-act="day-tab" data-id="${k}">${n}</button>`).join('')}</div>`;
  if (ui.dayTab === 'shift') {
    if (all) h += `<div class="who in"><span class="sub">누구 근무를 입력할까요?</span>${WHOS.map(id => `<button class="${cal.id === id ? 'on' : ''}" data-act="ed" data-id="${id}">${WHO[id]}</button>`).join('')}</div>`;
    h += `<h3>${ui.edit ? '빠른 입력: 근무를 누르면 다음 날로 넘어갑니다' : '근무 선택'}</h3><div class="chips">`
      + S.types.filter(x => !x.hidden || x.id === cur).map(x => `<button class="chip ${x.id === cur ? 'cur' : ''}" style="background:${esc(x.color)};color:${textOn(x.color)}" data-act="set-shift" data-id="${x.id}">${esc(x.name)}</button>`).join('')
      + `<button class="chip plain" data-act="set-shift" data-id="">없음</button>${isOv ? '<button class="chip plain" data-act="set-shift" data-id="__auto">패턴으로</button>' : ''}
      ${cal.pattern && !ui.edit ? '<button class="chip plain" data-act="push-day" title="이 날부터 패턴을 하루 미룹니다">» 미루기</button>' : ''}</div>`;
    if (!ui.edit) h += `<h3>근태</h3><div class="chips">${S.leaveTypes.map(x => `<button class="chip plain ${day.leave === x.id ? 'on' : ''}" data-act="set-leave" data-id="${x.id}">${esc(x.name)}</button>`).join('')}</div>
      <h3>연장근무 (시간)</h3>${S.otTypes.map(o => `<div class="row" style="margin-bottom:6px"><span>${esc(o.name)}</span><input type="number" min="0" step="0.5" class="fit" style="width:100px" data-ch="ot" data-id="${o.id}" value="${esc((day.ot || {})[o.id] || '')}" placeholder="0" aria-label="${esc(o.name)} 시간"></div>`).join('')}`;
  } else {
    h += `<div class="list">${memosOn(ds).map(m => memoHtml(m, ds)).join('') || (cpOn(ds).length ? '' : '<div class="sub">메모가 없습니다</div>')}</div>${cpRows(ds)}<button class="pri" style="width:100%;margin-top:8px" data-act="memo-new">+ 새 메모</button>`;
  }
  return h + '</div>';
}
function viewNow() {
  const cal = curCal(), d = parse(ui.sel), ds = ui.sel, info = dayInfo(cal, ds), t = info.t, ws = S.settings.weekStart;
  const s0 = addDays(d, -((d.getDay() - ws + 7) % 7)), tds = ymd(new Date());
  const strip = Array.from({ length: 7 }, (_, i) => addDays(s0, i)).map(x => `<div class="${ymd(x) === ds ? 'sel' : ''}" data-act="pick" data-id="${ymd(x)}"><div style="${x.getDay() === 0 || holidayName(x) ? 'color:var(--red)' : x.getDay() === 6 ? 'color:var(--blue)' : ''};${ymd(x) === tds ? 'font-weight:800' : ''}">${x.getDate()}</div>${badge(shiftOf(cal, ymd(x)))}</div>`).join('');
  const next = [1, 2, 3].map(i => addDays(d, i)).map(x => `${x.getMonth() + 1}/${x.getDate()} ${badge(shiftOf(cal, ymd(x)))}`).join(' &nbsp; ');
  return `${ddStrip()}<div class="card"><div class="strip">${strip}</div></div>
  <div class="card center"><div class="row"><button class="ghost fit" data-act="day" data-id="-1" aria-label="이전 날">‹</button>
    <div>${badge(shiftOf(cal, ds))}<div class="big">${pad(d.getMonth() + 1)}.${pad(d.getDate())} (${DOW[d.getDay()]})</div><div class="sub">${esc(cal.name)}${t ? ' · ' + esc(t.name) : ''}${holidayName(d) ? ' · ' + esc(holidayName(d)) : ''}${(D(cal.id)[ds] || {}).sticker ? ' ' + esc(D(cal.id)[ds].sticker) : ''}</div></div>
    <button class="ghost fit" data-act="day" data-id="1" aria-label="다음 날">›</button></div>
    <div class="list" style="text-align:left;margin-top:10px">
      <div><span class="grow">🕒 근무 시간</span><b>${t && !t.off ? `${t.start}~${t.end} (${hrs(info.work)})` : '근무 정보가 없어요'}</b></div>
      <div><span class="grow">근태</span><b>${info.lt ? esc(info.lt.name) : '-'}</b></div>
      <div><span class="grow">다음 3일</span><span>${next}</span></div></div></div>
  <div class="card"><h2>메모</h2><div class="list">${memosOn(ds).map(m => memoHtml(m, ds)).join('') || '<div class="sub">메모가 없습니다</div>'}</div>
    <button class="pri" style="width:100%;margin-top:8px" data-act="memo-new">+ 새 메모</button></div>`;
}
function alarmDesc(a) {
  const sh = a.shiftIds.map(id => (typeById(id) || {}).short).filter(Boolean).join('·'), dw = a.dows.length === 7 ? '매일' : a.dows.slice().sort().map(i => DOW[i]).join('');
  return `${sh ? sh + ' 근무' : '근무 무관'} ${sh ? (a.cond === 'or' ? '또는' : '이면서') : '·'} ${dw} · ${{ 0: '당일', '-1': '전날', 1: '다음날' }[a.day]}`;
}
function viewAlarm() {
  return `<div class="top"><button class="ghost" data-act="tab" data-id="set" aria-label="뒤로">←</button><div class="title">알람</div><button class="pri fit" data-act="alarm-new">+ 알람</button></div>
  <div class="card"><label class="chk"><input type="checkbox" data-ch="set" data-k="alarms" ${S.settings.alarms ? 'checked' : ''}>알람 사용</label>
    <div class="sub">이 앱이 열려 있을 때 알림이 옵니다. 완전히 닫혀 있으면 울리지 않습니다.</div>
    <button style="margin-top:8px" data-act="alarm-test">테스트 알림 보내기</button></div>
  <div class="card"><div class="list">${S.alarms.map(a => `<div><input type="checkbox" class="fit" data-ch="alarm-on" data-id="${a.id}" ${a.on ? 'checked' : ''} aria-label="알람 켜기">
    <span class="grow" data-act="alarm-edit" data-id="${a.id}" style="cursor:pointer"><b style="font-size:calc(20px*var(--ts))">${esc(a.time)}</b> ${esc(a.memo || '')}<div class="sub">${esc(alarmDesc(a))}</div></span></div>`).join('') || '<div class="sub">근무별 알람을 추가해 보세요. 예: 주간 근무 날 05:30, 야간 근무 전날 21:00</div>'}</div></div>`;
}
function viewMemos() {
  const labels = [...new Set(S.memos.map(m => m.label).filter(Boolean))], q = ui.q.trim().toLowerCase();
  const rows = monthDates(ui.y, ui.m).map(d => {
    const ds = ymd(d), ms = memosOn(ds).filter(m => (!ui.label || m.label === ui.label) && (!q || m.text.toLowerCase().includes(q)));
    if (!ms.length) return '';
    return `<div style="align-items:flex-start"><span class="fit" style="width:74px;cursor:pointer" data-act="goto-day" data-id="${ds}"><b>${d.getDate()} ${DOW[d.getDay()]}</b> ${viewIds().map(id => badge(shiftOf(calOf(id), ds), true)).join('')}</span><span class="grow list">${ms.map(m => memoHtml(m, ds)).join('')}</span></div>`;
  }).join('');
  return `${backBar('메모')}${monthNav()}
  <div class="card"><div class="row"><input data-ch="q" value="${esc(ui.q)}" placeholder="메모 검색"><select data-ch="label" class="fit" style="width:120px" aria-label="라벨"><option value="">모든 라벨</option>${labels.map(l => `<option ${l === ui.label ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></div>
    <div class="list" style="margin-top:8px">${rows || '<div class="sub">이 달에 해당하는 메모가 없습니다</div>'}</div></div>`;
}
function viewSet() {
  const s = S.settings;
  const num = (k, label, step) => `<div><label>${label}</label><input type="number" step="${step}" min="0" data-ch="set" data-k="${k}" value="${esc(s[k])}"></div>`;
  const chk = (k, label) => `<label class="chk"><input type="checkbox" data-ch="set" data-k="${k}" ${s[k] ? 'checked' : ''}>${label}</label>`;
  const sel = (k, label, opts) => `<div><label>${label}</label><select data-ch="set" data-k="${k}">${opts.map(([v, n]) => `<option value="${v}" ${String(s[k]) === String(v) ? 'selected' : ''}>${n}</option>`).join('')}</select></div>`;
  return `<div class="card"><h2>함께 보기</h2>
    <div class="row"><div><label>이 폰을 쓰는 사람</label><select data-ch="mine">${WHOS.map(id => `<option value="${id}" ${id === mine() ? 'selected' : ''}>${WHO[id]}</option>`).join('')}</select></div><div><label>실시간 공유</label><button style="width:100%" data-act="sync-open">${SY ? '연결됨 · 관리' : '연결하기'}</button></div></div>
    <div class="sub" style="margin-top:6px">근무는 태원 근무 하나를 함께 보고, 메모는 누구 것인지 나눠 적습니다. 새 메모는 이 폰을 쓰는 사람 것으로 시작합니다.</div></div>
  <div class="card"><h2>근무 캘린더</h2>
    <button style="width:100%" data-act="cal-edit" data-id="tw">패턴 · 미루기 편집</button>
    <button class="${ui.edit ? 'on' : ''}" style="width:100%;margin-top:8px" data-act="edit-mode">✏️ 하루씩 빠른 입력 ${ui.edit ? '끄기' : '켜기'}</button>
    <div class="sub" style="margin-top:6px">빠른 입력을 켜면 달력으로 이동하고, 근무를 누를 때마다 다음 날로 넘어갑니다.</div></div>
  <div class="card"><h2>근무 종류</h2>
    <div class="list">${S.types.map((t, i) => `<div style="${t.hidden ? 'opacity:.45' : ''}">${badge(t.id)}<span class="grow">${esc(t.name)}<div class="sub">${t.off ? '휴무' : `${t.start}~${t.end} · 휴게 ${t.breakMin}분`}${t.hidden ? ' · 감춤' : ''}</div></span>
      <button class="ghost fit" data-act="type-move" data-id="${t.id}" data-x="-1" aria-label="위로" ${i ? '' : 'disabled'}>↑</button><button class="ghost fit" data-act="type-move" data-id="${t.id}" data-x="1" aria-label="아래로" ${i < S.types.length - 1 ? '' : 'disabled'}>↓</button>
      <button class="fit" data-act="type-edit" data-id="${t.id}">편집</button></div>`).join('')}</div>
    <button class="pri" style="margin-top:10px;width:100%" data-act="type-new">+ 근무 종류 추가</button></div>
  <div class="card"><h2>근태 종류</h2><div class="list">${S.leaveTypes.map(x => `<div><span class="grow">${esc(x.name)}<div class="sub">연차 ${x.days}일 차감 · ${x.paid ? '유급' : '무급'}</div></span><button class="ghost danger fit" data-act="leave-del" data-id="${x.id}" aria-label="삭제">✕</button></div>`).join('')}</div>
    <div class="row"><input id="lvName" placeholder="이름 (예: 교육)"><input id="lvDays" type="number" step="0.5" min="0" value="0" class="fit" style="width:70px" aria-label="차감 일수"><label class="chk fit"><input type="checkbox" id="lvPaid">유급</label><button class="fit pri" data-act="leave-add">추가</button></div></div>
  <div class="card"><h2>연장근무 종류</h2><div class="list">${S.otTypes.map(x => `<div><span class="grow">${esc(x.name)}</span><button class="ghost danger fit" data-act="ot-del" data-id="${x.id}" aria-label="삭제">✕</button></div>`).join('')}</div>
    <div class="row"><input id="otName" placeholder="이름 (예: 휴일 연장)"><button class="fit pri" data-act="ot-add">추가</button></div></div>
  <div class="card"><h2>화면</h2>
    <button style="width:100%;margin-bottom:10px" data-act="tab" data-id="alarm">⏰ 알람 · 메모 알림 설정</button>
    <div class="row">${sel('firstTab', '첫 화면', [['cal', '달력'], ['now', '오늘'], ['menu', '메뉴']])}${sel('theme', '화면 모드', [['auto', '기기 설정'], ['light', '라이트'], ['dark', '다크']])}</div>
    <div class="row">${sel('shape', '근무 배지 모양', [['square', '네모'], ['circle', '원']])}${sel('fontScale', '근무 글자 크기', [[1, '1'], [2, '2'], [3, '3']])}</div>
    <div class="row">${sel('textSize', '앱 글자 크기', [[0, '아주 작게'], [1, '작게'], [2, '보통 (기본)'], [3, '크게'], [4, '더 크게'], [5, '아주 크게']])}<div></div></div></div>
  <div class="card"><h2>달력</h2>
    <div class="row">${sel('weekStart', '시작 요일', [[0, '일요일'], [1, '월요일']])}${sel('lunarAlways', '음력 표시 주기', [['', '보통 (1·15일)'], ['1', '항상']])}</div>
    ${chk('sixWeeks', '달력 6주 고정')}${chk('showMonthMemo', '월별 메모')}${chk('showAdjacent', '이전 / 다음달 근무')}${chk('showOt', '연장근무 표시')}${chk('showWeekNo', '주차 표시')}${chk('lunar', '음력 표시')}${chk('holidays', '공휴일 표시')}${chk('showChanged', '변경 근무 강조')}</div>
  <div class="card"><h2>연차</h2><div class="row">${num('leaveTotal', '연간 연차(일)', 0.5)}<div></div></div></div>
  <div class="card"><h2>외부 캘린더</h2>
    <div class="sub">현재 달부터 1년치 근무와 메모를 .ics 파일로 내보내 구글/애플/삼성 캘린더에 넣거나, .ics 일정을 메모로 가져옵니다.</div>
    <div class="row" style="margin-top:8px"><button data-act="ics-export">.ics 내보내기</button><button data-act="ics-import">.ics 가져오기</button></div></div>
  <div class="card"><h2>백업 · 복원</h2>
    <div class="row"><button data-act="backup">백업 파일 저장</button><button data-act="restore">백업에서 복원</button></div>
    <button class="danger" style="margin-top:10px;width:100%" data-act="reset">앱 초기화</button></div>`;
}

/* ===== 대화상자 ===== */
function modal(html) { const d = $('#dlg'); modalKind = 'other'; d.classList.remove('sheet'); d.innerHTML = html; if (!d.open) d.showModal(); }
function closeModal() { const d = $('#dlg'); if (d.open) d.close(); d.innerHTML = ''; draft = null; draftKind = ''; modalKind = ''; }
const typeChips = (ids, act) => S.types.map(t => `<button class="chip" style="background:${esc(t.color)};color:${textOn(t.color)};opacity:${ids.includes(t.id) ? 1 : .3}" data-act="${act}" data-id="${t.id}">${esc(t.short)}</button>`).join('');
const dowChips = (dows, act) => `<div class="chips dowpick">${DOW.map((n, i) => `<button class="${dows.includes(i) ? 'on' : ''}" data-act="${act}" data-id="${i}">${n}</button>`).join('')}</div>`;
const toggle = (arr, v) => { const i = arr.indexOf(v); if (i >= 0) arr.splice(i, 1); else arr.push(v); };
function calModal() {
  const c = draft, p = c.pattern || { seq: [], start: ui.sel, startIndex: 0 };
  modal(`<h2>근무 패턴</h2>
    <h3>반복 패턴</h3>
    <select data-ch="preset"><option value="">기본 패턴에서 고르기…</option>${PRESETS.map((x, i) => `<option value="${i}">${esc(x.name)}</option>`).join('')}</select>
    <label>패턴 순서 (${p.seq.length}일 주기) — 아래 근무를 눌러 순서대로 추가</label>
    <div class="seq">${p.seq.map(id => badge(id)).join('') || '<span class="sub">패턴 없음 (하루씩 직접 입력)</span>'}</div>
    <div class="chips" style="margin-top:6px">${S.types.filter(t => !t.hidden).map(t => `<button class="chip" style="background:${esc(t.color)};color:${textOn(t.color)}" data-act="seq-add" data-id="${t.id}">${esc(t.short)}</button>`).join('')}
      <button class="chip plain" data-act="seq-pop">⌫</button><button class="chip plain" data-act="seq-clear">비우기</button></div>
    <div class="row"><div><label>패턴 시작일</label><input type="date" id="pStart" value="${esc(p.start)}"></div>
      <div><label>시작일의 순번</label><select id="pIdx">${(p.seq.length ? p.seq : [null]).map((id, i) => `<option value="${i}" ${i === (p.startIndex || 0) ? 'selected' : ''}>${i + 1}번째${id ? ' (' + esc((typeById(id) || {}).short || '-') + ')' : ''}</option>`).join('')}</select></div></div>
    <h3>근무 미루기</h3>
    <div class="list">${c.pushes.map((x, i) => `<div><span class="grow">${esc(x.date)}부터 ${x.days}일 미룸</span><button class="ghost danger" data-act="push-del" data-id="${i}">✕</button></div>`).join('') || '<div class="sub">미룬 근무가 없습니다</div>'}</div>
    <div class="row"><input type="date" id="psDate" value="${esc(ui.sel)}" aria-label="미루기 시작일"><input type="number" id="psDays" min="1" value="1" class="fit" style="width:70px" aria-label="미룰 일수"><button class="fit" data-act="push-add">미루기 추가</button></div>
    <div class="row" style="margin-top:16px"><button data-act="close">취소</button><button class="pri" data-act="cal-save">저장</button></div>`);
}
function syncCal() {
  const c = draft;
  c.pattern = c.pattern || { seq: [], start: ui.sel, startIndex: 0 };
  c.pattern.start = $('#pStart').value || ui.sel;
  c.pattern.startIndex = Math.min(+$('#pIdx').value || 0, Math.max(0, c.pattern.seq.length - 1));
}
function typeModal() {
  const t = draft, isNew = !typeById(t.id);
  modal(`<h2>${isNew ? '근무 종류 추가' : '근무 종류 편집'}</h2>
    <div class="row"><div><label>이름</label><input id="tName" value="${esc(t.name)}"></div><div class="fit" style="width:80px"><label>약칭</label><input id="tShort" maxlength="3" value="${esc(t.short)}"></div><div class="fit" style="width:70px"><label>색</label><input type="color" id="tColor" value="${esc(t.color)}"></div></div>
    <div class="row" style="margin-top:10px"><label class="chk"><input type="checkbox" id="tOff" ${t.off ? 'checked' : ''}>휴무(근무시간 없음)</label><label class="chk"><input type="checkbox" id="tHidden" ${t.hidden ? 'checked' : ''}>선택 목록에서 감추기</label></div>
    <label class="chk"><input type="checkbox" id="tPlain" ${t.plain ? 'checked' : ''}>배경 없이 글자만 표시</label>
    <h3>근무 시간</h3>
    <div class="row"><div><label>시작 시각</label><input type="time" id="tStart" value="${esc(t.start)}"></div><div><label>종료 시각</label><input type="time" id="tEnd" value="${esc(t.end)}"></div><div><label>휴게(분)</label><input type="number" id="tBreak" min="0" value="${esc(t.breakMin)}"></div></div>
    <div class="sub">시작과 종료가 같으면 24시간 근무로 계산합니다.</div>
    <div class="row" style="margin-top:16px">${!isNew ? '<button class="danger fit" data-act="type-del">삭제</button>' : ''}<button data-act="close">취소</button><button class="pri" data-act="type-save">저장</button></div>`);
}
function memoModal() {
  const m = draft, isNew = !S.memos.some(x => x.id === m.id), r = m.repeat;
  modal(`<h2>${isNew ? '새 메모' : '메모'} <span class="sub">${esc(m.date)}</span></h2>
    <textarea id="mText" placeholder="메모를 입력하세요">${esc(m.text)}</textarea>
    <div class="who in"><span class="sub">누구 일정</span>${[['tw', '태원'], ['yr', '예린'], ['all', '함께']].map(([k, n]) => `<button class="${m.who === k ? 'on' : ''}" data-act="memo-who" data-id="${k}">${n}</button>`).join('')}</div>
    <label>색</label><div class="chips">${COLORS.map(c => `<button class="chip ${c === m.color ? 'cur' : ''}" style="background:${c};width:34px;height:30px" data-act="memo-color" data-id="${c}" aria-label="색 ${c}"></button>`).join('')}</div>
    <div class="row"><div><label>URL</label><input id="mUrl" value="${esc(m.url)}" placeholder="http://"></div><div><label>라벨</label><input id="mLabel" value="${esc(m.label)}" list="lbls" placeholder="기본"><datalist id="lbls">${[...new Set(['기본', '업무', '개인', '중요', ...S.memos.map(x => x.label).filter(Boolean)])].map(l => `<option value="${esc(l)}">`).join('')}</datalist></div></div>
    <div class="row" style="margin-top:8px"><label class="chk"><input type="checkbox" id="mTodo" ${m.todo ? 'checked' : ''}>할 일</label><label class="chk"><input type="checkbox" id="mAll" ${m.allDay ? 'checked' : ''}>하루 종일</label></div>
    <div class="row"><div><label>날짜</label><input type="date" id="mDate" value="${esc(m.date)}"></div><div><label>시작</label><input type="time" id="mStart" value="${esc(m.start)}"></div><div><label>종료</label><input type="time" id="mEnd" value="${esc(m.end)}"></div></div>
    <div class="row"><div><label>알림</label><select id="mAlarm">${[['', '없음'], ['0', '정시'], ['10', '10분 전'], ['30', '30분 전'], ['60', '1시간 전']].map(([v, n]) => `<option value="${v}" ${String(m.alarm ?? '') === v ? 'selected' : ''}>${n}</option>`).join('')}</select></div>
      <div><label>반복</label><select data-ch="memo-rep">${[['none', '반복 안 함'], ['shift', '근무에 반복'], ['dow', '요일에 반복'], ['date', '날짜에 반복(매월)'], ['year', '매년 반복 (양력)'], ['lyear', '매년 반복 (음력)']].map(([v, n]) => `<option value="${v}" ${r.kind === v ? 'selected' : ''}>${n}</option>`).join('')}</select></div></div>
    ${r.kind === 'shift' ? `<label>반복할 근무</label><div class="chips">${typeChips(r.ids, 'memo-rep-type')}</div>` : r.kind === 'dow' ? `<label>반복할 요일</label>${dowChips(r.dows, 'memo-rep-dow')}` : r.kind === 'year' ? `<div class="sub" style="margin-top:6px">매년 ${parse(m.date).getMonth() + 1}월 ${parse(m.date).getDate()}일에 표시됩니다.</div>` : r.kind === 'lyear' ? `<div class="sub" style="margin-top:6px">매년 음력 ${lunarOf(m.date).m}월 ${lunarOf(m.date).d}일에 표시됩니다. 위 날짜에는 올해 양력 날짜를 넣어 주세요.</div>` : ''}
    <div class="row" style="margin-top:16px">${!isNew ? '<button class="danger fit" data-act="memo-del">삭제</button>' : ''}<button data-act="close">취소</button><button class="pri" data-act="memo-save">저장</button></div>`);
}
function syncMemo() {
  Object.assign(draft, { text: $('#mText').value, url: $('#mUrl').value.trim(), label: $('#mLabel').value.trim(), todo: $('#mTodo').checked, allDay: $('#mAll').checked, date: $('#mDate').value || draft.date, start: $('#mStart').value || '09:00', end: $('#mEnd').value, alarm: $('#mAlarm').value });
}
function alarmModal() {
  const a = draft, isNew = !S.alarms.some(x => x.id === a.id);
  modal(`<h2>알람 설정</h2>
    <div class="row"><div><label>시각</label><input type="time" id="aTime" value="${esc(a.time)}" style="font-size:calc(22px*var(--ts))"></div><div><label>알람 메모</label><input id="aMemo" value="${esc(a.memo)}" placeholder="예: 출근 준비"></div></div>
    <label>근무에 반복 (선택 안 하면 근무와 무관)</label><div class="chips">${typeChips(a.shiftIds, 'alarm-type')}</div>
    <label>요일에 반복</label>${dowChips(a.dows, 'alarm-dow')}
    <div class="row"><div><label>알람 조건</label><select id="aCond"><option value="and" ${a.cond === 'and' ? 'selected' : ''}>근무 이면서 요일</option><option value="or" ${a.cond === 'or' ? 'selected' : ''}>근무 또는 요일</option></select></div>
      <div><label>알람일</label><select id="aDay"><option value="0" ${a.day === 0 ? 'selected' : ''}>근무 당일</option><option value="-1" ${a.day === -1 ? 'selected' : ''}>근무 전날</option><option value="1" ${a.day === 1 ? 'selected' : ''}>근무 다음날</option></select></div></div>
    <div class="row" style="margin-top:16px">${!isNew ? '<button class="danger fit" data-act="alarm-del">삭제</button>' : ''}<button data-act="close">취소</button><button class="pri" data-act="alarm-save">저장</button></div>`);
}
function syncAlarm() { Object.assign(draft, { time: $('#aTime').value || '06:00', memo: $('#aMemo').value.trim(), cond: $('#aCond').value, day: +$('#aDay').value }); }

// 캡처로 보내기: 이번 달 달력을 이미지로 그린다
function captureMonth(cal) {
  const ds = gridDates(ui.y, ui.m), rows = ds.length / 7, W = 700, cw = 100, ch = 96, top = 110, c = document.createElement('canvas');
  c.width = W; c.height = top + rows * ch + 16;
  const g = c.getContext('2d'), font = (px, b) => g.font = `${b ? '700 ' : ''}${px}px "Malgun Gothic",sans-serif`;
  g.fillStyle = '#fff'; g.fillRect(0, 0, W, c.height); g.textBaseline = 'middle';
  g.fillStyle = '#1c2230'; font(30, 1); g.textAlign = 'left'; g.fillText(`${ui.y}년 ${ui.m + 1}월`, 20, 38);
  font(18); g.fillStyle = '#7a8394'; g.textAlign = 'right'; g.fillText(cal.name, W - 20, 40);
  g.textAlign = 'center';
  for (let i = 0; i < 7; i++) { const dw = (i + S.settings.weekStart) % 7; g.fillStyle = dw === 0 ? '#e5484d' : dw === 6 ? '#2f6fed' : '#7a8394'; font(16); g.fillText(DOW[dw], i * cw + cw / 2, 88); }
  ds.forEach((d, i) => {
    const x = (i % 7) * cw, y = top + Math.floor(i / 7) * ch, out = d.getMonth() !== ui.m, hn = holidayName(d), t = typeById(shiftOf(cal, ymd(d)));
    g.globalAlpha = out ? 0.3 : 1; g.strokeStyle = '#e4e7ee'; g.strokeRect(x + .5, y + .5, cw, ch);
    g.fillStyle = d.getDay() === 0 || hn ? '#e5484d' : d.getDay() === 6 ? '#2f6fed' : '#1c2230'; font(17, 1); g.fillText(d.getDate(), x + cw / 2, y + 18);
    if (hn) { font(11); g.fillText(hn, x + cw / 2, y + 36, cw - 6); }
    if (t && t.plain) { g.fillStyle = t.color; font(20, 1); g.fillText(t.short, x + cw / 2, y + 67); }
    else if (t) {
      g.fillStyle = t.color; g.beginPath();
      if (S.settings.shape === 'circle') g.arc(x + cw / 2, y + 66, 20, 0, 7); else g.roundRect(x + cw / 2 - 26, y + 48, 52, 36, 9);
      g.fill(); g.fillStyle = textOn(t.color); font(18, 1); g.fillText(t.short, x + cw / 2, y + 67);
    }
  });
  g.globalAlpha = 1;
  return c;
}

/* ===== 외부 캘린더(.ics) ===== */
const icsEsc = s => String(s).replace(/[\\;,]/g, c => '\\' + c).replace(/\n/g, '\\n');
function buildICS(cal) {
  const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//shiftcal//KO', 'CALSCALE:GREGORIAN'];
  const stamp = new Date().toISOString().replace(/[-:]|\.\d+/g, '');
  const dt = d => `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}T${pad(d.getHours())}${pad(d.getMinutes())}00`;
  const dOnly = d => ymd(d).replace(/-/g, '');
  const ev = (uidv, lines) => L.push('BEGIN:VEVENT', `UID:${uidv}@shiftcal`, `DTSTAMP:${stamp}`, ...lines, 'END:VEVENT');
  const allDay = (d, title) => [`DTSTART;VALUE=DATE:${dOnly(d)}`, `DTEND;VALUE=DATE:${dOnly(addDays(d, 1))}`, `SUMMARY:${icsEsc(title)}`];
  const s = new Date(ui.y, ui.m, 1);
  for (let i = 0; i < 366; i++) {
    const d = addDays(s, i), ds = ymd(d), t = typeById(shiftOf(cal, ds));
    if (t && t.off) ev(`${ds}-s-${cal.id}`, allDay(d, t.name));
    else if (t) {
      const st = mins(t.start); let dur = (mins(t.end) - st + 1440) % 1440; if (!dur) dur = 1440;
      const a = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, st);
      ev(`${ds}-s-${cal.id}`, [`DTSTART:${dt(a)}`, `DTEND:${dt(new Date(a.getTime() + dur * 6e4))}`, `SUMMARY:${icsEsc(t.name + ' 근무')}`]);
    }
    for (const m of memosOn(ds, cal.id)) {
      if (m.allDay) { ev(`${ds}-${m.id}`, allDay(d, m.text)); continue; }
      const a = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, mins(m.start)), b = m.end && mins(m.end) > mins(m.start) ? new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, mins(m.end)) : new Date(a.getTime() + 36e5);
      ev(`${ds}-${m.id}`, [`DTSTART:${dt(a)}`, `DTEND:${dt(b)}`, `SUMMARY:${icsEsc(m.text)}`]);
    }
  }
  L.push('END:VCALENDAR');
  return L.join('\r\n');
}
function parseICS(text) {
  const out = [];
  let cur = null;
  for (const ln of text.replace(/\r?\n[ \t]/g, '').split(/\r?\n/)) {
    if (ln === 'BEGIN:VEVENT') cur = {};
    else if (ln === 'END:VEVENT') { if (cur && cur.date && cur.title) out.push(cur); cur = null; }
    else if (cur) {
      const i = ln.indexOf(':'); if (i < 0) continue;
      const k = ln.slice(0, i).split(';')[0].toUpperCase(), v = ln.slice(i + 1);
      if (k === 'SUMMARY') cur.title = v.replace(/\\n/gi, ' ').replace(/\\([\\;,])/g, '$1');
      if (k === 'DTSTART') {
        const m = v.match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?/);
        if (!m) continue;
        if (m[4] == null) { cur.date = `${m[1]}-${m[2]}-${m[3]}`; cur.time = ''; }
        else {
          const d = m[7] ? new Date(Date.UTC(+m[1], m[2] - 1, +m[3], +m[4], +m[5])) : new Date(+m[1], m[2] - 1, +m[3], +m[4], +m[5]);
          cur.date = ymd(d); cur.time = `${pad(d.getHours())}:${pad(d.getMinutes())}`;
        }
      }
    }
  }
  return out;
}
function pickFile(accept, cb) {
  const f = $('#file'); f.accept = accept; f.value = '';
  f.onchange = () => { const file = f.files[0]; if (!file) return; const r = new FileReader(); r.onload = () => cb(String(r.result)); r.readAsText(file); };
  f.click();
}
const newMemo = (date, over) => ({ id: uid(), who: memoWho(), date, text: '', color: COLORS[0], url: '', todo: false, done: {}, label: '', allDay: false, start: '13:00', end: '14:00', alarm: '', repeat: { kind: 'none', ids: [], dows: [] }, ...over });

/* ===== 알람 ===== */
function notify(title, body) {
  toast(`🔔 ${title} — ${body}`);
  if ('Notification' in window && Notification.permission === 'granted') {
    try { new Notification(title, { body, icon: 'icon.svg' }); }
    catch (e) { navigator.serviceWorker && navigator.serviceWorker.ready.then(r => r.showNotification(title, { body, icon: 'icon.svg' })); }
  }
}
// R(울리는 날)에 이 알람이 해당하는지
function alarmMatches(a, R) {
  const sd = addDays(R, a.day === -1 ? 1 : a.day === 1 ? -1 : 0), okD = a.dows.includes(R.getDay());
  if (!a.shiftIds.length) return okD;
  const okS = a.shiftIds.includes(shiftOf(me(), ymd(sd)));
  return a.cond === 'or' ? okS || okD : okS && okD;
}
function dueAlarms(now) {
  const out = [], ds = ymd(now), at = t => new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, t), due = t => { const late = now - at(t); return late >= 0 && late < 10 * 6e4; };
  for (const a of S.alarms) if (a.on && due(mins(a.time)) && alarmMatches(a, now)) out.push({ key: `a|${a.id}|${ds}|${a.time}`, title: `${a.time} 알람`, body: a.memo || (typeById(shiftOf(me(), ds)) || { name: '근무 없음' }).name });
  for (const m of memosOn(ds, mine())) if (!m.allDay && m.alarm !== '' && m.alarm != null && due(mins(m.start) - +m.alarm)) out.push({ key: `m|${m.id}|${ds}`, title: '메모 알림', body: `${m.start} ${m.text}` });
  return out;
}
function alarmTick() {
  if (!S.settings.alarms) return;
  const fired = JSON.parse(localStorage.getItem(KEY + '.fired') || '[]');
  for (const a of dueAlarms(new Date())) { if (fired.includes(a.key)) continue; fired.push(a.key); notify(a.title, a.body); }
  localStorage.setItem(KEY + '.fired', JSON.stringify(fired.slice(-50)));
}

/* ===== 함께 보기: 실시간 동기화 (Firebase Realtime Database, REST + 스트리밍) =====
   두 폰이 /books/<비밀 방 번호> 아래의 같은 데이터를 본다. 방 번호는 48자리 난수라 연결 링크를 가진 사람만 접근할 수 있다.
   달력 내용을 항목(근무 종류, 사람별 패턴, 날짜별 근무, 메모 …)으로 잘게 나눠 항목마다 수정 시각을 비교하고, 더 최근 것이 이긴다.
   화면·알람 같은 설정은 폰마다 따로 둔다. */
const SKEY = KEY + '.sync', MKEY = KEY + '.meta';
let SY = null, meta = {}, es = null, mirror = null, gotSnap = false, syState = 'wait', pushT = null, pushing = false, retryT = null, laterT = null;
try { SY = JSON.parse(localStorage.getItem(SKEY)); } catch (e) { /* 없음 */ }
try { meta = JSON.parse(localStorage.getItem(MKEY)) || {}; } catch (e) { meta = {}; }
const DEVHOST = ['localhost', '127.0.0.1'].includes(location.hostname);
const okRoom = r => /^[a-f0-9]{32,64}$/.test(r);
function cleanUrl(u) {
  u = String(u || '').trim().replace(/\/+$/, '');
  if (/^https:\/\/[a-z0-9-]+(\.[a-z0-9-]+)*\.(firebaseio\.com|firebasedatabase\.app)$/i.test(u)) return u;
  if (DEVHOST && /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(u)) return u;
  return null;
}
const roomUrl = () => SY.url + '/books/' + SY.room + '.json';
const pairCode = () => SY ? 'CAL-' + btoa(SY.url + '|' + SY.room) : '';
const joinLink = () => location.origin + location.pathname + '#j=' + pairCode();
// 달력 연결 코드(CAL-…)면 주소와 방, 가계부 연결 코드(TAERIN-…)면 주소만 꺼낸다
function parseCode(s) {
  let t = String(s || '');
  try { t = decodeURIComponent(t); } catch (e) { /* % 가 섞인 글은 그대로 */ }
  t = t.replace(/\s+/g, ''); // 복사하다 섞인 줄바꿈·공백 제거
  const m = t.match(/(CAL|TAERIN)-([A-Za-z0-9+/_-]+)/i);
  if (m) {
    try {
      const [u, r] = atob(m[2].replace(/-/g, '+').replace(/_/g, '/')).split('|'), url = cleanUrl(u), kind = m[1].toUpperCase();
      if (url) { if (kind !== 'CAL') return { url }; if (okRoom(r)) return { url, room: r }; }
    } catch (e) { /* 아래에서 주소를 직접 찾는다 */ }
  }
  const d = t.match(/https:\/\/[a-z0-9.-]+\.(firebaseio\.com|firebasedatabase\.app)/i); // Firebase 주소를 그대로 붙여 넣은 경우
  return d && cleanUrl(d[0]) ? { url: cleanUrl(d[0]) } : null;
}
function flatOf(s) {
  const f = {}, put = (k, v) => { if (/^[\w-]{1,80}$/.test(k)) f[k] = JSON.stringify(v); };
  s.types.forEach(t => put('t_' + t.id, t)); put('ord', s.types.map(t => t.id));
  for (const c of s.calendars) {
    put('c_' + c.id, { pattern: c.pattern || null, pushes: c.pushes || [] });
    for (const [d, v] of Object.entries(c.overrides)) put('o_' + c.id + '_' + d, v || '');
    for (const [d, v] of Object.entries(s.days[c.id] || {})) put('d_' + c.id + '_' + d, v);
  }
  s.memos.forEach(m => put('m_' + m.id, m));
  for (const [k, v] of Object.entries(s.monthMemo)) put('q_' + k, v);
  put('lt', s.leaveTypes); put('ot', s.otTypes);
  (s.coupons || []).forEach(c => put('k_' + c.id, c));
  (s.items || []).forEach(x => put('i_' + x.id, x));
  (s.notes || []).forEach(x => put('n_' + x.id, x));
  (s.ddays || []).forEach(x => put('e_' + x.id, x));
  (s.fridge || []).forEach(x => put('r_' + x.id, x));
  (s.meals || []).forEach(x => put('f_' + x.id, x));
  return f;
}
const saveMeta = () => { try { localStorage.setItem(MKEY, JSON.stringify(meta)); } catch (e) { /* 저장 공간 부족 */ } };
// 내가 바꾼 항목에 수정 시각을 찍는다 (지운 항목은 j:null 로 남겨 상대에게 삭제를 전한다)
function track() {
  const f = flatOf(S), now = Date.now();
  for (const k in f) { const m = meta[k]; if (!m || m.j !== f[k]) meta[k] = { j: f[k], u: Math.max(now, m ? m.u + 1 : 0), s: m ? m.s : -1 }; }
  for (const k in meta) { const m = meta[k]; if (!(k in f) && m.j !== null && !m.x) meta[k] = { j: null, u: Math.max(now, m.u + 1), s: m.s }; }
  saveMeta();
}
const isDate = d => /^\d{4}-\d\d-\d\d$/.test(d), isStr = v => typeof v === 'string', isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
// 받은 항목 하나를 달력에 반영한다. v 가 undefined 면 삭제
function applyKey(k, v) {
  const p = k.split('_'), h = p[0], gone = v === undefined;
  if (k === 'ord') { if (Array.isArray(v)) { const ix = t => { const i = v.indexOf(t.id); return i < 0 ? 1e9 : i; }; S.types.sort((a, b) => ix(a) - ix(b)); } }
  else if (k === 'lt' || k === 'ot') { if (Array.isArray(v)) { const a = v.filter(x => isObj(x) && isStr(x.id) && isStr(x.name)); if (k === 'lt') S.leaveTypes = a; else S.otTypes = a; } }
  else if (h === 't') {
    const id = k.slice(2), i = S.types.findIndex(t => t.id === id);
    if (gone) { if (i >= 0) S.types.splice(i, 1); }
    else if (isObj(v) && v.id === id && isStr(v.name) && isStr(v.short) && /^#[0-9a-f]{6}$/i.test(v.color) && /^\d\d:\d\d$/.test(v.start) && /^\d\d:\d\d$/.test(v.end)) { if (i >= 0) S.types[i] = v; else S.types.push(v); }
  }
  else if (h === 'c' && WHO[p[1]] && p.length === 2) {
    if (isObj(v)) {
      const c = calOf(p[1]), pt = v.pattern;
      c.pattern = isObj(pt) && Array.isArray(pt.seq) && pt.seq.length && isDate(pt.start) ? { seq: pt.seq.map(x => x == null ? null : String(x)), start: pt.start, startIndex: +pt.startIndex || 0 } : null;
      c.pushes = (Array.isArray(v.pushes) ? v.pushes : []).filter(x => isObj(x) && isDate(x.date) && x.days > 0).map(x => ({ date: x.date, days: Math.floor(x.days) }));
    }
  }
  else if ((h === 'o' || h === 'd') && WHO[p[1]] && isDate(p[2]) && p.length === 3) {
    const o = h === 'o' ? calOf(p[1]).overrides : D(p[1]);
    if (gone) delete o[p[2]]; else if (h === 'o' ? isStr(v) : isObj(v)) o[p[2]] = v;
  }
  else if (h === 'm') {
    const id = k.slice(2), i = S.memos.findIndex(m => m.id === id);
    if (gone) { if (i >= 0) S.memos.splice(i, 1); }
    else if (isObj(v) && v.id === id && isStr(v.text) && isDate(v.date)) {
      const m = { ...newMemo(v.date), ...v };
      if (!WHO[m.who] && m.who !== 'all') m.who = 'all';
      if (!/^#[0-9a-f]{6}$/i.test(m.color)) m.color = COLORS[0];
      if (!isObj(m.repeat)) m.repeat = { kind: 'none', ids: [], dows: [] };
      if (i >= 0) S.memos[i] = m; else S.memos.push(m);
    }
  }
  else if (h === 'f') {
    S.meals = S.meals || [];
    const id = k.slice(2), i = S.meals.findIndex(x => x.id === id);
    if (gone) { if (i >= 0) S.meals.splice(i, 1); delete cpImg[id]; idbDo('readwrite', st => st.delete(id)).catch(() => {}); }
    else if (isObj(v) && v.id === id && isDate(v.date) && (isStr(v.text) || isStr(v.name))) {
      // text 가 없으면 아직 예전 버전인 폰이 올린 기록: 받아 두었다가 한 줄 메모로 합친다
      const x = isStr(v.text) ? { id, date: v.date, text: v.text.slice(0, 300), img: +v.img || 0, at: +v.at || 0, who: 'all', ...(v.top ? { top: 1 } : {}) }
        : { id, date: v.date, meal: isStr(v.meal) ? v.meal : 'd', name: v.name.slice(0, 100), img: +v.img || 0, at: +v.at || 0 };
      if (!isStr(v.text)) mealDirty = true;
      if (i >= 0) S.meals[i] = x; else S.meals.push(x);
    }
  }
  else if (h === 'r') {
    S.fridge = S.fridge || [];
    const id = k.slice(2), i = S.fridge.findIndex(x => x.id === id);
    if (gone) { if (i >= 0) S.fridge.splice(i, 1); }
    else if (isObj(v) && v.id === id && isStr(v.name)) {
      const x = { id, name: v.name.slice(0, 40), zone: FZONE.some(z => z[0] === v.zone) ? v.zone : 'cold', exp: isDate(v.exp) ? v.exp : '', qty: Math.min(99, Math.max(1, Math.round(+v.qty) || 1)), at: +v.at || 0 }; x.pos = frPos({ zone: x.zone, pos: v.pos });
      if (i >= 0) S.fridge[i] = x; else S.fridge.push(x);
    }
  }
  else if (h === 'e') {
    S.ddays = S.ddays || [];
    const id = k.slice(2), i = S.ddays.findIndex(x => x.id === id);
    if (gone) { if (i >= 0) S.ddays.splice(i, 1); }
    else if (isObj(v) && v.id === id && isStr(v.name) && isDate(v.date)) {
      const x = { id, name: v.name.slice(0, 40), date: v.date, kind: DKIND.some(t => t[0] === v.kind) ? v.kind : 'once', at: +v.at || 0 };
      if (i >= 0) S.ddays[i] = x; else S.ddays.push(x);
    }
  }
  else if (h === 'n') {
    S.notes = S.notes || [];
    const id = k.slice(2), i = S.notes.findIndex(x => x.id === id);
    if (gone) { if (i >= 0) S.notes.splice(i, 1); }
    else if (isObj(v) && v.id === id && isStr(v.title) && isStr(v.body)) {
      const x = { id, who: WHO[v.who] ? v.who : 'all', title: v.title.slice(0, 100), body: v.body.slice(0, 20000), pin: !!v.pin, at: +v.at || 0, upd: +v.upd || 0, del: +v.del || 0 };
      if (i >= 0) S.notes[i] = x; else S.notes.push(x);
    }
  }
  else if (h === 'i') {
    S.items = S.items || [];
    const id = k.slice(2), i = S.items.findIndex(x => x.id === id);
    if (gone) { if (i >= 0) S.items.splice(i, 1); }
    else if (isObj(v) && v.id === id && isStr(v.text)) {
      const x = { id, list: v.list === 'todo' ? 'todo' : 'shop', who: WHO[v.who] ? v.who : 'all', text: v.text.slice(0, 200), done: +v.done || 0, at: +v.at || 0, del: +v.del || 0 };
      if (i >= 0) S.items[i] = x; else S.items.push(x);
    }
  }
  else if (h === 'k') {
    S.coupons = S.coupons || [];
    const id = k.slice(2), i = S.coupons.findIndex(c => c.id === id);
    if (gone) { if (i >= 0) S.coupons.splice(i, 1); delete cpImg[id]; idbDo('readwrite', st => st.delete(id)).catch(() => {}); }
    else if (isObj(v) && v.id === id && isStr(v.name)) {
      const c = { id, who: WHO[v.who] ? v.who : 'all', name: v.name, shop: String(v.shop || ''), exp: isDate(v.exp) ? v.exp : '', code: String(v.code || ''), memo: String(v.memo || ''), img: +v.img || 0, used: +v.used || 0, at: +v.at || 0 };
      if (i >= 0) S.coupons[i] = c; else S.coupons.push(c);
    }
  }
  else if (h === 'q' && /^\d{4}-\d\d$/.test(k.slice(2))) { if (gone) delete S.monthMemo[k.slice(2)]; else if (isStr(v)) S.monthMemo[k.slice(2)] = v; }
}
function syBadge() {
  if (!SY) return '';
  const m = { on: ['함께 보는 중', '#10b981'], wait: ['연결 중…', 'var(--sub)'], off: ['오프라인', 'var(--sub)'], err: ['연결 오류', 'var(--red)'] }[syState];
  return `<span class="sy" id="systat" style="color:${m[1]}">● ${m[0]}</span>`;
}
function setSy(st) { if (syState === st) return; syState = st; document.querySelectorAll('.sy').forEach(el => { el.outerHTML = syBadge(); }); }
function syncConnect(c) {
  SY = c; localStorage.setItem(SKEY, JSON.stringify(c));
  // 손대지 않은 기본값은 시각 0 으로 두어, 상대가 이미 적어 둔 내용을 덮어쓰지 않게 한다
  const f = flatOf(S), def = flatOf(defaults()); meta = {};
  for (const k in f) meta[k] = { j: f[k], u: def[k] === f[k] ? 0 : 1, s: -1 };
  saveMeta(); qSet('.imgup', [...(S.coupons || []), ...(S.meals || [])].filter(x => x.img).map(x => x.id)); qSet('.imgdel', []); syncStart();
}
function syncDisconnect() { syncStop(); SY = null; meta = {}; localStorage.removeItem(SKEY); localStorage.removeItem(MKEY); }
function syncStop() { clearTimeout(pushT); clearTimeout(retryT); if (es) { es.close(); es = null; } mirror = null; gotSnap = false; syState = 'wait'; }
function setPath(path, val) {
  const p = String(path).split('/').filter(Boolean);
  if (!p.length) { mirror = isObj(val) ? val : {}; return; }
  let o = mirror;
  for (let i = 0; i < p.length - 1; i++) { if (!isObj(o[p[i]])) o[p[i]] = {}; o = o[p[i]]; }
  if (val === null) delete o[p[p.length - 1]]; else o[p[p.length - 1]] = val;
}
function syncStart() {
  syncStop(); if (!SY || !window.EventSource) return;
  mirror = {};
  const src = es = new EventSource(roomUrl());
  const on = (ev, patch) => {
    if (es !== src) return; let d; try { d = JSON.parse(ev.data); } catch (e) { return; }
    if (!d || typeof d.path !== 'string') return;
    if (patch) { if (isObj(d.data)) Object.keys(d.data).forEach(k => setPath(d.path + '/' + k, d.data[k])); } else setPath(d.path, d.data);
    gotSnap = true; pull(); setSy('on'); schedulePush(); flushImgs();
  };
  src.addEventListener('put', e => on(e, false));
  src.addEventListener('patch', e => on(e, true));
  src.addEventListener('cancel', () => { if (es === src) setSy('err'); });
  src.onerror = () => {
    if (es !== src) return; gotSnap = false;
    if (src.readyState === 2) { setSy(navigator.onLine === false ? 'off' : 'err'); clearTimeout(retryT); retryT = setTimeout(syncStart, 20000); } else setSy('off');
  };
}
// 입력 중인 화면을 건드리지 않도록, 글을 쓰고 있으면 잠시 뒤에 다시 그린다
function renderLater() {
  clearTimeout(laterT);
  const a = document.activeElement, busy = draft || (a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) || drag || sliding || folding;
  if (busy) laterT = setTimeout(renderLater, 1500); else render();
}
function pull() {
  const got = [];
  for (const k of Object.keys(mirror).sort((a, b) => (a === 'ord') - (b === 'ord'))) {
    const r = mirror[k];
    if (!/^[\w-]{1,80}$/.test(k) || !isObj(r) || typeof r.upd !== 'number') continue;
    const rj = r.del ? null : r.j, m = meta[k];
    if (rj !== null && !isStr(rj)) continue;
    if (m && r.upd === m.u && rj === m.j) { m.s = r.upd; continue; }
    if (m && (r.upd < m.u || (r.upd === m.u && String(rj) < String(m.j)))) { if (m.s >= m.u) m.s = -1; continue; } // 내 것이 더 최근 → 다시 올린다
    let v; if (rj !== null) { try { v = JSON.parse(rj); } catch (e) { continue; } if (v === undefined) continue; }
    applyKey(k, v); meta[k] = { j: rj, u: r.upd, s: r.upd }; got.push(k);
  }
  if (got.length) {
    const f = flatOf(S);
    for (const k of got) { const m = meta[k]; if (m.j === null) continue; if (k in f) m.j = f[k]; else m.x = 1; } // x: 이 버전이 모르는 항목은 지우지 않고 둔다
    store(); renderLater();
  }
  saveMeta();
}
function schedulePush() { if (!SY) return; clearTimeout(pushT); pushT = setTimeout(push, 400); }
async function push() {
  if (!SY || pushing || !gotSnap) return;
  const body = {}, marks = {};
  for (const k in meta) { const m = meta[k]; if (m.u > m.s && !m.x) { body[k] = m.j === null ? { del: 1, upd: m.u } : { j: m.j, upd: m.u }; marks[k] = m.u; } }
  if (!Object.keys(body).length) return;
  pushing = true; const sy = SY;
  try {
    const r = await fetch(roomUrl(), { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    if (!r.ok) throw 0;
    if (SY === sy) { for (const k in marks) if (meta[k] && meta[k].s < marks[k]) meta[k].s = marks[k]; saveMeta(); }
    pushing = false; schedulePush();
  } catch (e) { pushing = false; clearTimeout(pushT); pushT = setTimeout(push, 15000); }
}
window.addEventListener('online', () => { if (SY) syncStart(); });
document.addEventListener('visibilitychange', () => { if (SY && !document.hidden && (!es || es.readyState === 2)) syncStart(); });
// 연결 링크(#j=코드)로 열었을 때
function checkJoinLink() {
  const m = location.hash.match(/^#j=(.+)$/); if (!m) return;
  history.replaceState(null, '', location.pathname + location.search);
  const c = parseCode(decodeURIComponent(m[1]));
  if (!c || !c.room) return toast('연결 링크가 올바르지 않습니다');
  if (SY && SY.room === c.room) return;
  if (!confirm('받은 링크로 두 사람 달력을 연결할까요?' + (SY ? '\n(지금 연결된 공유는 새 것으로 바뀝니다)' : ''))) return;
  syncConnect(c); render();
}
function askMine() {
  modal(`<h2>이 폰은 누구 폰인가요?</h2><div class="sub">새 메모를 적을 때 기본으로 고르는 사람이 됩니다. 설정에서 바꿀 수 있어요.</div>
    <div class="row" style="margin-top:14px">${WHOS.map(id => `<button class="pri" data-act="mine" data-id="${id}">${WHO[id]}</button>`).join('')}</div>`);
}
function syncModal() {
  modal(SY ? `<h2>함께 보기 ${syBadge()}</h2>
    <div class="sub">아래 링크를 상대에게 보내고, 상대가 그 링크를 누르면 두 폰이 같은 달력을 함께 봅니다. 이 링크를 가진 사람은 달력을 볼 수 있으니 둘만 가지고 계세요.</div>
    <label>연결 링크</label><textarea id="syLink" readonly>${esc(joinLink())}</textarea>
    <div class="row" style="margin-top:12px"><button class="danger fit" data-act="sync-off">연결 끊기</button><button data-act="close">닫기</button><button class="pri" data-act="copy" data-id="syLink">링크 복사</button></div>`
    : `<h2>함께 보기 연결</h2>
    <div class="sub">두 사람 폰에서 같은 달력을 실시간으로 함께 봅니다. 둘 중 한 사람이 "처음 만들기"를 하고, 나온 링크를 상대에게 보내면 됩니다.</div>
    <h3>처음 만들기</h3>
    <input id="syUrl" autocapitalize="off" autocomplete="off" placeholder="가계부 연결 코드(TAERIN-…) 또는 Firebase 주소">
    <div class="sub" style="margin-top:4px">태린 가계부의 연결 코드를 붙여 넣으면 같은 Firebase 를 쓰되, 가계부와 섞이지 않는 달력 전용 방을 새로 만듭니다.</div>
    <div id="syErr" style="color:var(--red);font-size:calc(12.5px*var(--ts));margin-top:6px"></div>
    <button class="pri" style="width:100%;margin-top:8px" data-act="sync-make">만들기</button>
    <h3>받은 링크로 합류하기</h3>
    <input id="syCode" autocapitalize="off" autocomplete="off" placeholder="받은 연결 링크 또는 코드 (CAL-…)">
    <div class="sub" style="margin-top:4px">이 폰에 이미 적어 둔 내용이 있으면 상대 달력과 합쳐집니다.</div>
    <div class="row" style="margin-top:8px"><button data-act="close">닫기</button><button class="pri" data-act="sync-join">연결하기</button></div>`);
  return false;
}
const SYNC_ACT = {
  'sync-open': syncModal,
  'sync-make': () => {
    const raw = $('#syUrl').value, c = parseCode(raw), url = c ? c.url : cleanUrl(raw);
    if (!url) {
      const el = $('#syErr');
      el.textContent = !raw.trim() ? '칸이 비어 있습니다. 가계부의 연결 코드를 붙여 넣어 주세요.'
        : /github\.io|#j=/.test(raw) && !/TAERIN-/i.test(raw) ? '가계부 주소만 들어왔고 코드(TAERIN-…)가 빠졌습니다. 가계부 설정 → 상대 폰 연결하기 화면의 "연결 코드" 칸을 길게 눌러 복사해 주세요.'
        : /TAERIN-/i.test(raw) ? '코드가 중간에 잘린 것 같습니다. 가계부의 "연결 코드" 칸을 눌러 전체가 선택된 상태에서 복사해 주세요.'
        : 'TAERIN- 으로 시작하는 가계부 연결 코드나 https://…firebaseio.com 주소가 아닙니다. (지금 들어온 글: ' + raw.trim().slice(0, 24) + '…)';
      return false;
    }
    const b = new Uint8Array(24); crypto.getRandomValues(b);
    syncConnect({ url, room: [...b].map(x => x.toString(16).padStart(2, '0')).join('') }); syncModal(); render(); return false;
  },
  'sync-join': () => {
    const c = parseCode($('#syCode').value);
    if (!c || !c.room) { toast('달력 연결 링크(CAL-…)가 아닙니다'); return false; }
    syncConnect(c); closeModal(); toast('연결했습니다');
  },
  'sync-off': () => { if (!confirm('함께 보기 연결을 끊을까요? 이 폰에 있는 내용은 그대로 남습니다.')) return false; syncDisconnect(); closeModal(); },
};

/* ===== 쿠폰함 =====
   쿠폰 정보(이름·사용처·유효기간·번호·메모)는 달력과 같은 방식으로 두 폰에 공유된다.
   쿠폰 사진은 크기가 커서 폰 안의 IndexedDB 에 두고, 공유 중이면 /books/<방 번호>img/<쿠폰 id> 에 따로 올려 필요할 때만 받는다. */
let idbP = null;
const idb = () => idbP || (idbP = new Promise((res, rej) => { const r = indexedDB.open('taerin-life', 1); r.onupgradeneeded = () => r.result.createObjectStore('img'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }));
const idbDo = (mode, fn) => idb().then(db => new Promise((res, rej) => { const q = fn(db.transaction('img', mode).objectStore('img')); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); }));
const okImg = d => typeof d === 'string' && d.length < 3e6 && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(d);
const imgUrl = id => SY.url + '/books/' + SY.room + 'img/' + id + '.json';
const qGet = k => { try { return JSON.parse(localStorage.getItem(KEY + k)) || []; } catch (e) { return []; } };
const qSet = (k, a) => localStorage.setItem(KEY + k, JSON.stringify([...new Set(a)]));
const cpImg = {}; // 쿠폰 id -> { v: 사진 판 번호, d: 사진, t: 마지막으로 찾아본 때 }
let draftImg, flushing = false;
// 사진이 준비돼 있으면 돌려주고, 없으면 폰 저장소 → 공유 저장소 순으로 찾아 와서 화면에 끼워 넣는다
function cpSrc(c) {
  const e = cpImg[c.id];
  if (e && e.v === c.img && e.d) return e.d;
  if (c.img && (!e || e.v !== c.img || Date.now() - e.t > 30000)) loadImg(c);
  return '';
}
async function loadImg(c) {
  const v = c.img, id = c.id; cpImg[id] = { v, d: '', t: Date.now() };
  let o = null;
  try { o = await idbDo('readonly', s => s.get(id)); } catch (e) { /* 폰 저장소를 못 쓰는 환경 */ }
  if (!(o && o.v === v) && SY) {
    try { const r = await fetch(imgUrl(id)); o = r.ok ? await r.json() : null; if (o && o.v === v && okImg(o.d)) idbDo('readwrite', s => s.put({ v: o.v, d: o.d }, id)).catch(() => {}); } catch (e) { o = null; }
  }
  if (!(o && o.v === v && okImg(o.d))) return;
  cpImg[id] = { v, d: o.d, t: Date.now() };
  document.querySelectorAll(`img[data-cp="${id}"]`).forEach(el => { el.src = o.d; el.hidden = false; });
}
// 올리거나 지워야 할 사진을 공유 저장소에 반영한다 (인터넷이 없으면 다음에 다시 시도)
async function flushImgs() {
  if (!SY || flushing || (!qGet('.imgup').length && !qGet('.imgdel').length)) return;
  flushing = true; const sy = SY;
  try {
    for (const id of qGet('.imgdel')) { const r = await fetch(imgUrl(id), { method: 'DELETE' }); if (!r.ok) throw 0; qSet('.imgdel', qGet('.imgdel').filter(x => x !== id)); }
    for (const id of qGet('.imgup')) {
      const c = [...(S.coupons || []), ...(S.meals || [])].find(x => x.id === id), o = c && c.img ? await idbDo('readonly', s => s.get(id)) : null;
      if (o && SY === sy) { const r = await fetch(imgUrl(id), { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(o) }); if (!r.ok) throw 0; }
      qSet('.imgup', qGet('.imgup').filter(x => x !== id));
    }
  } catch (e) { /* 다음 저장이나 연결 때 다시 */ }
  flushing = false;
}
function pickImage(cb, multi) {
  const f = $('#file'); f.accept = 'image/*'; f.multiple = !!multi; f.value = '';
  f.onchange = () => {
    const files = [...f.files].slice(0, multi ? 12 : 1), n = files.length; if (!n) return;
    if (f.files.length > n && multi) toast('한 번에 12장까지 올립니다');
    const next = i => {
      if (i >= n) return;
      const u = URL.createObjectURL(files[i]), im = new Image();
      im.onload = () => {
        const k = Math.min(1, 1100 / Math.max(im.width, im.height)), c = document.createElement('canvas');
        c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
        const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height);
        URL.revokeObjectURL(u); cb(c.toDataURL('image/jpeg', .8), im, i, n); next(i + 1);
      };
      im.onerror = () => { URL.revokeObjectURL(u); toast('사진을 읽지 못했습니다'); next(i + 1); };
      im.src = u;
    };
    next(0);
  };
  f.click();
}
// 그 날이 유효기간 마지막 날인 쿠폰 (지금 고른 사람 기준)
const cpOn = (ds, who = ui.who) => (S.coupons || []).filter(c => !c.used && c.exp === ds);
const cpRows = ds => cpOn(ds).map(c => `<div class="dl" data-act="cp-open" data-id="${c.id}"><div class="dlt">쿠폰</div><i style="background:var(--red)"></i><div class="dlb"><b>🎟️ ${esc(c.name)}</b><div class="sub">이 날까지 사용${c.shop ? ' · ' + esc(c.shop) : ''}</div></div></div>`).join('');
const cpSoon = () => (S.coupons || []).filter(c => { const n = c.used ? null : cpLeft(c); return n !== null && n >= 0 && n <= 3; });
const cpLeft = c => c.exp ? dayDiff(new Date(), parse(c.exp)) : null;
function cpDday(c) {
  const n = cpLeft(c);
  if (n === null) return '<span class="sub">기한 없음</span>';
  const txt = `${c.exp.slice(2).replace(/-/g, '.')}까지`;
  return n < 0 ? `<span class="dd over">기한 지남</span> <span class="sub">${txt}</span>` : `<span class="dd ${n <= 7 ? 'soon' : ''}">${n === 0 ? '오늘까지' : 'D-' + n}</span> <span class="sub">${txt}</span>`;
}
const cpPic = (c, cls) => { const src = cpSrc(c); return c.img ? `<img class="${cls}" data-cp="${c.id}" alt="" ${src ? `src="${src}"` : 'hidden'}>` : ''; };
const cpWho = c => WHO[c.who] ? c.who : 'all';
const whoChips = (cur, act) => [['all', '함께'], ['tw', '태원'], ['yr', '예린']].map(([k, n]) => `<button class="${cur === k ? 'on' : ''}" data-act="${act}" data-id="${k}">${n}</button>`).join('');
// 사진 속 바코드 번호를 읽는다 (기기가 지원할 때만). 여러 개면 QR 보다 막대 바코드를 먼저 고른다
const canScan = () => 'BarcodeDetector' in window;
async function readBarcode(im) {
  if (!canScan()) return '';
  try {
    const r = (await new BarcodeDetector().detect(im)).filter(x => x.rawValue);
    const b = r.find(x => x.format !== 'qr_code') || r[0];
    return b ? String(b.rawValue).trim().slice(0, 200) : '';
  } catch (e) { return ''; }
}
function scanInto(im) {
  const d = draft;
  readBarcode(im).then(v => {
    if (draft !== d || draftKind !== 'coupon') return;
    if (!v) return toast('바코드를 찾지 못했습니다. 번호는 직접 넣을 수 있어요');
    syncCp(); draft.code = v; couponModal(); toast('바코드 번호를 읽었습니다');
  });
}
function viewCoupon() {
  const all = S.coupons || [], live = all.filter(c => !c.used), gone = all.filter(c => c.used), trash = ui.cpTab === 'trash';
  const list = trash ? gone.sort((a, b) => b.used - a.used) : live.sort((a, b) => (a.exp || '9999').localeCompare(b.exp || '9999') || a.name.localeCompare(b.name));
  const used = t => { const d = new Date(t); return `${d.getMonth() + 1}.${d.getDate()} 사용`; };
  return `${backBar('쿠폰함')}
  <div class="card"><div class="subtabs" style="margin:0 0 10px">${[['live', `사용 가능 ${live.length}`], ['trash', `휴지통 ${gone.length}`]].map(([k, n]) => `<button class="${(trash ? 'trash' : 'live') === k ? 'on' : ''}" data-act="cp-tab" data-id="${k}">${n}</button>`).join('')}</div>
    ${trash ? (gone.length ? '<button class="danger" style="width:100%;margin-bottom:10px" data-act="cp-empty">휴지통 비우기</button>' : '') : '<button class="pri" style="width:100%;margin-bottom:10px" data-act="cp-new">+ 쿠폰 추가</button>'}
    <div class="cps">${list.map(c => `<div class="cp ${trash ? 'used' : ''}">
      <div class="cpt" data-act="cp-open" data-id="${c.id}">${cpPic(c, '') || '🎟️'}</div>
      <div class="cpb" data-act="cp-open" data-id="${c.id}"><b>${esc(c.name)}</b><div class="sub">${esc(c.shop || '')}</div><div>${trash ? `<span class="sub">${used(c.used)}</span>` : cpDday(c)}</div></div>
      ${trash ? `<button class="fit" data-act="cp-back" data-id="${c.id}">되돌리기</button>` : `<button class="fit pri" data-act="cp-use" data-id="${c.id}">사용하기</button>`}</div>`).join('') || `<div class="sub" style="padding:14px 0;text-align:center">${trash ? '휴지통이 비어 있습니다' : '쿠폰이 없습니다. 기프티콘 사진을 넣어 두세요.'}</div>`}</div></div>`;
}
function couponModal() {
  const c = draft, isNew = !(S.coupons || []).some(x => x.id === c.id), src = draftImg === undefined ? (c.img ? cpSrc(c) : '') : draftImg, has = draftImg === undefined ? !!c.img : !!draftImg;
  modal(`<h2>${isNew ? '쿠폰 추가' : '쿠폰 수정'}</h2>
    <div class="cpimg">${has ? `<img ${draftImg === undefined ? `data-cp="${c.id}"` : ''} alt="쿠폰 사진" ${src ? `src="${src}"` : 'hidden'}>` : '<div class="sub">사진 없음</div>'}</div>
    <div class="row"><button data-act="cp-pick">📷 사진 ${has ? '바꾸기' : '넣기'}</button>${has ? '<button class="fit" data-act="cp-unpick">사진 빼기</button>' : ''}</div>
    <label>이름</label><input id="cpName" value="${esc(c.name)}" placeholder="예: 아메리카노 Tall">
    <div class="row"><div><label>사용처</label><input id="cpShop" value="${esc(c.shop)}" placeholder="예: 스타벅스"></div><div><label>유효기간</label><input type="date" id="cpExp" value="${esc(c.exp)}"></div></div>
    <label>쿠폰 번호 (선택)</label><div class="row"><input id="cpCode" value="${esc(c.code)}" autocapitalize="off" autocomplete="off">${canScan() && has ? '<button class="fit" data-act="cp-scan">바코드 읽기</button>' : ''}</div>
    <div class="sub" style="margin-top:4px">${canScan() ? '사진을 넣으면 바코드 번호를 자동으로 읽어 옵니다.' : '이 기기는 바코드 자동 읽기를 지원하지 않아 번호를 직접 넣어야 합니다.'}</div>
    <label>메모 (선택)</label><input id="cpMemo" value="${esc(c.memo)}">
    <div class="row" style="margin-top:16px">${!isNew ? '<button class="danger fit" data-act="cp-del">삭제</button>' : ''}<button data-act="close">취소</button><button class="pri" data-act="cp-save">저장</button></div>`);
}
function syncCp() { Object.assign(draft, { name: $('#cpName').value.trim(), shop: $('#cpShop').value.trim(), exp: $('#cpExp').value, code: $('#cpCode').value.trim(), memo: $('#cpMemo').value.trim() }); }
function cpRemove(ids) {
  S.coupons = S.coupons.filter(c => !ids.includes(c.id));
  for (const id of ids) { delete cpImg[id]; idbDo('readwrite', s => s.delete(id)).catch(() => {}); }
  qSet('.imgup', qGet('.imgup').filter(x => !ids.includes(x))); if (SY) qSet('.imgdel', [...qGet('.imgdel'), ...ids]);
  save();
}
const cpById = id => (S.coupons || []).find(c => c.id === id);
/* ===== 메뉴 (그날 함께 먹은 것 기록) =====
   기록 하나 = 날짜 + 한 줄 메모("김치찌개, 알탕") + 사진 한 장. 끼니·분류·사람은 나누지 않는다.
   '자주 먹은 것'은 메모를 쉼표로 나눠 이름으로 분류를 짐작해서 센다. */
const MCAT = [['kr', '한식', '#e8590c'], ['cn', '중식', '#e03131'], ['jp', '일식', '#1971c2'], ['ws', '양식', '#2f9e44'], ['bs', '분식', '#f08c00'], ['ck', '치킨', '#a61e4d'], ['pz', '피자', '#c2255c'], ['cf', '카페', '#7048e8'], ['etc', '기타', '#868e96']];
const MTIME = [['b', '아침'], ['l', '점심'], ['d', '저녁'], ['n', '야식']];
// 이름으로 분류를 짐작한다 (앞쪽 분류가 먼저)
const dishes = t => String(t).split(/[,，、·\/]+/).map(x => x.trim()).filter(Boolean);
const mealsAll = () => (S.meals || []).filter(x => isStr(x.text));
const mealTop = ms => ms.find(x => x.img && x.top) || ms.find(x => x.img);
const mealsOn = ds => mealsAll().filter(x => x.date === ds).sort((a, b) => a.at - b.at);
const md = ds => { const d = parse(ds); return `${d.getMonth() + 1}.${d.getDate()}`; };
let mealDirty = true;
function mealImgPut(id, v, d) { cpImg[id] = { v, d, t: Date.now() }; idbDo('readwrite', st => st.put({ v, d }, id)).then(() => { qSet('.imgup', [...qGet('.imgup'), id]); flushImgs(); }, () => toast('사진을 이 폰에 저장하지 못했습니다')); }
function mealImgDrop(id) { delete cpImg[id]; idbDo('readwrite', st => st.delete(id)).catch(() => {}); qSet('.imgup', qGet('.imgup').filter(k => k !== id)); if (SY) qSet('.imgdel', [...qGet('.imgdel'), id]); }
// 예전 방식(메뉴 하나에 기록 하나, 끼니·분류 따로)을 한 줄 메모로 합친다. 두 폰이 각자 해도 결과가 같게 한다
function mealMigrate() {
  const old = (S.meals || []).filter(x => !isStr(x.text)); if (!old.length) return;
  const g = {}, drop = new Set(), made = new Map(), ord = m => Math.max(0, MTIME.findIndex(t => t[0] === m));
  old.forEach(x => { const k = x.date + '|' + (x.meal || ''); (g[k] = g[k] || []).push(x); });
  Object.values(g).forEach(list => {
    list.sort((a, b) => (a.at - b.at) || (a.id < b.id ? -1 : 1));
    const keep = list.find(x => x.img) || list[0];
    const text = [...new Set(list.map(x => String(x.name || '').trim()).filter(Boolean))].join(', ').slice(0, 300);
    list.forEach(x => { if (x !== keep) { drop.add(x.id); if (x.img) mealImgDrop(x.id); } });
    made.set(keep.id, { id: keep.id, date: keep.date, text, img: keep.img || 0, at: ord(list[0].meal), who: 'all' });
  });
  S.meals = S.meals.filter(x => !drop.has(x.id)).map(x => made.get(x.id) || x);
  save();
}
function viewMenu() {
  const album = ui.mlTab === 'album', ws = S.settings.weekStart, tds = ymd(new Date()), mk = `${ui.y}-${pad(ui.m + 1)}-`;
  const tabs = `<div class="card mlcard"><div class="subtabs" style="margin:0 0 8px">${[['', '달력'], ['album', '앨범']].map(([k, t]) => `<button class="${(album ? 'album' : '') === k ? 'on' : ''}" data-act="meal-tab" data-id="${k}">${t}</button>`).join('')}</div>`;
  const pic = (x, cls) => `<img class="${cls}" data-cp="${x.id}" alt="" ${cpSrc(x) ? `src="${cpSrc(x)}"` : 'hidden'}>`;
  if (album) {
    const list = mealsAll().filter(x => x.img && x.date.startsWith(mk)).sort((a, b) => b.date.localeCompare(a.date) || b.at - a.at);
    return `${monthNav()}${tabs}${list.length ? `<div class="alb">${list.map(x => `<div class="al" data-act="meal-edit" data-id="${x.id}">${pic(x, 'alp')}<div class="alc"><b>${md(x.date)}</b>${x.text ? ' ' + esc(x.text) : ''}</div></div>`).join('')}</div>` : '<div class="sub" style="padding:14px 0;text-align:center">이 달에 올린 사진이 없습니다</div>'}</div>`;
  }
  const dow = Array.from({ length: 7 }, (_, i) => { const w = (i + ws) % 7; return `<div class="dow" style="${w === 0 ? 'color:var(--red)' : w === 6 ? 'color:var(--blue)' : ''}">${DOW[w]}</div>`; }).join('');
  const G = off => {
    const first = new Date(ui.y, ui.m + off, 1), blanks = (first.getDay() - ws + 7) % 7;
    return `<div class="mg">${dow}${'<div></div>'.repeat(blanks)}${monthDates(first.getFullYear(), first.getMonth()).map(d => {
      const ds = ymd(d), ms = mealsOn(ds), ph = mealTop(ms), nph = ms.filter(x => x.img).length, red = d.getDay() === 0 || (S.settings.holidays && holidayName(d));
      return `<div class="mc ${ph ? 'ph' : ''} ${ds === ui.sel ? 'sel' : ''} ${ds === tds ? 'tdy' : ''}" data-act="meal-pick" data-id="${ds}">${ph ? pic(ph, 'mcp') : ''}<div class="n" style="${red ? 'color:var(--red)' : d.getDay() === 6 ? 'color:var(--blue)' : ''}">${d.getDate()}</div>${ph && nph > 1 ? `<span class="mcn">${nph}</span>` : ''}${!ph && ms.length ? `<div class="mt">${esc(ms.map(x => x.text).join(', '))}</div>` : ''}</div>`;
    }).join('')}</div>`;
  };
  const top = mealTop(mealsOn(ui.sel));
  const sd = parse(ui.sel), day = mealsOn(ui.sel);
  return `${monthNav()}${tabs}<div id="mpager"><div id="mtrack">${G(-1)}${G(0)}${G(1)}</div></div></div>
  <div class="card mlcard"><h3 class="lih" style="margin:0 0 6px">${sd.getMonth() + 1}월 ${sd.getDate()}일 (${DOW[sd.getDay()]})${ui.sel === tds ? ' · 오늘' : ''}</h3>
    <button class="pri mcam" data-act="meal-cam">📷 사진 올리기</button>
    <div class="mes ${day.length > 1 ? 'two' : ''}">${day.map(x => `<div class="me ${ui.fx === x.id ? 'fx-new' : ''}" data-act="meal-edit" data-id="${x.id}">${x.img ? pic(x, 'mep') : ''}${day.filter(m => m.img).length > 1 && top && top.id === x.id ? '<span class="mstar">⭐ 대표</span>' : ''}<div class="met">${esc(x.text) || '<span class="sub">눌러서 메뉴 적기</span>'}</div></div>`).join('') || '<div class="sub" style="padding:4px 0 2px">아직 올린 사진이 없습니다</div>'}</div>
    <div class="row mlrow" style="margin-top:10px"><input id="mlText" maxlength="300" enterkeyhint="done" placeholder="사진 없이 메뉴만 적기 (예: 김치찌개, 알탕)"><button class="fit" data-act="meal-add">추가</button></div>
    <button class="ghost sub" style="margin-top:8px;padding-left:0" data-act="meal-bulk">여러 개 한꺼번에 넣기</button></div>`;
}
function mealModal() {
  const x = draft, src = draftImg === undefined ? (x.img ? cpSrc(x) : '') : draftImg, has = draftImg === undefined ? !!x.img : !!draftImg;
  const dayPh = mealsOn(x.date).filter(m => m.img), nday = dayPh.length, isTop = (mealTop(dayPh) || {}).id === x.id;
  modal(`<h2>먹은 것</h2>
    <div class="cpimg big">${has ? `<img ${draftImg === undefined ? `data-cp="${x.id}"` : ''} alt="음식 사진" ${src ? `src="${src}"` : 'hidden'}>` : '<div class="sub">사진 없음</div>'}</div>
    <div class="row" style="margin-bottom:10px"><button data-act="meal-photo">📷 사진 ${has ? '바꾸기' : '넣기'}</button>${has ? '<button class="fit" data-act="meal-unphoto">사진 빼기</button>' : ''}</div>
    ${draftImg === undefined && x.img && nday > 1 ? (isTop ? '<div class="sub" style="margin:-2px 0 10px">⭐ 이 날의 대표 사진입니다 (달력에 보이는 사진)</div>' : '<button style="width:100%;margin-bottom:10px" data-act="meal-top">⭐ 대표 사진으로 정하기</button>') : ''}
    <input id="meText" maxlength="300" value="${esc(x.text)}" placeholder="메뉴 (안 적어도 됩니다. 예: 김치찌개, 알탕)">
    <label>날짜</label><input type="date" id="meDate" value="${esc(x.date)}">
    <div class="row" style="margin-top:16px"><button class="danger fit" data-act="meal-del">삭제</button><button data-act="close">취소</button><button class="pri" data-act="meal-save">저장</button></div>`);
}
function syncMeal() { Object.assign(draft, { text: $('#meText').value.trim(), date: $('#meDate').value || draft.date }); }
// 한 줄에 하나: "2026-12-05 김치찌개, 알탕". 예전 형식("2026-12-05 저녁 한식 김치찌개 | 집밥")도 받아서 같은 날 같은 끼니끼리 한 줄로 합친다
function mealParse(text) {
  const out = [], bad = [], idx = {};
  text.split(/\r?\n/).map(l => l.trim()).filter(l => l && !l.startsWith('#')).forEach(line => {
    const t = line.split('|')[0].trim().split(/\s+/), date = (t.shift() || '').replace(/[./]/g, '-');
    if (!isDate(date) || isNaN(parse(date))) { bad.push(line); return; }
    const mt = MTIME.find(x => x[1] === t[0]); if (mt) t.shift();
    if (MCAT.some(x => x[1] === t[0]) && t.length > 1) t.shift();
    const name = t.join(' ').trim(); if (!name) { bad.push(line); return; }
    const key = mt ? date + '|' + mt[0] : '';
    if (key && key in idx) { const o = out[idx[key]]; if (!dishes(o.text).includes(name)) o.text = (o.text + ', ' + name).slice(0, 300); }
    else { if (key) idx[key] = out.length; out.push({ date, text: name.slice(0, 300), at: mt ? MTIME.indexOf(mt) : 9 }); }
  });
  return { out, bad };
}
const MEAL_ACT = {
  'meal-tab': id => { ui.mlTab = id; },
  'meal-pick': id => { ui.sel = id; },
  'meal-cam': () => {
    const date = ui.sel;
    pickImage((img, im, i, n) => {
      const id = uid() + uid(), v = Date.now();
      (S.meals = S.meals || []).push({ id, date, text: '', img: v, at: v, who: 'all' });
      mealImgPut(id, v, img); ui.fx = id; save(); if (ui.tab === 'menu') render();
      if (i === n - 1) toast(n > 1 ? `사진 ${n}장을 올렸습니다` : '사진을 올렸습니다. 사진을 누르면 메뉴를 적을 수 있습니다');
    }, true);
    return false;
  },
  'meal-top': () => {
    syncMeal();
    (S.meals || []).forEach(m => { if (m.date === draft.date) { if (m.id === draft.id) m.top = 1; else delete m.top; } });
    draft.top = 1; save(); mealModal(); toast('대표 사진으로 정했습니다'); return false;
  },
  'meal-add': () => {
    const el = $('#mlText'), text = el.value.trim();
    if (!text) { el.focus(); return false; }
    const id = uid() + uid();
    (S.meals = S.meals || []).push({ id, date: ui.sel, text, img: 0, at: Date.now(), who: 'all' });
    ui.fx = id; save(); render(); return false;
  },
  'meal-bulk': () => { modal(`<h2>여러 개 한꺼번에 넣기</h2><div class="sub">한 줄에 하루치씩 <b>날짜 먹은 것</b>을 적습니다.<br>예: 2026-12-05 김치찌개, 알탕</div>
    <textarea id="mbText" style="min-height:220px;margin-top:8px" placeholder="2026-12-05 김치찌개, 알탕"></textarea>
    <div class="row" style="margin-top:12px"><button data-act="close">취소</button><button class="pri" data-act="meal-bulk-go">넣기</button></div>`); return false; },
  'meal-bulk-go': () => {
    const { out, bad } = mealParse($('#mbText').value); let n = 0, dup = 0;
    S.meals = S.meals || [];
    out.forEach((x, i) => {
      if (S.meals.some(m => m.date === x.date && m.text === x.text)) { dup++; return; }
      S.meals.push({ id: uid() + uid(), date: x.date, text: x.text, img: 0, at: x.at * 1000 + i, who: 'all' }); n++;
    });
    if (!n && !dup) { toast(bad.length ? `읽을 수 있는 줄이 없습니다 (${bad.length}줄)` : '내용을 붙여 넣으세요'); return false; }
    if (n) save();
    if (out.length) { const last = out.map(x => x.date).sort().pop(), d = parse(last); ui.y = d.getFullYear(); ui.m = d.getMonth(); ui.sel = last; }
    closeModal(); toast(`${n}개 넣었습니다${dup ? ` · 이미 있는 것 ${dup}개 건너뜀` : ''}${bad.length ? ` · 못 읽은 줄 ${bad.length}개` : ''}`);
  },
  'meal-edit': id => { const x = (S.meals || []).find(m => m.id === id); draftImg = undefined; return x ? openDraft('meal', { ...x }, mealModal) : false; },
  'meal-photo': () => { syncMeal(); pickImage(d => { if (draftKind !== 'meal') return; draftImg = d; mealModal(); }); return false; },
  'meal-unphoto': () => { syncMeal(); draftImg = ''; mealModal(); return false; },
  'meal-save': () => {
    syncMeal();
    const x = (S.meals || []).find(m => m.id === draft.id), img = draftImg, has = img === undefined ? !!draft.img : !!img;
    if (!draft.text && !has) { toast('먹은 것을 적거나 사진을 넣으세요'); return false; }
    if (x) {
      if (x.date !== draft.date) delete x.top;
      x.text = draft.text; x.date = draft.date;
      if (img !== undefined) { x.img = img ? Date.now() : 0; if (img) mealImgPut(x.id, x.img, img); else mealImgDrop(x.id); }
      save();
    }
    closeModal();
  },
  'meal-del': () => { if (!confirm('이 기록을 삭제할까요?')) return false; const id = draft.id, had = (S.meals || []).some(m => m.id === id && m.img); S.meals = (S.meals || []).filter(m => m.id !== id); if (had) mealImgDrop(id); save(); closeModal(); },
};
/* ===== 휴지통 (장보기·할 일·메모장): 지운 것을 7일 동안 둔다 ===== */
const BIN_DAYS = 7, DAY_MS = 864e5;
const binLeft = x => Math.max(1, Math.ceil((x.del + BIN_DAYS * DAY_MS - Date.now()) / DAY_MS));
const whoOk = x => ui.who === 'all' || x.who === 'all' || x.who === ui.who;
function purgeBin() {
  const old = x => x.del && x.del < Date.now() - BIN_DAYS * DAY_MS, n = (S.items || []).length + (S.notes || []).length;
  S.items = (S.items || []).filter(x => !old(x)); S.notes = (S.notes || []).filter(x => !old(x));
  if (S.items.length + S.notes.length !== n) { save(); render(); }
}
const binRow = (x, kind, title, sub) => `<div class="li bin"><span class="grow"><span class="bt">${esc(title)}</span><span class="sub">${sub} · ${binLeft(x)}일 뒤 삭제</span></span><button class="fit" data-act="bin-back" data-id="${x.id}" data-x="${kind}">되돌리기</button><button class="ghost fit libin" data-act="bin-kill" data-id="${x.id}" data-x="${kind}" aria-label="완전히 삭제" title="완전히 삭제">✕</button></div>`;
const binFoot = kind => `<div class="sub" style="margin-top:10px">지운 것은 ${BIN_DAYS}일 동안 여기에 있다가 자동으로 삭제됩니다.</div><button class="danger" style="width:100%;margin-top:8px" data-act="bin-empty" data-id="${kind}">휴지통 비우기</button>`;
const BIN_ACT = {
  'bin-back': (id, kind) => { const x = (kind === 'note' ? S.notes : S.items).find(i => i.id === id); if (!x) return false; const el = document.querySelector(`[data-act="bin-back"][data-id="${id}"]`); fxOut(el && el.closest('.li'), () => { x.del = 0; save(); toast('되돌렸습니다'); }); return false; },
  'bin-kill': (id, kind) => { if (!confirm('완전히 삭제할까요? 되돌릴 수 없습니다.')) return false; if (kind === 'note') S.notes = S.notes.filter(i => i.id !== id); else S.items = S.items.filter(i => i.id !== id); save(); },
  'bin-empty': kind => {
    if (!confirm('휴지통에 보이는 것을 모두 완전히 삭제할까요? 되돌릴 수 없습니다.')) return false;
    if (kind === 'note') S.notes = S.notes.filter(x => !(x.del && whoOk(x))); else S.items = S.items.filter(x => !x.del);
    save();
  },
};
/* ===== 공용 메모장 ===== */
function viewNote() {
  const q = (ui.nq || '').trim().toLowerCase();
  const trash = ui.ntTab === 'bin', gone = (S.notes || []).filter(x => x.del && whoOk(x)).sort((a, b) => b.del - a.del), nLive = (S.notes || []).filter(x => !x.del && whoOk(x)).length;
  const list = (S.notes || []).filter(x => !x.del && whoOk(x) && (!q || (x.title + '\n' + x.body).toLowerCase().includes(q)))
    .sort((a, b) => (b.pin - a.pin) || (b.upd - a.upd));
  const day = t => { const d = new Date(t); return `${d.getFullYear() % 100}.${d.getMonth() + 1}.${d.getDate()}`; };
  return `${backBar('메모장')}
  <div class="who">${whoChips(ui.who, 'who')}</div>
  <div class="card"><div class="subtabs" style="margin:0 0 10px">${[['', `메모 ${nLive || ''}`], ['bin', `🗑️ 휴지통 ${gone.length || ''}`]].map(([k, t]) => `<button class="${(trash ? 'bin' : '') === k ? 'on' : ''}" data-act="note-tab" data-id="${k}">${t}</button>`).join('')}</div>
    ${trash ? `<div class="lis">${gone.map(x => binRow(x, 'note', x.title || x.body.split('\n')[0] || '제목 없음', x.who === 'all' ? '함께' : WHO[x.who])).join('') || '<div class="sub" style="padding:14px 0;text-align:center">휴지통이 비어 있습니다</div>'}</div>${gone.length ? binFoot('note') : ''}</div>` : `<div class="row"><input data-ch="nq" value="${esc(ui.nq || '')}" placeholder="메모 검색"><button class="fit pri" data-act="note-new">+ 새 메모</button></div>
    <div class="nts">${list.map(x => `<div class="nt" data-act="note-edit" data-id="${x.id}"><b>${x.pin ? '📌 ' : ''}${esc(x.title || x.body.split('\n')[0] || '제목 없음')}</b>
      <div class="ntp">${esc(x.body.slice(0, 120))}</div><div class="sub"><span class="tag">${x.who === 'all' ? '함께' : WHO[x.who]}</span> ${day(x.upd || x.at)}</div></div>`).join('') || `<div class="sub" style="padding:14px 0;text-align:center">${q ? '찾는 메모가 없습니다' : '메모가 없습니다. 둘 다 가끔 찾는 것들을 적어 두세요.'}</div>`}</div></div>`}`;
}
/* ===== 우리집 냉장고: 뭐가 언제까지 있는지 (달력에는 표시하지 않는다) ===== */
const FZONE = [['cold', '냉장실', '🧊'], ['frz', '냉동실', '❄️'], ['room', '실온 · 선반', '🧺']];
const FEMO = [['🍲', ['찌개', '전골', '카레', '국', '탕']], ['🥛', ['우유', '두유', '요거트', '요구르트', '요플레']], ['🥚', ['계란', '달걀', '메추리알']], ['🧀', ['치즈']], ['🧈', ['버터']], ['🥬', ['김치', '배추', '상추', '시금치', '깻잎', '쌈', '양배추', '나물']],
  ['🍗', ['닭', '치킨']], ['🥓', ['햄', '소시지', '베이컨', '스팸']], ['🥩', ['고기', '삼겹', '목살', '소고기', '돼지', '한우', '갈비', '차돌', '등심']], ['🦐', ['새우']], ['🦑', ['오징어', '낙지', '문어', '쭈꾸미']], ['🐟', ['생선', '고등어', '갈치', '연어', '참치', '조기', '회', '명란', '알']],
  ['🍎', ['사과']], ['🍌', ['바나나']], ['🍓', ['딸기']], ['🍇', ['포도', '블루베리']], ['🍊', ['귤', '오렌지', '한라봉']], ['🍉', ['수박']], ['🍑', ['복숭아', '자두']], ['🍅', ['토마토']], ['🥕', ['당근']], ['🧅', ['양파', '대파', '쪽파', '파']], ['🧄', ['마늘']], ['🥔', ['감자', '고구마']], ['🍄', ['버섯']], ['🥒', ['오이', '애호박', '호박']], ['🌶️', ['고추', '파프리카', '피망']],
  ['🥟', ['만두']], ['🍞', ['빵', '식빵', '베이글', '케이크']], ['🍦', ['아이스크림', '빙수']], ['🍺', ['맥주']], ['🍶', ['소주', '막걸리', '와인', '술']], ['🧃', ['주스', '음료', '콜라', '사이다']], ['🍜', ['면', '라면', '우동', '파스타']], ['🍚', ['밥', '죽', '떡']], ['🧴', ['소스', '케첩', '마요', '드레싱', '간장', '고추장', '된장', '쌈장', '잼']], ['🥘', ['반찬', '볶음', '조림', '무침', '전', '밀키트']], ['⬜', ['두부', '어묵']]];
// 칸 위치: 실제 4도어 냉장고처럼 위는 냉장(양쪽 문 + 가운데 선반 + 야채칸), 아래는 냉동(왼쪽·오른쪽 서랍)
const FPOS = { room: [['', '선반']], cold: [['ld', '왼쪽 문'], ['s1', '위 칸'], ['s2', '가운데 칸'], ['s3', '아래 칸'], ['v', '야채칸'], ['rd', '오른쪽 문']], frz: [['l1', '왼쪽 위'], ['l2', '왼쪽 아래'], ['r1', '오른쪽 위'], ['r2', '오른쪽 아래']] };
const FDEF = { room: '', cold: 's2', frz: 'l1' };
const frPos = x => (FPOS[x.zone] || []).some(p => p[0] === x.pos) ? x.pos : FDEF[x.zone] || '';
const frEmo = name => (FEMO.find(([, ws]) => ws.some(w => name.includes(w))) || ['🥡'])[0];
const frGap = x => x.exp ? ddGap(x.exp) : null;
const frSoon = () => (S.fridge || []).filter(x => x.exp && ddGap(x.exp) <= 3);
const frBadge = x => { const g = frGap(x); return g === null ? '' : `<span class="frb ${g < 0 ? 'bad' : g <= 3 ? 'soon' : ''}">${g < 0 ? `${-g}일 지남` : g === 0 ? '오늘까지' : 'D-' + g}</span>`; };
function viewFridge() {
  const all = (S.fridge || []).slice().sort((a, b) => (a.exp || '9') < (b.exp || '9') ? -1 : (a.exp || '9') > (b.exp || '9') ? 1 : a.at - b.at);
  const bad = all.filter(x => x.exp && ddGap(x.exp) < 0).length, soon = frSoon().length - bad;
  const tile = x => `<div class="fri ${ui.fx === x.id ? 'fx-new' : ''}" data-act="fr-edit" data-id="${x.id}"><span class="fre">${frEmo(x.name)}</span><div class="frn">${esc(x.name)}</div>${frBadge(x)}${(x.qty || 1) > 1 ? `<i class="frq">${x.qty}</i>` : ''}</div>`;
  const slot = (zone, pos, cls = '') => { const list = all.filter(x => x.zone === zone && frPos(x) === pos), name = FPOS[zone].find(p => p[0] === pos)[1];
    return `<div class="fslot ${cls}" data-act="fr-new" data-id="${zone}:${pos}"><div class="fsl">${name}<b>+</b></div><div class="frg">${list.map(tile).join('')}</div></div>`; };
  return `${backBar('우리집 냉장고')}
  <div class="frtop">${all.length ? (bad || soon ? `${bad ? `<b class="bad">지난 것 ${bad}개</b>` : ''}${bad && soon ? ' · ' : ''}${soon ? `<b class="soon">빨리 먹어요 ${soon}개</b>` : ''}` : '다 넉넉해요 😋') : '칸을 눌러서 넣은 것을 적어 두세요 🐧'}</div>
  <div class="fhome">
    ${slot('room', '', 'fshelf')}<div class="fplank"><i></i><i></i></div>
    <div class="fbody">
      <div class="fcold"><div class="fdoor">${slot('cold', 'ld')}</div><div class="fmid">${slot('cold', 's1')}${slot('cold', 's2')}${slot('cold', 's3')}${slot('cold', 'v', 'fveg')}</div><div class="fdoor">${slot('cold', 'rd')}</div></div>
      <div class="fbar"><i></i><i></i></div>
      <div class="ffrz"><div class="fcol">${slot('frz', 'l1')}${slot('frz', 'l2')}</div><div class="fcol">${slot('frz', 'r1')}${slot('frz', 'r2')}</div></div>
    </div>
    ${all.length ? '<div class="sub" style="text-align:center;margin-top:8px">꾹 눌러서 끌면 다른 칸으로 옮길 수 있어요</div>' : ''}
  </div>`;
}
function frModal() {
  const x = draft, isNew = !(S.fridge || []).some(n => n.id === x.id);
  modal(`<h2>${isNew ? '냉장고에 넣기' : frEmo(x.name) + ' ' + esc(x.name)}</h2>
    <input id="frName" maxlength="40" value="${esc(x.name)}" placeholder="이름 (예: 우유, 김치찌개)">
    <label>어디에</label><div class="chips">${FZONE.map(([k, n, e]) => `<button class="chip plain ${x.zone === k ? 'cur' : ''}" data-act="fr-zone" data-id="${k}">${e} ${n.split(' ')[0]}</button>`).join('')}</div>
    ${FPOS[x.zone].length > 1 ? `<div class="chips" style="margin-top:6px">${FPOS[x.zone].map(([k, n]) => `<button class="chip plain ${frPos(x) === k ? 'cur' : ''}" data-act="fr-pos" data-id="${k}">${n}</button>`).join('')}</div>` : ''}
    <label>개수</label><div class="row frqty"><button class="fit" data-act="fr-qty" data-id="-1" aria-label="하나 줄이기">−</button><input id="frQty" type="number" inputmode="numeric" min="1" max="99" value="${x.qty || 1}"><button class="fit" data-act="fr-qty" data-id="1" aria-label="하나 늘리기">+</button></div>
    <label>언제까지</label><div class="chips">${[[3, '3일'], [7, '1주'], [14, '2주'], [30, '1달'], [90, '3달'], [0, '날짜 없음']].map(([n, t]) => `<button class="chip plain" data-act="fr-days" data-id="${n}">${t}</button>`).join('')}</div>
    <input type="date" id="frExp" value="${esc(x.exp)}" style="margin-top:8px">
    ${!isNew ? '<div class="row" style="margin-top:14px">' + ((x.qty || 1) > 1 ? '<button data-act="fr-one">하나 먹었어요</button>' : '') + '<button data-act="fr-out">🍽️ 다 먹었어요</button></div>' : ''}
    <div class="row" style="margin-top:${isNew ? 16 : 8}px"><button data-act="close">취소</button><button class="pri" data-act="fr-save">${isNew ? '넣기' : '저장'}</button></div>`);
}
const frQ = () => Math.min(99, Math.max(1, Math.round(+$('#frQty').value) || 1));
function frSync() { Object.assign(draft, { name: $('#frName').value.trim(), exp: $('#frExp').value || '', qty: frQ() }); }
const FRIDGE_ACT = {
  'fr-qty': id => { $('#frQty').value = Math.min(99, Math.max(1, frQ() + +id)); return false; },
  'fr-one': () => { const x = (S.fridge || []).find(n => n.id === draft.id); if (x) { x.qty = Math.max(1, (x.qty || 1) - 1); save(); toast(`하나 꺼냈어요 · ${x.qty}개 남음`); } closeModal(); },
  'fr-new': id => { const [zone, pos] = String(id || 'cold:s2').split(':'); return openDraft('fridge', { id: uid() + uid(), name: '', zone, pos: pos || '', exp: '', qty: 1, at: Date.now() }, frModal); },
  'fr-edit': id => { const x = (S.fridge || []).find(n => n.id === id); return x ? openDraft('fridge', { ...x }, frModal) : false; },
  'fr-zone': id => { frSync(); draft.zone = id; draft.pos = FDEF[id]; frModal(); return false; },
  'fr-pos': id => { draft.pos = id; document.querySelectorAll('#dlg [data-act=fr-pos]').forEach(b => b.classList.toggle('cur', b.dataset.id === id)); return false; },
  'fr-days': id => { $('#frExp').value = +id ? ymd(addDays(parse(ymd(new Date())), +id)) : ''; return false; },
  'fr-save': () => {
    frSync(); const x = draft; x.pos = frPos(x);
    if (!x.name) { toast('이름을 입력하세요'); return false; }
    S.fridge = S.fridge || [];
    const i = S.fridge.findIndex(n => n.id === x.id);
    if (i >= 0) S.fridge[i] = x; else { S.fridge.push(x); ui.fx = x.id; }
    save(); closeModal();
  },
  'fr-out': () => {
    const id = draft.id, go = () => { S.fridge = (S.fridge || []).filter(n => n.id !== id); save(); toast('냉장고에서 꺼냈어요'); render(); };
    closeModal(); const el = document.querySelector('.fri[data-id="' + id + '"]');
    if (!el || calm()) { go(); return false; }
    el.classList.add('fx-eat'); setTimeout(go, 280); return false;
  },
};
// 꾹 눌러서 끌면 다른 칸으로 옮긴다
let frDrag = null;
function frDragEnd(drop) {
  const d = frDrag; frDrag = null; if (!d) return;
  clearTimeout(d.timer);
  if (!d.on) return;
  d.ghost.remove(); d.el.classList.remove('frfrom'); document.querySelectorAll('.frover').forEach(e => e.classList.remove('frover'));
  swallow = true; setTimeout(() => { swallow = false; }, 350);
  const x = (S.fridge || []).find(n => n.id === d.id);
  if (!drop || !d.over || !x) return;
  const [zone, pos] = d.over.split(':');
  if (x.zone === zone && frPos(x) === (pos || '')) return;
  x.zone = zone; x.pos = pos || ''; ui.fx = x.id; save(); render();
  toast(`${x.name} → ${FZONE.find(z => z[0] === zone)[1].split(' ')[0]}${zone === 'room' ? ' 선반' : ' ' + FPOS[zone].find(p => p[0] === x.pos)[1]}`);
}
function frDragMove(x, y) {
  const d = frDrag; d.ghost.style.transform = `translate(${x - d.w / 2}px,${y - d.h - 14}px) scale(1.12)`;
  const el = document.elementFromPoint(x, y), sl = el && el.closest('.fslot');
  document.querySelectorAll('.frover').forEach(e => { if (e !== sl) e.classList.remove('frover'); });
  if (sl) sl.classList.add('frover');
  d.over = sl ? sl.dataset.id : '';
}
document.addEventListener('pointerdown', e => {
  if (ui.tab !== 'fridge' || frDrag || (e.pointerType === 'mouse' && e.button)) return;
  const el = e.target.closest('.fhome .fri'); if (!el) return;
  const d = frDrag = { id: el.dataset.id, el, x: e.clientX, y: e.clientY, on: false, over: '' };
  d.timer = setTimeout(() => {
    if (frDrag !== d || !document.body.contains(el)) { frDrag = null; return; }
    const r = el.getBoundingClientRect(), g = el.cloneNode(true);
    d.on = true; d.w = r.width; d.h = r.height; d.ghost = g;
    g.classList.add('frghost'); g.classList.remove('fx-new'); g.style.width = r.width + 'px'; document.body.appendChild(g);
    el.classList.add('frfrom'); if (navigator.vibrate) navigator.vibrate(15);
    frDragMove(d.x, d.y);
  }, 380);
});
document.addEventListener('pointermove', e => {
  const d = frDrag; if (!d) return;
  if (!d.on) { if (Math.abs(e.clientX - d.x) > 10 || Math.abs(e.clientY - d.y) > 10) { clearTimeout(d.timer); frDrag = null; } else { d.x = e.clientX; d.y = e.clientY; } return; }
  frDragMove(e.clientX, e.clientY);
});
document.addEventListener('pointerup', () => frDragEnd(true));
document.addEventListener('pointercancel', () => frDragEnd(false));
document.addEventListener('touchmove', e => { if (frDrag && frDrag.on) e.preventDefault(); }, { passive: false });
document.addEventListener('contextmenu', e => { if (e.target.closest && e.target.closest('.fhome .fri')) e.preventDefault(); });
/* ===== 디데이: 며칠째 · 며칠 남음 ===== */
const DKIND = [['up', '며칠째 (결혼, 사귄 날)'], ['year', '매년 (생일, 기념일)'], ['lyear', '매년 음력 (음력 생일)'], ['once', '한 번 (여행, 시험)']];
const ddGap = ds => Math.round((parse(ds) - parse(ymd(new Date()))) / 864e5);
const ddNextMemo = new Map();
// 매년 돌아오는 날의 다음 날짜 (오늘 포함)
function ddNext(x) {
  const tds = ymd(new Date()), key = x.kind + x.date + tds; if (ddNextMemo.has(key)) return ddNextMemo.get(key);
  const o = parse(x.date), t = parse(tds); let r = null;
  if (x.kind === 'lyear') { const l = lunarOf(x.date); for (let i = 0; i < 800 && !r; i++) { const ds = ymd(addDays(t, i)), c = lunarOf(ds); if (!c.leap && c.m === l.m && c.d === l.d) r = ds; } }
  else { let d = new Date(t.getFullYear(), o.getMonth(), o.getDate()); if (d < t) d = new Date(t.getFullYear() + 1, o.getMonth(), o.getDate()); r = ymd(d); }
  ddNextMemo.set(key, r); return r;
}
const dLabel = n => n === 0 ? 'D-DAY' : n > 0 ? 'D-' + n : 'D+' + (-n);
// { big: 크게 보일 글자, sub: 설명, soon: 남은 날을 세는 종류인지 }
function ddInfo(x) {
  const o = parse(x.date), dot = `${o.getFullYear()}.${o.getMonth() + 1}.${o.getDate()}`;
  if (x.kind === 'up') {
    const g = ddGap(x.date); if (g > 0) return { big: dLabel(g), sub: dot, soon: true };
    const nx = ddNext({ kind: 'year', date: x.date }), yrs = parse(nx).getFullYear() - o.getFullYear(), ng = ddGap(nx);
    return { big: (1 - g).toLocaleString() + '일', sub: `${dot}부터${yrs > 0 ? ` · ${yrs}주년${ng ? '까지 ' + dLabel(ng) : ' 오늘'}` : ''}`, soon: false };
  }
  if (x.kind === 'once') return { big: dLabel(ddGap(x.date)), sub: dot, soon: true };
  const nx = ddNext(x), l = x.kind === 'lyear' ? lunarOf(x.date) : null;
  return { big: nx ? dLabel(ddGap(nx)) : '-', sub: l ? `매년 음력 ${l.m}월 ${l.d}일${nx ? ` · 올해는 ${parse(nx).getMonth() + 1}월 ${parse(nx).getDate()}일` : ''}` : `매년 ${o.getMonth() + 1}월 ${o.getDate()}일`, soon: true };
}
const ddAll = () => (S.ddays || []).slice().sort((a, b) => a.at - b.at);
// 오늘 탭 맨 위의 한 줄 띠
function ddStrip() {
  const list = ddAll(); if (!list.length) return '';
  return `<div class="dds" data-act="tab" data-id="dday">${list.map(x => { const i = ddInfo(x); return `<span class="${i.soon ? 'soon' : ''}">${esc(x.name)} <b>${i.big}</b></span>`; }).join('')}</div>`;
}
function viewDday() {
  const list = ddAll();
  return `${backBar('디데이')}
  <div class="card"><div class="row" style="align-items:center"><span class="sub grow" style="flex:1">오늘 탭 맨 위에 한 줄로 보입니다</span><button class="fit pri" data-act="dd-new">+ 추가</button></div>
    <div class="lis" style="margin-top:6px">${list.map(x => { const i = ddInfo(x); return `<div class="ddr ${ui.fx === x.id ? 'fx-new' : ''}" data-act="dd-edit" data-id="${x.id}"><div class="grow"><b>${esc(x.name)}</b><div class="sub">${i.sub}</div></div><b class="ddn ${i.soon ? 'soon' : ''}">${i.big}</b></div>`; }).join('') || '<div class="sub" style="padding:14px 0;text-align:center">아직 없습니다. 결혼한 날, 생일을 넣어 보세요.</div>'}</div></div>`;
}
function ddModal() {
  const x = draft, isNew = !(S.ddays || []).some(n => n.id === x.id);
  modal(`<h2>${isNew ? '디데이 추가' : '디데이'}</h2>
    <input id="ddName" maxlength="40" value="${esc(x.name)}" placeholder="이름 (예: 결혼, 예린 생일)">
    <label>세는 방식</label><select id="ddKind" data-ch="dd-kind">${DKIND.map(([k, n]) => `<option value="${k}" ${k === x.kind ? 'selected' : ''}>${n}</option>`).join('')}</select>
    <label>날짜</label><input type="date" id="ddDate" value="${esc(x.date)}">
    <div class="sub" style="margin-top:6px">${x.kind === 'up' ? '이 날을 1일로 셉니다.' : x.kind === 'year' ? '연도는 아무 해나 괜찮습니다. 월·일만 봅니다.' : x.kind === 'lyear' ? '양력 날짜로 고르면 그날의 음력 날짜로 매년 셉니다. (태어난 날을 양력으로 넣으면 됩니다)' : '그날까지 D-며칠, 지나면 D+며칠로 보입니다.'}</div>
    <div class="row" style="margin-top:16px">${!isNew ? '<button class="danger fit" data-act="dd-del">삭제</button>' : ''}<button data-act="close">취소</button><button class="pri" data-act="dd-save">저장</button></div>`);
}
function syncDd() { Object.assign(draft, { name: $('#ddName').value.trim(), kind: $('#ddKind').value, date: $('#ddDate').value || draft.date }); }
const DDAY_ACT = {
  'dd-new': () => openDraft('dday', { id: uid() + uid(), name: '', date: ymd(new Date()), kind: 'up', at: Date.now() }, ddModal),
  'dd-edit': id => { const x = (S.ddays || []).find(n => n.id === id); return x ? openDraft('dday', { ...x }, ddModal) : false; },
  'dd-save': () => {
    syncDd(); const x = draft;
    if (!x.name) { toast('이름을 입력하세요'); return false; }
    S.ddays = S.ddays || [];
    const i = S.ddays.findIndex(n => n.id === x.id);
    if (i >= 0) S.ddays[i] = x; else { S.ddays.push(x); ui.fx = x.id; }
    save(); closeModal();
  },
  'dd-del': () => { if (!confirm('이 디데이를 삭제할까요?')) return false; S.ddays = (S.ddays || []).filter(n => n.id !== draft.id); save(); closeModal(); },
};
function noteModal() {
  const x = draft, isNew = !(S.notes || []).some(n => n.id === x.id);
  modal(`<h2>${isNew ? '새 메모' : '메모'}</h2>
    <input id="ntTitle" maxlength="100" value="${esc(x.title)}" placeholder="제목 (예: 집 와이파이)">
    <textarea id="ntBody" style="min-height:180px;margin-top:8px" placeholder="내용">${esc(x.body)}</textarea>
    <div class="who in"><span class="sub">누구 메모</span>${whoChips(x.who, 'note-who')}</div>
    <label class="chk" style="margin-top:8px"><input type="checkbox" id="ntPin" ${x.pin ? 'checked' : ''}>맨 위에 고정</label>
    <div class="row" style="margin-top:16px">${!isNew ? '<button class="danger fit" data-act="note-del">삭제</button>' : ''}<button class="fit" data-act="copy" data-id="ntBody">복사</button><button data-act="close">취소</button><button class="pri" data-act="note-save">저장</button></div>`);
}
function syncNote() { Object.assign(draft, { title: $('#ntTitle').value.trim(), body: $('#ntBody').value, pin: $('#ntPin').checked }); }
const NOTE_ACT = {
  'note-new': () => openDraft('note', { id: uid() + uid(), who: ui.who, title: '', body: '', pin: false, at: Date.now(), upd: Date.now() }, noteModal),
  'note-edit': id => { const x = (S.notes || []).find(n => n.id === id); return x ? openDraft('note', { ...x }, noteModal) : false; },
  'note-who': id => { syncNote(); draft.who = id; noteModal(); return false; },
  'note-save': () => {
    syncNote();
    if (!draft.title && !draft.body.trim()) { toast('내용을 입력하세요'); return false; }
    S.notes = S.notes || [];
    const i = S.notes.findIndex(n => n.id === draft.id), old = S.notes[i];
    if (!old || old.title !== draft.title || old.body !== draft.body) draft.upd = Date.now();
    if (i >= 0) S.notes[i] = draft; else S.notes.push(draft);
    save(); closeModal();
  },
  'note-tab': id => { ui.ntTab = id; },
  'note-del': () => { const x = S.notes.find(n => n.id === draft.id); if (x) { x.del = Date.now(); save(); } closeModal(); toast(`휴지통으로 옮겼습니다 (${BIN_DAYS}일 보관)`); },
};
/* ===== 장보기 · 할 일 ===== */
const liShown = () => (S.items || []).filter(x => !x.del && x.list === (ui.liTab === 'todo' ? 'todo' : 'shop'));
function viewList() {
  const todo = ui.liTab === 'todo', n = k => (S.items || []).filter(x => x.list === k && !x.done && !x.del).length;
  // 적은 날짜별로 묶는다 (최근 날짜가 위)
  const groups = {};
  for (const x of liShown().sort((a, b) => (!!a.done - !!b.done) || a.at - b.at)) (groups[ymd(new Date(x.at || Date.now()))] = groups[ymd(new Date(x.at || Date.now()))] || []).push(x);
  const tds = ymd(new Date()), head = ds => { const d = parse(ds); return `${d.getMonth() + 1}. ${d.getDate()}. (${DOW[d.getDay()]})${ds === tds ? ' · 오늘' : ''}`; };
  const row = x => `<div class="li ${x.done ? 'done' : ''} ${ui.fx === x.id ? 'fx-new' : ''}"><input type="checkbox" class="fit" data-ch="li-done" data-id="${x.id}" ${x.done ? 'checked' : ''} aria-label="완료"><span class="grow" data-act="li-edit" data-id="${x.id}">${esc(x.text)}</span><button class="ghost fit libin" data-act="li-bin" data-id="${x.id}" aria-label="지우기" title="지우기">🗑️</button></div>`;
  const body = Object.keys(groups).sort().reverse().map(ds => `<h3 class="lih">${head(ds)}</h3><div class="lis">${groups[ds].map(row).join('')}</div>`).join('');
  const trash = ui.liTab === 'bin', gone = (S.items || []).filter(x => x.del).sort((a, b) => b.del - a.del);
  return `${backBar('장보기 · 할 일')}
  <div class="card"><div class="subtabs" style="margin:0 0 10px">${[['shop', `🛒 장보기 ${n('shop') || ''}`], ['todo', `✅ 할 일 ${n('todo') || ''}`], ['bin', `🗑️ 휴지통 ${gone.length || ''}`]].map(([k, t]) => `<button class="${(trash ? 'bin' : todo ? 'todo' : 'shop') === k ? 'on' : ''}" data-act="li-tab" data-id="${k}">${t}</button>`).join('')}</div>
    ${trash ? `<div class="lis">${gone.map(x => binRow(x, 'item', x.text, x.list === 'todo' ? '할 일' : '장보기')).join('') || '<div class="sub" style="padding:14px 0;text-align:center">휴지통이 비어 있습니다</div>'}</div>${gone.length ? binFoot('item') : ''}</div>` : `<div class="row"><input id="liText" maxlength="200" enterkeyhint="done" placeholder="${todo ? '할 일을 적고 추가' : '살 것을 적고 추가 (예: 우유 2개)'}"><button class="fit pri" data-act="li-add">추가</button></div>
    ${body || `<div class="sub" style="padding:14px 0;text-align:center">${todo ? '할 일이 없습니다' : '살 것이 없습니다'}</div>`}</div>`}`;
}
const LIST_ACT = {
  'li-tab': id => { ui.liTab = id; },
  'li-add': () => {
    const el = $('#liText'), text = el.value.trim();
    if (!text) { el.focus(); return false; }
    const nid = uid() + uid(); ui.fx = nid;
    (S.items = S.items || []).push({ id: nid, list: ui.liTab === 'todo' ? 'todo' : 'shop', who: 'all', text, done: 0, at: Date.now() });
    save(); render(); $('#liText').focus(); return false;
  },
  'li-edit': id => {
    const x = (S.items || []).find(i => i.id === id); if (!x) return false;
    draft = { ...x }; draftKind = 'item';
    modal(`<h2>${x.list === 'todo' ? '할 일' : '장보기'} 수정</h2><input id="liEdit" maxlength="200" value="${esc(x.text)}">
      <div class="row" style="margin-top:16px"><button class="danger fit" data-act="li-del">삭제</button><button data-act="close">취소</button><button class="pri" data-act="li-save">저장</button></div>`);
    return false;
  },
  'li-who': id => { draft.who = id; draft.text = $('#liEdit').value; document.querySelectorAll('#dlg .who button').forEach(b => b.classList.toggle('on', b.dataset.id === id)); return false; },
  'li-save': () => {
    const text = $('#liEdit').value.trim(), x = (S.items || []).find(i => i.id === draft.id);
    if (!text) { toast('내용을 입력하세요'); return false; }
    if (x) { x.text = text; x.who = draft.who; save(); }
    closeModal();
  },
  'li-del': () => { const x = (S.items || []).find(i => i.id === draft.id); if (x) { x.del = Date.now(); save(); } closeModal(); },
  'li-bin': id => { const el = document.querySelector(`.li [data-act="li-bin"][data-id="${id}"]`); fxOut(el && el.closest('.li'), () => { const x = (S.items || []).find(i => i.id === id); if (x) { x.del = Date.now(); save(); } }); return false; },
};
const COUPON_ACT = {
  'cp-tab': id => { ui.cpTab = id; },
  'cp-new': () => { draftImg = undefined; return openDraft('coupon', { id: uid() + uid(), who: memoWho(), name: '', shop: '', exp: '', code: '', memo: '', img: 0, used: 0, at: Date.now() }, couponModal); },
  'cp-edit': id => { draftImg = undefined; return openDraft('coupon', { ...cpById(id) }, couponModal); },
  'cp-who': id => { syncCp(); draft.who = id; couponModal(); return false; },
  'cp-pick': () => { syncCp(); pickImage((d, im) => { if (draftKind !== 'coupon') return; draftImg = d; couponModal(); if (canScan()) scanInto(im); }); return false; },
  'cp-scan': () => {
    const src = draftImg === undefined ? cpSrc(draft) : draftImg;
    if (!src) { toast('사진을 먼저 넣어 주세요'); return false; }
    const im = new Image(); im.onload = () => scanInto(im); im.onerror = () => toast('사진을 읽지 못했습니다'); im.src = src; return false;
  },
  'cp-unpick': () => { syncCp(); draftImg = ''; couponModal(); return false; },
  'cp-save': () => {
    syncCp();
    const c = draft, img = draftImg;
    if (!c.name) { if (c.shop) c.name = c.shop; else { toast('이름을 입력하세요'); return false; } }
    if (img !== undefined) {
      c.img = img ? Date.now() : 0;
      if (img) { cpImg[c.id] = { v: c.img, d: img, t: Date.now() }; idbDo('readwrite', s => s.put({ v: c.img, d: img }, c.id)).then(() => { qSet('.imgup', [...qGet('.imgup'), c.id]); flushImgs(); }, () => toast('사진을 이 폰에 저장하지 못했습니다')); }
      else { idbDo('readwrite', s => s.delete(c.id)).catch(() => {}); if (SY) qSet('.imgdel', [...qGet('.imgdel'), c.id]); }
    }
    S.coupons = S.coupons || [];
    const i = S.coupons.findIndex(x => x.id === c.id);
    if (i >= 0) S.coupons[i] = c; else S.coupons.push(c);
    save(); closeModal();
  },
  'cp-del': () => { if (!confirm(`'${draft.name}' 쿠폰을 완전히 삭제할까요? 되돌릴 수 없습니다.`)) return false; cpRemove([draft.id]); closeModal(); },
  'cp-open': id => {
    const c = cpById(id); if (!c) return false;
    modal(`<h2>${esc(c.name)}</h2><div class="sub">${esc(c.shop || '')}${c.shop ? ' · ' : ''}${c.used ? '사용한 쿠폰' : cpDday(c)}</div>
      ${c.img ? `<div class="cpimg big">${cpPic(c, '')}</div>` : ''}
      ${c.code ? `<div class="cpcode">${esc(c.code)}</div>` : ''}${c.memo ? `<div style="margin-top:8px">${esc(c.memo)}</div>` : ''}
      <div class="row" style="margin-top:16px"><button data-act="close">닫기</button><button data-act="cp-edit" data-id="${c.id}">수정</button>${c.used ? `<button class="pri" data-act="cp-back" data-id="${c.id}">되돌리기</button>` : `<button class="pri" data-act="cp-use" data-id="${c.id}">사용하기</button>`}</div>`);
    return false;
  },
  'cp-use': id => { const c = cpById(id); if (!c) return false; if ($('#dlg').open) closeModal(); const el = document.querySelector(`#app .cp [data-act="cp-use"][data-id="${id}"]`); const row = el && el.closest('.cp'), go = () => fxOut(row, () => { c.used = Date.now(); save(); toast('사용 처리해 휴지통으로 옮겼습니다'); }); if (row && !calm()) { row.classList.add('fx-stamp'); setTimeout(go, 640); } else go(); return false; },
  'cp-back': id => { const c = cpById(id); if (!c) return false; if ($('#dlg').open) closeModal(); const el = document.querySelector(`#app .cp [data-act="cp-back"][data-id="${id}"]`); fxOut(el && el.closest('.cp'), () => { c.used = 0; save(); toast('사용 가능으로 되돌렸습니다'); }); return false; },
  'cp-empty': () => {
    const ids = (S.coupons || []).filter(c => c.used).map(c => c.id);
    if (!ids.length || !confirm(`휴지통의 쿠폰 ${ids.length}장을 완전히 삭제할까요? 되돌릴 수 없습니다.`)) return false;
    cpRemove(ids);
  },
};

/* ===== 동작 ===== */
function dayData() { const o = D(edId()); return o[ui.sel] = o[ui.sel] || {}; }
function cleanDay() { const o = D(edId()), d = o[ui.sel]; if (d && !d.leave && !d.sticker && !(d.extra && d.extra.length) && !Object.values(d.ot || {}).some(Boolean)) delete o[ui.sel]; }
function goto(d) { ui.sel = ymd(d); ui.y = d.getFullYear(); ui.m = d.getMonth(); }
function shiftMonth(n) { const d = new Date(ui.y, ui.m + n, 1); ui.y = d.getFullYear(); ui.m = d.getMonth(); }
// 달 넘김: 옆 달 화면이 밀려 들어오는 애니메이션
let sliding = false;
function slide(dir) {
  const tr = $('#track') || $('#mtrack'), pg = $('#pager') || $('#mpager');
  if (!tr || sliding) return;
  sliding = true;
  const ease = '.3s cubic-bezier(.22,.8,.24,1)';
  pg.style.transition = 'height ' + ease; pg.style.height = tr.children[1 + dir].offsetHeight + 'px';
  tr.style.transition = 'transform ' + ease; tr.style.transform = `translateX(${-100 - 100 * dir}%)`;
  const done = () => { if (!sliding) return; sliding = false; shiftMonth(dir); render(); };
  tr.addEventListener('transitionend', e => { if (e.target === tr) done(); });
  setTimeout(done, 420);
}
// 달력 접기(1) · 펴기(0): --p 값을 0~1 로 움직여 칸 높이를 바꾼다
const FOLD = 58; // 접혔을 때 한 칸 높이
let folding = false;
function setP(p) { const pg = $('#pager'); if (!pg) return; pg.style.setProperty('--p', p); pg.style.transition = 'none'; pg.style.height = $('#grid').offsetHeight + 'px'; }
function foldStart() { const pg = $('#pager'), dl = $('#daylist'); pg.classList.add('fx'); dl.classList.remove('hid'); dl.style.height = ''; }
function fold(to, from = ui.split ? 1 : 0) {
  if (folding || !$('#pager')) return;
  folding = true; foldStart();
  const t0 = performance.now(), dur = 150 + 170 * Math.abs(to - from);
  let over = false;
  const end = () => { if (over) return; over = true; folding = false; ui.split = to === 1; scrollTo(0, 0); render(); };
  const step = now => { if (over) return; const k = Math.min(1, (now - t0) / dur); setP(from + (to - from) * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(step); else end(); };
  requestAnimationFrame(step); setTimeout(end, dur + 200);
}
const openDraft = (kind, obj, fn) => { draft = obj; draftKind = kind; fn(); return false; };
const ACT = {
  noop: () => false,
  tab: id => { ui.tab = id; ui.sheet = false; if ($('#dlg').open) closeModal(); },
  month: id => { if ((ui.tab === 'cal' && $('#track')) || (ui.tab === 'menu' && $('#mtrack'))) { slide(+id); return false; } shiftMonth(+id); },
  today: () => goto(new Date()),
  pick: id => { goto(parse(id)); if (ui.tab === 'cal' && !ui.edit && !ui.split) { ui.sheet = true; if (memosOn(id).length || cpOn(id).length) ui.dayTab = 'memo'; } },
  'day-open': () => { ui.sheet = true; ui.dayTab = 'shift'; },
  day: id => goto(addDays(parse(ui.sel), +id)),
  'goto-day': id => { goto(parse(id)); ui.tab = 'cal'; ui.dayTab = 'memo'; ui.sheet = true; },
  'day-tab': id => { ui.dayTab = id; },
  split: () => { fold(ui.split ? 0 : 1); return false; },
  'edit-mode': () => { ui.edit = !ui.edit; ui.sheet = false; ui.split = false; ui.tab = 'cal'; closeModal(); },
  'menu-open': () => {
    const nCp = (S.coupons || []).filter(c => !c.used).length, nSoon = cpSoon().length, nLi = (S.items || []).filter(x => !x.done && !x.del).length, nNt = (S.notes || []).filter(x => !x.del).length;
    modal(`<h2>태린라이프 <span class="sub" style="font-weight:400">버전 ${VER}</span></h2>
      <h3>기능</h3>
      <div class="list mods">
        <div data-act="tab" data-id="coupon"><span class="fit">🎟️</span><span class="grow"><b>쿠폰함</b><div class="sub">${nSoon ? `<span style="color:var(--red)">3일 안 만료 ${nSoon}장</span>` : '기프티콘·쿠폰 보관'}</div></span><span class="sub fit">${nCp ? nCp + '장' : ''}</span></div>
        <div data-act="tab" data-id="list"><span class="fit">🛒</span><span class="grow"><b>장보기 · 할 일</b><div class="sub">같이 보는 체크 목록</div></span><span class="sub fit">${nLi ? nLi + '개' : ''}</span></div>
        <div data-act="tab" data-id="note"><span class="fit">📝</span><span class="grow"><b>메모장</b><div class="sub">둘이 같이 보는 메모</div></span><span class="sub fit">${nNt ? nNt + '개' : ''}</span></div>
        <div data-act="tab" data-id="fridge"><span class="fit">🧊</span><span class="grow"><b>우리집 냉장고</b><div class="sub">${frSoon().length ? `<span style="color:var(--red)">빨리 먹어야 할 것 ${frSoon().length}개</span>` : '뭐가 언제까지 있는지'}</div></span><span class="sub fit">${(S.fridge || []).length ? S.fridge.length + '개' : ''}</span></div>
        <div data-act="tab" data-id="dday"><span class="fit">💗</span><span class="grow"><b>디데이</b><div class="sub">기념일·생일까지 며칠</div></span><span class="sub fit">${(S.ddays || []).length ? S.ddays.length + '개' : ''}</span></div>
      </div>
      <button style="width:100%;margin-top:12px" data-act="close">닫기</button>`);
    return false;
  },
  who: id => { ui.who = id; S.settings.view = id; store(); },
  ed: id => { ui.ed = id; },
  mine: id => { S.settings.mine = id; ui.ed = ''; store(); closeModal(); },
  'memo-who': id => { syncMemo(); draft.who = id; memoModal(); return false; },
  'set-shift': id => {
    const cal = curCal();
    if (id === '__auto') delete cal.overrides[ui.sel]; else cal.overrides[ui.sel] = id;
    save();
    if (ui.edit) goto(addDays(parse(ui.sel), 1));
  },
  'push-day': () => { const cal = curCal(); cal.pushes.push({ date: ui.sel, days: 1 }); cal.pushes.sort((a, b) => a.date.localeCompare(b.date)); save(); toast('이 날부터 근무를 하루 미뤘습니다 (패턴 · 미루기에서 취소)'); },
  'set-leave': id => { const d = dayData(); if (d.leave === id) delete d.leave; else d.leave = id; cleanDay(); save(); },
  'extra-add': () => {
    const name = $('#exName').value.trim(), amount = +$('#exAmt').value;
    if (!name || !amount) return toast('항목과 금액을 입력하세요');
    const d = dayData(); (d.extra = d.extra || []).push({ id: uid(), name, amount }); save();
  },
  'extra-del': id => { const d = dayData(); d.extra = (d.extra || []).filter(e => e.id !== id); cleanDay(); save(); },
  'sticker-open': () => { modal(`<h2>스티커</h2><div class="emo">${STICKERS.map(s => `<button data-act="sticker-set" data-id="${s}">${s}</button>`).join('')}</div><div class="row" style="margin-top:12px"><button data-act="sticker-set" data-id="">스티커 지우기</button><button data-act="close">닫기</button></div>`); return false; },
  'sticker-set': id => { const d = dayData(); if (id) d.sticker = id; else delete d.sticker; cleanDay(); save(); closeModal(); },
  // 메모
  'memo-new': () => openDraft('memo', newMemo(ui.sel), memoModal),
  'memo-edit': id => openDraft('memo', JSON.parse(JSON.stringify(S.memos.find(m => m.id === id))), memoModal),
  'memo-color': id => { syncMemo(); draft.color = id; memoModal(); return false; },
  'memo-rep-type': id => { syncMemo(); toggle(draft.repeat.ids, id); memoModal(); return false; },
  'memo-rep-dow': id => { syncMemo(); toggle(draft.repeat.dows, +id); memoModal(); return false; },
  'memo-save': () => {
    syncMemo();
    if (!draft.text.trim()) { toast('메모 내용을 입력하세요'); return false; }
    const i = S.memos.findIndex(m => m.id === draft.id);
    if (i >= 0) S.memos[i] = draft; else S.memos.push(draft);
    save(); closeModal();
  },
  'memo-del': () => { S.memos = S.memos.filter(m => m.id !== draft.id); save(); closeModal(); },
  // 근무표
  'cal-edit': id => openDraft('cal', JSON.parse(JSON.stringify(S.calendars.find(c => c.id === id))), calModal),
  'seq-add': id => { syncCal(); draft.pattern.seq.push(id); calModal(); return false; },
  'seq-pop': () => { syncCal(); draft.pattern.seq.pop(); calModal(); return false; },
  'seq-clear': () => { syncCal(); draft.pattern.seq = []; calModal(); return false; },
  'push-add': () => {
    const date = $('#psDate').value, days = Math.floor(+$('#psDays').value);
    if (!date || !(days > 0)) { toast('날짜와 일수를 확인하세요'); return false; }
    syncCal(); draft.pushes.push({ date, days }); draft.pushes.sort((a, b) => a.date.localeCompare(b.date)); calModal(); return false;
  },
  'push-del': id => { syncCal(); draft.pushes.splice(+id, 1); calModal(); return false; },
  'cal-save': () => {
    syncCal();
    if (!draft.pattern.seq.length) draft.pattern = null;
    const c = calOf(draft.id); c.pattern = draft.pattern; c.pushes = draft.pushes;
    save(); closeModal(); toast('저장했습니다');
  },
  'share-open': () => {
    modal(`<h2>공유</h2><div class="list">
      <div data-act="sync-open" style="cursor:pointer"><span class="grow"><b>👥 함께 보기 연결</b><div class="sub">두 사람 폰에서 같은 달력을 실시간으로 함께 봐요 ${SY ? '· 연결됨' : ''}</div></span></div>
      <div data-act="capture" style="cursor:pointer"><span class="grow"><b>🖼️ 캡처로 보내기</b><div class="sub">이번 달 달력을 이미지로 저장하거나 공유해요</div></span></div></div>
      <button style="width:100%;margin-top:12px" data-act="close">닫기</button>`);
    return false;
  },
  capture: () => {
    captureMonth(curCal()).toBlob(async b => {
      const name = `근무표-${ui.y}-${pad(ui.m + 1)}.png`, file = new File([b], name, { type: 'image/png' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file], title: name }); return; } catch (e) { /* 취소하면 파일로 저장 */ } }
      download(name, b); toast('이미지로 저장했습니다');
    });
    closeModal(); return false;
  },
  copy: id => { const v = $('#' + id).value; (navigator.clipboard ? navigator.clipboard.writeText(v) : Promise.reject()).then(() => toast('복사했습니다'), () => { $('#' + id).select(); toast('선택된 내용을 복사하세요'); }); return false; },
  // 근무 종류
  'type-new': () => openDraft('type', { id: uid(), name: '', short: '', color: '#0ea5e9', start: '09:00', end: '18:00', breakMin: 60, off: false, plain: false, hidden: false, wage: '', allow: '', daily: '' }, typeModal),
  'type-edit': id => openDraft('type', { ...typeById(id) }, typeModal),
  'type-move': (id, x) => { const i = S.types.findIndex(t => t.id === id), j = i + +x; if (j < 0 || j >= S.types.length) return false; [S.types[i], S.types[j]] = [S.types[j], S.types[i]]; save(); },
  'type-save': () => {
    const name = $('#tName').value.trim();
    if (!name) { toast('이름을 입력하세요'); return false; }
    Object.assign(draft, { name, short: $('#tShort').value.trim() || name.slice(0, 1), color: $('#tColor').value, off: $('#tOff').checked, hidden: $('#tHidden').checked, plain: $('#tPlain').checked, start: $('#tStart').value || '00:00', end: $('#tEnd').value || '00:00', breakMin: Math.max(0, +$('#tBreak').value || 0) });
    const i = S.types.findIndex(t => t.id === draft.id);
    if (i >= 0) S.types[i] = draft; else S.types.push(draft);
    save(); closeModal();
  },
  'type-del': () => {
    if (!confirm(`'${draft.name}' 종류를 삭제할까요? 이 근무로 입력된 날은 근무 없음으로 보입니다.`)) return false;
    S.types = S.types.filter(t => t.id !== draft.id); save(); closeModal();
  },
  'leave-add': () => { const name = $('#lvName').value.trim(); if (!name) return toast('이름을 입력하세요'); S.leaveTypes.push({ id: uid(), name, days: Math.max(0, +$('#lvDays').value || 0), paid: $('#lvPaid').checked }); save(); },
  'leave-del': id => { S.leaveTypes = S.leaveTypes.filter(x => x.id !== id); save(); },
  'ot-add': () => { const name = $('#otName').value.trim(); if (!name) return toast('이름을 입력하세요'); S.otTypes.push({ id: uid(), name, rate: 1.5 }); save(); },
  'ot-del': id => { S.otTypes = S.otTypes.filter(x => x.id !== id); save(); },
  close: () => { if (modalKind === 'sheet' && $('#dlg').open && !calm()) { sheetOut(0); return false; } if (modalKind === 'sheet') ui.sheet = false; closeModal(); },
  // 알람
  'alarm-new': () => openDraft('alarm', { id: uid(), time: '06:00', on: true, shiftIds: [], dows: [0, 1, 2, 3, 4, 5, 6], cond: 'and', day: 0, memo: '' }, alarmModal),
  'alarm-edit': id => openDraft('alarm', JSON.parse(JSON.stringify(S.alarms.find(a => a.id === id))), alarmModal),
  'alarm-type': id => { syncAlarm(); toggle(draft.shiftIds, id); alarmModal(); return false; },
  'alarm-dow': id => { syncAlarm(); toggle(draft.dows, +id); alarmModal(); return false; },
  'alarm-save': () => {
    syncAlarm();
    if (!draft.dows.length && !draft.shiftIds.length) { toast('근무나 요일을 하나 이상 고르세요'); return false; }
    const i = S.alarms.findIndex(a => a.id === draft.id);
    if (i >= 0) S.alarms[i] = draft; else S.alarms.push(draft);
    S.alarms.sort((a, b) => a.time.localeCompare(b.time));
    if (!S.settings.alarms) { S.settings.alarms = true; if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission(); }
    save(); closeModal();
  },
  'alarm-del': () => { S.alarms = S.alarms.filter(a => a.id !== draft.id); save(); closeModal(); },
  'alarm-test': () => {
    if (!('Notification' in window)) return toast('이 브라우저는 알림을 지원하지 않습니다');
    Notification.requestPermission().then(p => p === 'granted' ? notify('테스트 알림', '근무 알람이 이렇게 표시됩니다') : toast('알림 권한이 허용되지 않았습니다'));
    return false;
  },
  // 설정
  'ics-export': () => { download('근무표.ics', buildICS(curCal()), 'text/calendar'); return false; },
  'ics-import': () => {
    pickFile('.ics,text/calendar', text => {
      const evs = parseICS(text);
      for (const e of evs) S.memos.push(newMemo(e.date, { text: e.title, allDay: !e.time, start: e.time || '09:00', end: '', label: '가져옴' }));
      save(); render(); toast(`일정 ${evs.length}개를 메모로 가져왔습니다`);
    });
    return false;
  },
  backup: () => { download(`태린라이프-백업-${ymd(new Date())}.json`, JSON.stringify(S), 'application/json'); return false; },
  restore: () => {
    pickFile('.json,application/json', text => {
      try {
        const o = JSON.parse(text);
        if (!o || !Array.isArray(o.types) || !Array.isArray(o.calendars) || !o.calendars.length) throw 0;
        if (!confirm('현재 데이터를 백업 파일 내용으로 바꿉니다.' + (SY ? ' 함께 보는 상대 폰의 달력도 같이 바뀝니다.' : '') + ' 계속할까요?')) return;
        const who = S.settings.mine; localStorage.setItem(KEY, text); S = load(); if (who) S.settings.mine = who; save(); render(); toast('복원했습니다');
      } catch (e) { toast('백업 파일이 올바르지 않습니다'); }
    });
    return false;
  },
  reset: () => { if (!confirm('모든 근무표와 메모가 삭제됩니다.' + (SY ? ' 함께 보는 상대 폰에서도 지워집니다.' : '') + ' 초기화할까요?')) return false; const who = S.settings.mine; S = defaults(); S.settings.mine = who; save(); },
  ...SYNC_ACT,
  ...COUPON_ACT,
  ...LIST_ACT,
  ...NOTE_ACT,
  ...DDAY_ACT,
  ...FRIDGE_ACT,
  ...BIN_ACT,
  ...MEAL_ACT,
};
const CH = {
  ed: el => { ui.ed = el.value; if (ui.who !== 'all') { ui.who = el.value; S.settings.view = el.value; store(); } },
  mine: el => { S.settings.mine = el.value; ui.ed = ''; store(); },
  q: el => { ui.q = el.value; },
  nq: el => { ui.nq = el.value; },
  'ml-meal': el => { ui.mlMeal = el.value; return false; },
  'dd-kind': () => { syncDd(); ddModal(); return false; },
  label: el => { ui.label = el.value; },
  ot: el => { const d = dayData(); d.ot = d.ot || {}; const v = Math.max(0, +el.value || 0); if (v) d.ot[el.dataset.id] = v; else delete d.ot[el.dataset.id]; cleanDay(); save(); },
  monthMemo: el => { const k = `${ui.y}-${pad(ui.m + 1)}`; if (el.value.trim()) S.monthMemo[k] = el.value; else delete S.monthMemo[k]; save(); return false; },
  todo: el => { const m = S.memos.find(x => x.id === el.dataset.id); m.done = m.done || {}; if (el.checked) m.done[el.dataset.x] = true; else delete m.done[el.dataset.x]; save(); },
  'li-done': el => {
    buzz(8); const id = el.dataset.id, row = el.closest('.li'), go = () => { const x = (S.items || []).find(i => i.id === id); if (x) { x.done = el.checked ? Date.now() : 0; ui.fx = x.id; save(); } };
    if (!el.checked || !row || calm()) { go(); return; }
    row.classList.add('fx-done'); setTimeout(() => { go(); render(); }, 520); return false;
  },
  'alarm-on': el => { S.alarms.find(a => a.id === el.dataset.id).on = el.checked; save(); },
  'memo-rep': el => { syncMemo(); draft.repeat.kind = el.value; memoModal(); return false; },
  set: el => {
    const k = el.dataset.k, numKeys = ['weekStart', 'fontScale', 'textSize'];
    S.settings[k] = el.type === 'checkbox' ? el.checked : el.type === 'number' || numKeys.includes(k) ? Math.max(0, +el.value || 0) : k === 'lunarAlways' ? !!el.value : el.value;
    save();
    if (k === 'alarms' && el.checked && 'Notification' in window && Notification.permission === 'default') Notification.requestPermission();
  },
  preset: el => { if (el.value === '') return false; syncCal(); draft.pattern.seq = PRESETS[+el.value].seq.filter(id => typeById(id)); draft.pattern.startIndex = 0; calModal(); return false; },
};
document.addEventListener('click', e => {
  const el = e.target.closest('[data-act]');
  if (!el) return;
  if (swNo) return; // 밀어서 지우거나 창을 끌어내린 직후의 탭은 무시
  if (swallow && el.closest('#pager, #mpager, #daylist, .handle, .fhome')) return; // 끌어서 넘긴 직후의 탭은 무시
  const act = el.dataset.act, was = $('#dlg').open; if (/-(save|del|use|out|bin|add)$/.test(act)) buzz(8);
  const res = ACT[act](el.dataset.id, el.dataset.x); if (/-save$/.test(act) && was && !$('#dlg').open) okPop();
  if (res !== false) render();
});
document.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing && e.target.id === 'liText') { e.preventDefault(); ACT['li-add'](); } });
document.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing && e.target.id === 'mlText') { e.preventDefault(); ACT['meal-add'](); } });
document.addEventListener('change', e => {
  const el = e.target.closest('[data-ch]');
  if (!el) return;
  if (CH[el.dataset.ch](el) !== false) render();
});
$('#dlg').addEventListener('cancel', () => { if (modalKind === 'sheet') ui.sheet = false; draft = null; modalKind = ''; });
$('#dlg').addEventListener('click', e => { if (e.target.id === 'dlg' && ACT.close() !== false) render(); });
// 달력을 좌우로 끌면 옆 달로, 위아래로 끌면 접히고 펴진다. 손가락을 그대로 따라온다
let drag = null, swallow = false;
/* ===== 모션 도우미 ===== */
const calm = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
let swNo = false; const swHold = () => { swNo = true; setTimeout(() => { swNo = false; }, 350); };
// 아래 탭: 고른 탭 뒤로 표시가 미끄러져 온다
function tabMark() { edgeEl().hidden = !SUBS.includes(ui.tab); const bs = [...document.querySelectorAll('#tabs button')], i = bs.findIndex(b => b.classList.contains('on')), t = $('#tabs'); t.style.setProperty('--tn', bs.length); if (i >= 0) t.style.setProperty('--ti', i); }
const buzz = ms => { try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) { /* 진동이 없는 폰 */ } };
// 저장하고 창이 닫히면 가운데에 체크가 잠깐 뜬다
function okPop() {
  if (calm()) return; const p = document.createElement('div'); p.className = 'okp'; p.textContent = '✓'; document.body.appendChild(p);
  p.animate([{ transform: 'translate(-50%,-50%) scale(.4)', opacity: 0 }, { transform: 'translate(-50%,-50%) scale(1.12)', opacity: 1, offset: .3 }, { transform: 'translate(-50%,-50%) scale(1)', opacity: 1, offset: .45 }, { transform: 'translate(-50%,-50%) scale(1)', opacity: 1, offset: .75 }, { transform: 'translate(-50%,-50%) scale(.9)', opacity: 0 }], { duration: 720, fill: 'both' });
  setTimeout(() => p.remove(), 760);
}
// 달력: 고른 날짜 테두리가 미끄러져 가고, 달 숫자가 굴러가고, 근무·스티커가 바뀌면 톡 튄다
function fxSnap() {
  if (ui.tab !== 'cal' || seen.tab !== 'cal') return null; const c = $('#grid .cell.sel'), t = $('#app .top .title');
  return { id: c ? c.dataset.id : '', r: c ? c.getBoundingClientRect() : null, html: c ? c.innerHTML : '', ttl: t ? t.textContent : '' };
}
function fxCal(pv) {
  if (!pv || ui.tab !== 'cal' || calm()) return; const c = $('#grid .cell.sel'), t = $('#app .top .title');
  if (t && pv.ttl && t.textContent !== pv.ttl) {
    const n = x => { const m = x.match(/(\d+)\D+(\d+)/); return m ? m[1] * 12 + +m[2] : 0; }, up = n(t.textContent) > n(pv.ttl);
    t.animate([{ transform: 'translateY(' + (up ? 12 : -12) + 'px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 240, easing: 'cubic-bezier(.2,.8,.2,1)' }); return;
  }
  if (!c) return;
  if (c.dataset.id === pv.id) { if (c.innerHTML !== pv.html) [...c.children].forEach(k => k.animate([{ transform: 'scale(.6)' }, { transform: 'scale(1.3)', offset: .55 }, { transform: 'none' }], { duration: 320, easing: 'ease-out' })); return; }
  if (!pv.r) return;
  const r = c.getBoundingClientRect(), g = document.createElement('div'); g.className = 'selring';
  g.style.cssText = 'left:' + r.left + 'px;top:' + r.top + 'px;width:' + r.width + 'px;height:' + r.height + 'px;border-radius:' + getComputedStyle(c).borderRadius;
  document.body.appendChild(g); c.classList.add('selmv');
  g.animate([{ transform: 'translate(' + (pv.r.left - r.left) + 'px,' + (pv.r.top - r.top) + 'px)' }, { transform: 'none' }], { duration: 230, easing: 'cubic-bezier(.3,1.3,.5,1)' });
  setTimeout(() => { g.remove(); c.classList.remove('selmv'); }, 235);
}
// 하위 화면: 왼쪽 끝을 잡고 오른쪽으로 밀면 뒤로 간다
function edgeEl() { let e = $('#edge'); if (!e) { e = document.createElement('div'); e.id = 'edge'; e.hidden = true; document.body.appendChild(e); } return e; }
let eb = null;
document.addEventListener('pointerdown', e => { if (e.target.id === 'edge') eb = { x: e.clientX, y: e.clientY, t: performance.now(), dx: 0 }; });
document.addEventListener('pointermove', e => { if (!eb) return; eb.dx = Math.max(0, e.clientX - eb.x); const a = $('#app'); a.style.transition = 'none'; a.style.transform = 'translateX(' + eb.dx + 'px)'; a.style.opacity = 1 - Math.min(.5, eb.dx / innerWidth); });
function ebEnd(e) {
  if (!eb) return; const g = eb, a = $('#app'); eb = null;
  const clear = () => { a.style.transition = ''; a.style.transform = ''; a.style.opacity = ''; };
  if (g.dx < 6) { clear(); if (e.type === 'pointerup') { const ed = edgeEl(); ed.hidden = true; const u = document.elementFromPoint(g.x, g.y); ed.hidden = !SUBS.includes(ui.tab); if (u) u.click(); } return; }
  swHold();
  if (e.type === 'pointerup' && (g.dx > innerWidth * .3 || (g.dx / Math.max(1, performance.now() - g.t) > 0.5 && g.dx > 30))) {
    buzz(8); a.style.transition = 'transform .16s ease-in,opacity .16s'; a.style.transform = 'translateX(100%)'; a.style.opacity = 0;
    setTimeout(() => { clear(); ACT.tab('cal'); render(); }, calm() ? 0 : 165); return;
  }
  a.style.transition = 'transform .2s cubic-bezier(.2,.8,.2,1),opacity .2s'; a.style.transform = ''; a.style.opacity = ''; setTimeout(clear, 220);
}
document.addEventListener('pointerup', ebEnd); document.addEventListener('pointercancel', ebEnd);
// 장보기·할 일: 줄을 꾹 눌러 위아래로 끌면 같은 날 묶음 안에서 순서가 바뀐다
let ro = null;
document.addEventListener('pointerdown', e => {
  if (ui.tab !== 'list' || ro || (e.pointerType === 'mouse' && e.button)) return;
  const el = e.target.closest('#app .li:not(.bin)'); if (!el || e.target.closest('input,button')) return;
  const idEl = el.querySelector('[data-id]'); if (!idEl) return;
  const d = ro = { el, id: idEl.dataset.id, x: e.clientX, y: e.clientY, on: false };
  d.timer = setTimeout(() => {
    if (ro !== d || !document.body.contains(el) || (sw && sw.on)) { ro = null; return; }
    sw = null; d.on = true; d.y0 = d.y; d.h = el.offsetHeight; const dn = el.classList.contains('done');
    d.sibs = [...el.parentElement.children].filter(x => x.classList.contains('li') && x.classList.contains('done') === dn); d.i0 = d.i = d.sibs.indexOf(el);
    el.classList.add('drg'); buzz(15);
  }, 380);
});
document.addEventListener('pointermove', e => {
  const d = ro; if (!d) return;
  if (!d.on) { if (Math.abs(e.clientX - d.x) > 10 || Math.abs(e.clientY - d.y) > 10) { clearTimeout(d.timer); ro = null; } else { d.x = e.clientX; d.y = e.clientY; } return; }
  const dy = Math.max(-d.i0 * d.h, Math.min((d.sibs.length - 1 - d.i0) * d.h, e.clientY - d.y0));
  d.el.style.transform = 'translateY(' + dy + 'px) scale(1.02)'; d.i = Math.max(0, Math.min(d.sibs.length - 1, Math.round(d.i0 + dy / d.h)));
  d.sibs.forEach((x, k) => { if (x === d.el) return; x.style.transition = 'transform .16s ease-out'; x.style.transform = k > d.i0 && k <= d.i ? 'translateY(' + -d.h + 'px)' : k < d.i0 && k >= d.i ? 'translateY(' + d.h + 'px)' : ''; });
});
function roEnd(drop) {
  const d = ro; ro = null; if (!d) return; clearTimeout(d.timer); if (!d.on) return;
  swHold(); const items = S.items || [], by = id => items.find(x => x.id === id), x = by(d.id);
  if (drop && x && d.i !== d.i0) {
    const ids = d.sibs.map(el => el.querySelector('[data-id]').dataset.id); ids.splice(d.i0, 1); ids.splice(d.i, 0, d.id);
    const p = by(ids[d.i - 1]), n = by(ids[d.i + 1]), day = parse(ymd(new Date(x.at))).getTime();
    x.at = Math.max(day, Math.min(day + 864e5 - 1, p && n ? (p.at + n.at) / 2 : p ? p.at + 1000 : n ? n.at - 1000 : x.at));
    buzz(8); save(); render(); return;
  }
  d.el.classList.remove('drg'); d.sibs.forEach(el => { el.style.transition = ''; el.style.transform = ''; });
}
document.addEventListener('pointerup', () => roEnd(true)); document.addEventListener('pointercancel', () => roEnd(false));
document.addEventListener('touchmove', e => { if (ro && ro.on) e.preventDefault(); }, { passive: false });
document.addEventListener('contextmenu', e => { if (ui.tab === 'list' && e.target.closest && e.target.closest('#app .li:not(.bin)')) e.preventDefault(); });
// 날짜 창: 아래로 내려가며 닫힌다
function sheetOut(from) {
  const d = $('#dlg'); if (!d.open || d.dataset.out) return;
  d.dataset.out = '1'; d.style.transform = '';
  const a = d.animate([{ transform: 'translateY(' + (from || 0) + 'px)' }, { transform: 'translateY(105%)' }], { duration: 190, easing: 'cubic-bezier(.4,0,1,1)', fill: 'forwards' });
  let done = false; const end = a.onfinish = a.oncancel = () => { if (done) return; done = true; delete d.dataset.out; ui.sheet = false; closeModal(); a.cancel(); d.style.animation = ''; d.style.transition = ''; d.style.transform = ''; render(); };
  setTimeout(end, 260); // 화면이 가려져 움직임이 멈춰도 창은 닫히게
}
// 손잡이를 잡고 아래로 끌면 창이 따라 내려오고, 충분히 내리면 닫힌다
let shDrag = null;
document.addEventListener('pointerdown', e => { if (e.target.closest('.shh') && modalKind === 'sheet') shDrag = { y: e.clientY, t: performance.now(), dy: 0 }; });
document.addEventListener('pointermove', e => { if (!shDrag) return; shDrag.dy = Math.max(0, e.clientY - shDrag.y); const d = $('#dlg'); d.style.animation = 'none'; d.style.transition = 'none'; d.style.transform = 'translateY(' + shDrag.dy + 'px)'; });
function shEnd(e) {
  if (!shDrag) return; const g = shDrag, d = $('#dlg'); shDrag = null; if (!g.dy) return;
  swHold();
  if (e.type === 'pointerup' && (g.dy > 90 || g.dy / Math.max(1, performance.now() - g.t) > 0.5)) { d.style.transition = ''; sheetOut(g.dy); return; }
  d.style.transition = 'transform .22s cubic-bezier(.2,.8,.2,1)'; d.style.transform = ''; setTimeout(() => { d.style.transition = ''; d.style.animation = ''; }, 240);
}
document.addEventListener('pointerup', shEnd); document.addEventListener('pointercancel', shEnd);
// 화면에 들어올 때: 디데이 숫자가 올라가고, 기념일 당일이면 꽃가루
let fxParty = '';
function fxEnter() {
  if (calm() || (ui.tab !== 'now' && ui.tab !== 'dday')) return;
  document.querySelectorAll('#app .ddn, #app .dds b').forEach(el => {
    const txt = el.textContent, m = txt.match(/\d[\d,]*/); if (!m) return; const n = +m[0].replace(/,/g, ''); if (!(n > 1)) return;
    const t0 = performance.now(), step = t => { if (!el.isConnected) return; const p = Math.min(1, (t - t0) / 650), v = Math.round(n * (1 - Math.pow(1 - p, 3))); el.textContent = txt.replace(m[0], v.toLocaleString()); if (p < 1) requestAnimationFrame(step); else el.textContent = txt; };
    requestAnimationFrame(step);
  });
  const tds = ymd(new Date()), hit = (S.ddays || []).some(x => x.kind === 'up' ? x.date < tds && x.date.slice(5) === tds.slice(5) : x.kind === 'once' ? x.date === tds : ddNext(x) === tds);
  if (hit && fxParty !== tds) { fxParty = tds; confetti(); }
}
function confetti() {
  const box = document.createElement('div'); box.className = 'cft'; document.body.appendChild(box);
  const cs = ['#f06595', '#fcc419', '#4dabf7', '#51cf66', '#b197fc'];
  for (let i = 0; i < 36; i++) {
    const p = document.createElement('i'), x = Math.random() * 100, dx = (Math.random() - .5) * 120, r = Math.random() * 720 - 360;
    p.style.cssText = 'left:' + x + '%;background:' + cs[i % 5] + ';border-radius:' + (i % 3 ? '2px' : '50%'); box.appendChild(p);
    p.animate([{ transform: 'translate(0,-20px) rotate(0)', opacity: 1 }, { transform: 'translate(' + dx + 'px,' + (innerHeight * (.55 + Math.random() * .4)) + 'px) rotate(' + r + 'deg)', opacity: 0 }], { duration: 1500 + Math.random() * 900, delay: Math.random() * 350, easing: 'cubic-bezier(.2,.6,.4,1)', fill: 'both' });
  }
  setTimeout(() => box.remove(), 3000);
}
// 목록의 줄을 왼쪽으로 밀어서 지운다 (장보기·할 일, 메모장, 디데이)
const SWIPE = {
  li: id => { const x = (S.items || []).find(i => i.id === id); if (x) { x.del = Date.now(); save(); } return true; },
  nt: id => { const x = (S.notes || []).find(n => n.id === id); if (x) { x.del = Date.now(); save(); toast('휴지통으로 옮겼습니다 (' + BIN_DAYS + '일 보관)'); } return true; },
  ddr: id => { S.ddays = (S.ddays || []).filter(n => n.id !== id); save(); },
};
let sw = null;
document.addEventListener('pointerdown', e => {
  if (e.pointerType === 'mouse' && e.button) return;
  const el = e.target.closest('#app .li:not(.bin), #app .nt, #app .ddr'); if (!el || e.target.closest('input')) return;
  const kind = el.classList.contains('li') ? 'li' : el.classList.contains('nt') ? 'nt' : 'ddr', idEl = el.dataset.id ? el : el.querySelector('[data-id]');
  if (idEl) sw = { el, kind, id: idEl.dataset.id, x: e.clientX, y: e.clientY, t: performance.now(), dx: 0, on: false };
});
document.addEventListener('pointermove', e => {
  if (!sw) return; const dx = e.clientX - sw.x, dy = e.clientY - sw.y;
  if (!sw.on) { if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return; if (Math.abs(dy) > Math.abs(dx) || dx > 0) { sw = null; return; } sw.on = true; sw.el.classList.add('swp'); }
  sw.dx = Math.min(0, dx); sw.el.style.transition = 'none'; sw.el.style.transform = 'translateX(' + sw.dx + 'px)'; if (sw.dx < -90 && !sw.el.classList.contains('swp-go')) buzz(10); sw.el.classList.toggle('swp-go', sw.dx < -90);
});
function swEnd(e) {
  if (!sw) return; const g = sw, el = g.el; sw = null; if (!g.on) return;
  swHold();
  const back = () => { el.style.transition = 'transform .22s cubic-bezier(.2,.8,.2,1)'; el.style.transform = ''; setTimeout(() => { el.style.transition = ''; el.classList.remove('swp', 'swp-go'); }, 240); };
  const fast = -g.dx / Math.max(1, performance.now() - g.t) > 0.6 && g.dx < -40;
  if (e.type !== 'pointerup' || !(g.dx < -90 || fast)) { back(); return; }
  el.style.transition = 'transform .16s ease-in'; el.style.transform = 'translateX(-110%)';
  setTimeout(() => { if (g.kind === 'ddr' && !confirm('이 디데이를 삭제할까요?')) { back(); return; } fxOut(el, () => SWIPE[g.kind](g.id)); }, calm() ? 0 : 170);
}
document.addEventListener('pointerup', swEnd); document.addEventListener('pointercancel', swEnd);
document.addEventListener('pointerdown', e => {
  if (ui.tab === 'menu' && !sliding && e.target.closest('#mpager') && !(e.pointerType === 'mouse' && e.button)) { drag = { x: e.clientX, y: e.clientY, t: performance.now(), w: $('#mpager').clientWidth, h: true, menu: true, mode: '', dx: 0 }; return; }
  if (ui.tab !== 'cal' || sliding || folding || (e.pointerType === 'mouse' && e.button)) return;
  const pg = e.target.closest('#pager'), zone = pg || e.target.closest('.handle, .dlh');
  if (!zone || e.target.closest('.dlh button')) return;
  const g = $('#grid'), rows = g.children.length / 7;
  drag = { x: e.clientX, y: e.clientY, t: performance.now(), w: $('#pager').clientWidth, h: !!pg, mode: '', dx: 0, p0: ui.split ? 1 : 0, p: ui.split ? 1 : 0,
    range: Math.max(60, rows * (Math.max(88, (innerHeight - 250) / rows) - FOLD)) };
});
document.addEventListener('pointermove', e => {
  if (!drag) return;
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
  if (!drag.mode) {
    if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return;
    drag.mode = Math.abs(dy) > Math.abs(dx) ? 'v' : 'h';
    if (drag.mode === 'h' && !drag.h) { drag = null; return; }
    if (drag.mode === 'v') { if (ui.edit || drag.menu) { drag = null; return; } foldStart(); }
  }
  if (drag.mode === 'h') {
    drag.dx = dx;
    const tr = $('#track') || $('#mtrack');
    if (tr) { tr.style.transition = 'none'; tr.style.transform = `translateX(calc(-100% + ${dx}px))`; }
  } else {
    drag.p = Math.min(1, Math.max(0, drag.p0 - dy / drag.range));
    setP(drag.p);
  }
});
function dragEnd(e) {
  if (!drag) return;
  const d = drag; drag = null;
  if (!d.mode) return;
  swallow = true; setTimeout(() => { swallow = false; }, 350);
  const dt = Math.max(1, performance.now() - d.t);
  if (d.mode === 'v') {
    const moved = d.p - d.p0, fast = Math.abs(moved) * d.range / dt > 0.4 && Math.abs(moved) * d.range > 24;
    const to = e.type === 'pointerup' && (Math.abs(moved) > 0.25 || fast) ? (moved > 0 ? 1 : 0) : d.p0;
    fold(to, d.p); return;
  }
  const fast = Math.abs(d.dx) / dt > 0.45;
  if (e.type === 'pointerup' && (Math.abs(d.dx) > d.w * 0.22 || (fast && Math.abs(d.dx) > 30))) slide(d.dx < 0 ? 1 : -1);
  else { const tr = $('#track') || $('#mtrack'); if (tr) { tr.style.transition = 'transform .2s ease-out'; tr.style.transform = 'translateX(-100%)'; } }
}
document.addEventListener('pointerup', dragEnd);
document.addEventListener('pointercancel', dragEnd);
addEventListener('resize', () => { if (ui.tab === 'cal' && !drag && !folding) fitDayList(); });

/* ===== 시작 ===== */
function boot() {
  render();
  checkJoinLink();
  for (const k in meta) { const m = meta[k]; if (m && m.x && isStr(m.j)) { try { applyKey(k, JSON.parse(m.j)); if (k in flatOf(S)) delete m.x; } catch (e) { /* 그대로 둔다 */ } } }
  if (SY) { track(); syncStart(); }
  if (!S.settings.mine && !$('#dlg').open) askMine();
  setTimeout(purgeBin, 15000); // 상대 폰에서 되돌린 것을 먼저 받아 온 뒤에 오래된 것을 지운다
  // 곧 만료되는 쿠폰은 하루에 한 번 알려 준다
  const soon = cpSoon().length, tdy = ymd(new Date());
  if (soon && localStorage.getItem(KEY + '.cpnote') !== tdy) { localStorage.setItem(KEY + '.cpnote', tdy); setTimeout(() => toast(`🎟️ 3일 안에 만료되는 쿠폰이 ${soon}장 있습니다`), 800); }
  // 지워진 쿠폰의 사진이 폰에 남아 있으면 정리한다
  idbDo('readonly', st => st.getAllKeys()).then(ks => { const ids = new Set([...(S.coupons || []), ...(S.meals || [])].map(c => c.id)); for (const k of ks) if (!ids.has(k)) idbDo('readwrite', st => st.delete(k)).catch(() => {}); }).catch(() => {});
  alarmTick(); setInterval(alarmTick, 20000);
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    // 새 버전이 설치되면 한 번 자동으로 다시 불러와, 앱을 여러 번 껐다 켜지 않아도 되게 한다
    const had = !!navigator.serviceWorker.controller; let reloaded = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (!had || reloaded || draft) return; reloaded = true; location.reload(); });
    navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(reg => {
      document.addEventListener('visibilitychange', () => { if (!document.hidden) reg.update().catch(() => {}); });
    }).catch(() => {});
  }
}
window.__app = { get S() { return S; }, ui, shiftOf, holidaysOf, lunar, typeMinutes, dayInfo, stats, periodDates, memosOn, alarmMatches, dueAlarms, buildICS, flatOf, parseCode, cpImg, setDraftImg: d => { draftImg = d; }, sync: () => ({ SY, meta, syState }), parseICS, captureMonth, monthDates, newMemo, render, save, defaults, ACT };
boot();
