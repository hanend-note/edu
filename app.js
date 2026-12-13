(function () {
const { subjects: SUBJ, topics: TOP } = window.DATA;
const SUB = Object.fromEntries(SUBJ.map(s => [s.code, s]));
const app = document.getElementById('app');
const TH = { ink: '#2a3f8f', accent: '#c0392b', fs: 21, sw: 1.3, roughness: 1.35, emphFill: '#ffe46b', fillStyle: 'zigzag', hachureGap: 6, text: '#2a2d35' };
const IC = {
  back: '<svg class="ic" viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>',
  search: '<svg class="ic" viewBox="0 0 24 24"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></svg>',
  menu: '<svg class="ic" viewBox="0 0 24 24"><path d="M4 7h16M4 12h16M4 17h10"/></svg>',
  book: '<svg class="ic" viewBox="0 0 24 24"><path d="M4 5.5C6.5 4.5 9.5 4.5 12 6c2.5-1.5 5.5-1.5 8-.5V19c-2.5-1-5.5-1-8 .5-2.5-1.5-5.5-1.5-8-.5z"/><path d="M12 6v13.5"/></svg>',
  pen: '<svg class="ic" viewBox="0 0 24 24"><path d="M5 19l1-4L16 5l3 3L9 18z"/><path d="M14 7l3 3"/></svg>',
  qr: '<svg class="ic" viewBox="0 0 24 24"><rect x="4" y="4" width="6" height="6"/><rect x="14" y="4" width="6" height="6"/><rect x="4" y="14" width="6" height="6"/><path d="M14 14h2v2h-2zM18 18h2v2h-2zM14 18h2M18 14h2"/></svg>'
};
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const stars = n => '<span class="st">' + '★'.repeat(n) + '<i>' + '★'.repeat(5 - n) + '</i></span>';
const store = { get: (k, d) => { try { return JSON.parse(localStorage.getItem('hk:' + k)) ?? d; } catch (e) { return d; } }, set: (k, v) => { try { localStorage.setItem('hk:' + k, JSON.stringify(v)); } catch (e) { } } };
let lastTopic = store.get('last', '');

function shell(tab, top, body) {
  app.innerHTML = `${top}<div class="view">${body}</div>
  <nav class="tabbar"><a href="#home" class="${tab == 'toc' ? 'on' : ''}">${IC.menu}목차</a><a href="${lastTopic ? '#t-' + lastTopic : '#home'}" class="${tab == 'topic' ? 'on' : ''}">${IC.book}해설</a><a href="#qr" class="${tab == 'qr' ? 'on' : ''}">${IC.qr}QR 찍기</a><a href="#memo" class="${tab == 'memo' ? 'on' : ''}">${IC.pen}내 메모</a></nav>`;
}
const topBar = (back) => `<div class="top">${back ? `<a class="bkb" href="${back}" aria-label="뒤로">${IC.back}</a>` : ''}<a class="brand" href="#home"><img src="img/icon-64.png" alt=""><span class="wm">한끝<small>노트</small></span></a><span class="ics"><a href="#search" aria-label="검색">${IC.search}</a></span></div>`;
const TABC = { I: '#1f3a6e', A: '#c0392b', P: '#2e7d5b', E: '#e9a32c', Y: '#7b4ea0', S: '#d2691e', C: '#3b6fb6', G: '#6b6b6b' };
const TABN = { I: '교수', A: '행정', P: '철학', E: '평가', Y: '심리', S: '사회', C: '과정', G: '상담' };
const ixRow = s => `<a href="#s-${s.code}" style="--c:${TABC[s.code] || 'var(--ink)'}"><span class="n">${String(s.no).padStart(2, '0')}</span><span class="tt"><b>${esc(s.name)}</b><small>${esc(s.en)} · ${s.topics.length}주제</small></span><span class="tb">${TABN[s.code] || esc(s.name)}</span></a>`;

function row(sl) {
  const t = TOP[sl];
  return `<a href="#t-${sl}"><span class="n">${t.no}</span><span class="tt"><b>${esc(t.title)}</b><small>${stars(t.star)} · ${t.years.length ? t.years.length + '회 출제' : '미출제'}</small></span><span class="rt"><span class="dot ${t.web ? '' : 'off'}"></span>${t.web ? '해설' : '준비 중'}</span></a>`;
}

function viewHome() {
  const ready = Object.values(TOP).filter(t => t.web).length;
  shell('toc', topBar(''), `<div class="scroll">
   <div class="home-hd"><div class="k">한권으로 끝내는 핵심 교육학 노트</div><h1>개념 해설</h1><p>노트의 키워드 뒤에 숨은 맥락을 개론서 수준으로 풀어 둔 곳입니다. 주제 옆 QR을 찍거나 아래에서 과목을 고르세요. (해설 ${ready} / ${Object.keys(TOP).length})</p></div>
   <a class="sbox" href="#search" style="text-decoration:none">${IC.search}<span>주제, 인물, 키워드 검색</span></a>
   <div class="ixl">${SUBJ.map(ixRow).join('')}</div></div>`);
}

function viewSubject(code) {
  const s = SUB[code]; if (!s) return viewHome();
  shell('toc', topBar('#home'), `<div class="scroll"><div class="sub-hd"><div class="k">${String(s.no).padStart(2, '0')} ${esc(s.en)}</div><h1>${esc(s.name)}</h1><p>${esc(s.intro)}</p></div>
   <div class="lst">${s.topics.map(row).join('')}</div></div>`);
}

function viewSearch(qs) {
  shell('toc', topBar('#home'), `<div class="scroll"><div class="sbox" style="margin-top:16px">${IC.search}<input id="q" placeholder="주제, 인물, 키워드 검색" value="${esc(qs || '')}" autocomplete="off"></div><div class="lst" id="res"></div></div>`);
  const inp = document.getElementById('q'), res = document.getElementById('res');
  const run = () => {
    const q = inp.value.trim().toLowerCase().replace(/\s+/g, '');
    if (!q) { res.innerHTML = '<div class="empty">예: 가네, ARCS, 직소, 형성평가</div>'; return; }
    const hit = Object.entries(TOP).filter(([sl, t]) => (t.title + t.en + t.who + t.keys.join('')).toLowerCase().replace(/\s+/g, '').includes(q)).map(([sl]) => sl);
    res.innerHTML = hit.length ? hit.map(row).join('') : '<div class="empty">찾는 주제가 없어요.</div>';
  };
  inp.oninput = run; run(); inp.focus();
}

function cardsOf(t) {
  const w = t.web || {}, C = [];
  const pend = '<div class="pending">이 주제의 개론서 수준 해설은 준비 중이에요. 아래는 노트에 실린 핵심 내용입니다.</div>';
  C.push(['개념 해설', '처음부터 차근차근', w.intro ? w.intro.map((s, i) => `<h3 ${i ? '' : 'style="margin-top:4px"'}><span class="pen">${i + 1}</span>${s.h}</h3>${s.p.map(p => `<p>${p}</p>`).join('')}`).join('') : pend + `<p style="margin-top:12px">${t.one}</p>`]);
  C.push(['한 줄 요약', '한 줄로 말하면', `<p class="lead">${t.one}</p>` + (t.keys.length ? `<p style="margin-top:34px;color:var(--mu);font-size:14px">노트 핵심 키워드</p><p>${t.keys.map(k => `<span class="mk"><b>${esc(k)}</b></span>`).join(' · ')}</p>` : ''), 'ruled']);
  C.push(['배경', '왜 나왔을까', w.why ? w.why.map(p => `<p>${p}</p>`).join('<p>&nbsp;</p>') : pend, w.why ? 'ruled' : '']);
  const core = w.core ? w.core.g.map(g => `<div class="el"><div class="h">${/^[A-Z] /.test(g.n) ? `<span class="L">${g.n[0]}</span><b>${g.n.slice(2)}</b>` : `<b>${g.n}</b>`}<small>${[g.en, g.q && '"' + g.q + '"'].filter(Boolean).join(' · ')}</small></div>${g.d ? `<p>${g.d}</p>` : ''}${g.li.length ? `<ul>${g.li.map(l => `<li>${l[0] ? `<span class="mk"><b>${l[0]}</b></span> ` : ''}${l[1]}</li>`).join('')}</ul>` : ''}</div>`).join('') : pend;
  const dias = t.dia.map((d, i) => `<div class="el"><div class="h"><b>손으로 그린 구조도</b></div><div class="dia"><svg class="dia hl" id="dia${i}" data-i="${i}"></svg></div></div>`).join('');
  C.push(['요소', w.core ? w.core.h : '핵심 내용', core + dias]);
  C.push(['예시', w.ex ? w.ex.h : '교실 예시', w.ex ? w.ex.rows.map(r => `<div class="exrow"><span class="L" style="${r[0].length > 2 ? 'width:auto;font-size:21px;min-width:30px' : ''}">${r[0]}</span><p>${r[1]}</p></div>`).join('') : pend]);
  const conf = t.conf.map(c => `<div class="conf"><div class="t">${c[0]}</div><p>${c[1].replace(/ \/ /g, '<br>')}</p></div>`).join('');
  C.push(['헷갈림', '이것만은 구별하자', (conf || '') + (w.trap ? w.trap.map(p => `<p style="margin-top:14px">${p}</p>`).join('') : '') || '<div class="pending">이 주제에는 따로 정리한 헷갈림 포인트가 없어요.</div>']);
  const yrs = t.years.length ? `<div class="yrs">${t.years.map(y => `<span>${esc(y.replace(/-(\d+)$/, ' $1번'))}</span>`).join('')}</div>` : '<p style="color:var(--mu)">아직 출제되지 않은 주제예요.</p>';
  C.push(['기출', '시험에는 이렇게 나왔다', yrs + t.exams.map(x => `<div class="ex"><span class="y">${esc(x[0])}</span>${x[1]}</div>`).join('') + (w.rel && w.rel.length ? `<div class="rel"><div class="t">함께 보면 좋은 개념</div>${w.rel.map(r => r[1] ? `<a class="rl" href="#t-${r[1]}">${esc(r[0])}<span>${esc(SUB[TOP[r[1]].s].name)} ›</span></a>` : '').join('')}</div>` : '')]);
  return C;
}

function viewTopic(sl, startCard) {
  const t = TOP[sl]; if (!t) return viewHome();
  lastTopic = sl; store.set('last', sl);
  const hist = store.get('hist', []).filter(x => x != sl); hist.unshift(sl); store.set('hist', hist.slice(0, 12));
  const s = SUB[t.s], C = cardsOf(t);
  shell('topic', topBar('#s-' + t.s), `
   <div class="hd"><div class="r1"><span class="sj">${esc(s.name)}</span><span class="no">${t.no}</span>${t.page ? `<span class="bk">노트 p.${t.page}</span>` : ''}</div><h1>${esc(t.title)}</h1><div class="m">${stars(t.star)} · ${t.years.length ? t.years.length + '회 출제' : '미출제'} · ${esc(t.en)}</div></div>
   <div class="chips">${C.map((c, i) => `<button data-i="${i}">${c[0]}</button>`).join('')}</div>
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
  const hist = store.get('hist', []).filter(s => TOP[s]);
  shell('qr', topBar(''), `<div class="scroll"><button type="button" class="qrbox" id="qrgo">${IC.qr}<div class="pen">QR로 바로 열기</div></button>
   <div class="sec-t">최근 본 주제</div><div class="lst">${hist.length ? hist.map(row).join('') : '<div class="empty">아직 본 주제가 없어요.</div>'}</div></div>`);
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
  return null;
}
async function openScanner() {
  const ov = document.createElement('div');
  ov.className = 'scan';
  ov.innerHTML = `<video playsinline muted></video><div class="frame"></div><div class="msg">노트의 QR 코드를 네모 안에 비춰 주세요</div><button type="button" class="x">닫기</button>`;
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
  const memos = store.get('memos', {}), cur = lastTopic && TOP[lastTopic];
  shell('memo', topBar(''), `<div class="scroll">${cur ? `<div class="home-hd memo"><div class="k">지금 보던 주제</div><h1 style="font-size:19px">${esc(cur.title)}</h1><textarea id="mt" placeholder="이 주제에 대해 기억할 것, 헷갈린 것을 적어 두세요. 이 기기에만 저장됩니다.">${esc(memos[lastTopic] || '')}</textarea><div class="sv" id="sv">자동 저장</div></div>` : ''}
   <div class="sec-t">메모를 남긴 주제</div><div class="lst">${Object.keys(memos).filter(k => memos[k] && TOP[k]).map(row).join('') || '<div class="empty">아직 메모가 없어요.</div>'}</div></div>`);
  const ta = document.getElementById('mt');
  if (ta) ta.oninput = () => { const m = store.get('memos', {}); m[lastTopic] = ta.value; store.set('memos', m); document.getElementById('sv').textContent = '저장됨'; };
}

function route() {
  if (scanStop) scanStop();
  const h = decodeURIComponent(location.hash.replace(/^#\/?/, ''));
  let m;
  if ((m = h.match(/^t[-\/](.+?)(?:--(\d+)|\/(\d+))?$/))) return viewTopic(m[1], +(m[2] || m[3]) || 1);
  if ((m = h.match(/^s[-\/](\w+)$/))) return viewSubject(m[1]);
  if (h == 'search') return viewSearch('');
  if (h == 'qr') return viewQR();
  if (h == 'memo') return viewMemo();
  viewHome();
}
window.addEventListener('hashchange', route);
(document.fonts ? document.fonts.ready : Promise.resolve()).then(route);
})();
