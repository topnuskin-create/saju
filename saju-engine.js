/* ==========================================================================
   청월 사주 (Cheongwol Saju) — saju-engine.js
   --------------------------------------------------------------------------
   완전 클라이언트 사이드 사주팔자(만세력) 계산 엔진입니다.
   · 음양력 변환 : 한국천문연구원(KASI) 기준 음력 데이터 (saju-tables.js, 1939~2031)
   · 절기(입춘·경칩 등 12절) : VSOP87 태양 황경 계산 + 뉴턴 반복 풀이
   · 일주 기준일 : 1900-01-01 = 갑술(甲戌)일, 율리우스일(Julian Day Number) 차이 계산
   · 시간 : 한국 표준시(KST, UTC+9) 기준
   브라우저 밖(서버)으로 아무 것도 보내지 않습니다.
   ========================================================================== */
var SajuEngine = (function () {
  'use strict';

  /* ───────────────────────── 기본 상수 ───────────────────────── */
  var GAN = ['갑', '을', '병', '정', '무', '기', '경', '신', '임', '계'];
  var GAN_HANJA = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
  var JI = ['자', '축', '인', '묘', '진', '사', '오', '미', '신', '유', '술', '해'];
  var JI_HANJA = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];

  // 오행: 0 목(木) · 1 화(火) · 2 토(土) · 3 금(金) · 4 수(水)
  var OHAENG = ['목', '화', '토', '금', '수'];
  var OHAENG_HANJA = ['木', '火', '土', '金', '水'];
  var GAN_OHAENG = [0, 0, 1, 1, 2, 2, 3, 3, 4, 4];          // 갑을목 · 병정화 · 무기토 · 경신금 · 임계수
  var JI_OHAENG = [4, 2, 0, 0, 2, 1, 1, 2, 3, 3, 2, 4];    // 자수 축토 인목 묘목 진토 사화 오화 미토 신금 유금 술토 해수
  var GAN_YANG = [true, false, true, false, true, false, true, false, true, false];
  var JI_YANG = [true, false, true, false, true, false, true, false, true, false, true, false];

  // 지지 본기(정기) 천간 — 지지의 십성을 볼 때 사용
  var JI_MAIN_QI = [9, 5, 0, 1, 4, 2, 3, 5, 6, 7, 4, 8]; // 자계 축기 인갑 묘을 진무 사병 오정 미기 신경 유신 술무 해임

  // 십성
  var TEN_GODS = ['비견', '겁재', '식신', '상관', '편재', '정재', '편관', '정관', '편인', '정인'];
  var TEN_GODS_HANJA = ['比肩', '劫財', '食神', '傷官', '偏財', '正財', '偏官', '正官', '偏印', '正印'];

  // 십이운성
  var LIFE_STAGES = ['장생', '목욕', '관대', '임관', '제왕', '쇠', '병', '사', '묘', '절', '태', '양'];
  var LIFE_START = [11, 6, 2, 9, 2, 9, 5, 0, 8, 3]; // 갑=해 을=오 병=인 정=유 무=인 기=유 경=사 신=자 임=신 계=묘

  // 12절 (월주가 바뀌는 절기) — 인월부터 시작
  // deg: 태양 황경, approx: 절입 대략 양력 월·일 (뉴턴 반복 초기값), month: 0=인월 … 11=축월
  var JEOLGI = [
    { name: '입춘', deg: 315, am: 2, ad: 4, month: 0 },
    { name: '경칩', deg: 345, am: 3, ad: 6, month: 1 },
    { name: '청명', deg: 15, am: 4, ad: 5, month: 2 },
    { name: '입하', deg: 45, am: 5, ad: 6, month: 3 },
    { name: '망종', deg: 75, am: 6, ad: 6, month: 4 },
    { name: '소서', deg: 105, am: 7, ad: 7, month: 5 },
    { name: '입추', deg: 135, am: 8, ad: 8, month: 6 },
    { name: '백로', deg: 165, am: 9, ad: 8, month: 7 },
    { name: '한로', deg: 195, am: 10, ad: 8, month: 8 },
    { name: '입동', deg: 225, am: 11, ad: 7, month: 9 },
    { name: '대설', deg: 255, am: 12, ad: 7, month: 10 },
    { name: '소한', deg: 285, am: 1, ad: 6, month: 11 }
  ];

  // 12시진 대표 시각 (시주 계산용) — 자시는 23시(야자시설)
  var HOURS = [
    { idx: 0, label: '자시', range: '23:00~00:59', hour: 23 },
    { idx: 1, label: '축시', range: '01:00~02:59', hour: 2 },
    { idx: 2, label: '인시', range: '03:00~04:59', hour: 4 },
    { idx: 3, label: '묘시', range: '05:00~06:59', hour: 6 },
    { idx: 4, label: '진시', range: '07:00~08:59', hour: 8 },
    { idx: 5, label: '사시', range: '09:00~10:59', hour: 10 },
    { idx: 6, label: '오시', range: '11:00~12:59', hour: 12 },
    { idx: 7, label: '미시', range: '13:00~14:59', hour: 14 },
    { idx: 8, label: '신시', range: '15:00~16:59', hour: 16 },
    { idx: 9, label: '유시', range: '17:00~18:59', hour: 18 },
    { idx: 10, label: '술시', range: '19:00~20:59', hour: 20 },
    { idx: 11, label: '해시', range: '21:00~22:59', hour: 22 }
  ];

  /* ───────────────────────── 날짜·율리우스일 ───────────────────────── */
  function jdnFromYMD(y, m, d) {
    var a = Math.floor((14 - m) / 12);
    var yy = y + 4800 - a;
    var mm = m + 12 * a - 3;
    return d + Math.floor((153 * mm + 2) / 5) + 365 * yy + Math.floor(yy / 4) - Math.floor(yy / 100) + Math.floor(yy / 400) - 32045;
  }

  function ymdFromJdn(jdn) {
    var a = jdn + 32044;
    var b = Math.floor((4 * a + 3) / 146097);
    var c = a - Math.floor(146097 * b / 4);
    var d = Math.floor((4 * c + 3) / 1461);
    var e = c - Math.floor(1461 * d / 4);
    var m = Math.floor((5 * e + 2) / 153);
    var day = e - Math.floor((153 * m + 2) / 5) + 1;
    var month = m + 3 - 12 * Math.floor(m / 10);
    var year = 100 * b + d - 4800 + Math.floor(m / 10);
    return { y: year, m: month, d: day };
  }

  function isLeapYear(y) {
    return (y % 4 === 0 && y % 100 !== 0) || (y % 400 === 0);
  }

  function daysInMonth(y, m) {
    var t = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
    if (m === 2 && isLeapYear(y)) return 29;
    return t[m - 1];
  }

  // KST(UTC+9) 기준 날짜·시각 → 율리우스일(UT). 분 단위까지 반영
  function jdFromKST(y, m, d, hh, mi) {
    var jdn = jdnFromYMD(y, m, d);
    // 해당 날짜 00:00 KST = 전날 15:00 UT → JD = jdn - 0.5 + (hh - 9 + mi/60)/24
    return jdn - 0.5 + (hh - 9 + (mi || 0) / 60) / 24;
  }

  /* ───────────────────────── 음력 → 양력 ───────────────────────── */
  // SAJU_LUNAR 각 행: [음력연도, 음력 1/1의 JDN, 윤달(0=없음), 큰달 비트마스크(1~12월), 윤달큰달(0/1), [월별 일수...]]
  function lunarTableRow(y) {
    var t = window.SAJU_LUNAR;
    if (!t) return null;
    for (var i = 0; i < t.length; i++) if (t[i][0] === y) return t[i];
    return null;
  }

  function lunarLeapMonth(y) {
    var row = lunarTableRow(y);
    return row ? row[2] : 0;
  }

  function lunarMonthDays(y, m, isLeap) {
    var row = lunarTableRow(y);
    if (!row) return 0;
    var seq = row[5];
    var idx = 0;
    for (var mm = 1; mm <= 12; mm++) {
      if (mm === m && !isLeap) return seq[idx];
      idx++;
      if (row[2] === mm) {
        if (mm === m && isLeap) return seq[idx];
        idx++;
      }
    }
    return 0;
  }

  function lunarToSolar(ly, lm, ld, isLeap) {
    if (ly < 1939 || ly > 2031) return null;
    var row = lunarTableRow(ly);
    if (!row) return null;
    if (isLeap && row[2] !== lm) return null;
    var off = 0, idx = 0;
    for (var mm = 1; mm <= 12; mm++) {
      var len = row[5][idx];
      if (mm === lm && !isLeap) {
        if (ld < 1 || ld > len) return null;
        return ymdFromJdn(row[1] + off + ld - 1);
      }
      off += len; idx++;
      if (row[2] === mm) {
        var llen = row[5][idx];
        if (mm === lm && isLeap) {
          if (ld < 1 || ld > llen) return null;
          return ymdFromJdn(row[1] + off + ld - 1);
        }
        off += llen; idx++;
      }
    }
    return null;
  }

  function solarToLunar(y, m, d) {
    var jd = jdnFromYMD(y, m, d);
    var t = window.SAJU_LUNAR;
    var row = null;
    for (var i = 0; i < t.length; i++) { if (t[i][1] <= jd) row = t[i]; else break; }
    if (!row) return null;
    var off = jd - row[1];
    var idx = 0;
    for (var mm = 1; mm <= 12; mm++) {
      var len = row[5][idx]; idx++;
      if (off < len) return { year: row[0], month: mm, day: off + 1, leap: false };
      off -= len;
      if (row[2] === mm) {
        var llen = row[5][idx]; idx++;
        if (off < llen) return { year: row[0], month: mm, day: off + 1, leap: true };
        off -= llen;
      }
    }
    return null;
  }

  /* ───────────────────────── 태양 황경·절기 ───────────────────────── */
  // ΔT = TT − UT (초) — NASA/Espenak & Meeus 다항식 (1900~2150)
  function deltaT(year) {
    var t;
    if (year >= 1900 && year < 1920) { t = year - 1900; return -2.79 + 1.494119 * t - 0.0598939 * t * t + 0.0061966 * t * t * t - 0.000197 * t * t * t * t; }
    if (year >= 1920 && year < 1941) { t = year - 1920; return 21.20 + 0.84493 * t - 0.076100 * t * t + 0.0020936 * t * t * t; }
    if (year >= 1941 && year < 1961) { t = year - 1950; return 29.07 + 0.407 * t - t * t / 233 + t * t * t / 2547; }
    if (year >= 1961 && year < 1986) { t = year - 1975; return 45.45 + 1.067 * t - t * t / 260 - t * t * t / 718; }
    if (year >= 1986 && year < 2005) { t = year - 2000; return 63.86 + 0.3345 * t - 0.060374 * t * t + 0.0017275 * t * t * t + 0.000651814 * t * t * t * t + 0.00002373599 * t * t * t * t * t; }
    if (year >= 2005 && year < 2050) { t = year - 2000; return 62.92 + 0.32217 * t + 0.005589 * t * t; }
    if (year >= 2050 && year < 2150) { return -20 + 32 * Math.pow((year - 1820) / 100, 2) - 0.5628 * (2150 - year); }
    t = (year - 1820) / 100; return -20 + 32 * t * t;
  }

  function evalVsop(series, t) {
    var total = 0;
    for (var i = series.length - 1; i >= 0; i--) {
      var s = 0, row = series[i];
      for (var k = 0; k < row.length; k++) s += row[k][0] * Math.cos(row[k][1] + row[k][2] * t);
      total = total * t + s;
    }
    return total / 1e8;
  }

  // 황도 좌표계 황경(도). nutation(장동) 근사식 — Meeus 간이식
  function nutationLon(T) {
    var D2R = Math.PI / 180;
    var Om = 125.04452 + T * (-1934.136261 + T * (0.0020708 + T / 450000));
    var Ls = 280.4665 + 36000.7698 * T;
    var Lm = 218.3165 + 481267.8813 * T;
    return -17.20 * Math.sin(Om * D2R) - 1.32 * Math.sin(2 * Ls * D2R) - 0.23 * Math.sin(2 * Lm * D2R) + 0.21 * Math.sin(2 * Om * D2R);
  }

  // 태양의 겉보기 황경(도, 0~360)
  function sunApparentLongitude(jde) {
    var t = (jde - 2451545.0) / 365250.0;
    var T = t * 10;
    var Ls = evalVsop(window.SAJU_VSOP_L, t);
    var Rs = evalVsop(window.SAJU_VSOP_R, t);
    var lon = Ls * 180 / Math.PI + 180;
    lon += -0.09033 / 3600;                  // FK5 보정
    lon += nutationLon(T) / 3600;             // 장동
    lon += -20.4898 / Rs / 3600;              // 광행차
    lon = lon % 360; if (lon < 0) lon += 360;
    return lon;
  }

  var termCache = {};
  // 특정 양력 연도의 k번째 절(입춘~소한) 절입 시각을 UT 율리우스일로 반환
  function jeolgiJd(year, k) {
    var key = year + '-' + k;
    if (termCache[key] != null) return termCache[key];
    var term = JEOLGI[k];
    var jd = jdFromKST(year, term.am, term.ad, 12, 0); // 초기 추정 (정오 KST)
    for (var i = 0; i < 12; i++) {
      var jde = jd + deltaT(year + (term.am - 0.5) / 12) / 86400;
      var lam = sunApparentLongitude(jde);
      var diff = ((term.deg - lam + 540) % 360) - 180;
      jd += diff / 0.98564733; // 태양 황경 평균 변화량(도/일)
      if (Math.abs(diff) < 1e-7) break;
    }
    termCache[key] = jd;
    return jd;
  }

  // UT 율리우스일 → KST 요소
  function jdToKST(jd) {
    var z = jd + 9 / 24 + 0.5; // KST 기준
    var Z = Math.floor(z), F = z - Z;
    var ymd = ymdFromJdn(Z);
    var secs = Math.round(F * 86400);
    var hh = Math.floor(secs / 3600); secs -= hh * 3600;
    var mi = Math.floor(secs / 60); var ss = secs - mi * 60;
    if (hh === 24) { hh = 0; }
    return { y: ymd.y, m: ymd.m, d: ymd.d, hh: hh, mi: mi, ss: ss };
  }

  // 해당 날짜가 속한 절(월주 경계) 정보 반환
  function monthBoundary(jdUT) {
    var ks = jdToKST(jdUT);
    var y = ks.y;
    var best = null;
    for (var yy = y - 1; yy <= y + 1; yy++) {
      for (var k = 0; k < JEOLGI.length; k++) {
        var j = jeolgiJd(yy, k);
        if (j <= jdUT + 1e-9) {
          if (!best || j > best.jd) best = { jd: j, year: yy, k: k, month: JEOLGI[k].month, name: JEOLGI[k].name };
        }
      }
    }
    var next = null;
    for (var yy2 = y - 1; yy2 <= y + 1; yy2++) {
      for (var k2 = 0; k2 < JEOLGI.length; k2++) {
        var j2 = jeolgiJd(yy2, k2);
        if (j2 > jdUT + 1e-9 && (!next || j2 < next.jd)) next = { jd: j2, name: JEOLGI[k2].name, year: yy2 };
      }
    }
    return { current: best, next: next };
  }

  /* ───────────────────────── 사주 계산 ───────────────────────── */
  function makePillar(gan, ji) {
    return {
      gan: gan, ji: ji,
      ganKr: GAN[gan], jiKr: JI[ji],
      ganHanja: GAN_HANJA[gan], jiHanja: JI_HANJA[ji],
      ganOhaeng: GAN_OHAENG[gan], jiOhaeng: JI_OHAENG[ji],
      ganYang: GAN_YANG[gan], jiYang: JI_YANG[ji]
    };
  }

  // 십성: 일간(dayGan) 기준으로 대상 천간(targetGan)의 관계
  function tenGod(dayGan, targetGan) {
    var d = GAN_OHAENG[dayGan], t = GAN_OHAENG[targetGan];
    var rel = (t - d + 5) % 5;
    var same = (GAN_YANG[dayGan] === GAN_YANG[targetGan]);
    var idx;
    if (rel === 0) idx = same ? 0 : 1;       // 비견 · 겁재
    else if (rel === 1) idx = same ? 2 : 3;  // 식신 · 상관
    else if (rel === 2) idx = same ? 4 : 5;  // 편재 · 정재
    else if (rel === 3) idx = same ? 6 : 7;  // 편관 · 정관
    else idx = same ? 8 : 9;                 // 편인 · 정인
    return { idx: idx, name: TEN_GODS[idx], hanja: TEN_GODS_HANJA[idx] };
  }

  // 십이운성: 일간 기준 지지의 운성
  function lifeStage(dayGan, ji) {
    var start = LIFE_START[dayGan];
    var step = GAN_YANG[dayGan] ? (ji - start + 12) % 12 : (start - ji + 12) % 12;
    return LIFE_STAGES[step];
  }

  /**
   * 사주 계산
   * @param {Object} o
   *   o.year, o.month, o.day  : 입력한 달력 기준 연·월·일
   *   o.calendar              : 'solar' | 'lunar'
   *   o.leap                  : 음력 윤달 여부
   *   o.hourIndex             : 0~11 (자~해) 또는 -1 (시간 모름)
   */
  function calculate(o) {
    var sy, sm, sd;
    var lunarInfo = null;

    if (o.calendar === 'lunar') {
      var conv = lunarToSolar(o.year, o.month, o.day, !!o.leap);
      if (!conv) return { error: '음력 날짜를 변환할 수 없습니다. 날짜를 확인해 주세요. (지원 범위 1940~2030년)' };
      sy = conv.y; sm = conv.m; sd = conv.d;
      lunarInfo = { year: o.year, month: o.month, day: o.day, leap: !!o.leap };
    } else {
      sy = o.year; sm = o.month; sd = o.day;
      if (o.day > daysInMonth(sy, sm)) return { error: '존재하지 않는 날짜입니다.' };
    }

    var hourKnown = o.hourIndex >= 0 && o.hourIndex <= 11;
    var birthHour = hourKnown ? HOURS[o.hourIndex].hour : 12; // 시간 모름이면 정오로 절기만 판정
    var baseJdn = jdnFromYMD(sy, sm, sd);
    var birthJd = jdFromKST(sy, sm, sd, birthHour, hourKnown ? 30 : 0);
    if (!hourKnown) birthJd = jdFromKST(sy, sm, sd, 12, 0);

    // ── 년주: 입춘 절입 시각이 해의 경계 ──
    var y = sy;
    var ipchun = jeolgiJd(y, 0);
    var sajuYear = (birthJd >= ipchun) ? y : y - 1;
    var yearGan = ((sajuYear - 4) % 10 + 10) % 10;
    var yearJi = ((sajuYear - 4) % 12 + 12) % 12;

    // ── 월주: 12절 절입 시각 기준, 월간은 연간에서 도출(五虎遁) ──
    var mb = monthBoundary(birthJd);
    var monthIdx = mb.current.month; // 0=인 … 11=축
    var monthGan = ((yearGan % 5) * 2 + 2 + monthIdx) % 10;
    var monthJi = (2 + monthIdx) % 12; // 인(2)부터

    // ── 일주: 1900-01-01(JD 2415021) 갑술일 기준, 자시(23시~)는 다음 날 일주(야자시설) ──
    var dayJdn = baseJdn + (hourKnown && o.hourIndex === 0 ? 1 : 0);
    var dayIdx = ((dayJdn - 2415021) + 10 + 6000) % 60; // 1900-01-01 = 甲戌 (인덱스 10)
    var dayGan = dayIdx % 10;
    var dayJi = dayIdx % 12;

    // ── 시주: 일간에서 도출(五鼠遁) ──
    var hourPillar = null;
    if (hourKnown) {
      var hb = o.hourIndex; // 지지 인덱스(자=0)
      var hGan = ((dayGan % 5) * 2 + hb) % 10;
      hourPillar = makePillar(hGan, hb);
    }

    var pillars = {
      hour: hourPillar,
      day: makePillar(dayGan, dayJi),
      month: makePillar(monthGan, monthJi),
      year: makePillar(yearGan, yearJi)
    };

    // 십성 · 십이운성
    var roles = {};
    ['year', 'month', 'day', 'hour'].forEach(function (key) {
      var p = pillars[key];
      if (!p) { roles[key] = null; return; }
      roles[key] = {
        ganGod: key === 'day' ? { idx: 0, name: '일간', hanja: '日干' } : tenGod(dayGan, p.gan),
        jiGod: tenGod(dayGan, JI_MAIN_QI[p.ji]),
        life: lifeStage(dayGan, p.ji)
      };
    });

    // 오행 분포
    var counts = [0, 0, 0, 0, 0];
    ['year', 'month', 'day', 'hour'].forEach(function (key) {
      var p = pillars[key];
      if (!p) return;
      counts[p.ganOhaeng]++; counts[p.jiOhaeng]++;
    });
    var total = counts[0] + counts[1] + counts[2] + counts[3] + counts[4];
    var percents = counts.map(function (c) { return total ? Math.round(c / total * 1000) / 10 : 0; });

    return {
      ok: true,
      input: { name: o.name || '', gender: o.gender || '', calendar: o.calendar, leap: !!o.leap, hourIndex: o.hourIndex },
      solar: { y: sy, m: sm, d: sd },
      lunar: lunarInfo || solarToLunar(sy, sm, sd),
      hourKnown: hourKnown,
      hourLabel: hourKnown ? (HOURS[o.hourIndex].label + ' (' + HOURS[o.hourIndex].range + ')') : '시간 모름',
      sajuYear: sajuYear,
      pillars: pillars,
      roles: roles,
      dayGan: dayGan, dayJi: dayJi,
      dayIdx: dayIdx,
      dayIlju: GAN[dayGan] + JI[dayJi],
      ohaeng: { counts: counts, percents: percents, total: total },
      monthBoundary: { name: mb.current.name, kst: jdToKST(mb.current.jd), nextName: mb.next ? mb.next.name : '', nextKst: mb.next ? jdToKST(mb.next.jd) : null },
      ipchunKst: jdToKST(ipchun)
    };
  }

  /* ───────────────────────── 오늘의 일진 ───────────────────────── */
  function todayKST() {
    var now = new Date();
    var k = new Date(now.getTime() + (now.getTimezoneOffset() + 540) * 60000);
    return { y: k.getFullYear(), m: k.getMonth() + 1, d: k.getDate() };
  }

  function getTodayIljin(today) {
    var t = today || todayKST();
    var jdn = jdnFromYMD(t.y, t.m, t.d);
    var idx = ((jdn - 2415021) + 10 + 6000) % 60;
    return {
      date: t, idx: idx,
      gan: idx % 10, ji: idx % 12,
      ganKr: GAN[idx % 10], jiKr: JI[idx % 12],
      ganHanja: GAN_HANJA[idx % 10], jiHanja: JI_HANJA[idx % 12],
      iljin: GAN[idx % 10] + JI[idx % 12],
      ohaeng: GAN_OHAENG[idx % 10]
    };
  }

  /* ───────────────────────── 궁합(간단) ───────────────────────── */
  var YUKHAP = [[0, 1], [2, 11], [3, 10], [4, 9], [5, 8], [6, 7]];
  var CHUNG = [[0, 6], [1, 7], [2, 8], [3, 9], [4, 10], [5, 11]];
  var SAMHAP = [[8, 0, 4], [11, 3, 7], [2, 6, 10], [5, 9, 1]];
  var CHEONGAN_HAP = [[0, 5], [1, 6], [2, 7], [3, 8], [4, 9]];

  function includesPair(arr, a, b) {
    for (var i = 0; i < arr.length; i++) {
      if ((arr[i][0] === a && arr[i][1] === b) || (arr[i][0] === b && arr[i][1] === a)) return true;
    }
    return false;
  }

  // 일간 오행 관계: 상생/비화/상극
  function ohaengRelation(a, b) {
    var d = (b - a + 5) % 5;
    if (d === 0) return 'same';
    if (d === 1 || d === 4) return 'saeng';
    return 'geuk';
  }

  function compatibility(a, b) {
    // a, b: calculate() 결과
    var lines = [];
    var score = 50;
    var rel = ohaengRelation(GAN_OHAENG[a.dayGan], GAN_OHAENG[b.dayGan]);
    if (rel === 'saeng') { score += 12; lines.push({ type: 'good', text: '두 사람의 일간 오행이 서로를 살려 주는 상생 관계입니다. 함께 있으면 기운이 자연스럽게 순환합니다.' }); }
    else if (rel === 'same') { score += 6; lines.push({ type: 'neutral', text: '일간 오행이 같은 비화 관계입니다. 닮은 성향만큼 편안하지만, 고집이 겹치지 않도록 배려가 필요합니다.' }); }
    else { score -= 8; lines.push({ type: 'caution', text: '일간 오행이 서로 조이는 상극 관계입니다. 다름을 자극으로 삼으면 성장하지만, 말투와 고집에서 부딪히기 쉽습니다.' }); }

    if (includesPair(CHEONGAN_HAP, a.dayGan, b.dayGan)) { score += 10; lines.push({ type: 'good', text: '일간끼리 천간합(天干合)을 이뤄 인연의 끈이 단단합니다. 서로에게 자연스럽게 끌리는 사이입니다.' }); }

    if (includesPair(YUKHAP, a.dayJi, b.dayJi)) { score += 12; lines.push({ type: 'good', text: '일주 지지가 육합(六合)을 이뤄 가정적이고 포근한 인연입니다. 함께 있을 때 마음이 놓입니다.' }); }
    else if (includesPair(CHUNG, a.dayJi, b.dayJi)) { score -= 10; lines.push({ type: 'caution', text: '일주 지지가 서로 충(沖)합니다. 생활 리듬과 가치관 차이가 크니 대화로 맞춰 가는 노력이 중요합니다.' }); }

    var sam = false;
    for (var i = 0; i < SAMHAP.length; i++) {
      if (SAMHAP[i].indexOf(a.dayJi) >= 0 && SAMHAP[i].indexOf(b.dayJi) >= 0 && a.dayJi !== b.dayJi) sam = true;
    }
    if (sam) { score += 7; lines.push({ type: 'good', text: '일주 지지가 삼합(三合)의 기운을 공유해 목표를 함께 이뤄 가기 좋습니다.' }); }

    // 상대 오행 보완
    var ac = a.ohaeng.counts, bc = b.ohaeng.counts;
    var fill = 0;
    for (var k = 0; k < 5; k++) {
      if ((ac[k] <= 1 && bc[k] >= 2) || (bc[k] <= 1 && ac[k] >= 2)) fill++;
    }
    if (fill >= 2) { score += 5; lines.push({ type: 'good', text: '서로 부족한 오행을 채워 주는 조합입니다. 한쪽이 지칠 때 다른 쪽이 기운을 보태 줍니다.' }); }

    score = Math.max(20, Math.min(98, score));
    return { score: score, lines: lines, grade: score >= 80 ? '천생연분' : score >= 65 ? '잘 어울리는 인연' : score >= 50 ? '노력하면 좋은 인연' : '서로 다른 점을 이해할 인연' };
  }

  return {
    GAN: GAN, GAN_HANJA: GAN_HANJA, JI: JI, JI_HANJA: JI_HANJA,
    OHAENG: OHAENG, OHAENG_HANJA: OHAENG_HANJA,
    GAN_OHAENG: GAN_OHAENG, JI_OHAENG: JI_OHAENG, GAN_YANG: GAN_YANG, JI_YANG: JI_YANG,
    TEN_GODS: TEN_GODS, TEN_GODS_HANJA: TEN_GODS_HANJA, LIFE_STAGES: LIFE_STAGES,
    HOURS: HOURS, JEOLGI: JEOLGI,
    jdnFromYMD: jdnFromYMD, ymdFromJdn: ymdFromJdn, jdFromKST: jdFromKST, jdToKST: jdToKST,
    lunarToSolar: lunarToSolar, solarToLunar: solarToLunar, lunarLeapMonth: lunarLeapMonth, lunarMonthDays: lunarMonthDays,
    deltaT: deltaT, sunApparentLongitude: sunApparentLongitude, jeolgiJd: jeolgiJd, monthBoundary: monthBoundary,
    calculate: calculate, tenGod: tenGod, lifeStage: lifeStage,
    todayKST: todayKST, getTodayIljin: getTodayIljin, compatibility: compatibility, ohaengRelation: ohaengRelation
  };
})();
