(function () {
const SUBJ_E = window.DATA.subjects, PE = window.DATA_PE || { subjects: [], topics: {}, heads: {} }, SUBJ_P = PE.subjects, HEADS = Object.assign(Object.create(null), PE.heads);
const TOP = Object.assign(Object.create(null), window.DATA.topics, PE.topics);
const SUB = Object.assign(Object.create(null), Object.fromEntries(SUBJ_E.concat(SUBJ_P).map(s => [s.code, s])));
const FIGS = window.FIGS || {}, FIGP = window.FIGP || [];
const EX = window.DATA_EXAM || { pe: {}, edu: {}, crit: [], order: {} };
document.addEventListener('click', ev => { const d = ev.target.closest && ev.target.closest('.fv'); if (!d) return;
  const z = document.createElement('div'); z.className = 'zoom'; z.innerHTML = `<div class="zb"><span>${esc(d.dataset.t)}</span><button>닫기</button></div><div class="zc"></div>`;
  z.querySelector('.zc').appendChild(d.querySelector('svg').cloneNode(true)); z.querySelector('button').onclick = () => z.remove(); document.body.appendChild(z); });
// ===== 입장 코드: 1번(공개) = 개념 해설·기출분석, 2번(도서) = 전체 =====
// 자료는 전부 암호화되어 있고(data_lock.js), 코드는 자료 열쇠를 푸는 데만 쓰고 어디에도 저장하지 않는다.
// LOCK === null 은 작업용 dist(평문)에서만. 파일이 빠지거나 깨지면 잠긴 상태로 남는다.
const LOCK = window.LOCK, DEV = LOCK === null, LVL = { edu: DEV ? 2 : 0, pe: DEV ? 2 : 0 };
const lvl = f => LVL[f] || 0;
// 전공체육 핵심노트의 QR 9개는 이름이 같은 교육학 주제 주소로 인쇄됐다. 두 과목에 함께 있는 주제를 서로 이어 준다.
const twinOf = sl => TOP[sl] && fieldOf(sl) == 'pe' ? (sl.startsWith('pe-') && TOP[sl.slice(3)] ? sl.slice(3) : null) : TOP['pe-' + sl] ? 'pe-' + sl : null;
const twinLink = sl => { const w = twinOf(sl); return w ? `<a class="twin" href="#t-${w}" style="display:inline-block;margin-top:8px;font-size:14px;color:inherit;text-decoration:underline;text-underline-offset:3px">${CATN[fieldOf(w)]} 책의 QR을 찍었다면 여기 ›</a>` : ''; };
const fmtCode = v => (v.replace(/[^A-Za-z0-9]/g, '').slice(0, 12).match(/.{1,4}/g) || []).join('-');
const LOCKIC = '<svg class="ic lki" viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';
const b64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)), utf8 = s => new TextEncoder().encode(s);
const unseal = (key, box, aad) => crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64(box.iv), additionalData: utf8(aad) }, key, b64(box.ct));
// 코드로 자료 열쇠 꺼내기(PBKDF2). 틀리면 null. 꺼낸 열쇠는 내보내기 불가(non-extractable)로만 다룬다.
async function unwrap(f, n, code) {
  const w = LOCK[f]['w' + n];
  const base = await crypto.subtle.importKey('raw', utf8(code), 'PBKDF2', false, ['deriveKey']);
  const kek = await crypto.subtle.deriveKey({ name: 'PBKDF2', salt: b64(w.salt), iterations: LOCK.it, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
  let raw; try { raw = new Uint8Array(await unseal(kek, w, `hk|${f}|w${n}`)); } catch (e) { return null; }
  const keys = []; for (let i = 0; i < raw.length; i += 32) keys.push(await crypto.subtle.importKey('raw', raw.slice(i, i + 32), 'AES-GCM', false, ['decrypt']));
  raw.fill(0); return keys;
}
// 열쇠로 자료 열기: keys[0] = 공개 자료, keys[1] = 도서 자료
async function openPacks(f, keys) {
  for (let n = LVL[f] + 1; n <= keys.length; n++) {
    const raw = new Uint8Array(await unseal(keys[n - 1], LOCK[f]['p' + n], `hk|${f}|p${n}`));
    const B = JSON.parse(new TextDecoder().decode(window.fflate.inflateSync(raw)));
    for (const sl in B.t) if (TOP[sl]) { const web = Object.assign({}, TOP[sl].web, B.t[sl].web); Object.assign(TOP[sl], B.t[sl]); if (Object.keys(web).length) TOP[sl].web = web; }
    if (B.heads) Object.assign(HEADS, B.heads);
    if (B.exam) EX[f] = B.exam;
    if (B.figp) { const off = FIGP.length; FIGP.push(...B.figp); for (const sl in B.figs) FIGS[sl] = B.figs[sl].map(([a, i, c]) => [a, i + off, c]); }
    LVL[f] = n;
  }
}
// 이 기기에 남기는 것은 코드가 아니라 꺼낼 수 없는 열쇠(CryptoKey)뿐
const keyDB = {
  run(mode, fn) { return new Promise((ok, no) => { const o = indexedDB.open('hk-keys', 1); o.onupgradeneeded = () => o.result.createObjectStore('k'); o.onerror = () => no(o.error); o.onsuccess = () => { const db = o.result, tx = db.transaction('k', mode), q = fn(tx.objectStore('k')); tx.oncomplete = () => { db.close(); ok(q.result); }; tx.onerror = tx.onabort = () => { db.close(); no(tx.error); }; }; }); },
  async get(f) { try { return await this.run('readonly', s => s.get(f)); } catch (e) { return null; } },
  async set(f, v) { try { await this.run('readwrite', s => s.put(v, f)); return true; } catch (e) { return false; } },
  async del(f) { try { await this.run('readwrite', s => s.delete(f)); } catch (e) { } }
};
// 코드 확인: 2 = 도서 코드, 1 = 공개 코드, 0 = 틀림
async function tryCode(f, code) {
  if (DEV) return 2;
  if (!LOCK || !/^[A-Za-z0-9]{12}$/.test(code)) return 0;
  for (const n of [2, 1]) {
    const keys = await unwrap(f, n, code); if (!keys) continue;
    if (n > LVL[f]) { await openPacks(f, keys); await keyDB.set(f, keys); }
    return n;
  }
  return 0;
}
async function initAccess() {
  if (DEV || !LOCK) return;
  await Promise.all(['edu', 'pe'].map(async f => { const keys = await keyDB.get(f); if (!keys) return; try { await openPacks(f, keys); } catch (e) { if (!LVL[f]) await keyDB.del(f); } }));
  // 예전 버전이 이 기기에 평문으로 저장해 둔 코드를 열쇠로 바꾸고 지운다
  const old = store.get('acc', null);
  try { if (old) for (const f of ['edu', 'pe']) if (typeof old[f] == 'string') await tryCode(f, old[f]); } catch (e) { }
  try { localStorage.removeItem('hk:acc'); } catch (e) { }
}
const codeInput = (id, ph) => `<input class="codein" id="${id}" inputmode="text" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" maxlength="14" placeholder="${ph || 'XXXX-XXXX-XXXX'}" aria-label="입장 코드 12자리">`;
document.addEventListener('input', ev => { const el = ev.target; if (!el.classList || !el.classList.contains('codein')) return; const v = fmtCode(el.value); if (v != el.value) el.value = v; const b = el.closest('.lockp, .codev'); if (b) { b.classList.remove('bad'); const m = b.querySelector('.cmsg'); if (m) m.textContent = ''; } });
function lockPanel(f, small) {
  return `<div class="lockp${small ? ' sm' : ''}" data-f="${f}"><div class="lk-ic">${LOCKIC}</div><b class="lk-t">도서 구매자 전용 내용이에요</b>
   <div class="lk-in">${codeInput('', '도서 코드 12자리')}<button type="button" class="lk-go">입력</button></div><p class="cmsg"></p>
   <p class="lk-d">도서 구매 후 제공되는 코드를 입력하시면 활성화됩니다</p><a class="lk-buy" href="#buy">${IC.cart}도서구매</a></div>`;
}
async function submitLock(box) {
  const f = box.dataset.f, inp = box.querySelector('.codein'), m = box.querySelector('.cmsg'), code = inp.value.replace(/-/g, '');
  if (code.length < 12) { box.classList.add('bad'); m.textContent = '12자리를 모두 입력해 주세요.'; return; }
  m.textContent = '확인하는 중…';
  let r = 0; try { r = await tryCode(f, code); } catch (e) { m.textContent = '자료를 불러오지 못했어요. 새로고침한 뒤 다시 시도해 주세요.'; return; }
  if (r == 2) { m.textContent = ''; route(); return; }
  box.classList.remove('bad'); void box.offsetWidth; box.classList.add('bad');
  m.textContent = r == 1 ? '이 코드는 공개 코드예요. 도서에 실린 코드를 입력해 주세요.' : '코드가 맞지 않아요. 대소문자까지 확인해 주세요.';
}
document.addEventListener('click', ev => { const b = ev.target.closest && ev.target.closest('.lk-go'); if (b) submitLock(b.closest('.lockp')); });
document.addEventListener('keydown', ev => { if (ev.key != 'Enter' || !ev.target.classList || !ev.target.classList.contains('codein')) return; const lp = ev.target.closest('.lockp'); if (lp) submitLock(lp); else { const g = document.getElementById('cgo'); if (g) g.click(); } });
function viewCode(f, after) {
  app.innerHTML = `<div class="codev"><a class="cbk" href="#">‹ 분야 다시 고르기</a><div class="cbox">
   <div class="wm"><img src="img/icon-64.png" alt="">한끝<small>노트</small></div>
   <div class="ck">${CATN[f]} 개념 해설관</div><h1>입장 코드를 입력해 주세요</h1>
   <div class="cfield">${codeInput('cin')}</div>
   <p class="ch">12자리 · 대소문자를 구분해요 · 하이픈(-)은 자동으로 들어가요</p><p class="cmsg"></p>
   <button type="button" class="cbtn" id="cgo">입장하기</button>
   <p class="clk">책에 실린 코드를 넣으면 <b>모든 내용</b>이 열려요</p>${twinLink(((after || '').match(/^t[-\/](.+?)(?:--\d+|\/\d+)?$/) || [])[1])}</div>${FOOT}</div>`;
  const inp = document.getElementById('cin'), box = app.querySelector('.codev'), m = box.querySelector('.cmsg');
  app.querySelector('.cbk').onclick = e => { e.preventDefault(); location.hash = ''; };
  document.getElementById('cgo').onclick = async () => {
    const code = inp.value.replace(/-/g, '');
    if (code.length < 12) { box.classList.add('bad'); m.textContent = '12자리를 모두 입력해 주세요.'; return; }
    m.textContent = '확인하는 중…';
    let r = 0; try { r = await tryCode(f, code); } catch (e) { m.textContent = '자료를 불러오지 못했어요. 새로고침한 뒤 다시 시도해 주세요.'; return; }
    if (r) { m.textContent = ''; CAT = f; store.set('cat', f); pendingFade = true; route(); return; }
    box.classList.remove('bad'); void box.offsetWidth; box.classList.add('bad'); m.textContent = '코드가 맞지 않아요. 대소문자까지 확인해 주세요.';
  };
  setTimeout(() => inp.focus(), 200);
}
const FOOT = '<footer class="hkf"><span class="fmade">제작 <b>급식대장 임용시험 연구소</b></span><span>문의·의견 <a href="https://www.instagram.com/hanendnote/" target="_blank" rel="noopener noreferrer">@hanendnote</a></span><span class="dv">·</span><a href="https://blog.naver.com/dmgktgkt89" target="_blank" rel="noopener noreferrer">네이버블로그</a></footer>';
const fieldOf = sl => (TOP[sl] && TOP[sl].f) || 'edu';
const app = document.getElementById('app');
const TH = { ink: '#2a3f8f', accent: '#c0392b', fs: 21, sw: 1.3, roughness: 1.35, emphFill: '#ffe46b', fillStyle: 'zigzag', hachureGap: 6, text: '#2a2d35' };
const IC = {
  back: '<svg class="ic" viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>',
  search: '<svg class="ic" viewBox="0 0 24 24"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></svg>',
  menu: '<svg class="ic" viewBox="0 0 24 24"><path d="M4 7h16M4 12h16M4 17h10"/></svg>',
  book: '<svg class="ic" viewBox="0 0 24 24"><path d="M4 5.5C6.5 4.5 9.5 4.5 12 6c2.5-1.5 5.5-1.5 8-.5V19c-2.5-1-5.5-1-8 .5-2.5-1.5-5.5-1.5-8-.5z"/><path d="M12 6v13.5"/></svg>',
  pen: '<svg class="ic" viewBox="0 0 24 24"><path d="M5 19l1-4L16 5l3 3L9 18z"/><path d="M14 7l3 3"/></svg>',
  dl: '<svg class="ic" viewBox="0 0 24 24"><rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M12 7.5v6M9.5 11l2.5 2.5 2.5-2.5M10.5 18.5h3"/></svg>',
  cart: '<svg class="ic" viewBox="0 0 24 24"><path d="M5 4.5h12.5a1.5 1.5 0 0 1 1.5 1.5v13.5H6.5A1.5 1.5 0 0 1 5 18z"/><path d="M5 16.5h14M9 4.5v8l2-1.5 2 1.5v-8"/></svg>',
  qr: '<svg class="ic" viewBox="0 0 24 24"><rect x="4" y="4" width="6" height="6"/><rect x="14" y="4" width="6" height="6"/><rect x="4" y="14" width="6" height="6"/><path d="M14 14h2v2h-2zM18 18h2v2h-2zM14 18h2M18 14h2"/></svg>'
};
IC.chart = '<svg class="ic" viewBox="0 0 24 24"><path d="M4 20h16"/><path d="M6.5 20v-6M11 20V8M15.5 20v-9M20 20V5"/></svg>';
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const stars = n => '<span class="st">' + '★'.repeat(n) + '<i>' + '★'.repeat(5 - n) + '</i></span>';
const store = { get: (k, d) => { try { return JSON.parse(localStorage.getItem('hk:' + k)) ?? d; } catch (e) { return d; } }, set: (k, v) => { try { localStorage.setItem('hk:' + k, JSON.stringify(v)); } catch (e) { } } };
let lastTopic = store.get('last', '');

let CAT = store.get('cat', 'edu');
const CATN = { edu: '교육학', pe: '전공체육' };
const openSubs = new Set();
let sideCur = '', pendingFade = false, welcomeNext = false;
const TABC = { I: '#1f3a6e', A: '#c0392b', P: '#2e7d5b', E: '#e9a32c', Y: '#7b4ea0', S: '#d2691e', C: '#3b6fb6', G: '#6b6b6b', PT: '#1f3a6e', PC: '#3b6fb6', PM: '#e9a32c', PP: '#c0392b', PB: '#2e7d5b', PL: '#7b4ea0', PS: '#d2691e', PH: '#6b6b6b' };
const TABN = { I: '교수', A: '행정', P: '철학', E: '평가', Y: '심리', S: '사회', C: '과정', G: '상담', PT: '교수', PC: '과정', PM: '측정', PP: '생리', PB: '역학', PL: '심리', PS: '사회', PH: '사철' };
const UN = window.UNITS || {};
const unitsOf = code => UN[code] || [['전체', SUB[code].topics]];
const SUBJS = () => CAT == 'pe' ? SUBJ_P : SUBJ_E;
const nTop = c => Object.values(TOP).filter(t => (t.f || 'edu') == c).length;
const catBtns = cls => ['edu', 'pe'].map(c => `<button type="button" data-cat="${c}" class="${CAT == c ? 'on' : ''}">${CATN[c]}${cls && CAT == c ? '<em>지금 보는 중</em>' : ''}</button>`).join('');
function sideNav() {
  const cats = `<div class="cats">${catBtns()}</div>`;
  return `<aside class="side">${cats}<div class="snav"><a class="sn-hd" href="#home">${CATN[CAT]} 개념 해설관<small>${SUBJS().length}과목 · ${nTop(CAT)}주제</small></a>${SUBJS().map(su => `<div class="sg${openSubs.has(su.code) ? ' open' : ''}" style="--c:${TABC[su.code]}"><button type="button" class="sgh" data-c="${su.code}"><span class="n">${String(su.no).padStart(2, '0')}</span><span class="nm">${esc(su.name)}</span><i>${su.topics.length}</i><svg class="ic cv" viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg></button><div class="sgl">${unitsOf(su.code).map((u, ui) => `<a class="sgu" href="#u-${su.code}-${ui + 1}"><b>${esc(u[0])}</b><em>통째로 읽기 ›</em></a>` + u[1].map((sl, i) => `<a href="#t-${sl}" class="${sl == sideCur ? 'on' : ''}"><span>${i + 1}</span>${esc(TOP[sl].title)}</a>`).join('')).join('')}</div></div>`).join('')}</div>${FOOT}</aside>`;
}
function shell(tab, top, body, fade) {
  const old = app.querySelector('.snav'), sc = old ? old.scrollTop : null;
  const an = navAnim ? ' in-' + navAnim : fade ? ' fi' : ''; navAnim = '';
  app.innerHTML = `${top}<div class="main">${sideNav()}<div class="view${an}">${body}</div></div>
  <nav class="tabbar"><a href="#home" class="${tab == 'toc' ? 'on' : ''}">${IC.menu}목차</a><a href="${lastTopic ? '#t-' + lastTopic : '#home'}" class="${tab == 'topic' ? 'on' : ''}">${IC.book}해설</a><a href="#qr" class="${tab == 'qr' ? 'on' : ''}">${IC.qr}QR 찍기</a><a href="#memo" class="${tab == 'memo' ? 'on' : ''}">${IC.pen}내 메모</a><a href="#exam" class="${tab == 'exam' ? 'on' : ''}">${IC.chart}기출분석</a></nav>`;
  if (tab != 'topic') { const sc2 = app.querySelector('.view .scroll'); if (sc2) sc2.insertAdjacentHTML('beforeend', FOOT.replace('hkf', 'hkf pg')); }
  const sn = app.querySelector('.snav');
  if (sn && sc != null) sn.scrollTop = sc;
  else if (sn) { const on = sn.querySelector('a.on'); if (on) sn.scrollTop = Math.max(0, on.offsetTop - sn.clientHeight / 2); }
  app.querySelectorAll('.sgh').forEach(bt => bt.onclick = () => { const c = bt.dataset.c; if (openSubs.has(c)) openSubs.delete(c); else openSubs.add(c); bt.parentNode.classList.toggle('open'); });
  app.querySelectorAll('[data-cat]').forEach(bt => bt.onclick = e => { e.preventDefault(); e.stopPropagation(); setCat(bt.dataset.cat); });
  const dd = app.querySelector('.catdd');
  if (dd) dd.querySelector('.ddb').onclick = e => { e.stopPropagation(); dd.classList.toggle('open'); };
  const tg = app.querySelector('.sidetg');
  if (tg) tg.onclick = () => { const v = !document.body.classList.contains('sc'); document.body.classList.toggle('sc', v); store.set('sc', v); };
}
document.addEventListener('click', () => { const dd = document.querySelector('.catdd.open'); if (dd) dd.classList.remove('open'); });
if (store.get('sc', false)) document.body.classList.add('sc');
function setCat(c, fromSelect) {
  CAT = c; store.set('cat', c);
  if (fromSelect) welcomeNext = true;
  pendingFade = true;
  if (location.hash == '#home') route(); else location.hash = '#home';
}
const topBar = (back) => `<div class="top"><button type="button" class="sidetg" aria-label="목록 접기·펴기"><svg class="ic" viewBox="0 0 24 24"><rect x="3.5" y="4.5" width="17" height="15" rx="2"/><path d="M9.5 4.5v15"/></svg></button>${back ? `<a class="bkb" href="${back}" aria-label="뒤로">${IC.back}</a>` : ''}<a class="brand" href="#home"><img src="img/icon-64.png" alt=""><span class="wm">한끝<small>노트</small></span></a><span class="cattabs">${catBtns()}</span><span class="tbtn"><span class="catdd"><button type="button" class="ddb">${IC.menu}${CATN[CAT]}</button><span class="ddm">${catBtns(true)}</span></span><a href="#install">${IC.dl}앱 설치</a><a href="#buy" class="buy">${IC.cart}도서 구매</a></span></div>`;
const ixRow = s => `<a href="#s-${s.code}" style="--c:${TABC[s.code] || 'var(--ink)'}"><span class="n">${String(s.no).padStart(2, '0')}</span><span class="tt"><b>${esc(s.name)}</b><small>${esc(s.en)} · ${s.topics.length}주제</small></span><span class="tb">${TABN[s.code] || esc(s.name)}</span></a>`;

function row(sl, i) {
  const t = TOP[sl];
  return `<a href="#t-${sl}"><span class="n">${i == null ? t.no : i + 1}</span><span class="tt"><b>${esc(t.title)}</b><small>${stars(t.star)} · ${t.years.length ? t.years.length + '회 출제' : '미출제'}</small></span><span class="rt"><span class="dot ${t.web ? '' : 'off'}"></span>${t.web ? '해설' : '준비 중'}</span></a>`;
}

function viewHome() {
  const fade = pendingFade; pendingFade = false;
  const body = CAT == 'pe'
    ? `<div class="home-hd"><div class="k">한끝 전공체육 기출분석</div><h1>전공체육 개념 해설관</h1><p>${SUBJ_P.length}과목 · ${nTop('pe')}주제. 책의 개념 정리 옆 QR을 찍거나 아래에서 과목을 고르세요.</p></div>
   <a class="sbox" href="#search" style="text-decoration:none">${IC.search}<span>주제, 인물, 키워드 검색</span></a>
   <div class="ixl">${SUBJ_P.map(ixRow).join('')}</div>`
    : `<div class="home-hd"><div class="k">한권으로 끝내는 핵심 교육학 노트</div><h1>교육학 개념 해설관</h1><p>${SUBJ_E.length}과목 · ${nTop('edu')}주제. 노트의 주제 옆 QR을 찍거나 아래에서 과목을 고르세요.</p></div>
   <a class="sbox" href="#search" style="text-decoration:none">${IC.search}<span>주제, 인물, 키워드 검색</span></a>
   <div class="ixl">${SUBJ_E.map(ixRow).join('')}</div>`;
  sideCur = '';
  shell('toc', topBar(''), `<div class="scroll">${body}<div style="height:22px"></div></div>`, fade);
  if (welcomeNext) { welcomeNext = false; setTimeout(showWelcome, 450); }
}

function viewSelect() {
  app.innerHTML = `<div class="sel"><div class="sel-hd"><img src="img/icon-64.png" alt=""><span class="wm">한끝<small>노트</small></span></div><p class="sel-q">어느 해설관으로 들어갈까요?</p>
   <div class="sel-grid">
    <button type="button" class="selc edu" data-go="edu"><span class="bg" style="background-image:url(img/sel-edu.png)"></span><span class="t">교육학</span><span class="s">${SUBJ_E.length}과목 · ${nTop('edu')}주제</span><span class="ar">들어가기 ›</span></button>
    <button type="button" class="selc pe" data-go="pe"><span class="bg" style="background-image:url(img/sel-pe.png)"></span><span class="t">전공체육</span><span class="s">${SUBJ_P.length}과목 · ${nTop('pe')}주제</span><span class="ar">들어가기 ›</span></button>
   </div>${FOOT}</div>`;
  app.querySelectorAll('.selc').forEach(bt => bt.onclick = () => {
    if (bt.classList.contains('go')) return;
    bt.classList.add('go'); app.querySelector('.sel').classList.add('leaving');
    setTimeout(() => setCat(bt.dataset.go, true), 380);
  });
}

let sheetEl = null;
function openSheet(title, html) {
  if (!app.firstChild) viewHome();
  closeSheet(true);
  sheetEl = document.createElement('div');
  sheetEl.className = 'wel pop';
  sheetEl.innerHTML = `<div class="wel-card pop-card" role="dialog" aria-modal="true" aria-label="${title}"><div class="pop-top"><button type="button" class="sh-x" aria-label="닫기"><svg class="ic" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button><b>${title}</b><span style="width:34px"></span></div><div class="pop-body">${html}</div><div class="wel-bt"><button type="button" class="ok">닫기</button></div></div>`;
  document.body.appendChild(sheetEl);
  const shut = () => { if (history.length > 1 && inApp) history.back(); else location.hash = '#home'; };
  sheetEl.querySelector('.sh-x').onclick = shut;
  sheetEl.querySelector('.ok').onclick = shut;
  sheetEl.onclick = e => { if (e.target === sheetEl) shut(); };
  requestAnimationFrame(() => requestAnimationFrame(() => sheetEl && sheetEl.classList.add('in')));
}
function closeSheet(now) {
  if (!sheetEl) return;
  const el = sheetEl; sheetEl = null;
  if (now) return el.remove();
  el.classList.remove('in'); setTimeout(() => el.remove(), 320);
}
let inApp = false;

function showWelcome() {
  if (store.get('nowelcome', false) || document.querySelector('.wel') || !lvl(CAT) || !document.querySelector('.main')) return;
  const w = document.createElement('div');
  w.className = 'wel';
  w.innerHTML = `<div class="wel-card" role="dialog" aria-modal="true" aria-labelledby="welt">
    <img src="img/icon-192.png" alt=""><img class="author" src="img/author.png" alt="급식대장">
    <div class="k">한끝노트에 오신 것을 환영합니다</div>
    <h2 id="welt">교원임용시험,<br>이제 함께 걸어요</h2>
    <p>임용이라는 긴 여정에 한끝노트와 함께하게 된 것을 진심으로 환영합니다.</p>
    <p>저는 현직 체육교사 급식대장입니다. 임용 공부를 하며 쌓은 노하우, 그리고 공부하며 불편했던 점과 '이런 게 있었으면' 하고 바랐던 것들을 한끝노트와 이 앱에 빠짐없이 담았습니다.</p>
    <p>한끝노트로 흐름을 잡고, 막히는 개념은 QR을 찍어 <b>한끝 해설관</b>에서 맥락까지 채워 보세요. 합격하는 그날까지 곁에서 응원하겠습니다.</p>
    <div class="sig">급식대장 드림</div>
    <div class="wel-bt"><button type="button" class="no">다시 열지 않기</button><button type="button" class="ok">닫기</button></div></div>`;
  document.body.appendChild(w);
  const close = () => { w.classList.remove('in'); setTimeout(() => w.remove(), 320); };
  w.querySelector('.ok').onclick = close;
  w.querySelector('.no').onclick = () => { store.set('nowelcome', true); close(); };
  requestAnimationFrame(() => requestAnimationFrame(() => w.classList.add('in')));
}

function viewInstall() {
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent), standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  const step = (L) => `<ol class="steps">${L.map(x => `<li>${x}</li>`).join('')}</ol>`;
  openSheet('앱 설치 방법', `<div><div class="pop-hd"><div class="k">홈 화면에 한끝노트 놓기</div><p>앱스토어 없이, 지금 보고 있는 페이지를 휴대폰 홈 화면에 앱처럼 추가할 수 있어요. 아이콘을 누르면 주소창 없이 바로 열립니다.</p></div>
   ${standalone ? '<div class="okbox">이미 앱으로 설치해서 보고 있어요.</div>' : ''}
   <button type="button" class="instbtn" id="ib" hidden>${IC.dl}지금 바로 설치하기</button>
   <div class="ibox ${ios ? 'me' : ''}"><h3>아이폰 · 아이패드 <small>사파리</small></h3>${step(['사파리로 이 페이지를 엽니다. (카카오톡 안에서 열렸다면 오른쪽 아래 메뉴에서 <b>다른 브라우저로 열기</b>)', '아래쪽 가운데 <b>공유 버튼</b>(네모에서 화살표가 위로 나온 모양)을 누릅니다.', '목록을 내려 <b>홈 화면에 추가</b>를 누릅니다.', '이름이 <b>한끝노트</b>인지 보고 오른쪽 위 <b>추가</b>를 누릅니다.'])}</div>
   <div class="ibox ${ios ? '' : 'me'}"><h3>안드로이드 <small>크롬 · 삼성 인터넷</small></h3>${step(['크롬이나 삼성 인터넷으로 이 페이지를 엽니다.', '오른쪽 위 <b>⋮ 메뉴</b>(삼성 인터넷은 아래쪽 <b>≡ 메뉴</b>)를 누릅니다.', '<b>앱 설치</b> 또는 <b>홈 화면에 추가</b>를 누릅니다.', '<b>설치</b>(추가)를 누르면 홈 화면에 아이콘이 생깁니다.'])}</div>
   <div style="height:22px"></div></div>`);
  const ib = document.getElementById('ib');
  if (window.__bip && !standalone) { ib.hidden = false; ib.onclick = async () => { window.__bip.prompt(); try { await window.__bip.userChoice; } catch (e) { } window.__bip = null; ib.hidden = true; }; }
}

// 구매 주소는 링크 연결 웹앱(https://hanend-note.github.io/link/)의 네이버 주소와 같다. 바뀌면 두 곳을 함께 고친다
const SHOP = 'https://smartstore.naver.com/cold_luck/products/', ALLBOOKS = 'https://hanend-note.github.io/link/';
function viewBuy() {
  const card = (id, imgs, tag, name, sub, meta) => `<a class="bookc sm buy" href="${SHOP + id}" target="_blank" rel="noopener noreferrer" aria-label="${name} 네이버에서 구매하기 (새 창)"><span class="cvs n${imgs.length}">${imgs.map(i => `<img class="cvi" src="img/book-${i}.jpg" alt="">`).join('')}</span><div class="bi"><span class="tag${tag == '기출' ? ' ex' : tag == '묶음' ? ' set' : ''}">${tag}</span><b>${name}</b><small class="sub">${sub}</small><small class="meta">${meta}</small></div><span class="go">구매하기</span></a>`;
  openSheet('도서 구매', `<div><div class="pop-hd"><div class="k">책으로 함께 보기</div><p>이 앱의 해설은 책의 주제마다 붙은 QR과 연결되어 있어요. 책으로 핵심을 정리하고, 앱으로 맥락을 채워 보세요. 책을 누르면 네이버 스토어로 이동합니다.</p></div>
   ${card('13984637672', ['edu'], '본책', '한끝노트 교육학', `8과목 ${nTop('edu')}주제 핵심 노트`, '주제별 QR 해설 연결 · 기출 빈도순 · 220쪽')}
   ${card('13984666557', ['pe'], '본책', '한끝노트 전공체육', `8과목 ${nTop('pe')}개념 핵심 노트`, '주제별 QR 해설 연결 · 기출 빈도순 · 127쪽')}
   ${card('13984647346', ['edu-ex'], '기출', '한끝 교육학 기출분석', '2014~2027 논술 16회 완전 분석', '핵심답안 · 모범답안 · A4 150쪽')}
   ${card('13984678159', ['pe-ex'], '기출', '한끝 전공체육 기출분석', '2002~2027 기출 26개년 전 문항', '배점·난이도·총평 · 개념별 QR · A3 678쪽')}
   <h3 class="buy-t">묶음 구매 <small>함께 사면 더 저렴해요</small></h3>
   ${card('13984727823', ['edu', 'edu-ex'], '묶음', '교육학 2권', '핵심노트 + 기출분석', '<s>30,000원</s> <em>28,000원</em>')}
   ${card('13984738114', ['pe', 'pe-ex'], '묶음', '전공체육 2권', '핵심노트 + 기출분석', '<s>35,000원</s> <em>33,000원</em>')}
   ${card('13984748542', ['edu', 'edu-ex', 'pe', 'pe-ex'], '묶음', '임용도서 4권 전권', '교육학 2권 + 전공체육 2권', '<s>65,000원</s> <em>60,000원</em>')}
   <a class="instbtn allbk" href="${ALLBOOKS}" target="_blank" rel="noopener noreferrer">한끝시리즈 전체보기</a>
   <div style="height:22px"></div></div>`);
}

function viewSubject(code) {
  const s = SUB[code]; if (!s) return viewHome();
  const fc = code.length == 2 ? 'pe' : 'edu'; if (CAT != fc) { CAT = fc; store.set('cat', fc); }
  shell('toc', topBar('#home'), `<div class="scroll"><div class="sub-hd"><div class="k">${String(s.no).padStart(2, '0')} ${esc(s.en)}</div><h1>${esc(s.name)}</h1><p>${esc(s.intro)}</p></div>
   ${unitsOf(code).map((u, ui) => `<div class="unit"><div class="uh"><span class="un">${ui + 1}</span><b>${esc(u[0])}</b><small>${u[1].length}개</small><a class="ura" href="#u-${code}-${ui + 1}">단원 통째로 읽기 ›</a></div><div class="lst">${u[1].map((sl, i) => row(sl, i)).join('')}</div></div>`).join('')}</div>`);
}
function viewUnit(code, n) {
  const s = SUB[code]; if (!s) return viewHome();
  const U = unitsOf(code), u = U[n - 1]; if (!u) return viewSubject(code);
  const fc = code.length == 2 ? 'pe' : 'edu'; if (CAT != fc) { CAT = fc; store.set('cat', fc); }
  openSubs.add(code); sideCur = null;
  const body = u[1].map((sl, k) => {
    const t = TOP[sl], C = cardsOf(t, sl);
    return `<article class="rd" id="rd-${k}"><div class="rdh"><span class="rn">${k + 1}</span><div><h2>${esc(t.title)}</h2><div class="m">${stars(t.star)} · ${t.years.length ? t.years.length + '회 출제' : '미출제'}${t.en ? ' · ' + esc(t.en) : ''}</div></div><a class="rdo" href="#t-${sl}">카드로 보기 ›</a></div>
     ${(lvl(t.f || 'edu') < 2 ? C.slice(0, 1) : C).map(c => `<section class="card rdc ${c[3] || ''}"><div class="k">${c[0]}</div><h3 class="rh">${c[1]}</h3>${c[2].replace(/id="dia(\d+)"/g, `id="rd${k}dia$1" data-sl="${sl}"`)}</section>`).join('')}</article>`;
  }).join('');
  const pv = U[n - 2], nx = U[n];
  shell('toc', topBar('#s-' + code), `<div class="scroll rdv"><div class="sub-hd"><div class="k">${esc(s.name)} · 대주제 ${n} / ${U.length}</div><h1>${esc(u[0])} <span class="sx">통째로 읽기</span></h1><p>하위 항목 ${u[1].length}개를 개론서의 일반적인 순서대로 이어서 읽어요. 별표와 출제 횟수로 중요도를 함께 확인하세요.</p></div>
   ${lvl(fc) < 2 ? `<div class="rdlk">${lockPanel(fc, 1)}<p class="rdlk-n">지금은 각 주제의 개념 해설만 이어서 보여요.</p></div>` : ''}
   <ol class="rdt">${u[1].map((sl, k) => `<li><a href="#rd-${k}" data-k="${k}"><span>${k + 1}</span>${esc(TOP[sl].title)}<em>${stars(TOP[sl].star)}</em></a></li>`).join('')}</ol>
   ${body}
   <div class="rdnav">${pv ? `<a href="#u-${code}-${n - 1}"><small>‹ 이전 대주제</small>${esc(pv[0])}</a>` : '<span></span>'}${nx ? `<a class="nx" href="#u-${code}-${n + 1}"><small>다음 대주제 ›</small>${esc(nx[0])}</a>` : `<a class="nx" href="#s-${code}"><small>과목 목차로 ›</small>${esc(s.name)}</a>`}</div></div>`);
  const sc = app.querySelector('.scroll');
  app.querySelectorAll('.rdt a').forEach(a => a.onclick = e => { e.preventDefault(); const el = app.querySelector('#rd-' + a.dataset.k); if (el) sc.scrollTo({ top: el.offsetTop - 8, behavior: 'smooth' }); });
  const draw = svg => { if (svg.dataset.done) return; svg.dataset.done = 1; const t = TOP[svg.dataset.sl]; try { drawDia(svg.id, JSON.parse(JSON.stringify(t.dia[+svg.dataset.i])), TH); } catch (e) { console.log('dia', e); } };
  const svgs = [...app.querySelectorAll('svg.dia')];
  if ('IntersectionObserver' in window) { const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { draw(e.target); io.unobserve(e.target); } }), { root: sc, rootMargin: '600px 0px' }); svgs.forEach(v => io.observe(v)); } else svgs.forEach(draw);
  app.querySelectorAll('.dia').forEach(d => { if (d.tagName == 'svg') return; d.onclick = () => {
    const svg = d.querySelector('svg'); const z = document.createElement('div'); z.className = 'zoom';
    z.innerHTML = `<div class="zb"><span>${esc(TOP[svg.dataset.sl].title)} · 구조도</span><button>닫기</button></div><div class="zc"></div>`;
    const c = svg.cloneNode(true); c.removeAttribute('id'); z.querySelector('.zc').appendChild(c);
    z.querySelector('button').onclick = () => z.remove(); document.body.appendChild(z);
  }; });
}

