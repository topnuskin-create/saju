/* ==========================================================================
   청월 사주 (Cheongwol Saju) — app.js
   --------------------------------------------------------------------------
   입력 폼 · 결과 렌더링 · 공유 · 수익화(광고/쿠팡 파트너스/CTA) 처리
   계산은 전부 saju-engine.js 에서 클라이언트 안에서만 이뤄집니다.
   ========================================================================== */
(function () {
  'use strict';

  var CFG = window.SITE_CONFIG || {};
  var DATA = window.SAJU_DATA || {};
  var ENG = window.SajuEngine;
  var OHAENG_CLS = ['mok', 'hwa', 'to', 'geum', 'su'];
  var OHAENG_ICON = ['🌳', '🔥', '⛰️', '⚔️', '💧'];

  var state = {
    gender: 'male',
    calendar: 'solar',
    result: null,
    partner: null,
    activeTab: 'iljin'
  };

  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function elClass(e) { return 'o-' + OHAENG_CLS[e]; }
  function elName(e) { return ENG.OHAENG[e]; }
  function elHanja(e) { return ENG.OHAENG_HANJA[e]; }

  /* ───────────────────────── 초기화 ───────────────────────── */
  function init() {
    var yr = $('year'); if (yr) yr.textContent = new Date().getFullYear();
    populateYears();
    populateHours();
    bindSegments();
    bindDateSelects();
    bindForm();
    bindTabs();
    bindExtra();
    bindShare();
    bindModal();
    bindRestart();
    mountMonetization();
  }

  function populateYears() {
    var sel = $('yearSel'), html = '';
    for (var y = 2030; y >= 1940; y--) html += '<option value="' + y + '">' + y + '년</option>';
    sel.innerHTML = html;
    sel.value = '1990';
    fillMonths();
  }

  function fillMonths() {
    var sel = $('monthSel'), html = '';
    for (var m = 1; m <= 12; m++) html += '<option value="' + m + '">' + m + '월</option>';
    sel.innerHTML = html;
    sel.value = '1';
    refreshDays(true);
  }

  function refreshDays(resetDay) {
    var y = parseInt($('yearSel').value, 10);
    var m = parseInt($('monthSel').value, 10);
    var isLunar = state.calendar === 'lunar';
    var leap = false;
    var leapMonth = isLunar ? ENG.lunarLeapMonth(y) : 0;
    var leapWrap = $('leapWrap'), leapChk = $('leapChk');
    if (isLunar && leapMonth === m) {
      leapWrap.hidden = false;
    } else {
      leapWrap.hidden = true;
      leapChk.checked = false;
    }
    if (isLunar && leapChk.checked) leap = true;

    var days = isLunar ? ENG.lunarMonthDays(y, m, leap) : new Date(y, m, 0).getDate();
    if (!days) days = 29;
    var daySel = $('daySel');
    var prev = resetDay ? 1 : parseInt(daySel.value, 10) || 1;
    var html = '';
    for (var d = 1; d <= days; d++) html += '<option value="' + d + '">' + d + '일</option>';
    daySel.innerHTML = html;
    daySel.value = String(Math.min(prev, days));

    var hint = $('dateHint');
    if (isLunar) {
      hint.textContent = '음력 1940년 ~ 2030년 · 윤달이 있는 해·달이면 ‘윤달’을 체크하세요 · 한국천문연구원 기준 변환';
    } else {
      hint.textContent = '양력 1940년 ~ 2030년 · 음력은 한국천문연구원 기준으로 변환합니다';
    }
  }

  function populateHours() {
    var sel = $('hourSel'), html = '';
    html += '<option value="-1">시간 모름 (시주 제외)</option>';
    ENG.HOURS.forEach(function (h) {
      html += '<option value="' + h.idx + '">' + h.label + ' (' + h.range + ')</option>';
    });
    sel.innerHTML = html;
    sel.value = '-1';
  }

  /* ───────────────────────── 입력 바인딩 ───────────────────────── */
  function bindSegments() {
    var genderBtns = $('genderSeg').querySelectorAll('.seg-btn');
    Array.prototype.forEach.call(genderBtns, function (b) {
      b.addEventListener('click', function () {
        state.gender = b.getAttribute('data-gender');
        Array.prototype.forEach.call(genderBtns, function (x) {
          var on = x === b; x.classList.toggle('is-active', on); x.setAttribute('aria-checked', on ? 'true' : 'false');
        });
      });
    });
    var calBtns = $('calSeg').querySelectorAll('.seg-btn');
    Array.prototype.forEach.call(calBtns, function (b) {
      b.addEventListener('click', function () {
        state.calendar = b.getAttribute('data-cal');
        Array.prototype.forEach.call(calBtns, function (x) {
          var on = x === b; x.classList.toggle('is-active', on); x.setAttribute('aria-checked', on ? 'true' : 'false');
        });
        refreshDays(false);
      });
    });
  }

  function bindDateSelects() {
    $('yearSel').addEventListener('change', function () { refreshDays(false); });
    $('monthSel').addEventListener('change', function () { refreshDays(false); });
    $('leapChk').addEventListener('change', function () { refreshDays(false); });
  }

  function showFormError(msg) {
    var e = $('formError');
    if (!msg) { e.hidden = true; e.textContent = ''; return; }
    e.textContent = msg; e.hidden = false;
  }

  function bindForm() {
    $('sajuForm').addEventListener('submit', function (ev) {
      ev.preventDefault();
      showFormError('');
      var name = ($('nameInput').value || '').trim();
      var y = parseInt($('yearSel').value, 10);
      var m = parseInt($('monthSel').value, 10);
      var d = parseInt($('daySel').value, 10);
      var hourIndex = parseInt($('hourSel').value, 10);
      var leap = state.calendar === 'lunar' && $('leapChk').checked;

      if (!(y >= 1940 && y <= 2030)) { showFormError('출생 연도는 1940년 ~ 2030년 범위에서 선택해 주세요.'); return; }
      if (leap && ENG.lunarLeapMonth(y) !== m) { showFormError('선택한 해의 ' + m + '월에는 윤달이 없습니다. ‘윤달’ 체크를 해제해 주세요.'); return; }

      var res = ENG.calculate({ name: name, gender: state.gender, calendar: state.calendar, leap: leap, year: y, month: m, day: d, hourIndex: hourIndex });
      if (!res || !res.ok) { showFormError((res && res.error) || '입력값을 다시 확인해 주세요.'); return; }

      state.result = res;
      state.partner = null;
      $('gunghapResult').hidden = true;
      $('gunghapError').hidden = true;

      var ritual = $('ritual');
      ritual.hidden = false;
      window.setTimeout(function () {
        ritual.hidden = true;
        renderResult(res);
        showScreen('screenResult');
        mountCoupang();
      }, 480);
    });
  }

  function bindRestart() {
    $('editBtn').addEventListener('click', function () { showScreen('screenIntro'); window.scrollTo(0, 0); });
    $('restartBtn').addEventListener('click', function () { showScreen('screenIntro'); window.scrollTo(0, 0); });
  }

  function showScreen(id) {
    $('screenIntro').hidden = id !== 'screenIntro';
    $('screenIntro').classList.toggle('is-active', id === 'screenIntro');
    $('screenResult').hidden = id !== 'screenResult';
    $('screenResult').classList.toggle('is-active', id === 'screenResult');
    window.scrollTo(0, 0);
  }

  /* ───────────────────────── 결과 렌더링 ───────────────────────── */
  function birthText(r) {
    var cal = r.input.calendar;
    var sy = r.solar.y + '년 ' + r.solar.m + '월 ' + r.solar.d + '일';
    var lunar = r.lunar ? ('음력 ' + r.lunar.year + '년 ' + r.lunar.month + '월 ' + r.lunar.day + '일' + (r.lunar.leap ? ' (윤달)' : '')) : '';
    var t = '';
    if (cal === 'lunar') {
      t = lunar + ' → 양력 ' + sy + ' · ' + r.hourLabel;
    } else {
      t = '양력 ' + sy + (lunar ? ' (' + lunar + ')' : '') + ' · ' + r.hourLabel;
    }
    return t;
  }

  function pillarColHTML(label, key, r) {
    var p = r.pillars[key];
    var role = r.roles[key];
    if (!p) {
      return '<div class="pillar-col is-empty" data-pillar="' + key + '">' +
        '<div class="pillar-label">' + label + '</div>' +
        '<div class="pillar-god top">미상</div>' +
        '<div class="char-card is-unknown"><span class="char-hanja">?</span><span class="char-kr">미상</span></div>' +
        '<div class="char-card is-unknown"><span class="char-hanja">?</span><span class="char-kr">미상</span></div>' +
        '<div class="pillar-god">—</div>' +
        '<div class="pillar-life">—</div>' +
        '</div>';
    }
    var isDay = key === 'day';
    return '<div class="pillar-col' + (isDay ? ' is-day' : '') + '" data-pillar="' + key + '">' +
      '<div class="pillar-label">' + label + '</div>' +
      '<div class="pillar-god top' + (isDay ? ' is-self' : '') + '" title="천간 십성">' + (isDay ? '일간' : role.ganGod.name) + '</div>' +
      '<div class="char-card gan ' + elClass(p.ganOhaeng) + '">' +
        '<span class="char-hanja">' + p.ganHanja + '</span><span class="char-kr">' + p.ganKr + '</span>' +
      '</div>' +
      '<div class="char-card ji ' + elClass(p.jiOhaeng) + '">' +
        '<span class="char-hanja">' + p.jiHanja + '</span><span class="char-kr">' + p.jiKr + '</span>' +
      '</div>' +
      '<div class="pillar-god" title="지지 십성">' + role.jiGod.name + '</div>' +
      '<div class="pillar-life" title="십이운성">' + role.life + '</div>' +
      '</div>';
  }

  function renderChart(r) {
    var cols = [['시주', 'hour'], ['일주', 'day'], ['월주', 'month'], ['년주', 'year']];
    $('pillarTable').innerHTML = cols.map(function (c) { return pillarColHTML(c[0], c[1], r); }).join('');

    var yGan = r.pillars.year.ganKr, yJi = r.pillars.year.jiKr;
    var mGan = r.pillars.month.ganKr, mJi = r.pillars.month.jiKr;
    $('chartSub').innerHTML = '일간 <strong>' + r.pillars.day.ganKr + elHanjaFor(r.dayGan) + ' ' + elName(ENG.GAN_OHAENG[r.dayGan]) + '</strong> · ' +
      r.sajuYear + '년 <strong>' + yGan + yJi + '</strong>년 · <strong>' + mGan + mJi + '</strong>월 (' + r.monthBoundary.name + ' 절입 이후)';

    var mb = r.monthBoundary;
    var kst = mb.kst;
    var notes = [];
    notes.push('월주는 24절기의 절입 시각을 기준으로 바뀝니다. 이 명식은 ' + mb.name + ' 절입(' + kst.y + '.' + kst.m + '.' + kst.d + ' ' + pad2(kst.hh) + ':' + pad2(kst.mi) + ' KST) 이후에 태어난 것으로 계산했습니다.');
    if (!r.hourKnown) notes.push('출생 시간을 몰라 시주를 제외한 6글자로 풀이했습니다.');
    if (r.hourKnown && r.input.hourIndex === 0) notes.push('자시(23:00~00:59)는 전통 만세력처럼 다음 날 일주로 보는 야자시설을 따랐습니다.');
    $('chartNote').textContent = notes.join(' ');
  }

  function elHanjaFor(ganIndex) { return ENG.GAN_HANJA[ganIndex]; }

  function renderOhaeng(r) {
    var c = r.ohaeng.counts, pct = r.ohaeng.percents, total = r.ohaeng.total;
    var bars = '';
    for (var i = 0; i < 5; i++) {
      var w = Math.max(pct[i], c[i] > 0 ? 4 : 0);
      bars += '<div class="obar-row">' +
        '<span class="obar-name ' + elClass(i) + '">' + elName(i) + '<small>' + elHanja(i) + '</small></span>' +
        '<div class="obar-track"><span class="obar-fill ' + elClass(i) + '" style="width:' + w + '%"></span></div>' +
        '<span class="obar-count"><strong>' + c[i] + '</strong>개 <em>' + pct[i] + '%</em></span>' +
        '</div>';
    }
    $('ohaengBars').innerHTML = bars;
    $('ohaengSub').textContent = (r.hourKnown ? '8글자' : '6글자(시주 제외)') + '에 쓰인 오행 ' + total + '자의 분포입니다.';

    var maxI = 0, minI = 0;
    for (var k = 1; k < 5; k++) { if (c[k] > c[maxI]) maxI = k; if (c[k] < c[minI]) minI = k; }
    // 부족 오행: 0개인 첫 오행이 있으면 그 오행, 없으면 최솟값 오행
    var zeros = [];
    for (var q = 0; q < 5; q++) if (c[q] === 0) zeros.push(elName(q) + '(' + elHanja(q) + ')');
    if (zeros.length) { for (var z2 = 0; z2 < 5; z2++) { if (c[z2] === 0) { minI = z2; break; } } }

    var sum = '';
    sum += '<p class="ohaeng-lead">가장 강한 기운은 <strong class="' + elClass(maxI) + '">' + elName(maxI) + '(' + elHanja(maxI) + ') ' + c[maxI] + '개</strong>' +
      ' — ' + DATA.ohaengTips[maxI].meaning + '의 기운이 돋보입니다. ';
    if (zeros.length) {
      sum += '반면 <strong class="' + elClass(minI) + '">' + zeros.join(', ') + '</strong> 기운은 글자에 보이지 않습니다.</p>';
    } else if (c[minI] <= 1) {
      sum += '그리고 <strong class="' + elClass(minI) + '">' + elName(minI) + '(' + elHanja(minI) + ') ' + c[minI] + '개</strong>가 가장 약해 보완이 필요합니다.</p>';
    } else {
      sum += '오행이 전반적으로 고르게 갖춰져 큰 치우침이 없는 편입니다.</p>';
    }
    if (c[maxI] >= 4) {
      var ctrl = (maxI + 3) % 5;
      sum += '<p class="ohaeng-lead caution">' + elName(maxI) + ' 기운이 과하게 강합니다. ' + elName(maxI) + '을(를) 덜어 내고 <strong class="' + elClass(ctrl) + '">' + elName(ctrl) + '(' + elHanja(ctrl) + ')</strong> 기운으로 균형을 잡아 보세요.</p>';
    }
    $('ohaengSummary').innerHTML = sum;

    // 보완 팁: 부족 오행(또는 최소) 기준
    var tipI = (zeros.length ? minI : minI);
    var tip = DATA.ohaengTips[tipI];
    var tipTitle = zeros.length ? (elName(tipI) + '(' + elHanja(tipI) + ') 기운이 없어요 — 이렇게 채워 보세요') : (elName(tipI) + '(' + elHanja(tipI) + ') 기운을 보태 주세요');
    $('ohaengTip').innerHTML =
      '<div class="tip-head"><span class="tip-icon ' + elClass(tipI) + '">' + OHAENG_ICON[tipI] + '</span><strong>' + tipTitle + '</strong></div>' +
      '<dl class="tip-grid">' +
        '<div><dt>행운의 색</dt><dd>' + tip.color + '</dd></div>' +
        '<div><dt>행운의 숫자</dt><dd>' + tip.number + '</dd></div>' +
        '<div><dt>행운의 방향</dt><dd>' + tip.direction + '</dd></div>' +
        '<div><dt>행운의 아이템</dt><dd>' + tip.item + '</dd></div>' +
        '<div><dt>음식</dt><dd>' + tip.food + '</dd></div>' +
        '<div><dt>기운의 뜻</dt><dd>' + tip.meaning + '</dd></div>' +
      '</dl>';
  }

  function renderMaster(r) {
    var g = DATA.ganProfiles[r.dayGan];
    var ilju = DATA.iljuProfiles[r.dayIlju];
    $('ganCard').innerHTML =
      '<div class="master-badge">일간 <small>日干</small></div>' +
      '<h4 class="master-title"><span class="master-hanja ' + elClass(ENG.GAN_OHAENG[r.dayGan]) + '">' + ENG.GAN_HANJA[r.dayGan] + '</span>' +
        '<span>' + g.name + ' <em>· ' + g.image + '</em></span></h4>' +
      '<div class="kw-chips">' + g.kw.map(function (k) { return '<span>' + k + '</span>'; }).join('') + '</div>' +
      '<p class="master-summary">' + g.summary + '</p>' +
      '<p class="master-body">' + g.body + '</p>' +
      '<dl class="master-dl"><div><dt>강점</dt><dd>' + g.strength + '</dd></div><div><dt>보완할 점</dt><dd>' + g.caution + '</dd></div></dl>';

    if (ilju) {
      $('iljuCard').innerHTML =
        '<div class="master-badge">일주 <small>日柱</small></div>' +
        '<h4 class="master-title"><span class="master-hanja ' + elClass(ENG.GAN_OHAENG[r.dayGan]) + '">' + ENG.GAN_HANJA[r.dayGan] + ENG.JI_HANJA[r.dayJi] + '</span>' +
          '<span>' + r.dayIlju + '일주 <em>· ' + ilju.t + '</em></span></h4>' +
        '<div class="kw-chips">' + ilju.kw.map(function (k) { return '<span>' + k + '</span>'; }).join('') + '</div>' +
        '<p class="master-body">' + ilju.text + '</p>' +
        '<p class="master-foot">일주는 태어난 날의 천간과 지지로, 타고난 성격과 배우자·가정의 인연을 읽는 핵심입니다.</p>';
    }
  }

  function renderFortune(r) {
    var f = DATA.year2026.byGan[r.dayGan];
    $('fortunePill').textContent = '2026 병오(丙午)년 · ' + f.key;
    $('fortuneIntro').textContent = DATA.year2026.intro;
    var items = [
      { k: '총운', icon: '🌌', text: f.총운, wide: true },
      { k: '재물운', icon: '💰', text: f.재물운 },
      { k: '직업·사업운', icon: '🏛️', text: f.직업운 },
      { k: '연애·대인운', icon: '💞', text: f.연애운 },
      { k: '건강운', icon: '🌿', text: f.건강운 },
      { k: '오늘의 한마디', icon: '✦', text: f.한마디, wide: true, quote: true }
    ];
    $('fortuneGrid').innerHTML = items.map(function (it) {
      return '<article class="fortune-card' + (it.wide ? ' is-wide' : '') + (it.quote ? ' is-quote' : '') + '">' +
        '<h4><span class="fortune-icon" aria-hidden="true">' + it.icon + '</span>' + it.k + '</h4>' +
        '<p>' + it.text + '</p>' +
        '</article>';
    }).join('');
  }

  /* ───────────────────────── 오늘의 일진 ───────────────────────── */
  var WEEK_KR = ['일', '월', '화', '수', '목', '금', '토'];
  function dateLabel(t) {
    var dt = new Date(t.y, t.m - 1, t.d);
    return t.y + '년 ' + t.m + '월 ' + t.d + '일 (' + WEEK_KR[dt.getDay()] + ')';
  }

  function jiRelationText(a, b) {
    if (a === b) return { tag: '같은 지지', text: '오늘의 지지가 나의 일주 지지와 같습니다. 나의 기운이 배가되는 날이지만, 고집이 세지지 않도록 주의하세요.' };
    var YUKHAP = [[0, 1], [2, 11], [3, 10], [4, 9], [5, 8], [6, 7]];
    var CHUNG = [[0, 6], [1, 7], [2, 8], [3, 9], [4, 10], [5, 11]];
    var SAMHAP = [[8, 0, 4], [11, 3, 7], [2, 6, 10], [5, 9, 1]];
    var i;
    for (i = 0; i < YUKHAP.length; i++) if ((YUKHAP[i][0] === a && YUKHAP[i][1] === b) || (YUKHAP[i][0] === b && YUKHAP[i][1] === a)) return { tag: '육합(六合)', text: '오늘의 지지가 나의 일주와 육합을 이룹니다. 사람과의 인연과 협력운이 좋고, 마음이 편안해지는 날입니다.' };
    for (i = 0; i < CHUNG.length; i++) if ((CHUNG[i][0] === a && CHUNG[i][1] === b) || (CHUNG[i][0] === b && CHUNG[i][1] === a)) return { tag: '충(沖)', text: '오늘의 지지가 나의 일주와 충합니다. 일정이 바뀌거나 감정이 앞서기 쉬우니, 서두르지 말고 한 박자 쉬어 가세요.' };
    for (i = 0; i < SAMHAP.length; i++) if (SAMHAP[i].indexOf(a) >= 0 && SAMHAP[i].indexOf(b) >= 0) return { tag: '삼합(三合)', text: '오늘의 지지가 나의 일주와 삼합의 기운을 이룹니다. 여럿이 함께할 때 일이 잘 풀리고, 좋은 동료가 생깁니다.' };
    return { tag: '무난', text: '오늘의 지지와 나의 일주 사이에 특별한 합·충은 없습니다. 평소의 리듬대로 차분히 보내기 좋은 날입니다.' };
  }

  function renderIljin(r) {
    var today = ENG.getTodayIljin();
    var god = ENG.tenGod(r.dayGan, today.gan);
    var rel = jiRelationText(today.ji, r.pillars.day.ji);
    var tipI = 0;
    for (var i = 0; i < 5; i++) { if (r.ohaeng.counts[i] === 0) { tipI = i; break; } if (r.ohaeng.counts[i] < r.ohaeng.counts[tipI]) tipI = i; }
    var tip = DATA.ohaengTips[tipI];
    var godText = DATA.tenGodDaily[god.idx];
    var html =
      '<div class="iljin-head">' +
        '<div class="iljin-date-wrap"><span class="iljin-today">오늘</span><strong>' + dateLabel(today.date) + '</strong></div>' +
        '<div class="iljin-pillar">' +
          '<span class="char-card mini ' + elClass(ENG.GAN_OHAENG[today.gan]) + '"><span class="char-hanja">' + today.ganHanja + '</span><span class="char-kr">' + today.ganKr + '</span></span>' +
          '<span class="char-card mini ' + elClass(ENG.JI_OHAENG[today.ji]) + '"><span class="char-hanja">' + today.jiHanja + '</span><span class="char-kr">' + today.jiKr + '</span></span>' +
        '</div>' +
        '<p class="iljin-line">오늘은 <strong>' + today.iljin + '(' + today.ganHanja + today.jiHanja + ')일</strong> · <span class="' + elClass(today.ohaeng) + '">' + elName(today.ohaeng) + ' 기운</span>의 날</p>' +
      '</div>' +
      '<div class="iljin-block">' +
        '<h4><span class="iljin-badge">십성</span> 나에게 오늘은 <strong>‘' + god.name + '’</strong>의 날</h4>' +
        '<p>' + godText + '</p>' +
      '</div>' +
      '<div class="iljin-block">' +
        '<h4><span class="iljin-badge">지지</span> 일주와의 관계 · <strong>' + rel.tag + '</strong></h4>' +
        '<p>' + rel.text + '</p>' +
      '</div>' +
      '<p class="iljin-tip"><span aria-hidden="true">🍀</span> 오늘의 보완 포인트 — ' + elName(tipI) + ' 기운 · 색 <strong>' + tip.color + '</strong> · 숫자 <strong>' + tip.number + '</strong> · 방향 <strong>' + tip.direction + '</strong></p>';
    $('iljinBody').innerHTML = html;
  }

  /* ───────────────────────── 탭 · 궁합 ───────────────────────── */
  function bindTabs() {
    var btns = document.querySelectorAll('#extraSection .tab-btn');
    Array.prototype.forEach.call(btns, function (b) {
      b.addEventListener('click', function () {
        var tab = b.getAttribute('data-tab');
        state.activeTab = tab;
        Array.prototype.forEach.call(btns, function (x) {
          var on = x === b;
          x.classList.toggle('is-active', on);
          x.setAttribute('aria-selected', on ? 'true' : 'false');
        });
        $('tabIljin').hidden = tab !== 'iljin';
        $('tabGunghap').hidden = tab !== 'gunghap';
      });
    });
  }

  function bindExtra() {
    $('gunghapBtn').addEventListener('click', runGunghap);
  }

  function runGunghap() {
    var r = state.result;
    if (!r) return;
    var err = $('gunghapError');
    err.hidden = true;
    var v = $('partnerDate').value;
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v || '');
    if (!m) { err.textContent = '상대방의 생년월일을 선택해 주세요.'; err.hidden = false; return; }
    var y = parseInt(m[1], 10), mo = parseInt(m[2], 10), d = parseInt(m[3], 10);
    if (y < 1940 || y > 2030) { err.textContent = '궁합은 1940년 ~ 2030년 사이 생년월일로 볼 수 있습니다.'; err.hidden = false; return; }
    var partner = ENG.calculate({ name: ($('partnerName').value || '').trim(), gender: '', calendar: 'solar', leap: false, year: y, month: mo, day: d, hourIndex: -1 });
    if (!partner || !partner.ok) { err.textContent = '날짜를 다시 확인해 주세요.'; err.hidden = false; return; }
    var comp = ENG.compatibility(r, partner);
    var pName = partner.input.name || '상대방';
    var myName = r.input.name || '나';
    var html =
      '<div class="gh-score-wrap">' +
        '<div class="gh-score"><strong>' + comp.score + '</strong><span>점</span></div>' +
        '<div class="gh-grade"><span class="gh-grade-label">궁합 한 줄</span><h4>' + comp.grade + '</h4>' +
          '<p>' + esc(myName) + ' <em>' + r.dayIlju + '일주</em> × ' + esc(pName) + ' <em>' + partner.dayIlju + '일주</em></p></div>' +
      '</div>' +
      '<ul class="gh-lines">' + comp.lines.map(function (l) {
        var ic = l.type === 'good' ? '✧' : (l.type === 'caution' ? '⚠' : '·');
        return '<li class="' + l.type + '"><span aria-hidden="true">' + ic + '</span><p>' + l.text + '</p></li>';
      }).join('') + '</ul>' +
      '<div class="gh-meta">' +
        '<span>' + esc(pName) + ' 일간 <strong>' + ENG.GAN[partner.dayGan] + elHanjaFor(partner.dayGan) + ' ' + elName(ENG.GAN_OHAENG[partner.dayGan]) + '</strong></span>' +
        '<span>' + esc(pName) + ' 오행 ' + partner.ohaeng.counts.map(function (n, i) { return elName(i) + n; }).join(' ') + '</span>' +
      '</div>' +
      '<p class="gh-note">궁합은 두 사람의 일간 오행·천간합·일주 지지(육합·삼합·충)·오행 보완을 간단히 견준 참고용 풀이입니다. 상대의 출생시간은 반영하지 않았습니다.</p>';
    var box = $('gunghapResult');
    box.innerHTML = html; box.hidden = false;
  }

  /* ───────────────────────── 공유 ───────────────────────── */
  function shareText() {
    var r = state.result;
    if (!r) return '';
    var p = r.pillars;
    var chars = [p.year.ganKr + p.year.jiKr, p.month.ganKr + p.month.jiKr, p.day.ganKr + p.day.jiKr];
    if (p.hour) chars.push(p.hour.ganKr + p.hour.jiKr);
    var f = DATA.year2026.byGan[r.dayGan];
    var cnt = r.ohaeng.counts;
    var ohaengLine = '목' + cnt[0] + ' 화' + cnt[1] + ' 토' + cnt[2] + ' 금' + cnt[3] + ' 수' + cnt[4];
    var zero = -1, minI = 0;
    for (var i = 0; i < 5; i++) { if (cnt[i] === 0 && zero < 0) zero = i; if (cnt[i] < cnt[minI]) minI = i; }
    var lack = zero >= 0 ? zero : minI;
    var who = r.input.name ? r.input.name + '님의 ' : '';
    var title = '청월 사주 · ' + who + '사주명식';
    var lines = [
      '🔮 청월 사주 · ' + who + '사주명식',
      '· 사주 4주: ' + chars.join(' ') + (p.hour ? '' : ' (시주 제외)'),
      '· 일간: ' + ENG.GAN[r.dayGan] + elHanjaFor(r.dayGan) + ' ' + elName(ENG.GAN_OHAENG[r.dayGan]) + ' · ' + r.dayIlju + '일주',
      '· 오행: ' + ohaengLine + ' — ' + elName(lack) + ' 보충이 필요해요',
      '· 2026 병오년: ' + f.summary,
      '✧ ' + f.한마디,
      shareUrl()
    ];
    return lines.join('\n');
  }

  function shareUrl() {
    var u = (CFG.site && CFG.site.shareUrl) || '';
    if (!u) u = location.href.split('#')[0];
    return u;
  }

  function showToast(msg) {
    var t = $('toast');
    t.textContent = msg;
    t.hidden = false;
    t.classList.add('is-show');
    window.clearTimeout(showToast._t);
    showToast._t = window.setTimeout(function () {
      t.classList.remove('is-show');
      window.setTimeout(function () { t.hidden = true; }, 260);
    }, 2600);
  }

  function copyText(text) {
    function fallback() {
      try {
        var ta = document.createElement('textarea');
        ta.value = text; ta.setAttribute('readonly', '');
        ta.style.position = 'fixed'; ta.style.top = '-1000px'; ta.style.opacity = '0';
        document.body.appendChild(ta); ta.select(); ta.setSelectionRange(0, text.length);
        var ok = document.execCommand('copy');
        document.body.removeChild(ta);
        if (ok) { showToast('복사됐어요! 카톡이나 SNS에 붙여넣어 보세요'); return true; }
      } catch (e) {}
      return false;
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () {
        showToast('복사됐어요! 카톡이나 SNS에 붙여넣어 보세요');
      }).catch(function () {
        if (!fallback()) openCopyModal(text);
      });
    } else {
      if (!fallback()) openCopyModal(text);
    }
  }

  function openCopyModal(text) {
    openModal('복사할 문구', '<p class="small">아래 문구를 길게 눌러 복사해 주세요.</p><pre class="copy-fallback">' + esc(text) + '</pre>');
  }

  function doShare() {
    var text = shareText();
    if (!text) return;
    var who = (state.result && state.result.input.name) ? state.result.input.name + '님의 ' : '';
    var title = '청월 사주 · ' + who + '사주명식';
    if (navigator.share) {
      try {
        navigator.share({ title: title, text: text }).catch(function (e) {
          if (e && e.name === 'AbortError') return;
          copyText(text);
        });
      } catch (e) { copyText(text); }
    } else {
      copyText(text);
    }
  }

  function bindShare() {
    $('shareBtn').addEventListener('click', doShare);
    $('copyBtn').addEventListener('click', function () {
      var text = shareText();
      if (text) copyText(text);
    });
  }

  /* ───────────────────────── 모달 ───────────────────────── */
  function openModal(title, bodyHtml) {
    $('modalTitle').textContent = title;
    $('modalBody').innerHTML = bodyHtml;
    $('modal').hidden = false;
    document.body.classList.add('modal-open');
  }
  function closeModal() {
    $('modal').hidden = true;
    document.body.classList.remove('modal-open');
  }
  function bindModal() {
    $('modalClose').addEventListener('click', closeModal);
    $('modal').addEventListener('click', function (e) { if (e.target === $('modal')) closeModal(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !$('modal').hidden) closeModal(); });
    $('guideBtn').addEventListener('click', function () { var g = CFG.guide || {}; openModal(g.title || '사용 안내', g.body || ''); });
    $('guideBtn2').addEventListener('click', function () { var g = CFG.guide || {}; openModal(g.title || '사용 안내', g.body || ''); });
  }

  /* ───────────────────────── 수익화 ───────────────────────── */
  var adsLoaded = {};
  function loadScriptOnce(key, src, cb) {
    if (adsLoaded[key]) { if (cb) cb(); return; }
    adsLoaded[key] = true;
    var s = document.createElement('script');
    s.async = true; s.src = src;
    s.onload = function () { if (cb) cb(); };
    s.onerror = function () { adsLoaded[key] = false; };
    document.head.appendChild(s);
  }
  function isVisible(el) {
    return !!(el.offsetWidth || el.offsetHeight || el.getClientRects().length);
  }

  function mountMonetization() {
    mountAds();
    mountCoupang();
    mountAffiliate();
    mountCTA();
  }

  function mountAds() {
    var A = CFG.ads || {};
    var provider = A.provider || 'none';
    var slots = document.querySelectorAll('.ad-slot');

    if (provider === 'adsense' && A.client) {
      loadScriptOnce('adsense', 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=' + encodeURIComponent(A.client), function () {});
    }
    if (provider === 'adfit') {
      loadScriptOnce('adfit', 'https://t1.daumcdn.net/kas/static/ba.min.js', function () {});
    }
    Array.prototype.forEach.call(slots, function (slot) {
      var name = slot.getAttribute('data-slot');
      if (slot.dataset.adMounted === '1') return;
      // 쿠팡 파트너스가 차지할 자리는 나중에 coupang 이 덮어쓴다
      var C = CFG.coupangPartners || {};
      var cpSlots = Array.isArray(C.slots) ? C.slots : (C.slots ? [C.slots] : []);
      if (C.enabled && cpSlots.indexOf(name) >= 0) return;

      slot.dataset.adMounted = '1';
      var unit = (A.units && A.units[name]) || '';
      slot.innerHTML = '';
      if (provider === 'none' || !unit) {
        if (A.showPlaceholders) {
          slot.innerHTML = '<div class="ad-box"><span class="ad-label">AD · 광고 영역</span><span class="ad-note">config.js 에서 광고 ID를 넣으면 여기에 표시됩니다</span></div>';
        } else {
          slot.hidden = true;
        }
        return;
      }
      if (provider === 'adsense') {
        var ins = document.createElement('ins');
        ins.className = 'adsbygoogle'; ins.style.display = 'block';
        ins.setAttribute('data-ad-client', A.client); ins.setAttribute('data-ad-slot', unit);
        ins.setAttribute('data-ad-format', 'auto'); ins.setAttribute('data-full-width-responsive', 'true');
        slot.appendChild(ins);
        try { (window.adsbygoogle = window.adsbygoogle || []).push({}); } catch (e) {}
      } else if (provider === 'adfit') {
        var k = document.createElement('ins');
        k.className = 'kakao_ad_area'; k.style.display = 'none';
        k.setAttribute('data-ad-unit', unit); k.setAttribute('data-ad-width', '320'); k.setAttribute('data-ad-height', '100');
        slot.appendChild(k);
      }
    });
  }

  function mountCoupang() {
    var C = CFG.coupangPartners || {};
    if (!C.enabled || !C.id || !C.trackingCode) return;
    var names = Array.isArray(C.slots) ? C.slots : (C.slots ? [C.slots] : []);
    var slots = [];
    names.forEach(function (name) {
      var slot = document.querySelector('.ad-slot[data-slot="' + name + '"]');
      if (slot && slots.indexOf(slot) < 0) slots.push(slot);
    });
    if (!slots.length) return;

    function mount() {
      if (!window.PartnersCoupang || !window.PartnersCoupang.G) return;
      slots.forEach(function (slot) {
        if (slot.dataset.coupangMounted === '1') return;
        if (!isVisible(slot)) return; // 숨겨진 화면의 자리는 화면이 열리면 다시 시도
        slot.dataset.coupangMounted = '1';
        slot.innerHTML = '';
        slot.hidden = false;
        slot.classList.add('is-coupang');

        var frame = document.createElement('div');
        frame.className = 'cp-banner';
        slot.appendChild(frame);

        if (C.disclosure) {
          var note = document.createElement('p');
          note.className = 'cp-disclosure';
          note.textContent = C.disclosure;
          slot.appendChild(note);
        }
        try {
          new window.PartnersCoupang.G({
            id: C.id,
            template: C.template || 'carousel',
            trackingCode: C.trackingCode,
            width: String(C.width || '680'),
            height: String(C.height || '140'),
            tsource: C.tsource || '',
            container: frame
          });
        } catch (e) {
          slot.hidden = true;
          slot.classList.remove('is-coupang');
          slot.innerHTML = '';
          delete slot.dataset.coupangMounted;
          if (window.console && console.warn) console.warn('쿠팡 파트너스 배너를 표시하지 못했습니다.', e);
        }
      });
    }

    if (window.PartnersCoupang && window.PartnersCoupang.G) { mount(); return; }
    loadScriptOnce('coupang', C.scriptUrl || 'https://ads-partners.coupang.com/g.js', mount);
  }

  function mountAffiliate() {
    var F = CFG.affiliate || {};
    var slots = document.querySelectorAll('[data-affiliate]');
    Array.prototype.forEach.call(slots, function (slot) {
      if (!F.enabled || !F.url || !F.title) { slot.innerHTML = ''; slot.hidden = true; return; }
      slot.hidden = false;
      slot.innerHTML =
        '<a class="affiliate" href="' + esc(F.url) + '" target="_blank" rel="noopener nofollow sponsored">' +
          '<span class="affiliate-thumb" aria-hidden="true">' + esc(F.emoji || '✧') + '</span>' +
          '<span class="affiliate-body">' +
            '<span class="affiliate-badge">' + esc(F.badgeText || '추천') + '</span>' +
            '<span class="affiliate-title">' + esc(F.title) + '</span>' +
            '<span class="affiliate-desc">' + esc(F.description || '') + '</span>' +
          '</span>' +
          '<span class="affiliate-arrow" aria-hidden="true">›</span>' +
        '</a>';
    });
  }

  function mountCTA() {
    var D = CFG.deepReading || {};
    var card = $('ctaCard');
    if (!D.enabled || !D.title) { card.hidden = true; return; }
    card.hidden = false;
    $('ctaTitle').textContent = D.title;
    $('ctaDesc').textContent = (D.description || '').replace(/\n/g, ' ');
    $('ctaBtn').textContent = D.buttonText || '자세히 보기';
    var btn = $('ctaBtn');
    if (btn.dataset.bound === '1') return;
    btn.dataset.bound = '1';
    btn.addEventListener('click', function () {
      var links = Array.isArray(D.links) ? D.links.filter(function (l) { return l && l.url; }) : [];
      var html = '<p class="cta-intro">' + esc(D.modalIntro || '').replace(/\n/g, '<br>') + '</p>';
      if (links.length) {
        html += '<div class="cta-links">' + links.map(function (l) {
          return '<a class="cta-link" href="' + esc(l.url) + '" target="_blank" rel="noopener">' +
            '<strong>' + esc(l.label || '상담 신청') + '</strong>' + (l.note ? '<span>' + esc(l.note) + '</span>' : '') + '</a>';
        }).join('') + '</div>';
      } else {
        html += '<p class="cta-empty">' + esc(D.emptyMessage || '지금은 상담 채널을 준비 중입니다.') + '</p>';
      }
      openModal(D.title || '1:1 심층 사주 상담', html);
    });
  }

  /* ───────────────────────── 결과 전체 ───────────────────────── */
  function renderResult(r) {
    var who = r.input.name ? r.input.name + '님의 사주명식' : '나의 사주명식';
    $('resultTitle').textContent = who;
    $('resultBirth').textContent = birthText(r) + ' · ' + (r.input.gender === 'female' ? '여성' : '남성');
    renderChart(r);
    renderOhaeng(r);
    renderMaster(r);
    renderFortune(r);
    renderIljin(r);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
