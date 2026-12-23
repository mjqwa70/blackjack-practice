// =====================================================================
// app.js — 화면 동작. game.js의 규칙 함수를 불러서 테이블을 진행합니다.
// 2단계: 여러 손(스플릿), 더블다운, 인슈어런스/이븐머니
// 3단계: 전략 코치(힌트 / 틀렸을 때 알려주기 / 끄기)와 기본 전략표 화면
// 4단계: 기록과 통계 (판 수, 승/패/푸시/블랙잭, 손익, 전략 정확도, 자주 틀리는 상황)
// 5단계: 설정 화면 (규칙, 속도, 합계 표시, 코치 모드), 서렌더
// =====================================================================
(() => {
  const STORAGE_KEY = 'blackjack-practice';
  const STATS_KEY = 'blackjack-practice-stats';
  const RULES_KEY = 'blackjack-practice-rules';

  // 테이블 규칙: 기본값 위에 저장된 설정을 덮어씀 (같은 객체를 계속 써서 어디서든 최신 값이 보이게)
  const rules = { ...BJ.DEFAULT_RULES, ...loadRules() };
  function loadRules() {
    try {
      const saved = JSON.parse(localStorage.getItem(RULES_KEY)) || {};
      const merged = { ...BJ.DEFAULT_RULES, ...saved };
      return BJ.rulesProblem(merged) ? {} : saved;   // 저장값이 이상하면 기본값으로
    } catch { return {}; }
  }
  function saveRules() { localStorage.setItem(RULES_KEY, JSON.stringify(rules)); }

  // 연습 설정: 코치 모드, 진행 속도, 플레이 중 합계 표시
  const SPEEDS = { slow: 800, normal: 500, fast: 250 };
  const prefs = { coachMode: 'mistakes', speed: 'normal', showTotals: false, tourSeen: false, drillIntroSeen: false, lang: I18N.detect(),
    bots: 0, seat: 'last', botStyle: 'mostly' };   // 가상 플레이어: 몇 명, 내 자리, 봇의 플레이 방식
  const BOT_MISTAKE = { perfect: 0, mostly: 0.15, loose: 0.35 };   // 봇이 기본 전략에서 벗어날 확률
  const SEATS = ['first', 'middle', 'last'];
  const dealDelay = () => SPEEDS[prefs.speed] || SPEEDS.normal;

  // ---------- 저장/불러오기 (브라우저에 저장) ----------
  function loadState() {
    try { return JSON.parse(localStorage.getItem(STORAGE_KEY)) || {}; }
    catch { return {}; }
  }
  function saveState() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ bankroll, lastBet, prefs }));
  }
  function loadStats() {
    try { return Stats.normalize(JSON.parse(localStorage.getItem(STATS_KEY))); }
    catch { return Stats.empty(); }
  }
  function saveStats() { localStorage.setItem(STATS_KEY, JSON.stringify(stats)); }

  // ---------- 게임 상태 ----------
  const saved = loadState();
  let bankroll = typeof saved.bankroll === 'number' ? saved.bankroll : rules.startingBankroll;
  let lastBet = saved.lastBet || 0;

  // 코치 모드: hint(선택하기 전에 정답을 보여줌) | mistakes(틀렸을 때만 알려줌, 기본값) | off(실전처럼)
  const COACH_MODES = ['mistakes', 'hint', 'off'];
  if (saved.prefs) {
    if (COACH_MODES.includes(saved.prefs.coachMode)) prefs.coachMode = saved.prefs.coachMode;
    if (SPEEDS[saved.prefs.speed]) prefs.speed = saved.prefs.speed;
    if (typeof saved.prefs.showTotals === 'boolean') prefs.showTotals = saved.prefs.showTotals;
    if (saved.prefs.tourSeen === true) prefs.tourSeen = true;
    if (saved.prefs.drillIntroSeen === true) prefs.drillIntroSeen = true;
    if (I18N.LANGS.includes(saved.prefs.lang)) prefs.lang = saved.prefs.lang;
    if ([0, 1, 2, 3, 4].includes(saved.prefs.bots)) prefs.bots = saved.prefs.bots;
    if (SEATS.includes(saved.prefs.seat)) prefs.seat = saved.prefs.seat;
    if (BOT_MISTAKE[saved.prefs.botStyle] !== undefined) prefs.botStyle = saved.prefs.botStyle;
  } else if (COACH_MODES.includes(saved.coachMode)) {
    prefs.coachMode = saved.coachMode;   // 예전 저장 형식
  }

  // ---------- 언어 ----------
  const t = I18N.t, tf = I18N.tf;
  const coachLabel = (mode) => t({ mistakes: 'coach.on', hint: 'coach.hint', off: 'coach.off' }[mode]);
  const actionName = (a) => t('action.' + a, undefined, a);
  const upName = (u) => (u === 'Ace' ? t('card.ace') : u);
  // 'Hard 16 vs 10' 같은 영어 상황 문구(기록에 저장되는 형태)를 지금 언어로
  function situationText(sit) {
    let m;
    if ((m = /^Hard (\d+) vs (\S+)$/.exec(sit))) return t('sit.hard', { total: m[1], up: upName(m[2]) });
    if ((m = /^Soft (\d+) vs (\S+)$/.exec(sit))) return t('sit.soft', { total: m[1], up: upName(m[2]) });
    if ((m = /^(\S+),\1 vs (\S+)$/.exec(sit))) return t('sit.pair', { rank: m[1], up: upName(m[2]) });
    if (sit === 'Insurance offer') return t('sit.insurance');
    if (sit === 'Even money offer') return t('sit.evenMoney');
    return sit;
  }
  // 같은 상황을 처음 배우는 사람 말로 ("You have 16 (no ace), dealer shows 10"). 연습 고르기와 노란 띠, 권유 문구에 씀
  function situationPlain(sit) {
    let m;
    if ((m = /^Hard (\d+) vs (\S+)$/.exec(sit))) return t('sitp.hard', { total: m[1], up: upName(m[2]) });
    if ((m = /^Soft (\d+) vs (\S+)$/.exec(sit))) return t('sitp.soft', { total: m[1], up: upName(m[2]) });
    if ((m = /^(\S+),\1 vs (\S+)$/.exec(sit))) return t('sitp.pair', { pair: m[1] === 'A' ? t('sitp.pairAces') : t('sitp.pairOf', { rank: m[1] }), up: upName(m[2]) });
    if (sit === 'Insurance offer') return t('sitp.insurance');
    if (sit === 'Even money offer') return t('sitp.evenMoney');
    return sit;
  }
  // 패 설명 ("17", "Soft 17 (A+6)", "25 Bust", "Blackjack!")을 지금 언어로
  function handText(cards, fromSplit = false) {
    if (cards.length === 0) return '';
    const { total, soft } = BJ.handValue(cards);
    if (total > 21) return t('hand.bust', { total });
    if (BJ.isBlackjack(cards, fromSplit)) return t('hand.blackjack');
    if (!soft) return String(total);
    if (cards.length === 2) {
      const other = cards.find((c) => c.rank !== 'A');
      return t('hand.softPair', { total, other: other ? other.rank : 'A' });
    }
    return t('hand.soft', { total });
  }
  // 코치 설명: 영어면 strategy.js 원문, 아니면 i18n.js의 번역
  function reasonText(rec) {
    const vars = { ...rec.reasonVars, up: upName(rec.reasonVars.up), action: actionName(rec.action) };
    const main = tf('reason.' + rec.reasonKey, vars, STRATEGY.REASONS[rec.reasonKey]);
    const notes = rec.reasonNotes.map((n) => tf('reason.' + n, vars, STRATEGY.REASONS[n]));
    return [main, ...notes].join(' ');
  }
  const insuranceText = (playerBJ) => tf(playerBJ ? 'ins.evenMoney' : 'ins.insurance', { decks: rules.decks }, STRATEGY.insuranceAdvice(playerBJ, rules));
  // 전략표 제목용 규칙 한 줄
  function rulesText() {
    const parts = [
      rules.decks === 1 ? t('rules.deck') : t('rules.decks', { n: rules.decks }),
      t(rules.dealerHitsSoft17 ? 'rules.h17' : 'rules.s17'),
      t(rules.doubleAfterSplit ? 'rules.das' : 'rules.noDas'),
    ];
    if (rules.surrender) parts.push(t('rules.surrender'));
    return parts.join(' · ');
  }
  // 고정 글자를 지금 언어로 바꾸고 <html lang>과 제목도 맞춤
  function applyLanguage() {
    I18N.setLang(prefs.lang);
    I18N.applyStatic();
    document.title = t('app.title');
  }
  I18N.setLang(prefs.lang);
  let shoeNeedsReset = false;  // 덱 수를 바꾸면 다음 판에 새 슈
  let roundDecisions = [];     // 이번 판의 선택 기록 {situation, recommended, chosen, correct}
  let drill = null;            // 약점 연습 중이면 { situations, hands, decisions, correct, current }
  let stats = loadStats();     // 누적 기록 (stats.js)

  let shoe = BJ.createShoe(rules);
  let bet = 0;                 // 베팅 단계에서 쌓는 금액
  let hands = [];              // 플레이어 손들 (스플릿하면 늘어남)
  let seats = [];              // 테이블 자리 순서. { me: true, n } 또는 { bot: true, n, hands, bet, active }
  let active = 0;              // 지금 진행 중인 손의 번호
  let dealerCards = [];
  let holeHidden = true;       // 딜러 두 번째 카드가 엎어져 있는지
  let insuranceBet = 0;        // 건 인슈어런스 금액
  let evenMoney = false;       // 이븐머니를 받았는지
  let phase = 'betting';       // betting | busy | insurance | player | result

  // ---------- 화면 요소 ----------
  const $ = (id) => document.getElementById(id);
  const el = {
    bankroll: $('bankroll'), shoeInfo: $('shoe-info'), message: $('message'),
    dealerCards: $('dealer-cards'), dealerTotal: $('dealer-total'),
    hands: $('player-hands'), betSpot: $('bet-spot'), bet: $('bet'), bots: $('bots'), table: document.querySelector('.table'),
    result: $('result'), resultTitle: $('result-title'), resultAmount: $('result-amount'), resultDetail: $('result-detail'),
    panelBetting: $('panel-betting'), panelPlay: $('panel-play'), panelInsurance: $('panel-insurance'), panelResult: $('panel-result'),
    chipsBox: $('chips'), chips: [],   // 칩 버튼은 renderChips()가 미니멈에 맞춰 만듦
    clearBtn: $('clear-btn'), minBetBtn: $('min-bet-btn'), rebetBtn: $('rebet-btn'), dealBtn: $('deal-btn'), refillBtn: $('refill-btn'),
    hitBtn: $('hit-btn'), standBtn: $('stand-btn'), doubleBtn: $('double-btn'), splitBtn: $('split-btn'), surrenderBtn: $('surrender-btn'),
    insuranceBtn: $('insurance-btn'), noInsuranceBtn: $('no-insurance-btn'), insuranceTitle: $('insurance-title'),
    nextBtn: $('next-btn'),
    coach: $('coach'), coachTitle: $('coach-title'), coachText: $('coach-text'),
    chartBtn: $('chart-btn'), coachBtn: $('coach-btn'), coachMenu: $('coach-menu'),
    coachOptions: Array.from(document.querySelectorAll('#coach-menu .coach-option')),
    coachHelpRows: Array.from(document.querySelectorAll('#coach-help .help-row[data-mode]')),
    chartView: $('chart-view'), chartRules: $('chart-rules'), chartTables: $('chart-tables'), chartLegend: $('chart-legend'), chartCloseBtn: $('chart-close-btn'),
    statsBtn: $('stats-btn'), statsView: $('stats-view'), statsBody: $('stats-body'), statsCloseBtn: $('stats-close-btn'), statsResetBtn: $('stats-reset-btn'),
    statsExportBtn: $('stats-export-btn'), statsImportBtn: $('stats-import-btn'), statsBackup: $('stats-backup'), statsNote: $('stats-note'),
    guideBtn: $('guide-btn'), guideView: $('guide-view'), guideCloseBtn: $('guide-close-btn'), tourReplayBtn: $('tour-replay-btn'),
    setupView: $('setup-view'), setupMinChoices: $('setup-min-choices'), setupBankChoices: $('setup-bank-choices'),
    setupMinInput: $('setup-min-input'), setupBankInput: $('setup-bank-input'), setupSummary: $('setup-summary'),
    setupNote: $('setup-note'), setupStartBtn: $('setup-start-btn'), setupCancelBtn: $('setup-cancel-btn'),
    setupClearRow: $('setup-clear-row'), setupClearStats: $('setup-clear-stats'), startOverBtn: $('start-over-btn'),
    tourView: $('tour-view'), tourStep: $('tour-step'), tourBadge: $('tour-badge'), tourTitle: $('tour-title'), tourText: $('tour-text'),
    tourDots: $('tour-dots'), tourSkipBtn: $('tour-skip-btn'), tourNextBtn: $('tour-next-btn'),
    settingsBtn: $('settings-btn'), settingsView: $('settings-view'), settingsCloseBtn: $('settings-close-btn'), settingsNote: $('settings-note'),
    resetBankrollBtn: $('reset-bankroll-btn'), defaultRulesBtn: $('default-rules-btn'),
    settingInputs: Array.from(document.querySelectorAll('#settings-view [data-rule], #settings-view [data-pref]')),
    drillBtn: $('drill-btn'), drillHint: $('drill-hint'), drillView: $('drill-view'), drillBody: $('drill-body'), drillFoot: $('drill-foot'), drillStartBtn: $('drill-start-btn'), drillCloseBtn: $('drill-close-btn'),
    drillIntro: $('drill-intro'), drillIntroOk: $('drill-intro-ok'),
    drillBar: $('drill-bar'), drillText: $('drill-text'), drillExitBtn: $('drill-exit-btn'),
  };

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const money = (n) => `$${Number.isInteger(n) ? n : n.toFixed(2)}`;
  const signed = (n) => (n >= 0 ? `+${money(n)}` : `-${money(-n)}`);

  // ---------- 카드 그리기 ----------
  function cardElement(card, faceDown) {
    const div = document.createElement('div');
    if (faceDown) { div.className = 'card back'; return div; }
    const red = card.suit === '♥' || card.suit === '♦';
    div.className = 'card' + (red ? ' red' : '');
    div.innerHTML =
      `<div class="corner">${card.rank}<small>${card.suit}</small></div>` +
      `<div class="pip">${card.suit}</div>`;
    return div;
  }

  // 이미 그려진 카드는 그대로 두고 새 카드만 추가 (애니메이션이 새 카드에만 나오도록)
  function renderCards(container, cards, hideSecond) {
    if (container.children.length > cards.length) container.innerHTML = '';   // 스플릿으로 카드가 줄었을 때
    while (container.children.length < cards.length) {
      const i = container.children.length;
      container.appendChild(cardElement(cards[i], hideSecond && i === 1));
    }
    const second = container.children[1];
    if (second && second.classList.contains('back') && !hideSecond) {
      const flipped = cardElement(cards[1], false);
      flipped.classList.add('flip');
      container.replaceChild(flipped, second);
    }
  }

  // 손마다 화면 요소를 하나씩 만들어 재사용
  const handElements = new Map();
  function handElement(hand) {
    if (!handElements.has(hand)) {
      const div = document.createElement('div');
      div.className = 'hand';
      div.innerHTML =
        '<div class="cards"></div>' +
        '<div class="hand-info"><span class="total"></span><span class="hand-bet"></span></div>' +
        '<div class="hand-result"></div>';
      handElements.set(hand, div);
    }
    return handElements.get(hand);
  }

  function renderHands(showTotals) {
    const container = el.hands;
    container.dataset.count = hands.length;
    // 순서 맞추기 (스플릿으로 손이 끼어들 수 있음)
    hands.forEach((hand, i) => {
      const div = handElement(hand);
      if (container.children[i] !== div) container.insertBefore(div, container.children[i] || null);
    });
    while (container.children.length > hands.length) container.removeChild(container.lastChild);

    hands.forEach((hand, i) => {
      fillHand(handElement(hand), hand, showTotals, (phase === 'player' || phase === 'busy') && i === active && hands.length > 1);
    });
  }

  // 손 하나의 카드, 합계, 베팅, 결과를 채움 (내 손과 봇의 손이 같이 씀)
  function fillHand(div, hand, showTotals, isActive, mini = false) {
    renderCards(div.querySelector('.cards'), hand.cards, false);
    div.classList.toggle('active', isActive);
    div.querySelector('.total').textContent = showTotals ? (mini ? miniHandText(hand) : handText(hand.cards, hand.fromSplit)) : '';
    div.querySelector('.hand-bet').textContent = money(hand.bet) + (hand.doubled ? t('hand.doubled') : '');
    const res = div.querySelector('.hand-result');
    res.textContent = hand.result ? handResultLabel(hand) : '';
    res.className = 'hand-result ' + (hand.result || '');
  }

  // ---------- 가상 플레이어(봇) 그리기 ----------
  // 봇의 작은 손에는 합계만 짧게 ("17", "Bust", "BJ")
  function miniHandText(hand) {
    if (hand.cards.length === 0) return '';
    const { total } = BJ.handValue(hand.cards);
    if (total > 21) return t('hand.bustShort');
    if (!hand.fromSplit && BJ.isBlackjack(hand.cards)) return 'BJ';
    return String(total);
  }
  const seatElements = new Map();
  function seatElement(seat) {
    if (!seatElements.has(seat)) {
      const div = document.createElement('div');
      if (seat.me) {
        div.className = 'seat-mini me';
        div.innerHTML = '<div class="mini-label"></div><div class="me-arrow">▼</div>';
      } else {
        div.className = 'seat-mini';
        div.innerHTML = '<div class="mini-label"></div><div class="hands"></div>';
      }
      seatElements.set(seat, div);
    }
    return seatElements.get(seat);
  }
  function renderBots(showTotals) {
    const hasBots = seats.some((s) => s.bot);
    el.bots.classList.toggle('hidden', !hasBots);
    el.bots.dataset.count = seats.filter((s) => s.bot).length;
    el.table.classList.toggle('has-bots', hasBots);   // 봇이 있으면 큰 카드를 조금 줄여 자리를 냄
    if (!hasBots) { el.bots.innerHTML = ''; seatElements.clear(); return; }
    seats.forEach((seat, i) => {
      const div = seatElement(seat);
      if (el.bots.children[i] !== div) el.bots.insertBefore(div, el.bots.children[i] || null);
      div.querySelector('.mini-label').textContent = seat.me ? t('seat.you') : t('seat.n', { n: seat.n });
      if (seat.me) return;
      div.classList.toggle('active', !!seat.active);
      const handsBox = div.querySelector('.hands');
      seat.hands.forEach((hand, j) => {
        const h = handElement(hand);
        if (handsBox.children[j] !== h) handsBox.insertBefore(h, handsBox.children[j] || null);
        fillHand(h, hand, showTotals, false, true);
      });
      while (handsBox.children.length > seat.hands.length) handsBox.removeChild(handsBox.lastChild);
    });
    while (el.bots.children.length > seats.length) el.bots.removeChild(el.bots.lastChild);
  }

  function clearTable() {
    el.dealerCards.innerHTML = '';
    el.hands.innerHTML = '';
    el.bots.innerHTML = '';
    handElements.clear();
    seatElements.clear();
    el.result.classList.add('hidden');
  }

  // ---------- 화면 갱신 ----------
  function render() {
    renderDrill();
    el.bankroll.textContent = money(bankroll);
    el.bet.textContent = money(bet);
    el.shoeInfo.textContent = t('shoe.info', { decks: rules.decks, n: BJ.cardsRemaining(shoe) });

    renderCards(el.dealerCards, dealerCards, holeHidden);

    // 합계는 직접 더하는 연습이 되도록 플레이 중에는 숨기고, 판이 끝난 뒤에만 보여줌
    const showTotals = prefs.showTotals || phase === 'result';
    if (dealerCards.length === 0 || !showTotals) el.dealerTotal.textContent = '';
    else if (holeHidden) el.dealerTotal.textContent = handText([dealerCards[0]]);
    else el.dealerTotal.textContent = handText(dealerCards);

    renderHands(showTotals);
    renderBots(showTotals);
    el.betSpot.classList.toggle('hidden', phase !== 'betting');

    el.panelBetting.classList.toggle('hidden', phase !== 'betting');
    el.panelPlay.classList.toggle('hidden', phase !== 'player' && phase !== 'busy');
    el.panelInsurance.classList.toggle('hidden', phase !== 'insurance');
    el.panelResult.classList.toggle('hidden', phase !== 'result');

    el.coachBtn.textContent = coachLabel(prefs.coachMode);
    // Hints 모드: 선택할 차례가 되면 기본 전략의 정답을 바로 보여줌 (행동하기 전에)
    if (prefs.coachMode === 'hint') {
      if (phase === 'player') showHint();
      else if (phase === 'insurance') showInsuranceHint();
    }
    el.refillBtn.textContent = t('bet.refill', { amount: money(rules.startingBankroll) });

    if (phase === 'betting') renderBetting();
    if (phase === 'insurance') renderInsurance();
    if (phase === 'player' || phase === 'busy') renderActions();
  }

  // 테이블 미니멈이 바뀌면 칩 종류도 바꿈 (같으면 그대로 둠)
  let chipKey = '';
  function renderChips() {
    const set = BJ.chipSet(rules.minBet);
    const key = set.join(',');
    if (key === chipKey) return;
    chipKey = key;
    el.chipsBox.innerHTML = '';
    el.chips = set.map((v) => {
      const b = document.createElement('button');
      b.className = `chip chip-${v}`;
      b.dataset.value = v;
      b.textContent = v >= 1000 ? `$${v / 1000}K` : `$${v}`;
      b.addEventListener('click', () => addChip(v));
      el.chipsBox.appendChild(b);
      return b;
    });
  }

  function renderBetting() {
    renderChips();
    const broke = bankroll < rules.minBet;
    el.refillBtn.classList.toggle('hidden', !broke);
    el.dealBtn.classList.toggle('hidden', broke);

    for (const chip of el.chips) {
      const v = Number(chip.dataset.value);
      chip.disabled = broke || bet + v > bankroll || bet + v > rules.maxBet;
    }
    el.clearBtn.disabled = bet === 0;
    el.minBetBtn.disabled = broke || bet === rules.minBet;
    el.minBetBtn.textContent = t('bet.minBtn', { amount: money(rules.minBet) });
    el.rebetBtn.disabled = broke || lastBet === 0 || lastBet > bankroll;
    el.rebetBtn.textContent = lastBet ? t('bet.rebet', { amount: money(lastBet) }) : t('bet.rebetPlain');

    const issue = BJ.betIssue(bet, bankroll, rules);
    el.dealBtn.disabled = !!issue;
    if (broke) setMessage(() => t('bet.broke', { min: money(rules.minBet) }));
    else if (issue) setMessage(() => t('bet.' + issue.code, { amount: issue.amount == null ? '' : money(issue.amount) }));
    else setMessage(() => t('bet.betting', { amount: money(bet) }));
  }

  // 인슈어런스 / 이븐머니 물음 (글자는 언어가 바뀌어도 맞게 다시 그림)
  function renderInsurance() {
    const playerBJ = BJ.isBlackjack(hands[0].cards);
    el.insuranceTitle.textContent = t(playerBJ ? 'ins.titleEven' : 'ins.titleIns');
    el.insuranceBtn.textContent = playerBJ ? t('ins.btnEven', { amount: money(hands[0].bet) }) : t('ins.btnIns', { amount: money(BJ.maxInsurance(hands[0].bet)) });
    el.insuranceBtn.disabled = !playerBJ && bankroll < BJ.maxInsurance(hands[0].bet);
    el.noInsuranceBtn.textContent = t(playerBJ ? 'ins.noEven' : 'ins.noIns');
  }

  // 지금 손에서 할 수 있는 행동만 버튼을 켬
  function renderActions() {
    const hand = hands[active];
    const can = phase === 'player' && hand
      ? BJ.availableActions(hand, hands.length, bankroll, rules)
      : { hit: false, stand: false, double: false, split: false, surrender: false };
    el.hitBtn.disabled = !can.hit;
    el.standBtn.disabled = !can.stand;
    el.doubleBtn.disabled = !can.double;
    el.splitBtn.disabled = !can.split;
    el.surrenderBtn.classList.toggle('hidden', !rules.surrender);
    el.surrenderBtn.disabled = !can.surrender;
  }

  // 안내문은 "어떻게 만드는지"(함수)를 기억해 두어 언어를 바꾸면 그 자리에서 다시 만듦
  let lastMessage = '';
  function setMessage(what) { lastMessage = what; el.message.textContent = typeof what === 'function' ? what() : what; }
  function redrawMessage() { el.message.textContent = typeof lastMessage === 'function' ? lastMessage() : lastMessage; }

  // ---------- 전략 코치 ----------
  // 배너 글자도 만드는 함수(() => [제목, 본문])를 기억해 두어 언어를 바꾸면 다시 만듦
  let lastCoach = null;
  function showCoach(kind, make) {
    lastCoach = { kind, make };
    const [title, text] = make();
    el.coach.className = `coach ${kind}`;
    el.coachTitle.textContent = title;
    el.coachText.textContent = text;
  }
  function redrawCoach() { if (lastCoach && !el.coach.classList.contains('hidden')) showCoach(lastCoach.kind, lastCoach.make); }
  function hideCoach() { lastCoach = null; el.coach.className = 'coach hidden'; }

  function recommendNow() {
    return STRATEGY.recommend(currentHand(), dealerCards[0], hands.length, bankroll, rules);
  }

  // 플레이어가 고른 행동을 기본 전략과 비교. 틀렸으면(코치가 켜져 있을 때) 알려줌
  function checkDecision(chosen) {
    if (phase !== 'player' || !currentHand() || !dealerCards[0]) return;
    const rec = recommendNow();
    const correct = rec.action === chosen;
    roundDecisions.push({ situation: rec.situation, recommended: rec.action, chosen, correct });
    if (prefs.coachMode === 'off') return;
    if (correct) hideCoach();
    else showCoach('bad', () => [t('coach.badTitle', { action: actionName(rec.action), situation: situationText(rec.situation) }), reasonText(rec)]);
  }

  function showHint() {
    if (phase !== 'player') return;
    const rec = recommendNow();
    showCoach('hint', () => [t('coach.hintTitle', { action: actionName(rec.action), situation: situationText(rec.situation) }), reasonText(rec)]);
  }

  function showInsuranceHint() {
    if (phase !== 'insurance') return;
    const playerBJ = BJ.isBlackjack(hands[0].cards);
    showCoach('hint', () => [t(playerBJ ? 'ins.hintEven' : 'ins.hintIns'), insuranceText(playerBJ)]);
  }

  function setCoachMode(mode) {
    prefs.coachMode = mode;
    saveState();
    if (mode !== 'hint') hideCoach();
    render();
  }
  // 상단 Coach 버튼: 누르면 On / Hints / Off 메뉴(설명 포함)가 열리고, 고르면 메뉴가 닫힘
  function openCoachMenu() {
    for (const b of el.coachOptions) b.classList.toggle('on', b.dataset.mode === prefs.coachMode);
    el.coachMenu.classList.remove('hidden');
    el.coachBtn.classList.add('open');
  }
  function closeCoachMenu() {
    el.coachMenu.classList.add('hidden');
    el.coachBtn.classList.remove('open');
  }
  function toggleCoachMenu() {
    if (el.coachMenu.classList.contains('hidden')) openCoachMenu(); else closeCoachMenu();
  }
  function chooseCoachMode(mode) {
    closeCoachMenu();
    setCoachMode(mode);
  }

  // ---------- 진행 ----------
  // 카드 한 장을 놓음. pause=false면 놓은 뒤 쉬지 않음 (바로 플레이어 차례가 올 때)
  async function dealTo(cards, pause = true) {
    cards.push(BJ.drawCard(shoe));
    render();
    if (pause) await sleep(dealDelay());
  }

  async function deal() {
    if (phase !== 'betting' || BJ.betProblem(bet, bankroll, rules)) return;
    phase = 'busy';
    render();

    if (BJ.needsShuffle(shoe) || shoeNeedsReset) {
      setMessage(() => t(shoeNeedsReset ? 'msg.newShoe' : 'msg.shuffling'));
      shoe = BJ.createShoe(rules);
      shoeNeedsReset = false;
      await sleep(dealDelay() * 2);
    }

    bankroll -= bet;
    lastBet = bet;
    saveState();
    hands = [BJ.makeHand([], bet)];
    active = 0;
    seats = drill ? [{ me: true, n: 1 }] : buildSeats();   // 약점 연습은 봇 없이 나 혼자
    dealerCards = [];
    holeHidden = true;
    insuranceBet = 0;
    evenMoney = false;
    roundDecisions = [];
    hideCoach();
    clearTable();
    render();
    setMessage(() => t('msg.dealing'));

    // 실제 테이블 순서: 1번 자리부터 차례로 한 장씩 → 딜러 → 다시 한 장씩 → 딜러(엎은 카드)
    const firstHandCards = (seat) => (seat.me ? hands[0].cards : seat.hands[0].cards);
    for (const seat of seats) await dealTo(firstHandCards(seat));
    await dealTo(dealerCards);
    for (const seat of seats) await dealTo(firstHandCards(seat));
    await dealTo(dealerCards, false);

    // 딜러가 A를 보이면 인슈어런스(플레이어가 블랙잭이면 이븐머니)를 먼저 물어봄
    if (dealerCards[0].rank === 'A') {
      phase = 'insurance';
      const playerBJ = BJ.isBlackjack(hands[0].cards);
      render();   // 물음 글자는 renderInsurance()가 채움
      setMessage(() => t(playerBJ ? 'ins.msgEven' : 'ins.msgIns'));
      return;   // 버튼을 누르면 afterInsurance()에서 이어짐
    }
    await afterInitialDeal();
  }

  async function afterInsurance(take) {
    if (phase !== 'insurance') return;
    phase = 'busy';
    const playerBJ = BJ.isBlackjack(hands[0].cards);
    // 기본 전략은 인슈어런스/이븐머니를 항상 거절. 받았으면 코치가 알려줌
    roundDecisions.push({ situation: playerBJ ? 'Even money offer' : 'Insurance offer', recommended: 'decline', chosen: take ? 'take' : 'decline', correct: !take });
    if (take && prefs.coachMode !== 'off') {
      showCoach('bad', () => [t(playerBJ ? 'ins.badEven' : 'ins.badIns'), insuranceText(playerBJ)]);
    } else if (prefs.coachMode === 'hint') {
      hideCoach();
    }
    if (take && playerBJ) {
      evenMoney = true;
      setMessage(() => t('ins.taken'));
    } else if (take) {
      insuranceBet = BJ.maxInsurance(hands[0].bet);
      bankroll -= insuranceBet;
      setMessage(() => t('ins.placed', { amount: money(insuranceBet) }));
    } else {
      setMessage(() => t(playerBJ ? 'ins.declinedEven' : 'ins.declinedIns'));
    }
    render();
    await sleep(dealDelay());
    await afterInitialDeal();
  }

  async function afterInitialDeal() {
    // 딜러가 A나 10을 보이면 블랙잭인지 먼저 확인
    let note = () => '';   // 피크 확인 문구 (언어를 바꾸면 다시 만들 수 있게 함수로)
    if (BJ.dealerShouldPeek(dealerCards[0])) {
      setMessage(() => t('msg.peek'));
      await sleep(dealDelay() * 1.5);
      if (BJ.isBlackjack(dealerCards)) {
        setMessage(() => t('msg.dealerBJ'));
        return finishRound();
      }
      note = () => (insuranceBet ? t('msg.noDealerBJIns', { amount: money(insuranceBet) }) : t('msg.noDealerBJ'));
    }

    if (note()) { setMessage(() => note().trim()); }
    await playBots(seats.slice(0, mySeatIndex()));   // 나보다 앞자리 봇들이 먼저

    if (BJ.isBlackjack(hands[0].cards)) {
      hands[0].done = true;            // 블랙잭이면 내 차례는 없음. 뒷자리 봇들과 딜러만 진행
      return afterPlayer();
    }

    phase = 'player';
    render();
    setMessage(() => note() + t('msg.yourMove'));   // 확인 결과를 보여주되, 버튼은 바로 켬
  }

  // ---------- 가상 플레이어(봇) ----------
  // 내 자리 번호(0부터). 봇 수와 "내 자리" 설정으로 정해짐
  function mySeatIndex() { return seats.findIndex((s) => s.me); }
  function buildSeats() {
    const n = prefs.bots;
    const mine = prefs.seat === 'first' ? 0 : prefs.seat === 'last' ? n : Math.floor(n / 2);
    const list = [];
    for (let i = 0; i <= n; i++) {
      if (i === mine) list.push({ me: true, n: i + 1 });
      else {
        const botBet = Math.min(rules.maxBet, rules.minBet * (Math.random() < 0.5 ? 1 : 2));
        list.push({ bot: true, n: i + 1, bet: botBet, hands: [BJ.makeHand([], botBet)], active: false });
      }
    }
    return list;
  }
  const BOT_BANKROLL = 1e9;   // 봇은 돈 걱정 없이 더블/스플릿 가능

  async function playBots(list) {
    for (const seat of list) {
      if (!seat.bot) continue;
      seat.active = true;
      render();
      setMessage(() => t('bot.playing', { n: seat.n }));
      await sleep(dealDelay());
      for (let i = 0; i < seat.hands.length; i++) await botPlayHand(seat, i);
      seat.active = false;
      render();
    }
  }

  async function botPlayHand(seat, index) {
    const hand = seat.hands[index];
    if (hand.cards.length < 2) await dealTo(hand.cards);
    if (!hand.fromSplit && BJ.isBlackjack(hand.cards)) {
      setMessage(() => t('bot.blackjack', { n: seat.n }));
      hand.done = true;
      await sleep(dealDelay());
      return;
    }
    while (!hand.done) {
      const can = BJ.availableActions(hand, seat.hands.length, BOT_BANKROLL, rules);
      if (!can.hit && !can.double && !can.split) { hand.done = true; break; }   // 예: 에이스 스플릿 후 한 장
      const rec = STRATEGY.recommend(hand, dealerCards[0], seat.hands.length, BOT_BANKROLL, rules);
      const action = STRATEGY.botAction(rec.action, can, BJ.handValue(hand.cards).total, BOT_MISTAKE[prefs.botStyle]);
      setMessage(() => t('bot.' + action, { n: seat.n }));
      await sleep(dealDelay());
      if (action === 'stand') {
        hand.done = true;
      } else if (action === 'hit') {
        await dealTo(hand.cards, false);
        if (BJ.isBust(hand.cards)) { setMessage(() => t('bot.bust', { n: seat.n })); hand.done = true; await sleep(dealDelay()); }
      } else if (action === 'double') {
        hand.bet *= 2;
        hand.doubled = true;
        await dealTo(hand.cards, false);
        if (BJ.isBust(hand.cards)) { setMessage(() => t('bot.bust', { n: seat.n })); await sleep(dealDelay()); }
        hand.done = true;
      } else if (action === 'split') {
        const aces = hand.cards[0].rank === 'A';
        const newHand = BJ.makeHand([hand.cards.pop()], hand.bet, { fromSplit: true, splitAces: aces });
        hand.fromSplit = true;
        hand.splitAces = aces;
        seat.hands.splice(index + 1, 0, newHand);
        render();
        await dealTo(hand.cards);          // 나눈 첫 손에 두 번째 카드
      } else if (action === 'surrender') {
        hand.surrendered = true;
        hand.done = true;
      } else {
        hand.done = true;
      }
      render();
    }
  }

  // 내 손이 모두 끝난 뒤: 뒷자리 봇들 → 딜러
  async function afterPlayer() {
    phase = 'busy';
    render();
    await playBots(seats.slice(mySeatIndex() + 1));
    await dealerTurn();
  }

  function currentHand() { return hands[active]; }

  async function hit() {
    const hand = currentHand();
    if (phase !== 'player' || !BJ.availableActions(hand, hands.length, bankroll, rules).hit) return;
    checkDecision('hit');
    phase = 'busy';
    render();
    await dealTo(hand.cards, false);
    if (BJ.isBust(hand.cards)) {
      setMessage(() => t('msg.bust'));
      hand.done = true;
      await sleep(dealDelay());
      return nextHand();
    }
    phase = 'player';
    render();
    setMessage(() => hands.length > 1 ? t('msg.handMove', { n: active + 1 }) : t('msg.yourMove'));
  }

  async function stand() {
    if (phase !== 'player') return;
    checkDecision('stand');
    phase = 'busy';
    currentHand().done = true;
    render();
    await nextHand();
  }

  async function doubleDown() {
    const hand = currentHand();
    if (phase !== 'player' || !BJ.availableActions(hand, hands.length, bankroll, rules).double) return;
    checkDecision('double');
    phase = 'busy';
    bankroll -= hand.bet;
    hand.bet *= 2;
    hand.doubled = true;
    render();
    setMessage(() => t('msg.double'));
    await sleep(dealDelay());
    await dealTo(hand.cards);
    if (BJ.isBust(hand.cards)) {
      setMessage(() => t('msg.bust'));
      await sleep(dealDelay());
    }
    hand.done = true;
    await nextHand();
  }

  // 서렌더: 베팅의 절반을 돌려받고 이 손을 포기 (처음 두 장에서만)
  async function surrender() {
    const hand = currentHand();
    if (phase !== 'player' || !BJ.availableActions(hand, hands.length, bankroll, rules).surrender) return;
    checkDecision('surrender');
    phase = 'busy';
    hand.surrendered = true;
    hand.done = true;
    render();
    setMessage(() => t('msg.surrender', { amount: money(BJ.surrenderRefund(hand.bet)) }));
    await sleep(dealDelay() * 1.5);
    await nextHand();
  }

  async function split() {
    const hand = currentHand();
    if (phase !== 'player' || !BJ.availableActions(hand, hands.length, bankroll, rules).split) return;
    checkDecision('split');
    phase = 'busy';
    const aces = hand.cards[0].rank === 'A';
    const newHand = BJ.makeHand([hand.cards.pop()], hand.bet, { fromSplit: true, splitAces: aces });
    hand.fromSplit = true;
    hand.splitAces = aces;
    bankroll -= hand.bet;
    hands.splice(active + 1, 0, newHand);
    render();
    setMessage(() => t(aces ? 'msg.splitAces' : 'msg.split'));
    await sleep(dealDelay());
    await playHand(active);   // 현재 손부터 다시 진행 (두 번째 카드 받기)
  }

  // active 번째 손을 진행할 준비: 두 번째 카드가 없으면 받고, 할 수 있는 행동이 없으면 자동 스탠드
  async function playHand(index) {
    active = index;
    const hand = hands[index];
    if (hand.cards.length < 2) await dealTo(hand.cards, false);

    const can = BJ.availableActions(hand, hands.length, bankroll, rules);
    if (!can.hit && !can.double && !can.split) {
      // 에이스 스플릿 후 카드 한 장만 받는 경우 등: 선택할 게 없으니 자동 스탠드
      hand.done = true;
      render();
      await sleep(dealDelay());
      return nextHand();
    }
    phase = 'player';
    render();
    setMessage(() => hands.length > 1 ? t('msg.handMove', { n: index + 1 }) : t('msg.yourMove'));
  }

  async function nextHand() {
    const next = hands.findIndex((h) => !h.done);
    if (next !== -1) return playHand(next);
    await afterPlayer();
  }

  async function dealerTurn() {
    phase = 'busy';
    render();
    holeHidden = false;
    render();
    // 버스트/서렌더/블랙잭이 아닌 손이 하나라도 있어야 딜러가 카드를 받음 (봇 포함)
    const allHands = [...hands, ...seats.flatMap((s) => (s.bot ? s.hands : []))];
    const anyoneStanding = allHands.some((h) => !BJ.isBust(h.cards) && !h.surrendered && !(!h.fromSplit && BJ.isBlackjack(h.cards)));
    if (anyoneStanding) {
      setMessage(() => t('msg.dealerTurn'));
      await sleep(dealDelay() * 1.5);
      while (BJ.dealerShouldHit(dealerCards, rules)) await dealTo(dealerCards);
    } else {
      await sleep(dealDelay());   // 모두 버스트/서렌더면 딜러는 카드를 받지 않고 홀카드만 보여줌
    }
    finishRound();
  }

  // ---------- 정산 ----------
  function finishRound() {
    holeHidden = false;
    const dealerBJ = BJ.isBlackjack(dealerCards);
    let totalPayout = 0;
    let totalBet = insuranceBet;

    hands.forEach((hand) => {
      let result, payout;
      if (hand.surrendered) {
        result = 'lose'; payout = BJ.surrenderRefund(hand.bet);   // 서렌더: 절반만 돌려받음
      } else if (evenMoney) {
        result = 'win'; payout = hand.bet * 2;            // 이븐머니: 딜러 결과와 상관없이 1:1
      } else {
        ({ result, payout } = BJ.settle(hand.cards, dealerCards, hand.bet, rules, hand.fromSplit));
      }
      hand.result = result;
      hand.payout = payout;
      totalPayout += payout;
      totalBet += hand.bet;
    });

    // 봇의 손도 결과만 매김 (표시용. 내 잔고와 기록에는 안 들어감)
    for (const seat of seats) {
      if (!seat.bot) continue;
      for (const h of seat.hands) {
        h.result = h.surrendered ? 'lose' : BJ.settle(h.cards, dealerCards, h.bet, rules, h.fromSplit).result;
      }
    }

    if (insuranceBet) totalPayout += BJ.insurancePayout(insuranceBet, dealerBJ);

    bankroll += totalPayout;
    phase = 'result';
    saveState();

    // 코치 배너는 판이 끝나면 내리고, 이번 판의 실수는 결과 상자에 정리해서 보여줌
    hideCoach();

    // 기록에 더하기 (약점 연습 판은 선택만 기록되고 승패·손익에는 안 들어감)
    if (drill) {
      drill.hands += 1;
      drill.decisions += roundDecisions.length;
      drill.correct += roundDecisions.filter((d) => d.correct).length;
    }
    stats = Stats.recordRound(stats, {
      hands: hands.map((h) => ({ result: h.result, blackjack: BJ.isBlackjack(h.cards, h.fromSplit) })),
      net: totalPayout - totalBet,
      decisions: roundDecisions,
      drill: !!drill,
    });
    saveStats();

    // 같은 패를 2번 이상 틀렸으면 결과 상자에 연습 권유 (한 번 켠 동안 패마다 한 번만)
    roundNudge = null;
    if (!drill && prefs.coachMode !== 'off') {
      const wrong = roundDecisions.filter((d) => !d.correct && STRATEGY.drillCards(d.situation) !== null)
        .map((d) => ({ sit: d.situation, n: (stats.mistakes[d.situation] || {}).count || 0 }))
        .sort((a, b) => b.n - a.n);
      const pick = wrong.find((w) => w.n >= 2 && !nudged.has(w.sit));
      if (pick) { roundNudge = pick; nudged.add(pick.sit); }
    }

    render();
    showResult(totalPayout - totalBet);
  }
  const nudged = new Set();
  let roundNudge = null;

  // 결과 상자의 자세한 줄들 (손이 여럿일 때 손마다, 인슈어런스, 코치 지적). 언어를 바꾸면 다시 만듦
  function resultLines() {
    const lines = [];
    if (hands.length > 1) {
      hands.forEach((hand, i) => lines.push(t('result.handLine', { n: i + 1, label: handResultLabel(hand), amount: signed(hand.payout - hand.bet) })));
    }
    if (insuranceBet) {
      const dealerBJ = BJ.isBlackjack(dealerCards);
      const insPay = BJ.insurancePayout(insuranceBet, dealerBJ);
      lines.push(t('result.insLine', { outcome: t(dealerBJ ? 'result.insWins' : 'result.insLoses'), amount: signed(insPay - insuranceBet) }));
    }
    if (prefs.coachMode !== 'off') {
      for (const d of roundDecisions) {
        if (!d.correct) lines.push(`<span class="coach-line">${t('result.coachLine', { situation: situationText(d.situation), rec: actionName(d.recommended), chosen: actionName(d.chosen) })}</span>`);
      }
    }
    if (roundNudge) {
      lines.push(`<span class="nudge-line">${t('result.nudge', { n: roundNudge.n, sit: situationPlain(roundNudge.sit) })}<button class="btn small primary" data-drill-sit="${roundNudge.sit}">${t('result.nudgeBtn')}</button></span>`);
    }
    return lines;
  }

  // 손 하나의 결과 글자 (손 아래와 결과 상자의 줄에 씀)
  function handResultLabel(hand) {
    if (hand.surrendered) return t('result.surrender');
    if (evenMoney && hands.includes(hand)) return t('result.evenMoney');
    return t({ blackjack: 'result.blackjack', win: 'result.win', lose: 'result.lose', push: 'result.push' }[hand.result]);
  }

  let lastNet = 0;
  function showResult(net) {
    lastNet = net;
    const lines = resultLines();
    let title, cls;
    if (hands.length === 1 && !insuranceBet) {
      const h = hands[0];
      title = h.surrendered ? t('result.surrender') : evenMoney ? t('result.evenMoney')
        : t({ blackjack: 'result.blackjack', win: 'result.youWin', lose: 'result.youLose', push: 'result.push' }[h.result]);
      cls = h.result;
    } else {
      title = t(net > 0 ? 'result.youWin' : net < 0 ? 'result.youLose' : 'result.breakEven');
      cls = net > 0 ? 'win' : net < 0 ? 'lose' : 'push';
    }
    el.resultTitle.textContent = title;
    el.resultAmount.textContent = net === 0 ? t(cls === 'push' && hands.length === 1 && !insuranceBet ? 'result.betReturned' : 'result.net0') : signed(net);
    el.resultDetail.innerHTML = lines.map((l) => `<div>${l}</div>`).join('');
    el.resultDetail.classList.toggle('hidden', lines.length === 0);
    el.result.className = `result ${cls}`;
    setMessage('');
  }
  function redrawResult() { if (phase === 'result' && !el.result.classList.contains('hidden')) showResult(lastNet); }

  function nextRound() {
    bet = 0;
    hands = [];
    seats = [];
    dealerCards = [];
    holeHidden = true;
    insuranceBet = 0;
    evenMoney = false;
    phase = 'betting';
    clearTable();
    render();
    roundNudge = null;
    if (drill) drillDeal();   // 연습 중이면 베팅 화면을 건너뛰고 바로 다음 패
  }

  // ---------- 약점 집중 연습 (드릴) ----------
  // 기록의 "자주 틀리는 상황"(또는 많이들 틀리는 대표 상황)만 골라 그 손만 반복해서 나눠 줌.
  // 카드는 슈 안에서 찾아 맨 위로 옮겨 놓고(없으면 새로 만듦) 평소처럼 딜함
  // 고르기 화면. 기본은 큰 버튼 두 개(내가 틀린 패 / 많이들 틀리는 패)이고, "직접 고르기"를 누르면 체크 목록(custom)
  let drillCustom = false;
  function openDrill(custom) {
    drillCustom = !!custom;
    const mine = Stats.topMistakes(stats, 12).filter((m) => STRATEGY.drillCards(m.situation) !== null);
    const mineSet = new Set(mine.map((m) => m.situation));
    let html = '';
    if (!drillCustom) {
      if (mine.length) {
        const list = mine.slice(0, 3).map((m) => situationText(m.situation)).join(', ') + (mine.length > 3 ? '…' : '');
        html += `<button class="pick primary" data-pick="mine"><strong>${t('drill.pickMine', { n: mine.length })}</strong><small>${t('drill.pickMineSub', { list })}</small></button>`;
      }
      html += `<button class="pick${mine.length ? '' : ' primary'}" data-pick="classic"><strong>${t('drill.pickClassic', { n: STRATEGY.DRILL_CLASSICS.length })}</strong><small>${t('drill.pickClassicSub')}</small></button>`;
      html += `<button class="pick-link" data-pick="custom">${t('drill.pickCustom')}</button>`;
    } else {
      // 쉬운 말 + 작은 글씨로 전략표 표기
      const item = (sit, sub, count, checked) =>
        `<li><label><input type="checkbox" data-sit="${sit}" ${checked ? 'checked' : ''}><div>${situationPlain(sit)}<small><span class="orig">${situationText(sit)}</span> · ${sub}</small></div></label>${count ? `<span class="count">${count}×</span>` : ''}</li>`;
      if (mine.length === 0) html += `<p class="empty-note">${t('drill.noMistakes')}</p>`;
      else {
        html += `<h3>${t('drill.yourMistakes')}</h3><ul class="mistakes">`;
        for (const m of mine) html += item(m.situation, t('stats.mistakeLine', { rec: actionName(m.recommended), usual: actionName(m.usual) }), m.count, true);
        html += '</ul>';
      }
      html += `<h3>${t('drill.classic')}</h3><ul class="mistakes">`;
      for (const sit of STRATEGY.DRILL_CLASSICS) if (!mineSet.has(sit)) html += item(sit, t('drill.classicNote'), 0, mine.length === 0);
      html += '</ul>';
    }
    el.drillBody.innerHTML = html;
    el.drillFoot.classList.toggle('hidden', !drillCustom);
    for (const b of el.drillBody.querySelectorAll('[data-pick]')) {
      b.addEventListener('click', () => {
        if (b.dataset.pick === 'mine') startDrill(mine.map((m) => m.situation));
        else if (b.dataset.pick === 'classic') startDrill([...STRATEGY.DRILL_CLASSICS]);
        else openDrill(true);
      });
    }
    if (drillCustom) {
      for (const box of el.drillBody.querySelectorAll('input')) box.addEventListener('change', renderDrillStart);
      renderDrillStart();
    }
    el.drillView.scrollTop = 0;
    el.drillView.classList.remove('hidden');
  }
  function drillPicked() { return Array.from(el.drillBody.querySelectorAll('input:checked')).map((b) => b.dataset.sit); }
  function renderDrillStart() {
    const n = drillPicked().length;
    el.drillStartBtn.textContent = n ? t('drill.start', { n }) : t('drill.startEmpty');
    el.drillStartBtn.disabled = n === 0;
  }
  function closeDrill() { el.drillView.classList.add('hidden'); }
  // 처음 한 번은 짧은 안내를 먼저 보여주고, "알겠어요"를 누르면 시작
  let pendingDrill = null;
  function startDrill(situations) {
    if (!situations || situations.length === 0) return;
    closeDrill();
    closeStats();
    if (!prefs.drillIntroSeen) { pendingDrill = situations; el.drillIntro.classList.remove('hidden'); return; }
    beginDrill(situations);
  }
  function drillIntroOk() {
    prefs.drillIntroSeen = true;
    saveState();
    el.drillIntro.classList.add('hidden');
    const s = pendingDrill; pendingDrill = null;
    if (s) beginDrill(s);
  }
  function beginDrill(situations) {
    drill = { situations, hands: 0, decisions: 0, correct: 0, current: null };
    render();
    if (phase === 'betting') drillDeal();   // 판 중간이면 이 판이 끝난 뒤부터
  }
  function exitDrill() {
    drill = null;
    render();
  }
  // 슈 안에서 같은 숫자의 카드를 찾아 맨 위로 옮김 (없으면 새 카드를 끼움). 순서대로 나가게 됨
  function rigShoe(cards) {
    const taken = [];
    for (const want of cards) {
      const i = shoe.cards.findIndex((c, idx) => idx >= shoe.next && c.rank === want.rank && !taken.includes(c));
      if (i >= 0) { taken.push(shoe.cards[i]); shoe.cards.splice(i, 1); }
      else taken.push({ rank: want.rank, suit: want.suit });
    }
    shoe.cards.splice(shoe.next, 0, ...taken);
  }
  function drillDeal() {
    if (!drill || phase !== 'betting') return;
    // 베팅은 지난 판 금액(없으면 최소)으로 자동. 돈이 모자라면 평소 베팅 화면(잔고 채우기 포함)이 그대로 보임
    bet = Math.min(lastBet || rules.minBet, bankroll, rules.maxBet);
    if (BJ.betIssue(bet, bankroll, rules)) { render(); return; }   // 문제가 없으면 null
    if (BJ.needsShuffle(shoe) || shoeNeedsReset) { shoe = BJ.createShoe(rules); shoeNeedsReset = false; }
    // 같은 상황이 연달아 나오지 않게 고름
    let pool = drill.situations.filter((s) => s !== drill.current);
    if (pool.length === 0) pool = drill.situations;
    const sit = pool[Math.floor(Math.random() * pool.length)];
    const cards = STRATEGY.drillCards(sit);
    if (!cards) {
      drill.situations = drill.situations.filter((s) => s !== sit);
      if (drill.situations.length === 0) { exitDrill(); return; }
      return drillDeal();
    }
    drill.current = sit;
    rigShoe([cards.player[0], cards.up, cards.player[1], cards.hole]);   // 나 → 딜러 → 나 → 딜러(엎음) 순서
    render();
    deal();
  }
  // 드릴 띠, 버튼 글자. render()에서 매번 부름
  function renderDrill() {
    el.drillBar.classList.toggle('hidden', !drill);
    const hideBtn = !!drill || phase !== 'betting' || bankroll < rules.minBet;
    el.drillBtn.classList.toggle('hidden', hideBtn);
    el.drillHint.classList.toggle('hidden', hideBtn);
    el.nextBtn.textContent = drill ? t('drill.next') : t('btn.nextHand');
    if (!drill) return;
    const score = drill.decisions ? t('drill.score', { hands: drill.hands, acc: Math.round((drill.correct / drill.decisions) * 100) }) : t('drill.scoreEmpty');
    const sit = drill.current ? t('drill.bar', { sit: `<b>${situationPlain(drill.current)}</b>` }) : t('drill.barIdle');
    el.drillText.innerHTML = `${sit}<br><small>${score}</small>`;
  }

  // ---------- 베팅 조작 ----------
  function addChip(value) {
    if (phase !== 'betting') return;
    if (bet + value > bankroll || bet + value > rules.maxBet) return;
    bet += value;
    render();
  }
  function clearBet() { bet = 0; render(); }
  // 테이블 미니멈을 한 번에 걸기 (이미 놓인 칩은 치우고 미니멈으로)
  function betMinimum() {
    if (phase !== 'betting' || bankroll < rules.minBet) return;
    bet = rules.minBet;
    render();
  }
  function rebet() {
    if (lastBet > 0 && lastBet <= bankroll) { bet = lastBet; render(); }
  }
  function refill() {
    bankroll = rules.startingBankroll;
    bet = 0;
    saveState();
    render();
  }

  // ---------- 기본 전략표 화면 ----------
  const CODE_CLASS = { H: 'h', S: 's', Dh: 'd', Ds: 'd', P: 'p', Rh: 'r', Rs: 'r', Rp: 'r' };
  const LEGEND_CODES = ['H', 'S', 'Dh', 'Ds', 'P', 'Rh', 'Rs', 'Rp'];   // 설명은 t('legend.' + 기호)

  // 같은 내용이 이어지는 줄은 "4–8"처럼 한 줄로 합침
  function mergeRows(table, keys) {
    const rows = [];
    for (const key of keys) {
      const codes = table[key].map((c) => STRATEGY.displayCode(c, rules));
      const last = rows[rows.length - 1];
      if (last && last.codes.join() === codes.join()) { last.to = key; last.keys.push(key); }
      else rows.push({ from: key, to: key, keys: [key], codes });
    }
    return rows;
  }

  function chartTable(title, table, keys, labelFor, nowKey, plusLast = false) {
    const used = new Set();
    let html = `<h3>${title}</h3><table class="chart"><thead><tr><th></th>${STRATEGY.UP.map((u) => `<th>${u}</th>`).join('')}</tr></thead><tbody>`;
    const lastKey = keys[keys.length - 1];
    for (const row of mergeRows(table, keys)) {
      // 마지막 줄까지 같은 내용이면 "17+" 처럼 표시
      const label = row.from === row.to ? labelFor(row.from)
        : row.to === lastKey && plusLast ? `${labelFor(row.from)}+`
        : `${labelFor(row.from)}–${labelFor(row.to)}`;
      const isNowRow = nowKey && row.keys.includes(nowKey.row);
      html += `<tr><th class="row-label">${label}</th>`;
      row.codes.forEach((code, i) => {
        used.add(code);
        const now = isNowRow && i === nowKey.up ? ' now' : '';
        html += `<td class="c-${CODE_CLASS[code]}${now}">${code}</td>`;
      });
      html += '</tr>';
    }
    return { html: html + '</tbody></table>', used };
  }

  function openChart() {
    const chart = STRATEGY.chartFor(rules);
    el.chartRules.textContent = rulesText();

    // 지금 플레이 중이면 현재 상황의 칸을 표시
    let now = null;
    if (phase === 'player' && currentHand() && dealerCards[0]) {
      const info = STRATEGY.classify(currentHand().cards);
      const up = STRATEGY.UP.indexOf(dealerCards[0].rank === 'A' ? 'A' : String(BJ.cardValue(dealerCards[0])));
      if (chart[info.section][info.row]) now = { section: info.section, row: info.row, up };
    }
    const nowIn = (section) => (now && now.section === section ? now : null);

    const range = (lo, hi) => Array.from({ length: hi - lo + 1 }, (_, i) => String(lo + i));
    const hard = chartTable(t('chart.hard'), chart.hard, range(5, 21), (k) => k, nowIn('hard'), true);
    const soft = chartTable(t('chart.soft'), chart.soft, range(13, 21), (k) => `A,${k - 11}`, nowIn('soft'), true);
    const pairs = chartTable(t('chart.pairs'), chart.pairs, [...range(2, 10), 'A'], (k) => `${k},${k}`, nowIn('pairs'));
    el.chartTables.innerHTML = hard.html + soft.html + pairs.html;

    const used = new Set([...hard.used, ...soft.used, ...pairs.used]);
    el.chartLegend.innerHTML = LEGEND_CODES.filter((c) => used.has(c))
      .map((c) => `<div><span class="key c-${CODE_CLASS[c]}">${c}</span>${t('legend.' + c)}</div>`).join('');
    el.chartView.classList.remove('hidden');
  }
  function closeChart() { el.chartView.classList.add('hidden'); }

  // ---------- 통계 화면 ----------
  function statBox(label, value, sub = '', cls = '') {
    return `<div class="stat ${cls}"><div class="stat-label">${label}</div><div class="stat-value ${value.cls || ''}">${value.text}</div>${sub ? `<div class="stat-sub">${sub}</div>` : ''}</div>`;
  }

  function openStats() {
    const s = stats;
    const acc = Stats.accuracy(s);
    const rate = Stats.winRate(s);
    const netCls = s.net > 0 ? 'pos' : s.net < 0 ? 'neg' : '';

    let html = '<div class="stat-grid">';
    html += statBox(t('stats.rounds'), { text: s.rounds }, s.hands !== s.rounds ? t('stats.handsNote', { hands: s.hands }) : '');
    html += statBox(t('stats.net'), { text: s.net === 0 ? '$0' : signed(s.net), cls: netCls });
    html += statBox(t('stats.won'), { text: s.won, cls: s.won ? 'pos' : '' }, rate === null ? '' : t('stats.wonNote', { rate }));
    html += statBox(t('stats.lost'), { text: s.lost, cls: s.lost ? 'neg' : '' });
    html += statBox(t('stats.pushed'), { text: s.pushed });
    html += statBox(t('stats.blackjacks'), { text: s.blackjacks });
    html += statBox(t('stats.accuracy'),
      { text: acc === null ? '–' : `${acc}%`, cls: acc === null ? '' : acc >= 90 ? 'pos' : acc < 70 ? 'neg' : '' },
      acc === null ? t('stats.accEmpty') : t('stats.accNote', { correct: s.correct, decisions: s.decisions })
        + `<div class="bar"><div style="width:${acc}%"></div></div>`,
      'wide');
    html += '</div>';

    html += `<h3>${t('stats.mistakes')}</h3>`;
    const top = Stats.topMistakes(s, 5);
    if (top.length === 0) html += `<p class="empty-note">${t('stats.noMistakes')}</p>`;
    else {
      html += '<ul class="mistakes">' + top.map((m) =>
        `<li><div>${situationText(m.situation)}<small>${t('stats.mistakeLine', { rec: actionName(m.recommended), usual: actionName(m.usual) })}</small></div><span class="count">${m.count}×</span></li>`
      ).join('') + '</ul>';
      html += `<button class="btn secondary stats-drill" id="stats-drill-btn">${t('drill.fromStats')}</button>`;
    }
    el.statsBody.innerHTML = html;
    const drillFromStats = $('stats-drill-btn');
    if (drillFromStats) drillFromStats.addEventListener('click', () => { closeStats(); openDrill(false); });
    el.statsResetBtn.disabled = s.rounds === 0 && s.decisions === 0;
    el.statsExportBtn.disabled = el.statsResetBtn.disabled;
    el.statsView.classList.remove('hidden');
  }
  function closeStats() { el.statsView.classList.add('hidden'); statsNote(''); }

  // 통계 화면 아래쪽의 안내문 (저장됨 / 오류)
  function statsNote(text, ok = false) {
    el.statsNote.textContent = text;
    el.statsNote.className = 'settings-note' + (ok ? ' ok' : '') + (text ? '' : ' hidden');
  }

  // 기록 내보내기: 백업 글자열을 상자에 채우고 클립보드에 복사
  async function exportStats() {
    const text = Stats.toBackup(stats);
    el.statsBackup.value = text;
    let copied = false;
    try { await navigator.clipboard.writeText(text); copied = true; } catch { /* 복사가 막힌 브라우저 */ }
    if (!copied) {
      el.statsBackup.focus();
      el.statsBackup.select();
    }
    statsNote(copied ? t('stats.copied', { rounds: stats.rounds }) : t('stats.copyFail'), copied);
  }

  // 기록 가져오기: 상자에 붙여 넣은 백업으로 현재 기록을 바꿈
  function importStats() {
    const text = el.statsBackup.value.trim();
    if (!text) { statsNote(t('stats.pasteFirst')); return; }
    const restored = Stats.fromBackup(text);
    if (!restored) { statsNote(t('stats.invalid')); return; }
    const hasCurrent = stats.rounds > 0 || stats.decisions > 0;
    if (hasCurrent && !confirm(t('stats.confirmReplace', { current: stats.rounds, restored: restored.rounds }))) return;
    stats = restored;
    saveStats();
    openStats();
    statsNote(t('stats.restored', { rounds: restored.rounds, decisions: restored.decisions }), true);
  }

  // ---------- 설정 화면 ----------
  function settingsNote(text, ok = false) {
    el.settingsNote.textContent = text;
    el.settingsNote.className = 'settings-note' + (ok ? ' ok' : '') + (text ? '' : ' hidden');
  }

  // 현재 값으로 설정 화면의 컨트롤을 채움
  function renderSettings() {
    for (const input of el.settingInputs) {
      const value = input.dataset.rule ? rules[input.dataset.rule] : prefs[input.dataset.pref];
      if (input.type === 'checkbox') input.checked = !!value;
      else input.value = String(value);
    }
    for (const row of el.coachHelpRows) row.classList.toggle('on', row.dataset.mode === prefs.coachMode);
  }

  function readSetting(input) {
    if (input.type === 'checkbox') return input.checked;
    if (input.dataset.type === 'number') return Number(input.value);
    if (input.dataset.type === 'boolean') return input.value === 'true';
    return input.value;
  }

  function onSettingChange(input) {
    const value = readSetting(input);
    if (input.dataset.pref) {
      if (input.dataset.pref === 'coachMode') { setCoachMode(value); renderSettings(); }
      else if (input.dataset.pref === 'lang') { prefs.lang = value; saveState(); changeLanguage(); }
      else if (input.dataset.pref === 'bots' || input.dataset.pref === 'seat' || input.dataset.pref === 'botStyle') {
        prefs[input.dataset.pref] = value; saveState();   // 다음 판부터 자리가 바뀜
        settingsNote(t(phase === 'betting' ? 'set.saved' : 'set.savedNext'), true);
        return;
      }
      else { prefs[input.dataset.pref] = value; saveState(); render(); }
      settingsNote('');
      return;
    }
    const key = input.dataset.rule;
    const candidate = { ...rules, [key]: value };
    const issue = BJ.rulesIssue(candidate);
    if (issue) {
      settingsNote(t('rule.' + issue));
      renderSettings();   // 잘못된 값은 되돌림
      return;
    }
    if (key === 'decks' && value !== rules.decks) shoeNeedsReset = true;
    rules[key] = value;
    saveRules();
    settingsNote(t(phase === 'betting' ? 'set.saved' : 'set.savedNext'), true);
    render();
  }

  function openSettings() {
    settingsNote('');
    renderSettings();
    el.settingsView.classList.remove('hidden');
  }

  // 언어를 바꾸면 고정 글자와 열려 있는 화면을 모두 다시 그림
  function changeLanguage() {
    applyLanguage();
    render();
    redrawMessage();
    redrawCoach();
    redrawResult();
    renderSettings();
    if (!el.chartView.classList.contains('hidden')) openChart();
    if (!el.statsView.classList.contains('hidden')) openStats();
    if (!el.drillView.classList.contains('hidden')) openDrill(drillCustom);
    if (!el.tourView.classList.contains('hidden')) renderTour();
  }
  function closeSettings() { el.settingsView.classList.add('hidden'); }

  // ---------- 실제 테이블 안내 ----------
  function openGuide() { el.guideView.scrollTop = 0; el.guideView.classList.remove('hidden'); }
  function closeGuide() { el.guideView.classList.add('hidden'); }

  // ---------- 첫 실행: 테이블 미니멈과 시작 자금 고르기 ----------
  // 처음 열었을 때 투어보다 먼저 한 번 보여줌. 고른 값은 규칙(minBet, startingBankroll)에 저장되고
  // 그 뒤로는 설정 화면에서 바꿈. 최대 베팅은 BJ.tableSetup이 미니멈에 맞춰 올려줌.
  const SETUP_MINS = [15, 25, 50, 100, 200, 500, 1000];
  const SETUP_BANKS = [500, 1000, 2000, 3000, 5000, 10000, 20000];
  const moneyComma = (n) => '$' + n.toLocaleString('en-US');   // 선택 버튼용: $1,000
  const setup = { minBet: rules.minBet, bankroll: rules.startingBankroll };

  function renderChoices(box, values, current, onPick) {
    box.innerHTML = '';
    for (const v of values) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'choice' + (v === current ? ' on' : '');
      b.textContent = moneyComma(v);
      b.addEventListener('click', () => onPick(v));
      box.appendChild(b);
    }
  }
  function renderSetup() {
    renderChoices(el.setupMinChoices, SETUP_MINS, setup.minBet, (v) => { setup.minBet = v; renderSetup(); });
    renderChoices(el.setupBankChoices, SETUP_BANKS, setup.bankroll, (v) => { setup.bankroll = v; renderSetup(); });
    el.setupMinInput.value = setup.minBet;
    el.setupBankInput.value = setup.bankroll;
    const r = BJ.tableSetup(setup.minBet, setup.bankroll, rules);
    el.setupNote.classList.toggle('hidden', !r.issue);
    el.setupNote.textContent = r.issue ? t('rule.' + r.issue) : '';
    el.setupSummary.textContent = r.rules
      ? t('setup.summary', { min: moneyComma(r.rules.minBet), max: moneyComma(r.rules.maxBet), bankroll: moneyComma(r.rules.startingBankroll),
          hands: Math.floor(r.rules.startingBankroll / r.rules.minBet) })
      : '';
    el.setupStartBtn.disabled = !!r.issue;
  }
  // again = 설정의 "처음부터 다시 시작"으로 연 것. 그때는 취소 버튼과 "기록도 지우기" 체크가 보이고 투어는 안 나옴
  let setupAgain = false;
  function openSetup(again) {
    setupAgain = !!again;
    setup.minBet = rules.minBet;
    setup.bankroll = rules.startingBankroll;
    el.setupClearStats.checked = false;
    el.setupClearRow.classList.toggle('hidden', !setupAgain);
    el.setupCancelBtn.classList.toggle('hidden', !setupAgain);
    renderSetup();
    el.setupView.classList.remove('hidden');
  }
  function closeSetup() { el.setupView.classList.add('hidden'); }
  // 설정 → 처음부터 다시 시작: 판이 끝난 상태에서만. 드릴 중이면 드릴도 끝냄
  function startOver() {
    if (phase !== 'betting') { settingsNote(t('set.finishHand')); return; }
    if (drill) exitDrill();
    closeSettings();
    openSetup(true);
  }
  // 자리에 앉기: 규칙과 잔고를 고른 값으로 맞추고, 처음이면 투어로 넘어감
  function finishSetup() {
    const r = BJ.tableSetup(setup.minBet, setup.bankroll, rules);
    if (r.issue) { renderSetup(); return; }
    Object.assign(rules, r.rules);
    saveRules();
    bankroll = rules.startingBankroll;
    bet = 0;
    lastBet = 0;
    saveState();
    if (setupAgain && el.setupClearStats.checked) { stats = Stats.empty(); saveStats(); }
    closeSetup();
    render();
    if (!setupAgain) openTour();
    else setMessage(() => t('set.bankrollSet', { amount: money(bankroll) }));
  }
  function onSetupInput(input, key) {
    const v = Number(input.value);
    if (Number.isFinite(v) && v > 0) setup[key] = Math.floor(v);
    renderSetup();
  }

  // ---------- 첫 실행 안내 (투어) ----------
  // 처음 열었을 때 한 번 보여주고, ? 화면의 버튼으로 다시 볼 수 있음
  // 글자는 i18n.js의 tour.N.title / tour.N.text. badge는 그 버튼에 쓰인 글자 그대로
  const TOUR_STEPS = [
    {},
    { button: 'chart-btn' },
    { button: 'stats-btn' },
    { button: 'coach-btn' },
    { button: 'guide-btn', badge: '?' },
    { button: 'settings-btn', badge: '⚙' },
  ];
  let tourIndex = 0;

  function renderTour() {
    const step = TOUR_STEPS[tourIndex];
    el.tourStep.textContent = t('tour.step', { i: tourIndex + 1, n: TOUR_STEPS.length });
    el.tourBadge.textContent = step.badge || (step.button ? $(step.button).textContent : '');
    el.tourTitle.textContent = t(`tour.${tourIndex + 1}.title`);
    el.tourText.textContent = t(`tour.${tourIndex + 1}.text`, { min: money(rules.minBet) });
    el.tourDots.innerHTML = TOUR_STEPS.map((_, i) => `<span class="${i === tourIndex ? 'on' : ''}"></span>`).join('');
    el.tourNextBtn.textContent = t(tourIndex === TOUR_STEPS.length - 1 ? 'tour.start' : 'tour.next');
    el.tourSkipBtn.classList.toggle('hidden', tourIndex === TOUR_STEPS.length - 1);
    for (const s of TOUR_STEPS) if (s.button) $(s.button).classList.toggle('spotlight', s.button === step.button);
  }
  function openTour() {
    tourIndex = 0;
    closeChart(); closeStats(); closeSettings(); closeGuide(); closeCoachMenu(); closeDrill();
    document.body.classList.add('touring');
    el.tourView.classList.remove('hidden');
    renderTour();
  }
  function closeTour() {
    document.body.classList.remove('touring');
    el.tourView.classList.add('hidden');
    for (const s of TOUR_STEPS) if (s.button) $(s.button).classList.remove('spotlight');
    prefs.tourSeen = true;
    saveState();
  }
  function tourNext() {
    if (tourIndex >= TOUR_STEPS.length - 1) return closeTour();
    tourIndex += 1;
    renderTour();
  }

  function resetBankroll() {
    if (phase !== 'betting') { settingsNote(t('set.finishHand')); return; }
    bankroll = rules.startingBankroll;
    bet = 0;
    saveState();
    render();
    settingsNote(t('set.bankrollSet', { amount: money(bankroll) }), true);
  }

  function restoreDefaultRules() {
    const decksChanged = rules.decks !== BJ.DEFAULT_RULES.decks;
    Object.assign(rules, BJ.DEFAULT_RULES);
    if (decksChanged) shoeNeedsReset = true;
    saveRules();
    renderSettings();
    render();
    settingsNote(t('set.defaults'), true);
  }
  function resetStats() {
    if (!confirm(t('stats.resetConfirm'))) return;
    stats = Stats.empty();
    saveStats();
    openStats();
  }

  // ---------- 버튼 연결 ----------
  el.clearBtn.addEventListener('click', clearBet);
  el.minBetBtn.addEventListener('click', betMinimum);
  el.rebetBtn.addEventListener('click', rebet);
  el.dealBtn.addEventListener('click', deal);
  el.refillBtn.addEventListener('click', refill);
  el.hitBtn.addEventListener('click', hit);
  el.standBtn.addEventListener('click', stand);
  el.doubleBtn.addEventListener('click', doubleDown);
  el.splitBtn.addEventListener('click', split);
  el.surrenderBtn.addEventListener('click', surrender);
  el.insuranceBtn.addEventListener('click', () => afterInsurance(true));
  el.noInsuranceBtn.addEventListener('click', () => afterInsurance(false));
  el.nextBtn.addEventListener('click', nextRound);
  el.drillBtn.addEventListener('click', () => openDrill(false));
  el.drillCloseBtn.addEventListener('click', closeDrill);
  el.drillStartBtn.addEventListener('click', () => startDrill(drillPicked()));
  el.drillIntroOk.addEventListener('click', drillIntroOk);
  // 결과 상자의 "이 패 연습하기" 버튼 (상자 내용은 매번 새로 만들어지므로 상자에서 받음)
  el.resultDetail.addEventListener('click', (e) => {
    const b = e.target.closest('[data-drill-sit]');
    if (b) startDrill([b.dataset.drillSit]);
  });
  el.drillExitBtn.addEventListener('click', exitDrill);
  el.coachBtn.addEventListener('click', toggleCoachMenu);
  for (const b of el.coachOptions) b.addEventListener('click', () => chooseCoachMode(b.dataset.mode));
  // 메뉴 바깥을 누르면 닫힘
  document.addEventListener('click', (e) => {
    if (el.coachMenu.classList.contains('hidden')) return;
    if (e.target.closest('#coach-menu') || e.target.closest('#coach-btn')) return;
    closeCoachMenu();
  });
  el.chartBtn.addEventListener('click', openChart);
  el.chartCloseBtn.addEventListener('click', closeChart);
  el.statsBtn.addEventListener('click', openStats);
  el.statsCloseBtn.addEventListener('click', closeStats);
  el.statsResetBtn.addEventListener('click', resetStats);
  el.statsExportBtn.addEventListener('click', exportStats);
  el.statsImportBtn.addEventListener('click', importStats);
  el.guideBtn.addEventListener('click', openGuide);
  el.guideCloseBtn.addEventListener('click', closeGuide);
  el.tourReplayBtn.addEventListener('click', openTour);
  el.setupStartBtn.addEventListener('click', finishSetup);
  el.setupCancelBtn.addEventListener('click', closeSetup);
  el.startOverBtn.addEventListener('click', startOver);
  el.setupMinInput.addEventListener('change', () => onSetupInput(el.setupMinInput, 'minBet'));
  el.setupBankInput.addEventListener('change', () => onSetupInput(el.setupBankInput, 'bankroll'));
  el.tourNextBtn.addEventListener('click', tourNext);
  el.tourSkipBtn.addEventListener('click', closeTour);
  el.settingsBtn.addEventListener('click', openSettings);
  el.settingsCloseBtn.addEventListener('click', closeSettings);
  el.resetBankrollBtn.addEventListener('click', resetBankroll);
  el.defaultRulesBtn.addEventListener('click', restoreDefaultRules);
  for (const input of el.settingInputs) input.addEventListener('change', () => onSettingChange(input));
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { closeChart(); closeStats(); closeSettings(); closeGuide(); closeCoachMenu(); closeDrill(); if (!el.tourView.classList.contains('hidden')) closeTour(); }
  });

  // 테스트용: 주소 뒤에 ?debug 를 붙이면 다음에 나올 카드를 정할 수 있음
  // 예: __rig('8♠','A♦','8♥','K♣')  → 플레이어 8, 딜러 A, 플레이어 8, 딜러 K 순서
  if (location.search.includes('debug')) {
    window.__rig = (...specs) => {
      const cards = specs.map((s) => ({ rank: s.slice(0, -1), suit: s.slice(-1) }));
      shoe.cards.splice(shoe.next, 0, ...cards);
      return `${cards.length} cards rigged`;
    };
    window.__decisions = () => roundDecisions;
    window.__stats = () => stats;
    window.__rules = () => rules;
    window.__seats = () => seats;
    window.__drill = () => drill;
  }

  applyLanguage();
  render();
  if (!prefs.tourSeen) openSetup();   // 처음 열었을 때만: 테이블 고르기 → 투어

  // ---------- 새 버전 확인 ----------
  // 아이폰 홈 화면 앱은 첫 화면 파일(index.html)을 오래 붙들고 있어서 새 버전이 늦게 보임.
  // 켤 때(그리고 다시 앞으로 올 때) 서버의 index.html을 캐시 없이 받아 버전을 비교하고,
  // 다르면 노란 줄을 띄움. 누르면 새로 받은 파일로 다시 연다.
  const updateBtn = $('update-btn');
  function currentVersion() {
    const m = /Version\s+(\d+)/.exec(document.querySelector('.version')?.textContent || '');
    return m ? Number(m[1]) : null;
  }
  async function checkForUpdate() {
    if (location.protocol === 'file:' || window.NATIVE_APP) return;   // 스토어 앱은 앱 스토어가 업데이트함
    const mine = currentVersion();
    if (!mine) return;
    try {
      const res = await fetch(location.pathname, { cache: 'reload' });
      if (!res.ok) return;
      const m = /Version\s+(\d+)/.exec(await res.text());
      if (m && Number(m[1]) !== mine) updateBtn.classList.remove('hidden');
    } catch (e) { /* 오프라인이면 조용히 넘어감 */ }
  }
  updateBtn.addEventListener('click', () => location.reload());
  checkForUpdate();
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') checkForUpdate(); });
})();