function viewSearch(qs) {
  shell('toc', topBar('#home'), `<div class="scroll"><div class="sbox" style="margin-top:16px">${IC.search}<input id="q" placeholder="주제, 인물, 키워드 검색" value="${esc(qs || '')}" autocomplete="off"></div><div class="lst" id="res"></div></div>`);
  const inp = document.getElementById('q'), res = document.getElementById('res');
  const run = () => {
    const q = inp.value.trim().toLowerCase().replace(/\s+/g, '');
    if (!q) { res.innerHTML = (CAT == 'pe' ? '<div class="empty">예: 포괄형, 젖산, 각운동량, 신뢰도</div>' : '<div class="empty">예: 가네, ARCS, 직소, 형성평가</div>'); return; }
    const hit = Object.entries(TOP).filter(([sl, t]) => (t.f || 'edu') == CAT && (t.title + t.en + t.who + t.keys.join('')).toLowerCase().replace(/\s+/g, '').includes(q)).map(([sl]) => sl);
    res.innerHTML = hit.length ? hit.map(sl => row(sl)).join('') : '<div class="empty">찾는 주제가 없어요.</div>';
  };
  inp.oninput = run; run(); inp.focus();
}

function cardsOf(t, sl) {
  const w = t.web || {}, C = [];
  const pend = '<div class="pending">이 주제의 개론서 수준 해설은 준비 중이에요. 아래는 노트에 실린 핵심 내용입니다.</div>';
  C.push(['개념 해설', '처음부터 차근차근', w.intro ? w.intro.map((s, i) => `<h3 ${i ? '' : 'style="margin-top:4px"'}><span class="pen">${i + 1}</span>${s.h}</h3>${s.p.map(p => `<p>${p}</p>`).join('')}`).join('') : pend + `<p style="margin-top:12px">${t.one}</p>`]);
  C.push(['한 줄 요약', '한 줄로 말하면', `<p class="lead">${t.one}</p>` + (t.keys.length ? `<p style="margin-top:34px;color:var(--mu);font-size:14px">노트 핵심 키워드</p><p>${t.keys.map(k => `<span class="mk"><b>${esc(k)}</b></span>`).join(' · ')}</p>` : ''), 'ruled']);
  C.push(['배경', '왜 나왔을까', w.why ? w.why.map(p => `<p>${p}</p>`).join('<p>&nbsp;</p>') : pend, w.why ? 'ruled' : '']);
  const core = w.core ? w.core.g.map(g => `<div class="el"><div class="h">${/^[A-Z] /.test(g.n) ? `<span class="L">${g.n[0]}</span><b>${g.n.slice(2)}</b>` : `<b>${g.n}</b>`}<small>${[g.en, g.q && '"' + g.q + '"'].filter(Boolean).join(' · ')}</small></div>${g.d ? `<p>${g.d}</p>` : ''}${g.li.length ? `<ul>${g.li.map(l => `<li>${l[0] ? `<span class="mk"><b>${l[0]}</b></span> ` : ''}${l[1]}</li>`).join('')}</ul>` : ''}</div>`).join('') : pend;
  const dias = t.dia.map((d, i) => `<div class="el"><div class="h"><b>손으로 그린 구조도</b></div><div class="dia"><svg class="dia hl" id="dia${i}" data-i="${i}"></svg></div></div>`).join('');
  const fgs = (FIGS[sl] || []).map(f => `<div class="fig"><div class="ft">${esc(f[0])}</div><div class="fv" data-t="${esc(f[0])}">${FIGP[f[1]] || ''}</div><div class="fs">근거 · ${esc(f[2])}</div></div>`).join('');
  C.push(['요소', w.core ? w.core.h : '핵심 내용', core + (fgs ? `<div class="el figs"><div class="h"><b>그림으로 정리</b><small>원전·개론서 내용을 바탕으로 새로 그린 그림</small></div>${fgs}</div>` : '') + dias]);
  C.push(['예시', w.ex ? w.ex.h : '교실 예시', w.ex ? w.ex.rows.map(r => `<div class="exrow"><span class="L" style="${r[0].length > 2 ? 'width:auto;font-size:21px;min-width:30px' : ''}">${r[0]}</span><p>${r[1]}</p></div>`).join('') : pend]);
  const conf = t.conf.map(c => `<div class="conf"><div class="t">${c[0]}</div><p>${c[1].replace(/ \/ /g, '<br>')}</p></div>`).join('');
  C.push(['헷갈림', '이것만은 구별하자', (conf || '') + (w.trap ? w.trap.map(p => `<p style="margin-top:14px">${p}</p>`).join('') : '') || '<div class="pending">이 주제에는 따로 정리한 헷갈림 포인트가 없어요.</div>']);
  const yrs = t.f == 'pe' ? `<p style="color:var(--mu);font-size:14px;margin-bottom:6px">책에서 이 주제를 다룬 문항 ${t.years.length}개 (최근 순)</p>` : t.years.length ? `<div class="yrs">${t.years.map(y => `<span>${esc(y.replace(/-(\d+)$/, ' $1번'))}</span>`).join('')}</div>` : '<p style="color:var(--mu)">아직 출제되지 않은 주제예요.</p>';
  C.push(['기출', '시험에는 이렇게 나왔다', yrs + t.exams.map(x => `<div class="ex"><span class="y">${esc(x[0])}</span>${x[1]}</div>`).join('') + (w.rel && w.rel.length ? `<div class="rel"><div class="t">함께 보면 좋은 개념</div>${w.rel.map(r => r[1] ? `<a class="rl" href="#t-${r[1]}">${esc(r[0])}<span>${esc(SUB[TOP[r[1]].s].name)} ›</span></a>` : '').join('')}</div>` : '')]);
  if (lvl(t.f || 'edu') < 2) return C.map((c, i) => i ? [c[0], ['', '한 줄로 말하면', '왜 나왔을까', '핵심 내용', '교실 예시', '이것만은 구별하자', '시험에는 이렇게 나왔다'][i], lockPanel(t.f || 'edu'), 'locked'] : c);
  return C;
}

