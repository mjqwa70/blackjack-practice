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
  const prefs = { coachMode: 'mistakes', speed: 'normal', showTotals: false, tourSeen: false };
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
  const COACH_LABELS = { mistakes: 'Coach: On', hint: 'Coach: Hints', off: 'Coach: Off' };
  // Coach 버튼으로 모드를 바꿀 때 잠깐 보여주는 설명
  const COACH_DESCRIPTIONS = {
    mistakes: 'Play your way. If you make a wrong move, the coach tells you right after.',
    hint: 'Before you move, the coach shows you the best move.',
    off: 'The coach says nothing. Like a real casino.',
  };
  if (saved.prefs) {
    if (COACH_MODES.includes(saved.prefs.coachMode)) prefs.coachMode = saved.prefs.coachMode;
    if (SPEEDS[saved.prefs.speed]) prefs.speed = saved.prefs.speed;
    if (typeof saved.prefs.showTotals === 'boolean') prefs.showTotals = saved.prefs.showTotals;
    if (saved.prefs.tourSeen === true) prefs.tourSeen = true;
  } else if (COACH_MODES.includes(saved.coachMode)) {
    prefs.coachMode = saved.coachMode;   // 예전 저장 형식
  }
  let shoeNeedsReset = false;  // 덱 수를 바꾸면 다음 판에 새 슈
  let roundDecisions = [];     // 이번 판의 선택 기록 {situation, recommended, chosen, correct}
  let stats = loadStats();     // 누적 기록 (stats.js)

  let shoe = BJ.createShoe(rules);
  let bet = 0;                 // 베팅 단계에서 쌓는 금액
  let hands = [];              // 플레이어 손들 (스플릿하면 늘어남)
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
    hands: $('player-hands'), betSpot: $('bet-spot'), bet: $('bet'),
    result: $('result'), resultTitle: $('result-title'), resultAmount: $('result-amount'), resultDetail: $('result-detail'),
    panelBetting: $('panel-betting'), panelPlay: $('panel-play'), panelInsurance: $('panel-insurance'), panelResult: $('panel-result'),
    chips: Array.from(document.querySelectorAll('.chip')),
    clearBtn: $('clear-btn'), rebetBtn: $('rebet-btn'), dealBtn: $('deal-btn'), refillBtn: $('refill-btn'),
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
    tourView: $('tour-view'), tourStep: $('tour-step'), tourBadge: $('tour-badge'), tourTitle: $('tour-title'), tourText: $('tour-text'),
    tourDots: $('tour-dots'), tourSkipBtn: $('tour-skip-btn'), tourNextBtn: $('tour-next-btn'),
    settingsBtn: $('settings-btn'), settingsView: $('settings-view'), settingsCloseBtn: $('settings-close-btn'), settingsNote: $('settings-note'),
    resetBankrollBtn: $('reset-bankroll-btn'), defaultRulesBtn: $('default-rules-btn'),
    settingInputs: Array.from(document.querySelectorAll('#settings-view [data-rule], #settings-view [data-pref]')),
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
      const div = handElement(hand);
      renderCards(div.querySelector('.cards'), hand.cards, false);
      div.classList.toggle('active', (phase === 'player' || phase === 'busy') && i === active && hands.length > 1);
      div.querySelector('.total').textContent = showTotals ? BJ.describeHand(hand.cards, hand.fromSplit) : '';
      div.querySelector('.hand-bet').textContent = money(hand.bet) + (hand.doubled ? ' (doubled)' : '');
      const res = div.querySelector('.hand-result');
      res.textContent = hand.resultLabel || '';
      res.className = 'hand-result ' + (hand.result || '');
    });
  }

  function clearTable() {
    el.dealerCards.innerHTML = '';
    el.hands.innerHTML = '';
    handElements.clear();
    el.result.classList.add('hidden');
  }

  // ---------- 화면 갱신 ----------
  function render() {
    el.bankroll.textContent = money(bankroll);
    el.bet.textContent = money(bet);
    el.shoeInfo.textContent = `${rules.decks}-deck shoe · ${BJ.cardsRemaining(shoe)} left`;

    renderCards(el.dealerCards, dealerCards, holeHidden);

    // 합계는 직접 더하는 연습이 되도록 플레이 중에는 숨기고, 판이 끝난 뒤에만 보여줌
    const showTotals = prefs.showTotals || phase === 'result';
    if (dealerCards.length === 0 || !showTotals) el.dealerTotal.textContent = '';
    else if (holeHidden) el.dealerTotal.textContent = BJ.describeHand([dealerCards[0]]);
    else el.dealerTotal.textContent = BJ.describeHand(dealerCards);

    renderHands(showTotals);
    el.betSpot.classList.toggle('hidden', phase !== 'betting');

    el.panelBetting.classList.toggle('hidden', phase !== 'betting');
    el.panelPlay.classList.toggle('hidden', phase !== 'player' && phase !== 'busy');
    el.panelInsurance.classList.toggle('hidden', phase !== 'insurance');
    el.panelResult.classList.toggle('hidden', phase !== 'result');

    el.coachBtn.textContent = COACH_LABELS[prefs.coachMode];
    // Hints 모드: 선택할 차례가 되면 기본 전략의 정답을 바로 보여줌 (행동하기 전에)
    if (prefs.coachMode === 'hint') {
      if (phase === 'player') showHint();
      else if (phase === 'insurance') showInsuranceHint();
    }
    el.refillBtn.textContent = `Refill Bankroll (${money(rules.startingBankroll)})`;

    if (phase === 'betting') renderBetting();
    if (phase === 'player' || phase === 'busy') renderActions();
  }

  function renderBetting() {
    const broke = bankroll < rules.minBet;
    el.refillBtn.classList.toggle('hidden', !broke);
    el.dealBtn.classList.toggle('hidden', broke);

    for (const chip of el.chips) {
      const v = Number(chip.dataset.value);
      chip.disabled = broke || bet + v > bankroll || bet + v > rules.maxBet;
    }
    el.clearBtn.disabled = bet === 0;
    el.rebetBtn.disabled = broke || lastBet === 0 || lastBet > bankroll;
    el.rebetBtn.textContent = lastBet ? `Rebet ${money(lastBet)}` : 'Rebet';

    const problem = BJ.betProblem(bet, bankroll, rules);
    el.dealBtn.disabled = !!problem;
    if (broke) setMessage(`Bankroll is below the table minimum (${money(rules.minBet)})`);
    else setMessage(problem || `Betting ${money(bet)}. Tap Deal`);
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

  function setMessage(text) { el.message.textContent = text; }

  // ---------- 전략 코치 ----------
  function showCoach(kind, title, text) {
    el.coach.className = `coach ${kind}`;
    el.coachTitle.textContent = title;
    el.coachText.textContent = text;
  }
  function hideCoach() { el.coach.className = 'coach hidden'; }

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
    else showCoach('bad', `Basic strategy: ${STRATEGY.ACTION_NAMES[rec.action]} (${rec.situation})`, rec.reason);
  }

  function showHint() {
    if (phase !== 'player') return;
    const rec = recommendNow();
    showCoach('hint', `${STRATEGY.ACTION_NAMES[rec.action]} — ${rec.situation}`, rec.reason);
  }

  function showInsuranceHint() {
    if (phase !== 'insurance') return;
    const playerBJ = BJ.isBlackjack(hands[0].cards);
    showCoach('hint', playerBJ ? 'Decline even money' : 'Decline insurance', STRATEGY.insuranceAdvice(playerBJ, rules));
  }

  function setCoachMode(mode) {
    prefs.coachMode = mode;
    saveState();
    if (mode !== 'hint') hideCoach();
    render();
  }
  let coachInfoTimer = null;
  // 상단 Coach 버튼: 누르면 On / Hints / Off 메뉴가 열리고, 고르면 설명이 잠깐 보였다 사라짐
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
    // Hints 모드에서 플레이 중이면 이미 정답 배너가 떠 있으니 그대로 둠
    if (mode === 'hint' && (phase === 'player' || phase === 'insurance')) return;
    showCoach('info', COACH_LABELS[mode], COACH_DESCRIPTIONS[mode]);
    clearTimeout(coachInfoTimer);
    coachInfoTimer = setTimeout(() => { if (el.coach.classList.contains('info')) hideCoach(); }, 3500);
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
      setMessage(shoeNeedsReset ? 'New shoe…' : 'Shuffling the shoe…');
      shoe = BJ.createShoe(rules);
      shoeNeedsReset = false;
      await sleep(dealDelay() * 2);
    }

    bankroll -= bet;
    lastBet = bet;
    saveState();
    hands = [BJ.makeHand([], bet)];
    active = 0;
    dealerCards = [];
    holeHidden = true;
    insuranceBet = 0;
    evenMoney = false;
    roundDecisions = [];
    hideCoach();
    clearTable();
    render();
    setMessage('Dealing…');

    // 실제 테이블 순서: 플레이어 → 딜러 → 플레이어 → 딜러(엎은 카드)
    await dealTo(hands[0].cards);
    await dealTo(dealerCards);
    await dealTo(hands[0].cards);
    await dealTo(dealerCards, false);

    // 딜러가 A를 보이면 인슈어런스(플레이어가 블랙잭이면 이븐머니)를 먼저 물어봄
    if (dealerCards[0].rank === 'A') {
      phase = 'insurance';
      const playerBJ = BJ.isBlackjack(hands[0].cards);
      el.insuranceTitle.textContent = playerBJ ? 'Dealer shows an Ace. Even money?' : 'Dealer shows an Ace. Insurance?';
      el.insuranceBtn.textContent = playerBJ ? `Even Money (${money(hands[0].bet)})` : `Insurance (${money(BJ.maxInsurance(hands[0].bet))})`;
      el.insuranceBtn.disabled = !playerBJ && bankroll < BJ.maxInsurance(hands[0].bet);
      el.noInsuranceBtn.textContent = playerBJ ? 'No, Thanks' : 'No Insurance';
      render();
      setMessage(playerBJ ? 'You have blackjack. Take even money?' : 'Insurance pays 2 to 1');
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
      showCoach('bad', playerBJ ? 'Basic strategy: decline even money' : 'Basic strategy: decline insurance', STRATEGY.insuranceAdvice(playerBJ, rules));
    } else if (prefs.coachMode === 'hint') {
      hideCoach();
    }
    if (take && playerBJ) {
      evenMoney = true;
      setMessage('Even money taken');
    } else if (take) {
      insuranceBet = BJ.maxInsurance(hands[0].bet);
      bankroll -= insuranceBet;
      setMessage(`Insurance ${money(insuranceBet)} placed`);
    } else {
      setMessage(playerBJ ? 'Even money declined' : 'No insurance');
    }
    render();
    await sleep(dealDelay());
    await afterInitialDeal();
  }

  async function afterInitialDeal() {
    // 딜러가 A나 10을 보이면 블랙잭인지 먼저 확인
    let note = '';
    if (BJ.dealerShouldPeek(dealerCards[0])) {
      setMessage('Dealer checks for blackjack…');
      await sleep(dealDelay() * 1.5);
      if (BJ.isBlackjack(dealerCards)) {
        setMessage('Dealer has blackjack!');
        return finishRound();
      }
      note = insuranceBet ? `No dealer blackjack. Insurance ${money(insuranceBet)} lost. ` : 'No dealer blackjack. ';
    }

    if (BJ.isBlackjack(hands[0].cards)) return finishRound();

    phase = 'player';
    render();
    setMessage(note + 'Your move');   // 확인 결과를 보여주되, 버튼은 바로 켬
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
      setMessage('Bust!');
      hand.done = true;
      await sleep(dealDelay());
      return nextHand();
    }
    phase = 'player';
    render();
    setMessage(hands.length > 1 ? `Hand ${active + 1}: your move` : 'Your move');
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
    setMessage(`Double down. One card only`);
    await sleep(dealDelay());
    await dealTo(hand.cards);
    if (BJ.isBust(hand.cards)) {
      setMessage('Bust!');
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
    setMessage(`Surrender. Half the bet (${money(BJ.surrenderRefund(hand.bet))}) comes back`);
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
    setMessage(aces ? 'Split aces. One card each' : 'Split');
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
    setMessage(hands.length > 1 ? `Hand ${index + 1}: your move` : 'Your move');
  }

  async function nextHand() {
    const next = hands.findIndex((h) => !h.done);
    if (next !== -1) return playHand(next);
    await dealerTurn();
  }

  async function dealerTurn() {
    phase = 'busy';
    render();
    holeHidden = false;
    render();
    const anyoneStanding = hands.some((h) => !BJ.isBust(h.cards) && !h.surrendered);
    if (anyoneStanding) {
      setMessage("Dealer's turn");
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
    const lines = [];

    hands.forEach((hand, i) => {
      let result, payout;
      if (hand.surrendered) {
        result = 'lose'; payout = BJ.surrenderRefund(hand.bet);   // 서렌더: 절반만 돌려받음
      } else if (evenMoney) {
        result = 'win'; payout = hand.bet * 2;            // 이븐머니: 딜러 결과와 상관없이 1:1
      } else {
        ({ result, payout } = BJ.settle(hand.cards, dealerCards, hand.bet, rules, hand.fromSplit));
      }
      hand.result = result;
      hand.resultLabel = hand.surrendered ? 'Surrender' : resultTitle(result, evenMoney);
      totalPayout += payout;
      totalBet += hand.bet;
      if (hands.length > 1) lines.push(`Hand ${i + 1}: ${hand.resultLabel} ${signed(payout - hand.bet)}`);
    });

    if (insuranceBet) {
      const insPay = BJ.insurancePayout(insuranceBet, dealerBJ);
      totalPayout += insPay;
      lines.push(`Insurance: ${dealerBJ ? 'wins' : 'loses'} ${signed(insPay - insuranceBet)}`);
    }

    bankroll += totalPayout;
    phase = 'result';
    saveState();

    // 코치 배너는 판이 끝나면 내리고, 이번 판의 실수는 결과 상자에 정리해서 보여줌
    hideCoach();
    if (prefs.coachMode !== 'off') {
      const name = (a) => STRATEGY.ACTION_NAMES[a] || (a === 'decline' ? 'Decline' : a === 'take' ? 'Take' : a);
      for (const d of roundDecisions) {
        if (!d.correct) lines.push(`<span class="coach-line">Coach: ${d.situation} → ${name(d.recommended)}, not ${name(d.chosen)}</span>`);
      }
    }

    // 기록에 더하기
    stats = Stats.recordRound(stats, {
      hands: hands.map((h) => ({ result: h.result, blackjack: BJ.isBlackjack(h.cards, h.fromSplit) })),
      net: totalPayout - totalBet,
      decisions: roundDecisions,
    });
    saveStats();

    render();
    showResult(totalPayout - totalBet, lines);
  }

  function resultTitle(result, isEvenMoney) {
    if (isEvenMoney) return 'Even Money';
    return { blackjack: 'Blackjack!', win: 'Win', lose: 'Lose', push: 'Push' }[result];
  }

  function showResult(net, lines) {
    let title, cls;
    if (hands.length === 1 && !insuranceBet) {
      const h = hands[0];
      title = h.surrendered ? 'Surrender' : evenMoney ? 'Even Money' : { blackjack: 'Blackjack!', win: 'You Win', lose: 'You Lose', push: 'Push' }[h.result];
      cls = h.result;
    } else {
      title = net > 0 ? 'You Win' : net < 0 ? 'You Lose' : 'Break Even';
      cls = net > 0 ? 'win' : net < 0 ? 'lose' : 'push';
    }
    el.resultTitle.textContent = title;
    el.resultAmount.textContent = net === 0 ? (title === 'Push' ? 'Bet returned' : 'Net $0') : signed(net);
    el.resultDetail.innerHTML = lines.map((l) => `<div>${l}</div>`).join('');
    el.resultDetail.classList.toggle('hidden', lines.length === 0);
    el.result.className = `result ${cls}`;
    setMessage('');
  }

  function nextRound() {
    bet = 0;
    hands = [];
    dealerCards = [];
    holeHidden = true;
    insuranceBet = 0;
    evenMoney = false;
    phase = 'betting';
    clearTable();
    render();
  }

  // ---------- 베팅 조작 ----------
  function addChip(value) {
    if (phase !== 'betting') return;
    if (bet + value > bankroll || bet + value > rules.maxBet) return;
    bet += value;
    render();
  }
  function clearBet() { bet = 0; render(); }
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
  const CODE_LEGEND = {
    H: 'Hit', S: 'Stand', Dh: 'Double, else hit', Ds: 'Double, else stand', P: 'Split',
    Rh: 'Surrender, else hit', Rs: 'Surrender, else stand', Rp: 'Surrender, else split',
  };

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
    el.chartRules.textContent = STRATEGY.describeRules(rules);

    // 지금 플레이 중이면 현재 상황의 칸을 표시
    let now = null;
    if (phase === 'player' && currentHand() && dealerCards[0]) {
      const info = STRATEGY.classify(currentHand().cards);
      const up = STRATEGY.UP.indexOf(dealerCards[0].rank === 'A' ? 'A' : String(BJ.cardValue(dealerCards[0])));
      if (chart[info.section][info.row]) now = { section: info.section, row: info.row, up };
    }
    const nowIn = (section) => (now && now.section === section ? now : null);

    const range = (lo, hi) => Array.from({ length: hi - lo + 1 }, (_, i) => String(lo + i));
    const hard = chartTable('Hard totals', chart.hard, range(5, 21), (k) => k, nowIn('hard'), true);
    const soft = chartTable('Soft totals (ace counted as 11)', chart.soft, range(13, 21), (k) => `A,${k - 11}`, nowIn('soft'), true);
    const pairs = chartTable('Pairs', chart.pairs, [...range(2, 10), 'A'], (k) => `${k},${k}`, nowIn('pairs'));
    el.chartTables.innerHTML = hard.html + soft.html + pairs.html;

    const used = new Set([...hard.used, ...soft.used, ...pairs.used]);
    el.chartLegend.innerHTML = Object.keys(CODE_LEGEND).filter((c) => used.has(c))
      .map((c) => `<div><span class="key c-${CODE_CLASS[c]}">${c}</span>${CODE_LEGEND[c]}</div>`).join('');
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
    html += statBox('Rounds played', { text: s.rounds }, s.hands !== s.rounds ? `${s.hands} hands (splits counted separately)` : '');
    html += statBox('Net result', { text: s.net === 0 ? '$0' : signed(s.net), cls: netCls });
    html += statBox('Won', { text: s.won, cls: s.won ? 'pos' : '' }, rate === null ? '' : `${rate}% of decided hands`);
    html += statBox('Lost', { text: s.lost, cls: s.lost ? 'neg' : '' });
    html += statBox('Pushed', { text: s.pushed });
    html += statBox('Blackjacks', { text: s.blackjacks });
    html += statBox('Basic strategy accuracy',
      { text: acc === null ? '–' : `${acc}%`, cls: acc === null ? '' : acc >= 90 ? 'pos' : acc < 70 ? 'neg' : '' },
      acc === null ? 'Play a few hands to see your accuracy' : `${s.correct} of ${s.decisions} decisions matched basic strategy`
        + `<div class="bar"><div style="width:${acc}%"></div></div>`,
      'wide');
    html += '</div>';

    html += '<h3>Most common mistakes</h3>';
    const top = Stats.topMistakes(s, 5);
    if (top.length === 0) html += '<p class="empty-note">No mistakes recorded yet.</p>';
    else {
      const name = (a) => STRATEGY.ACTION_NAMES[a] || (a === 'decline' ? 'Decline' : a === 'take' ? 'Take' : a);
      html += '<ul class="mistakes">' + top.map((m) =>
        `<li><div>${m.situation}<small>Should: ${name(m.recommended)} · You usually: ${name(m.usual)}</small></div><span class="count">${m.count}×</span></li>`
      ).join('') + '</ul>';
    }
    el.statsBody.innerHTML = html;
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
    statsNote(copied
      ? `Backup copied (${stats.rounds} rounds). Paste it into Notes or a message to keep it.`
      : 'Could not copy automatically. Select the text below and copy it.', copied);
  }

  // 기록 가져오기: 상자에 붙여 넣은 백업으로 현재 기록을 바꿈
  function importStats() {
    const text = el.statsBackup.value.trim();
    if (!text) { statsNote('Paste a backup into the box first.'); return; }
    const restored = Stats.fromBackup(text);
    if (!restored) { statsNote('That is not a valid backup. Copy the whole text, starting with { and ending with }.'); return; }
    const hasCurrent = stats.rounds > 0 || stats.decisions > 0;
    if (hasCurrent && !confirm(`Replace your current stats (${stats.rounds} rounds) with this backup (${restored.rounds} rounds)?`)) return;
    stats = restored;
    saveStats();
    openStats();
    statsNote(`Restored: ${restored.rounds} rounds, ${restored.decisions} decisions.`, true);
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
      else { prefs[input.dataset.pref] = value; saveState(); render(); }
      settingsNote('');
      return;
    }
    const key = input.dataset.rule;
    const candidate = { ...rules, [key]: value };
    const problem = BJ.rulesProblem(candidate);
    if (problem) {
      settingsNote(problem);
      renderSettings();   // 잘못된 값은 되돌림
      return;
    }
    if (key === 'decks' && value !== rules.decks) shoeNeedsReset = true;
    rules[key] = value;
    saveRules();
    settingsNote(phase === 'betting' ? 'Saved' : 'Saved. Applies from the next hand', true);
    render();
  }

  function openSettings() {
    settingsNote('');
    renderSettings();
    el.settingsView.classList.remove('hidden');
  }
  function closeSettings() { el.settingsView.classList.add('hidden'); }

  // ---------- 실제 테이블 안내 ----------
  function openGuide() { el.guideView.scrollTop = 0; el.guideView.classList.remove('hidden'); }
  function closeGuide() { el.guideView.classList.add('hidden'); }

  // ---------- 첫 실행 안내 (투어) ----------
  // 처음 열었을 때 한 번 보여주고, ? 화면의 버튼으로 다시 볼 수 있음
  const TOUR_STEPS = [
    { title: 'Welcome to the table', text: 'Practice blackjack the way it is played at Cache Creek: 6 decks, $15 minimum, dealer stands on soft 17. Tap chips to bet, tap Deal, then Hit, Stand, Double or Split.' },
    { button: 'chart-btn', badge: 'Chart', title: 'Basic strategy chart', text: 'The full chart for the current rules. Open it during a hand and your exact situation is outlined.' },
    { button: 'stats-btn', badge: 'Stats', title: 'Your record', text: 'Rounds, wins, net result, how often you match basic strategy, and the mistakes you make most. Copy a backup there so the record survives.' },
    { button: 'coach-btn', badge: 'Coach: On', title: 'Coach', text: 'The coach knows the best move for every hand. On: tells you when you made a wrong move. Hints: shows the best move before you move. Off: says nothing. Tap the button to choose.' },
    { button: 'guide-btn', badge: '?', title: 'Real table guide', text: 'What this app cannot teach: buying in, hand signals, etiquette and the words you will hear from the dealer.' },
    { button: 'settings-btn', badge: '⚙', title: 'Settings', text: 'Rules (decks, soft 17, splits, surrender), table limits, dealing speed and coach mode. Defaults match Cache Creek.' },
  ];
  let tourIndex = 0;

  function renderTour() {
    const step = TOUR_STEPS[tourIndex];
    el.tourStep.textContent = `${tourIndex + 1} of ${TOUR_STEPS.length}`;
    el.tourBadge.textContent = step.badge || '';
    el.tourTitle.textContent = step.title;
    el.tourText.textContent = step.text;
    el.tourDots.innerHTML = TOUR_STEPS.map((_, i) => `<span class="${i === tourIndex ? 'on' : ''}"></span>`).join('');
    el.tourNextBtn.textContent = tourIndex === TOUR_STEPS.length - 1 ? 'Start playing' : 'Next';
    el.tourSkipBtn.classList.toggle('hidden', tourIndex === TOUR_STEPS.length - 1);
    for (const s of TOUR_STEPS) if (s.button) $(s.button).classList.toggle('spotlight', s.button === step.button);
  }
  function openTour() {
    tourIndex = 0;
    closeChart(); closeStats(); closeSettings(); closeGuide(); closeCoachMenu();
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
    if (phase !== 'betting') { settingsNote('Finish the current hand first'); return; }
    bankroll = rules.startingBankroll;
    bet = 0;
    saveState();
    render();
    settingsNote(`Bankroll set to ${money(bankroll)}`, true);
  }

  function restoreDefaultRules() {
    const decksChanged = rules.decks !== BJ.DEFAULT_RULES.decks;
    Object.assign(rules, BJ.DEFAULT_RULES);
    if (decksChanged) shoeNeedsReset = true;
    saveRules();
    renderSettings();
    render();
    settingsNote('Default rules restored (Cache Creek 6-deck table)', true);
  }
  function resetStats() {
    if (!confirm('Reset all stats? This cannot be undone.')) return;
    stats = Stats.empty();
    saveStats();
    openStats();
  }

  // ---------- 버튼 연결 ----------
  for (const chip of el.chips) chip.addEventListener('click', () => addChip(Number(chip.dataset.value)));
  el.clearBtn.addEventListener('click', clearBet);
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
  el.tourNextBtn.addEventListener('click', tourNext);
  el.tourSkipBtn.addEventListener('click', closeTour);
  el.settingsBtn.addEventListener('click', openSettings);
  el.settingsCloseBtn.addEventListener('click', closeSettings);
  el.resetBankrollBtn.addEventListener('click', resetBankroll);
  el.defaultRulesBtn.addEventListener('click', restoreDefaultRules);
  for (const input of el.settingInputs) input.addEventListener('change', () => onSettingChange(input));
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { closeChart(); closeStats(); closeSettings(); closeGuide(); closeCoachMenu(); if (!el.tourView.classList.contains('hidden')) closeTour(); }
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
  }

  render();
  if (!prefs.tourSeen) openTour();   // 처음 열었을 때만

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
    if (location.protocol === 'file:') return;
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
