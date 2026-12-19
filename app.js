// =====================================================================
// app.js — 화면 동작. game.js의 규칙 함수를 불러서 테이블을 진행합니다.
// =====================================================================
(() => {
  const rules = { ...BJ.DEFAULT_RULES };
  const DEAL_DELAY = 500;                 // 카드 한 장 사이의 간격(ms). 나중에 설정에서 조절
  const SHOW_TOTALS_DURING_PLAY = false;  // 플레이 중 합계 표시 여부. 나중에 설정에서 조절
  const STORAGE_KEY = 'blackjack-practice';

  // ---------- 저장/불러오기 (브라우저에 저장) ----------
  function loadState() {
    try { return JSON.parse(localStorage.getItem(STORAGE_KEY)) || {}; }
    catch { return {}; }
  }
  function saveState() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ bankroll, lastBet }));
  }

  // ---------- 게임 상태 ----------
  const saved = loadState();
  let bankroll = typeof saved.bankroll === 'number' ? saved.bankroll : rules.startingBankroll;
  let lastBet = saved.lastBet || 0;

  let shoe = BJ.createShoe(rules);
  let bet = 0;
  let playerCards = [];
  let dealerCards = [];
  let holeHidden = true;                  // 딜러 두 번째 카드가 엎어져 있는지
  let phase = 'betting';                  // betting | busy | player | result

  // ---------- 화면 요소 ----------
  const $ = (id) => document.getElementById(id);
  const el = {
    bankroll: $('bankroll'), shoeInfo: $('shoe-info'), message: $('message'),
    dealerCards: $('dealer-cards'), playerCards: $('player-cards'),
    dealerTotal: $('dealer-total'), playerTotal: $('player-total'), bet: $('bet'),
    result: $('result'), resultTitle: $('result-title'), resultAmount: $('result-amount'),
    panelBetting: $('panel-betting'), panelPlay: $('panel-play'), panelResult: $('panel-result'),
    chips: Array.from(document.querySelectorAll('.chip')),
    clearBtn: $('clear-btn'), rebetBtn: $('rebet-btn'), dealBtn: $('deal-btn'), refillBtn: $('refill-btn'),
    hitBtn: $('hit-btn'), standBtn: $('stand-btn'), nextBtn: $('next-btn'),
  };

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const money = (n) => `$${n}`;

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

  // 이미 그려진 카드는 그대로 두고, 새 카드만 추가 (애니메이션이 새 카드에만 나오도록)
  function renderCards(container, cards, hideSecond) {
    while (container.children.length < cards.length) {
      const i = container.children.length;
      container.appendChild(cardElement(cards[i], hideSecond && i === 1));
    }
    // 엎어둔 카드를 뒤집을 때
    const second = container.children[1];
    if (second && second.classList.contains('back') && !hideSecond) {
      const flipped = cardElement(cards[1], false);
      flipped.classList.add('flip');
      container.replaceChild(flipped, second);
    }
  }

  function clearTable() {
    el.dealerCards.innerHTML = '';
    el.playerCards.innerHTML = '';
    el.result.classList.add('hidden');
  }

  // ---------- 화면 갱신 ----------
  function render() {
    el.bankroll.textContent = money(bankroll);
    el.bet.textContent = money(bet);
    el.shoeInfo.textContent = `${rules.decks}-deck shoe · ${BJ.cardsRemaining(shoe)} cards left`;

    renderCards(el.dealerCards, dealerCards, holeHidden);
    renderCards(el.playerCards, playerCards, false);

    // 합계는 직접 더하는 연습이 되도록 플레이 중에는 숨기고, 판이 끝난 뒤에만 보여줌
    const showTotals = SHOW_TOTALS_DURING_PLAY || phase === 'result';
    if (!showTotals) {
      el.playerTotal.textContent = '';
      el.dealerTotal.textContent = '';
    } else {
      el.playerTotal.textContent = BJ.describeHand(playerCards);
      if (dealerCards.length === 0) el.dealerTotal.textContent = '';
      else if (holeHidden) el.dealerTotal.textContent = BJ.describeHand([dealerCards[0]]);
      else el.dealerTotal.textContent = BJ.describeHand(dealerCards);
    }

    el.panelBetting.classList.toggle('hidden', phase !== 'betting');
    el.panelPlay.classList.toggle('hidden', phase !== 'player' && phase !== 'busy');
    el.panelResult.classList.toggle('hidden', phase !== 'result');

    if (phase === 'betting') renderBetting();
    if (phase === 'player' || phase === 'busy') {
      el.hitBtn.disabled = phase !== 'player';
      el.standBtn.disabled = phase !== 'player';
    }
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

  function setMessage(text) { el.message.textContent = text; }

  function showResult(result, payout) {
    const titles = { blackjack: 'Blackjack!', win: 'You Win', lose: 'You Lose', push: 'Push' };
    const net = payout - bet;
    let amount;
    if (result === 'push') amount = `${money(bet)} returned`;
    else if (net > 0) amount = `+${money(net)} · ${money(payout)} paid`;
    else amount = `-${money(bet)}`;
    el.resultTitle.textContent = titles[result];
    el.resultAmount.textContent = amount;
    el.result.className = `result ${result}`;
    setMessage('');   // 결과 창이 가운데에 뜨므로 안내 문구는 비움
  }

  // ---------- 진행 ----------
  async function dealTo(hand) {
    hand.push(BJ.drawCard(shoe));
    render();
    await sleep(DEAL_DELAY);
  }

  async function deal() {
    if (phase !== 'betting' || BJ.betProblem(bet, bankroll, rules)) return;
    phase = 'busy';
    render();

    if (BJ.needsShuffle(shoe)) {
      setMessage('Shuffling the shoe…');
      shoe = BJ.createShoe(rules);
      await sleep(DEAL_DELAY * 2);
    }

    bankroll -= bet;
    lastBet = bet;
    saveState();
    playerCards = [];
    dealerCards = [];
    holeHidden = true;
    clearTable();
    render();
    setMessage('Dealing…');

    // 실제 테이블 순서: 플레이어 → 딜러 → 플레이어 → 딜러(엎은 카드)
    await dealTo(playerCards);
    await dealTo(dealerCards);
    await dealTo(playerCards);
    await dealTo(dealerCards);

    // 딜러가 A나 10을 보이면 블랙잭인지 먼저 확인
    if (BJ.dealerShouldPeek(dealerCards[0])) {
      setMessage('Dealer checks for blackjack…');
      await sleep(DEAL_DELAY * 2);
      if (BJ.isBlackjack(dealerCards)) {
        setMessage('Dealer has blackjack!');
        return finishRound();
      }
      setMessage('No dealer blackjack');
      await sleep(DEAL_DELAY);
    }

    if (BJ.isBlackjack(playerCards)) return finishRound();

    phase = 'player';
    render();
    setMessage('Your move');
  }

  async function hit() {
    if (phase !== 'player') return;
    phase = 'busy';
    render();
    await dealTo(playerCards);
    if (BJ.isBust(playerCards)) {
      setMessage('Bust!');
      await sleep(DEAL_DELAY);
      return finishRound();
    }
    phase = 'player';
    render();
    setMessage('Your move');
  }

  async function stand() {
    if (phase !== 'player') return;
    phase = 'busy';
    render();
    setMessage("Dealer's turn");
    holeHidden = false;
    render();
    await sleep(DEAL_DELAY * 1.5);
    while (BJ.dealerShouldHit(dealerCards, rules)) await dealTo(dealerCards);
    finishRound();
  }

  function finishRound() {
    holeHidden = false;
    const { result, payout } = BJ.settle(playerCards, dealerCards, bet, rules);
    bankroll += payout;
    phase = 'result';
    saveState();
    render();
    showResult(result, payout);
  }

  function nextRound() {
    bet = 0;
    playerCards = [];
    dealerCards = [];
    holeHidden = true;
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

  // ---------- 버튼 연결 ----------
  for (const chip of el.chips) chip.addEventListener('click', () => addChip(Number(chip.dataset.value)));
  el.clearBtn.addEventListener('click', clearBet);
  el.rebetBtn.addEventListener('click', rebet);
  el.dealBtn.addEventListener('click', deal);
  el.refillBtn.addEventListener('click', refill);
  el.hitBtn.addEventListener('click', hit);
  el.standBtn.addEventListener('click', stand);
  el.nextBtn.addEventListener('click', nextRound);

  render();
})();