function viewTopic(sl, startCard) {
  const t = TOP[sl]; if (!t) return viewHome();
  lastTopic = sl; store.set('last', sl); sideCur = sl; openSubs.add(t.s); { const fc = fieldOf(sl); if (CAT != fc) { CAT = fc; store.set('cat', fc); } }
  const hist = store.get('hist', []).filter(x => x != sl); hist.unshift(sl); store.set('hist', hist.slice(0, 12));
  const s = SUB[t.s], C = cardsOf(t, sl);
  shell('topic', topBar('#s-' + t.s), `
   <div class="hd"><div class="r1"><span class="sj">${esc(s.name)}</span><span class="no">${t.no}</span>${t.page ? `<span class="bk">노트 p.${t.page}</span>` : ''}</div><h1>${esc(t.title)}</h1><div class="m">${stars(t.star)} · ${t.years.length ? t.years.length + '회 출제' : '미출제'} · ${esc(t.en)}</div>${twinLink(sl)}</div>
   <div class="chips">${C.map((c, i) => `<button data-i="${i}" class="${c[3] == 'locked' ? 'lkc' : ''}">${c[0]}${c[3] == 'locked' ? LOCKIC : ''}</button>`).join('')}</div>
   <div class="deck">${C.map((c, i) => `<div class="slot"><div class="card ${c[3] || ''}"><div class="k">${i + 1} / ${C.length} · ${c[0]}</div><h2>${c[1]}</h2>${c[2]}</div></div>`).join('')}</div>
   <div class="pager"><button class="pv">‹ 이전</button><div class="dots">${C.map(() => '<i></i>').join('')}</div><button class="nx">다음 ›</button></div>`);
  const deck = app.querySelector('.deck'), chips = [...app.querySelectorAll('.chips button')], dots = [...app.querySelectorAll('.dots i')];
  const pv = app.querySelector('.pv'), nx = app.querySelector('.nx'); let cur = -1;
  const mark = i => {
    if (i === cur) return; cur = i;
    chips.forEach((c, j) => c.classList.toggle('on', i == j)); dots.forEach((d, j) => d.classList.toggle('on', i == j));
    chips[i].scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
    pv.disabled = i == 0; nx.disabled = i == C.length - 1; nx.textContent = i < C.length - 1 ? C[i + 1][0] + ' ›' : '끝';
    history.replaceState(null, '', '#t-' + sl + (i ? '--' + (i + 1) : ''));
  };
  const go = (i, sm = true) => deck.scrollTo({ left: i * deck.clientWidth, behavior: sm ? 'smooth' : 'instant' });
  deck.addEventListener('scroll', () => mark(Math.round(deck.scrollLeft / deck.clientWidth)), { passive: true });
  // 손가락(또는 마우스)으로 좌우 드래그해서 카드 넘기기
  let sx = 0, sy = 0, sl0 = 0, t0 = 0, dir = 0, pid = null, moved = false;
  deck.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' && e.button) return; pid = e.pointerId; sx = e.clientX; sy = e.clientY; sl0 = deck.scrollLeft; t0 = Date.now(); dir = 0; moved = false; });
  deck.addEventListener('pointermove', e => {
    if (e.pointerId !== pid) return; const dx = e.clientX - sx, dy = e.clientY - sy;
    if (!dir) { if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return; dir = Math.abs(dx) > Math.abs(dy) ? 1 : 2; if (dir === 1) { try { deck.setPointerCapture(pid); } catch (_) {} deck.classList.add('drag'); } }
    if (dir === 1) { moved = true; const max = deck.scrollWidth - deck.clientWidth; let v = sl0 - dx; if (v < 0) v = v / 3; if (v > max) v = max + (v - max) / 3; deck.scrollLeft = v; e.preventDefault(); }
  });
  const end = e => {
    if (e.pointerId !== pid) return; pid = null; deck.classList.remove('drag');
    if (dir !== 1) return; const dx = e.clientX - sx, w = deck.clientWidth, v = Math.abs(dx) / Math.max(1, Date.now() - t0);
    let i = Math.round(sl0 / w); if (Math.abs(dx) > w * 0.2 || (v > 0.35 && Math.abs(dx) > 30)) i += dx < 0 ? 1 : -1;
    go(Math.max(0, Math.min(C.length - 1, i)));
  };
  deck.addEventListener('touchmove', e => { if (dir === 1 && e.cancelable) e.preventDefault(); }, { passive: false });
  deck.addEventListener('pointerup', end); deck.addEventListener('pointercancel', end);
  deck.addEventListener('click', e => { if (moved) { e.stopPropagation(); e.preventDefault(); moved = false; } }, true);
  window._hkFit = () => { if (deck.isConnected) go(Math.max(cur, 0), false); };
  if (!window._hkRz) { window._hkRz = 1; window.addEventListener('resize', () => window._hkFit && window._hkFit()); }
  chips.forEach(c => c.onclick = () => go(+c.dataset.i)); pv.onclick = () => go(cur - 1); nx.onclick = () => go(cur + 1);
  app.querySelectorAll('svg.dia').forEach(svg => { try { drawDia(svg.id, JSON.parse(JSON.stringify(t.dia[+svg.dataset.i])), TH); } catch (e) { console.log('dia', e); } });
  app.querySelectorAll('.dia').forEach(d => d.onclick = () => {
    const z = document.createElement('div'); z.className = 'zoom';
    z.innerHTML = `<div class="zb"><span>${esc(t.title)} · 구조도</span><button>닫기</button></div><div class="zc"></div>`;
    const c = d.querySelector('svg').cloneNode(true); c.removeAttribute('id'); z.querySelector('.zc').appendChild(c);
    z.querySelector('button').onclick = () => z.remove(); document.body.appendChild(z);
  });
  const st = Math.max(0, Math.min(C.length - 1, (startCard || 1) - 1));
  requestAnimationFrame(() => { go(st, false); mark(st); });
}

function viewQR() {
  if (lvl(CAT) < 2) return shell('qr', topBar(''), `<div class="scroll"><div class="lkv"><div class="lkv-t">QR 찍기</div>${lockPanel(CAT)}</div></div>`);
  const hist = store.get('hist', []).filter(s => TOP[s]);
  shell('qr', topBar(''), `<div class="scroll"><button type="button" class="qrbox" id="qrgo">${IC.qr}<div class="pen">QR로 바로 열기</div></button>
   <div class="sec-t">최근 본 주제</div><div class="lst">${hist.length ? hist.map(sl => row(sl)).join('') : '<div class="empty">아직 본 주제가 없어요.</div>'}</div></div>`);
  document.getElementById('qrgo').onclick = openScanner;
}

let scanStop = null;
function loadJsQR() {
  if (window.jsQR) return Promise.resolve();
  return new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'lib/jsQR.js'; s.onload = ok; s.onerror = no; document.head.appendChild(s); });
}
function qrTarget(txt) {
  const m = /#t-([a-z0-9-]+?)(?:--\d+)?$/.exec(txt || '');
  if (m && TOP[m[1]]) return '#t-' + m[1];
  const q = /#q-([a-z0-9]+)$/.exec(txt || '');
  if (q && HEADS[q[1]]) return '#q-' + q[1];
  return null;
}
async function openScanner() {
  const ov = document.createElement('div');
  ov.className = 'scan';
  ov.innerHTML = `<video playsinline muted></video><div class="frame"></div><div class="msg">책의 QR 코드를 네모 안에 비춰 주세요</div><button type="button" class="x">닫기</button>`;
  document.body.appendChild(ov);
  const video = ov.querySelector('video'), msg = ov.querySelector('.msg');
  let stream = null, raf = 0, alive = true, det = null;
  const stop = () => { alive = false; cancelAnimationFrame(raf); if (stream) stream.getTracks().forEach(t => t.stop()); ov.remove(); scanStop = null; };
  scanStop = stop;
  ov.querySelector('.x').onclick = stop;
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { msg.textContent = '이 브라우저에서는 카메라를 열 수 없어요. 휴대폰 기본 카메라 앱으로 QR을 비춰 주세요.'; return; }
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
  } catch (e) {
    msg.textContent = '카메라 권한이 필요해요. 브라우저 설정에서 카메라를 허용한 뒤 다시 눌러 주세요.'; return;
  }
  if (!alive) { stream.getTracks().forEach(t => t.stop()); return; }
  video.srcObject = stream;
  try { await video.play(); } catch (e) {}
  if ('BarcodeDetector' in window) { try { det = new BarcodeDetector({ formats: ['qr_code'] }); } catch (e) { det = null; } }
  if (!det) { try { await loadJsQR(); } catch (e) { msg.textContent = '스캐너를 불러오지 못했어요. 인터넷 연결을 확인해 주세요.'; return; } }
  const cv = document.createElement('canvas'), cx = cv.getContext('2d', { willReadFrequently: true });
  let busy = false, last = 0;
  const found = txt => {
    const to = qrTarget(txt);
    if (to) { if (navigator.vibrate) navigator.vibrate(60); stop(); location.hash = to; return true; }
    msg.textContent = '한끝노트 QR이 아니에요. 노트 주제 옆의 QR을 비춰 주세요.';
    return false;
  };
  const tick = async t => {
    if (!alive) return;
    raf = requestAnimationFrame(tick);
    if (busy || t - last < 120 || video.readyState < 2) return;
    busy = true; last = t;
    try {
      if (det) {
        const r = await det.detect(video);
        if (r.length && found(r[0].rawValue)) return;
      } else {
        const w = video.videoWidth, h = video.videoHeight, k = Math.min(1, 640 / Math.max(w, h));
        cv.width = Math.round(w * k); cv.height = Math.round(h * k);
        cx.drawImage(video, 0, 0, cv.width, cv.height);
        const img = cx.getImageData(0, 0, cv.width, cv.height);
        const r = window.jsQR(img.data, img.width, img.height, { inversionAttempts: 'dontInvert' });
        if (r && found(r.data)) return;
      }
    } catch (e) {}
    busy = false;
  };
  raf = requestAnimationFrame(tick);
}

function viewMemo() {
  if (lvl(CAT) < 2) return shell('memo', topBar(''), `<div class="scroll"><div class="lkv"><div class="lkv-t">내 메모</div>${lockPanel(CAT)}</div></div>`);
  const memos = store.get('memos', {}), cur = lastTopic && TOP[lastTopic];
  shell('memo', topBar(''), `<div class="scroll">${cur ? `<div class="home-hd memo"><div class="k">지금 보던 주제</div><h1 style="font-size:19px">${esc(cur.title)}</h1><textarea id="mt" placeholder="이 주제에 대해 기억할 것, 헷갈린 것을 적어 두세요. 이 기기에만 저장됩니다.">${esc(memos[lastTopic] || '')}</textarea><div class="sv" id="sv">자동 저장</div></div>` : ''}
   <div class="sec-t">메모를 남긴 주제</div><div class="lst">${Object.keys(memos).filter(k => memos[k] && TOP[k]).map(sl => row(sl)).join('') || '<div class="empty">아직 메모가 없어요.</div>'}</div></div>`);
  const ta = document.getElementById('mt');
  if (ta) ta.oninput = () => { const m = store.get('memos', {}); m[lastTopic] = ta.value; store.set('memos', m); document.getElementById('sv').textContent = '저장됨'; };
}

function viewHub(k) {
  const hd = HEADS[k]; if (!hd) return viewHome();
  const sl = hd.s.filter(x => TOP[x]);
  if (sl.length == 1) { location.replace('#t-' + sl[0]); return; }
  if (CAT != 'pe') { CAT = 'pe'; store.set('cat', 'pe'); }
  sideCur = '';
  shell('toc', topBar('#home'), `<div class="scroll"><div class="sub-hd hub"><div class="k">${esc(hd.l)} · 책 p.${hd.p}</div><h1>${esc(hd.t)}</h1><p>이 문항의 개념 정리에는 아래 ${sl.length}개 주제가 함께 들어 있어요. 더 알고 싶은 개념을 골라 보세요.</p></div>
   <div class="lst">${sl.map(x => row(x).replace('<span class="n">', `<span class="n" style="color:${TABC[TOP[x].s]}">`).replace('</b><small>', `</b><small>${esc(SUB[TOP[x].s].name)} · `)).join('')}</div></div>`);
}


const exSfx = (f, k) => { const d = EX[f][k]; return d && d.label && d.label.includes(' ') ? d.label.split(' ')[1] : ''; };
function exField(f) { if (f && f != CAT) { CAT = f; store.set('cat', f); } return CAT; }
function exTabs(f, y) { return `<div class="ex-f">${['edu', 'pe'].map(c => `<a href="#exam${y ? '-' + c + '-' + (EX[c][y] ? y : String(y).slice(0, 4)) : '-' + c}" class="${f == c ? 'on' : ''}">${CATN[c]}</a>`).join('')}</div>`; }
function viewExam(f) {
  f = exField(f); sideCur = '';
  const D = EX[f];
  const lst = (EX.order[f] || []).map(y => { const d = D[y], ok = !!d, sx = exSfx(f, y), y4 = String(y).slice(0, 4);
    return ok ? `<div class="ex-y" data-y="${y}" role="button" tabindex="0"><span class="yy">${y4}<small>학년도${sx ? ' ' + sx : ''}</small></span><span class="tt"><span class="cta">기출분석 확인하기</span><span class="det"><span class="in"><b>${esc(d.head)}</b><small><em class="lv">체감 난이도 ${lvC(d.level)}</em><span class="smh"><span><b class="lvS">상</b><i>변별</i><em>${d.tot.s}점</em></span><span><b class="lvM">중</b><i>적용</i><em>${d.tot.m}점</em></span><span><b class="lvH">하</b><i>맞춰야만 하는 점수</i><em>${d.tot.h}점</em></span></span>${d.cut ? `최저컷 ${d.cut.l} · 최고컷 ${d.cut.h}` : ''}${d.need ? `합격권 ${d.need}점` : ''}</small></span></span></span><a class="ar" href="#exam-${f}-${y}" aria-label="${y4}학년도 ${sx} 자세히 보기">›</a></div>` : `<div class="ex-y off"><span class="yy">${y4}<small>학년도</small></span><span class="tt"><b class="soon">분석 준비 중</b></span></div>`; }).join('');
  shell('exam', topBar(''), `<div class="scroll"><div class="home-hd"><div class="k">급식대장의 학년도별 기출분석</div><h1>${CATN[f]} 기출분석</h1><p>2027~2014학년도 ${f == 'pe' ? '전공체육(80점)' : '교육학 논술(20점)'}의 과목별 배점·난이도와 총평. 학년도를 누르면 요약이 펼쳐지고, 한 번 더 누르면 자세한 분석이 열려요.</p></div>${exTabs(f)}<div class="ex-l">${lst}</div><div style="height:22px"></div></div>`);
  app.querySelectorAll('.ex-y[data-y]').forEach(el => {
    const go = () => { location.hash = '#exam-' + f + '-' + el.dataset.y; };
    el.onclick = e => { if (e.target.closest('a.ar')) return; if (el.classList.contains('open')) return go(); app.querySelectorAll('.ex-y.open').forEach(o => o.classList.remove('open')); el.classList.add('open'); };
    el.onkeydown = e => { if (e.key == 'Enter') el.click(); };
  });
}
const lvC = l => [...String(l)].map(ch => `<b class="lv${{'상': 'S', '중': 'M', '하': 'H'}[ch] || ''}">${ch}</b>`).join('');
function exFit() {
  const h = app.querySelector('.ex-s h2.ch'); if (!h) return;
  const c = h.querySelector('.cut'), W = h.clientWidth; let f = 17.5, g = 12;
  h.style.fontSize = f + 'px'; if (c) c.style.fontSize = g + 'px';
  h.classList.remove('stk');
  for (const [gm, fm, st] of [[10.5, 17.5], [10.5, 15.5], [9.5, 15.5], [11, 17.5, 1], [11, 15, 1], [9.5, 15, 1], [9.5, 13, 1]]) { if (st && c && !h.classList.contains('stk') && h.scrollWidth > W) { h.classList.add('stk'); g = 11; f = 17.5; c.style.fontSize = g + 'px'; h.style.fontSize = f + 'px'; } while (h.scrollWidth > W && ((c && g > gm) || f > fm)) { if (c && g > gm) { g -= .25; c.style.fontSize = g + 'px'; } else { f -= .25; h.style.fontSize = f + 'px'; } } }
}
window.addEventListener('resize', () => { if (/^#exam-/.test(location.hash)) exFit(); });
function viewExamYear(f, y) {
  f = exField(f); sideCur = '';
  const d = EX[f][y]; if (!d) return viewExam(f);
  const sx = exSfx(f, y), y4 = String(y).slice(0, 4);
  const rows = d.rows.map(r => `<tr><td class="nm">${esc(r.n)}</td><td class="v s">${r.s || '-'}</td><td class="v">${r.m || '-'}</td><td class="v">${r.h || '-'}</td><td class="t">${r.t}</td></tr><tr class="wy"><td colspan="5">${esc(r.w)}</td></tr>`).join('');
  const T = d.tot, pc = v => Math.round(v * 100 / T.t);
  const crit = EX.crit.map(c => `<li><b class="c${c.k}">${c.g.split(' ')[0]}</b><span><em>${c.g.split(' ')[1]}</em> ${esc(c.d)}</span></li>`).join('');
  const cut = d.cut ? `<span class="cut"><span>(최저컷 ${d.cut.lr} ${d.cut.l}</span><i> · </i><span>최고컷 ${d.cut.hr} ${d.cut.h})</span></span>` : '';
  shell('exam', topBar('#exam-' + f), `<div class="scroll exv"><div class="sub-hd"><div class="k">${CATN[f]} 기출분석</div><h1>${y4}학년도 ${CATN[f]}${sx ? ` <small class="sx">${sx} 시험</small>` : ''}</h1>${d.theme ? `<p>주제: ${esc(d.theme)}</p>` : ''}</div>${exTabs(f, y)}
   <section class="ex-s"><h2>${y4}학년도${sx ? ' ' + sx : ''} 과목별 배점 · 난이도<small>${esc(d.unit)}</small></h2>
    <div class="ex-bar"><i class="s" style="flex:${T.s}"></i><i class="m" style="flex:${T.m}"></i><i class="h" style="flex:${T.h}"></i></div>
    <div class="ex-bl"><span class="cS">상 ${T.s}점 · ${pc(T.s)}%</span><span class="cM">중 ${T.m}점 · ${pc(T.m)}%</span><span class="cH">하 ${T.h}점 · ${pc(T.h)}%</span><span class="tt">${T.t}점 만점</span></div>
    <table class="ex-t"><thead><tr><th>과목</th><th class="s">상</th><th>중</th><th class="h">하</th><th>합계</th></tr></thead><tbody>${rows}<tr class="sum"><td class="nm">합계</td><td class="v s">${T.s}</td><td class="v">${T.m}</td><td class="v">${T.h}</td><td class="t">${T.t}</td></tr></tbody></table>
    <ul class="ex-c">${crit}</ul></section>
   <section class="ex-s"><h2 class="ch">급식대장의 ${y4}학년도${sx ? ' ' + sx : ''} 난이도 총평${cut}</h2>${d.need ? `<div class="ex-lv">교육학 합격권 <b>${d.need}점</b></div>` : ''}
    <div class="ex-m"><div class="h">✎ ${esc(d.head)} <span class="lv">(체감 난이도 ${lvC(d.level)})</span></div>${d.paras.map(p => `<p>${p}</p>`).join('')}</div>
    <div class="ex-w"><b>※ 주의</b>정답, 배점, 난이도 총평은 저자 급식대장의 분석에 근거한 내용입니다. 한국교육과정평가원은 최종 확정 답안을 공개하지 않기 때문에 공식 자료가 아닙니다.</div>
    <div class="ex-buy"><span>*위와 같이 분석된 내용을 바탕으로 한끝 노트에서 학습하실 수 있습니다.</span><a href="#buy">${IC.cart}도서구매하기</a></div></section><div style="height:26px"></div></div>`, true);
  exFit();
}

function needField(h) {
  let m;
  if (!h || h == 'install' || h == 'buy') return null;
  if ((m = h.match(/^t[-\/](.+?)(?:--\d+|\/\d+)?$/))) return TOP[m[1]] ? fieldOf(m[1]) : CAT;
  if ((m = h.match(/^[su][-\/]([A-Z]+)/))) return m[1].length == 2 ? 'pe' : 'edu';
  if (/^q-/.test(h)) return 'pe';
  if ((m = h.match(/^(?:home|exam)-(edu|pe)/))) return m[1];
  return CAT;
}
function route() {
  if (scanStop) scanStop();
  let h = location.hash.replace(/^#\/?/, ''); try { h = decodeURIComponent(h); } catch (e) { h = ''; }
  if (h != 'install' && h != 'buy') closeSheet();
  let m;
  { const f = needField(h); if (f && !lvl(f)) { const w = (m = h.match(/^t[-\/](.+?)(?:--\d+|\/\d+)?$/)) && twinOf(m[1]); if (w && lvl(fieldOf(w))) { location.replace('#t-' + w); return; } return viewCode(f, h); } }
  if ((m = h.match(/^t[-\/](.+?)(?:--(\d+)|\/(\d+))?$/))) return viewTopic(m[1], +(m[2] || m[3]) || 1);
  if ((m = h.match(/^s[-\/](\w+)$/))) return viewSubject(m[1]);
  if ((m = h.match(/^u-([A-Z]+)-(\d+)$/))) return viewUnit(m[1], +m[2]);
  if ((m = h.match(/^q-([a-z0-9]+)$/))) return viewHub(m[1]);
  if (h == 'search') return viewSearch('');
  if (h == 'qr') return viewQR();
  if (h == 'memo') return viewMemo();
  if (h == 'exam') return viewExam();
  if ((m = h.match(/^exam-(edu|pe)(?:-(\d{4}a?))?$/))) return m[2] ? viewExamYear(m[1], m[2]) : viewExam(m[1]);
  if (h == 'install') return viewInstall();
  if (h == 'buy') return viewBuy();
  if (h == 'home-pe' || h == 'home-edu') { CAT = h.slice(5); store.set('cat', CAT); return viewHome(); }
  if (h == 'home') return viewHome();
  viewSelect();
}
// 페이지 전환: 앞으로 가면 오른쪽에서, 뒤로 가면 왼쪽에서, 하단 탭은 아래에서 떠오르게
const SHEETS = ['#install', '#buy'], RM = matchMedia('(prefers-reduced-motion: reduce)');
let navStack = [location.hash], navAnim = '', navHint = '', navT = 0, prevHash = location.hash;
document.addEventListener('click', ev => { if (ev.target.closest && ev.target.closest('.tabbar a')) navHint = 'u'; }, true);
function navigate() {
  const h = location.hash, from = prevHash; prevHash = h;
  let dir;
  if (navStack.length > 1 && navStack[navStack.length - 2] == h) { navStack.pop(); dir = 'b'; } else { navStack.push(h); if (navStack.length > 60) navStack.shift(); dir = 'f'; }
  if (navHint) { dir = navHint; navHint = ''; }
  const v = app.querySelector('.main>.view');
  if (RM.matches || !v || SHEETS.includes(h) || SHEETS.includes(from)) { navAnim = ''; return route(); }
  clearTimeout(navT); v.classList.remove('fi', 'in-f', 'in-b', 'in-u'); v.classList.add('out-' + dir);
  navT = setTimeout(() => { navAnim = dir; route(); navAnim = ''; app.querySelectorAll('.view[class*="out-"]').forEach(x => x.classList.remove('out-f', 'out-b', 'out-u')); }, 140);
}
window.addEventListener('hashchange', () => { inApp = true; navigate(); });
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); window.__bip = e; if (location.hash == '#install') route(); });
Promise.all([document.fonts ? document.fonts.ready : 0, initAccess()]).then(() => {
  if (location.hash == '#home') setTimeout(showWelcome, Math.max(300, 2800 - performance.now()));
  route();
});
})();
