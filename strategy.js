// =====================================================================
// strategy.js — 기본 전략(basic strategy) 표와 추천 계산 (화면과 무관한 순수 로직)
// 출처: wizardofodds.com 기본 전략표 (1덱 / 2덱 / 4~8덱, 각각 S17 / H17).
// 전략 코치와 전략표 화면이 모두 이 파일의 같은 데이터를 사용하므로 둘이 어긋나지 않습니다.
//
// 표기 (실제 전략표와 같은 기호):
//   H  = 히트                 S  = 스탠드
//   Dh = 더블, 안 되면 히트    Ds = 더블, 안 되면 스탠드
//   P  = 스플릿
//   Ph = 스플릿 후 더블(DAS)이 허용되면 스플릿, 아니면 히트
//   Pd = DAS 허용이면 스플릿, 아니면 더블     Ps = DAS 허용이면 스플릿, 아니면 스탠드
//   Rh = 서렌더, 안 되면 히트  Rs = 서렌더, 안 되면 스탠드
//   Rp = 서렌더, 안 되면 스플릿   Rpn = 서렌더(DAS 불가일 때만), 아니면 스플릿
// 각 줄은 딜러 업카드 2 3 4 5 6 7 8 9 10 A 순서입니다.
// =====================================================================
const STRATEGY = (() => {
  const UP = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'A'];

  // ---------- 4~8덱 ----------
  const MULTI_S17 = {
    hard: {
      '4-8':  'H  H  H  H  H  H  H  H  H  H',
      '9':    'H  Dh Dh Dh Dh H  H  H  H  H',
      '10':   'Dh Dh Dh Dh Dh Dh Dh Dh H  H',
      '11':   'Dh Dh Dh Dh Dh Dh Dh Dh Dh H',
      '12':   'H  H  S  S  S  H  H  H  H  H',
      '13':   'S  S  S  S  S  H  H  H  H  H',
      '14':   'S  S  S  S  S  H  H  H  H  H',
      '15':   'S  S  S  S  S  H  H  H  Rh H',
      '16':   'S  S  S  S  S  H  H  Rh Rh Rh',
      '17-21':'S  S  S  S  S  S  S  S  S  S',
    },
    soft: {
      '13':   'H  H  H  Dh Dh H  H  H  H  H',
      '14':   'H  H  H  Dh Dh H  H  H  H  H',
      '15':   'H  H  Dh Dh Dh H  H  H  H  H',
      '16':   'H  H  Dh Dh Dh H  H  H  H  H',
      '17':   'H  Dh Dh Dh Dh H  H  H  H  H',
      '18':   'S  Ds Ds Ds Ds S  S  H  H  H',
      '19-21':'S  S  S  S  S  S  S  S  S  S',
    },
    pairs: {
      '2':    'Ph Ph P  P  P  P  H  H  H  H',
      '3':    'Ph Ph P  P  P  P  H  H  H  H',
      '4':    'H  H  H  Ph Ph H  H  H  H  H',
      '5':    'Dh Dh Dh Dh Dh Dh Dh Dh H  H',
      '6':    'Ph P  P  P  P  H  H  H  H  H',
      '7':    'P  P  P  P  P  P  H  H  H  H',
      '8':    'P  P  P  P  P  P  P  P  P  P',
      '9':    'P  P  P  P  P  S  P  P  S  S',
      '10':   'S  S  S  S  S  S  S  S  S  S',
      'A':    'P  P  P  P  P  P  P  P  P  P',
    },
  };
  const MULTI_H17 = withChanges(MULTI_S17, {
    hard: {
      '11':   'Dh Dh Dh Dh Dh Dh Dh Dh Dh Dh',
      '15':   'S  S  S  S  S  H  H  H  Rh Rh',
      '17':   'S  S  S  S  S  S  S  S  S  Rs',
    },
    soft: {
      '18':   'Ds Ds Ds Ds Ds S  S  H  H  H',
      '19':   'S  S  S  S  Ds S  S  S  S  S',
    },
    pairs: {
      '8':    'P  P  P  P  P  P  P  P  P  Rp',
    },
  });

  // ---------- 2덱 ----------
  const DOUBLE_S17 = {
    hard: {
      '4-8':  'H  H  H  H  H  H  H  H  H  H',
      '9':    'Dh Dh Dh Dh Dh H  H  H  H  H',
      '10':   'Dh Dh Dh Dh Dh Dh Dh Dh H  H',
      '11':   'Dh Dh Dh Dh Dh Dh Dh Dh Dh Dh',
      '12':   'H  H  S  S  S  H  H  H  H  H',
      '13':   'S  S  S  S  S  H  H  H  H  H',
      '14':   'S  S  S  S  S  H  H  H  H  H',
      '15':   'S  S  S  S  S  H  H  H  Rh H',
      '16':   'S  S  S  S  S  H  H  H  Rh Rh',
      '17-21':'S  S  S  S  S  S  S  S  S  S',
    },
    soft: {
      '13':   'H  H  H  Dh Dh H  H  H  H  H',
      '14':   'H  H  H  Dh Dh H  H  H  H  H',
      '15':   'H  H  Dh Dh Dh H  H  H  H  H',
      '16':   'H  H  Dh Dh Dh H  H  H  H  H',
      '17':   'H  Dh Dh Dh Dh H  H  H  H  H',
      '18':   'S  Ds Ds Ds Ds S  S  H  H  S',
      '19-21':'S  S  S  S  S  S  S  S  S  S',
    },
    pairs: {
      '2':    'Ph Ph P  P  P  P  H  H  H  H',
      '3':    'Ph Ph P  P  P  P  H  H  H  H',
      '4':    'H  H  H  Ph Ph H  H  H  H  H',
      '5':    'Dh Dh Dh Dh Dh Dh Dh Dh H  H',
      '6':    'P  P  P  P  P  Ph H  H  H  H',
      '7':    'P  P  P  P  P  P  Ph H  H  H',
      '8':    'P  P  P  P  P  P  P  P  P  P',
      '9':    'P  P  P  P  P  S  P  P  S  S',
      '10':   'S  S  S  S  S  S  S  S  S  S',
      'A':    'P  P  P  P  P  P  P  P  P  P',
    },
  };
  const DOUBLE_H17 = withChanges(DOUBLE_S17, {
    hard: {
      '15':   'S  S  S  S  S  H  H  H  Rh Rh',
      '17':   'S  S  S  S  S  S  S  S  S  Rs',
    },
    soft: {
      '18':   'Ds Ds Ds Ds Ds S  S  H  H  H',
      '19':   'S  S  S  S  Ds S  S  S  S  S',
    },
    pairs: {
      '8':    'P  P  P  P  P  P  P  P  P  Rpn',
    },
  });

  // ---------- 1덱 ----------
  const SINGLE_S17 = {
    hard: {
      '4-7':  'H  H  H  H  H  H  H  H  H  H',
      '8':    'H  H  H  Dh Dh H  H  H  H  H',
      '9':    'Dh Dh Dh Dh Dh H  H  H  H  H',
      '10':   'Dh Dh Dh Dh Dh Dh Dh Dh H  H',
      '11':   'Dh Dh Dh Dh Dh Dh Dh Dh Dh Dh',
      '12':   'H  H  S  S  S  H  H  H  H  H',
      '13':   'S  S  S  S  S  H  H  H  H  H',
      '14':   'S  S  S  S  S  H  H  H  H  H',
      '15':   'S  S  S  S  S  H  H  H  H  H',
      '16':   'S  S  S  S  S  H  H  H  Rh Rh',
      '17-21':'S  S  S  S  S  S  S  S  S  S',
    },
    soft: {
      '13':   'H  H  Dh Dh Dh H  H  H  H  H',
      '14':   'H  H  Dh Dh Dh H  H  H  H  H',
      '15':   'H  H  Dh Dh Dh H  H  H  H  H',
      '16':   'H  H  Dh Dh Dh H  H  H  H  H',
      '17':   'H  Dh Dh Dh Dh H  H  H  H  H',
      '18':   'S  Ds Ds Ds Ds S  S  H  H  S',
      '19':   'S  S  S  S  Ds S  S  S  S  S',
      '20-21':'S  S  S  S  S  S  S  S  S  S',
    },
    pairs: {
      '2':    'Ph P  P  P  P  P  H  H  H  H',
      '3':    'Ph Ph P  P  P  P  Ph H  H  H',
      '4':    'H  H  Ph Pd Pd H  H  H  H  H',
      '5':    'Dh Dh Dh Dh Dh Dh Dh Dh H  H',
      '6':    'P  P  P  P  P  Ph H  H  H  H',
      '7':    'P  P  P  P  P  P  Ph H  Rs H',
      '8':    'P  P  P  P  P  P  P  P  P  P',
      '9':    'P  P  P  P  P  S  P  P  S  S',
      '10':   'S  S  S  S  S  S  S  S  S  S',
      'A':    'P  P  P  P  P  P  P  P  P  P',
    },
  };
  const SINGLE_H17 = withChanges(SINGLE_S17, {
    hard: {
      '15':   'S  S  S  S  S  H  H  H  H  Rh',
      '17':   'S  S  S  S  S  S  S  S  S  Rs',
    },
    soft: {
      '17':   'Dh Dh Dh Dh Dh H  H  H  H  H',
      '18':   'S  Ds Ds Ds Ds S  S  H  H  H',
    },
    pairs: {
      '7':    'P  P  P  P  P  P  Ph H  Rs Rh',
      '9':    'P  P  P  P  P  S  P  P  S  Ps',
    },
  });

  // 표의 몇 줄만 바꾼 새 표를 만듦 (S17 표에서 H17 표를 만들 때 사용)
  function withChanges(base, changes) {
    const out = { hard: { ...base.hard }, soft: { ...base.soft }, pairs: { ...base.pairs } };
    for (const section of ['hard', 'soft', 'pairs']) {
      for (const [row, line] of Object.entries(changes[section] || {})) {
        // 바뀌는 줄이 '17-21' 같은 범위 안에 있으면 그 범위를 풀어서 한 줄씩 넣음
        for (const key of Object.keys(out[section])) {
          const [lo, hi] = key.split('-').map(Number);
          if (hi && Number(row) >= lo && Number(row) <= hi) {
            delete out[section][key];
            for (let t = lo; t <= hi; t++) out[section][String(t)] = base[section][key];
          }
        }
        out[section][row] = line;
      }
    }
    return out;
  }

  // '4-8': '...' 같은 범위 줄을 총합마다 한 줄씩 풀고, 문자열을 배열로 바꿈
  function expand(table) {
    const out = {};
    for (const [key, line] of Object.entries(table)) {
      const codes = line.trim().split(/\s+/);
      if (codes.length !== 10) throw new Error(`Strategy row "${key}" must have 10 cells`);
      const [lo, hi] = key.split('-');
      if (hi) for (let t = Number(lo); t <= Number(hi); t++) out[t] = codes;
      else out[key] = codes;
    }
    return out;
  }

  const CHARTS = {
    multi:  { s17: MULTI_S17,  h17: MULTI_H17 },
    double: { s17: DOUBLE_S17, h17: DOUBLE_H17 },
    single: { s17: SINGLE_S17, h17: SINGLE_H17 },
  };
  const cache = new Map();

  // 현재 규칙(덱 수, 소프트 17)에 맞는 표. {hard: {total: [10 codes]}, soft: {...}, pairs: {...}}
  function chartFor(rules) {
    const deckKey = rules.decks >= 4 ? 'multi' : rules.decks === 2 ? 'double' : 'single';
    const s17Key = rules.dealerHitsSoft17 ? 'h17' : 's17';
    const id = deckKey + s17Key;
    if (!cache.has(id)) {
      const raw = CHARTS[deckKey][s17Key];
      cache.set(id, { hard: expand(raw.hard), soft: expand(raw.soft), pairs: expand(raw.pairs), deckKey, s17Key });
    }
    return cache.get(id);
  }

  function upIndex(upCard) {
    return UP.indexOf(upCard.rank === 'A' ? 'A' : String(BJ.cardValue(upCard)));
  }

  // 손의 종류: 페어 / 소프트 / 하드
  function classify(cards) {
    const { total, soft } = BJ.handValue(cards);
    if (BJ.isPair(cards)) {
      const rank = cards[0].rank === 'A' ? 'A' : String(BJ.cardValue(cards[0]));
      return { section: 'pairs', row: rank, total, soft, label: `${rank},${rank}` };
    }
    if (soft) return { section: 'soft', row: String(total), total, soft, label: `Soft ${total}` };
    return { section: 'hard', row: String(total), total, soft, label: `Hard ${total}` };
  }

  // 표에서 기호를 찾음. 페어가 아닌 손으로 볼 때는 asNonPair=true
  function lookupCode(cards, upCard, rules, asNonPair = false) {
    const chart = chartFor(rules);
    let { section, row, total, soft } = classify(cards);
    if (asNonPair && section === 'pairs') {
      soft = cards[0].rank === 'A';
      section = soft ? 'soft' : 'hard';
      row = String(total);
    }
    if (section === 'soft' && total <= 12) return 'H';   // A,A를 나누지 못할 때 = 소프트 12 → 히트
    if (total > 21) return 'S';
    const line = chart[section][row];
    if (!line) throw new Error(`No strategy row for ${section} ${row}`);
    return line[upIndex(upCard)];
  }

  // 표의 기호를 지금 할 수 있는 행동(can)으로 풀어 최종 행동 하나로 만듦
  // can = BJ.availableActions(...) 결과. 돌려주는 값: 'hit' | 'stand' | 'double' | 'split' | 'surrender'
  function resolve(code, can, rules, fallbackCode) {
    const das = rules.doubleAfterSplit;
    switch (code) {
      case 'H': return 'hit';
      case 'S': return 'stand';
      case 'Dh': return can.double ? 'double' : 'hit';
      case 'Ds': return can.double ? 'double' : 'stand';
      case 'Rh': return can.surrender ? 'surrender' : 'hit';
      case 'Rs': return can.surrender ? 'surrender' : 'stand';
      case 'P': case 'Ph': case 'Pd': case 'Ps': case 'Rp': case 'Rpn': {
        if (code === 'Rp' && can.surrender) return 'surrender';
        if (code === 'Rpn' && can.surrender && !das) return 'surrender';
        const wantSplit = code === 'P' || code === 'Rp' || code === 'Rpn' || das;
        if (wantSplit && can.split) return 'split';
        // 스플릿을 안 하면(또는 못 하면) 두 장의 합계로 보고 다시 판단
        return resolve(fallbackCode, can, rules, 'H');
      }
      default: throw new Error(`Unknown strategy code ${code}`);
    }
  }

  // 추천 행동 + 이유. hand = BJ.makeHand 객체
  function recommend(hand, upCard, handCount, bankroll, rules) {
    const can = BJ.availableActions(hand, handCount, bankroll, rules);
    const info = classify(hand.cards);
    const code = lookupCode(hand.cards, upCard, rules);
    const fallback = info.section === 'pairs' ? lookupCode(hand.cards, upCard, rules, true) : 'H';
    let action = resolve(code, can, rules, fallback);
    if (!can[action]) action = can.stand ? 'stand' : 'hit';   // 할 수 없는 행동은 권하지 않음 (예: 에이스 스플릿 후 한 장)
    const up = upCard.rank === 'A' ? 'Ace' : String(BJ.cardValue(upCard));
    const why = explain(action, code, info, up, can, hand);
    return {
      action, code,
      situation: `${info.label} vs ${up}`,
      reason: why.text,                 // 영어 설명 한 문장 (덧붙임 포함)
      reasonKey: why.key, reasonVars: why.vars, reasonNotes: why.notes,   // 번역용
    };
  }

  const ACTION_NAMES = { hit: 'Hit', stand: 'Stand', double: 'Double', split: 'Split', surrender: 'Surrender' };

  // 왜 그 행동이 맞는지 설명하는 영어 문장들. {total}, {up}, {action} 자리에 값이 들어감.
  // 한국어 번역은 i18n.js에 'reason.키'로 있음 (키 이름을 바꾸면 거기도 같이 바꿀 것)
  const REASONS = {
    'split.A': 'Two aces as 12 is weak, but two hands that start with an ace are strong. Always split aces.',
    'split.8': '16 is the worst total in blackjack. Two hands starting with 8 are much better. Always split 8s.',
    'split.9': "Two 9s make two strong hands against the dealer's {up}, better than standing on 18.",
    'split.4': 'Split 4s only against a 5 or 6 when you can double after splitting.',
    'split.small': "Small pairs are weak as one hand. Against the dealer's {up} it pays to make two hands.",
    'pair.tens': '20 is a great hand. Never split tens.',
    'pair.fives.double': "Two 5s are a 10. Never split them; double against the dealer's {up} instead.",
    'pair.fives.hit': 'Two 5s are a 10. Never split them. Against a {up} just hit.',
    'pair.nines.stand': "Your 18 already beats the dealer's likely 17 when they show a 7, and 18 is strong against a {up}.",
    'surrender': 'Hard {total} against a {up} loses more than half the time. Giving up half the bet costs less.',
    'double.soft': "A soft hand can't bust on one card, and the dealer's {up} is weak. Press the bet while you have the edge.",
    'double.high.weak': "{total} has a great chance of landing a strong total with one card, and the dealer's {up} is weak. Double.",
    'double.high': '{total} has a great chance of landing a strong total with one card. Double.',
    'double.low': '{total} against a weak {up}: one card makes a strong hand often enough to double.',
    'stand.soft19': 'Soft {total} is already a strong hand. Stand.',
    'stand.soft18': 'Soft 18 holds up against a {up}. Stand.',
    'stand.17': '{total} or more: never take another card.',
    'stand.bustCard': "The dealer's {up} is a bust card. Don't risk busting yourself; let the dealer take the risk.",
    'stand.weak': "The dealer's {up} busts often enough that standing on {total} is the better play.",
    'hit.soft18': "18 isn't enough against a {up}. A soft hand can't bust, so take a card.",
    'hit.soft': "Soft {total} can't bust on the next card. Take a card to improve.",
    'hit.low': "{total} can't bust. Take a card.",
    'hit.12vs23': 'A 2 or 3 busts less often than people think, and 12 only busts on a ten. Hit.',
    'hit.strong': "The dealer's {up} is strong. {total} rarely wins without improving, so hit.",
    'default': 'Basic strategy: {action}.',
    'note.doubleFirstTwo': '(Double is only allowed on the first two cards.)',
    'note.doubleUnavailable': '(Double is not available right now.)',
    'note.splitUnavailable': '(Splitting is not available right now, so play it as one hand.)',
  };

  function fill(template, vars) {
    let out = template;
    for (const [k, v] of Object.entries(vars)) out = out.split(`{${k}}`).join(String(v));
    return out;
  }

  // 어떤 설명이 맞는지 고름. { key, vars, notes, text } 를 돌려줌 (text는 영어 문장)
  function explain(action, code, info, up, can, hand) {
    const weakUp = ['2', '3', '4', '5', '6'].includes(up);
    const bustUp = ['4', '5', '6'].includes(up);
    const { total, soft, section, row } = info;
    let key;

    if (section === 'pairs' && action === 'split') {
      key = { A: 'split.A', 8: 'split.8', 9: 'split.9', 4: 'split.4' }[row] || 'split.small';
    } else if (section === 'pairs' && row === '10') {
      key = 'pair.tens';
    } else if (section === 'pairs' && row === '5') {
      key = action === 'double' ? 'pair.fives.double' : 'pair.fives.hit';
    } else if (section === 'pairs' && row === '9' && action === 'stand') {
      key = 'pair.nines.stand';
    } else if (action === 'surrender') {
      key = 'surrender';
    } else if (action === 'double' && soft) {
      key = 'double.soft';
    } else if (action === 'double') {
      key = total >= 10 ? (weakUp ? 'double.high.weak' : 'double.high') : 'double.low';
    } else if (action === 'stand' && soft && total >= 19) {
      key = 'stand.soft19';
    } else if (action === 'stand' && soft && total === 18) {
      key = 'stand.soft18';
    } else if (action === 'stand' && total >= 17) {
      key = 'stand.17';
    } else if (action === 'stand') {
      key = bustUp ? 'stand.bustCard' : 'stand.weak';
    } else if (action === 'hit' && soft) {
      key = total === 18 ? 'hit.soft18' : 'hit.soft';
    } else if (action === 'hit' && total <= 11) {
      key = 'hit.low';
    } else if (action === 'hit' && total === 12 && (up === '2' || up === '3')) {
      key = 'hit.12vs23';
    } else if (action === 'hit') {
      key = 'hit.strong';
    } else {
      key = 'default';
    }

    // 표에서는 더블/스플릿인데 지금은 할 수 없을 때 덧붙이는 설명
    const notes = [];
    if ((code === 'Dh' || code === 'Ds') && !can.double) {
      notes.push(hand.cards.length > 2 ? 'note.doubleFirstTwo' : 'note.doubleUnavailable');
    }
    if (/^P|^Rp/.test(code) && action !== 'split' && action !== 'surrender' && !can.split) {
      notes.push('note.splitUnavailable');
    }

    const vars = { total, up, action: ACTION_NAMES[action] };
    const text = [fill(REASONS[key], vars), ...notes.map((n) => REASONS[n])].join(' ');
    return { key, vars, notes, text };
  }

  // 가상 플레이어(봇)의 선택. mistakeChance 확률로 "흔한 실수"를 함 (히트↔스탠드, 더블/스플릿 대신 히트 등)
  // random은 0~1 난수를 주는 함수 (테스트에서 바꿔 끼울 수 있게)
  function botAction(recommended, can, total, mistakeChance, random = Math.random) {
    if (!(mistakeChance > 0) || random() >= mistakeChance) return recommended;
    const alt = {
      hit: 'stand', stand: 'hit', double: 'hit', surrender: 'hit',
      split: total >= 17 ? 'stand' : 'hit',
    }[recommended];
    return alt && can[alt] ? alt : recommended;
  }

  // 인슈어런스 / 이븐머니 안내: 기본 전략은 항상 거절
  function insuranceAdvice(playerHasBlackjack, rules) {
    if (playerHasBlackjack) {
      return 'Decline even money. It is insurance in disguise: the dealer has blackjack less than a third of the time, so playing it out wins more in the long run.';
    }
    return `Decline insurance. With ${rules.decks} deck${rules.decks > 1 ? 's' : ''} the dealer has blackjack less than a third of the time, so insurance loses money over time.`;
  }

  // 전략표 화면용: 규칙에 따라 정해지는 기호는 미리 풀어서 표시 (Ph → P 또는 H 등)
  function displayCode(code, rules) {
    const das = rules.doubleAfterSplit, sur = rules.surrender;
    switch (code) {
      case 'Ph': return das ? 'P' : 'H';
      case 'Pd': return das ? 'P' : 'Dh';
      case 'Ps': return das ? 'P' : 'S';
      case 'Rh': return sur ? 'Rh' : 'H';
      case 'Rs': return sur ? 'Rs' : 'S';
      case 'Rp': return sur ? 'Rp' : 'P';
      case 'Rpn': return sur && !das ? 'Rp' : 'P';
      default: return code;
    }
  }

  // 규칙을 한 줄로 설명 (전략표 제목용)
  function describeRules(rules) {
    const parts = [
      `${rules.decks} deck${rules.decks > 1 ? 's' : ''}`,
      rules.dealerHitsSoft17 ? 'dealer hits soft 17' : 'dealer stands on soft 17',
      rules.doubleAfterSplit ? 'double after split' : 'no double after split',
    ];
    if (rules.surrender) parts.push('late surrender');
    return parts.join(' · ');
  }

  // ---------- 약점 연습(드릴)용: 상황 글자 → 카드 ----------
  // 'Hard 16 vs 10', 'Soft 18 vs 9', '8,8 vs 6', 'Hard 11 vs Ace', 'Insurance offer', 'Even money offer'를
  // { player: [카드, 카드], up: 딜러 보이는 카드, hole: 딜러 엎은 카드 }로 바꿈. 딜러가 블랙잭이 되지 않게 엎은 카드를 고름.
  // 만들 수 없는 상황(예: Hard 4는 2,2 페어뿐)은 null
  const TENS = ['10', 'J', 'Q', 'K'];
  const DRILL_CLASSICS = [
    'Hard 16 vs 10', 'Hard 15 vs 10', 'Hard 12 vs 2', 'Hard 12 vs 3', 'Hard 13 vs 2', 'Hard 11 vs Ace', 'Hard 10 vs 10', 'Hard 9 vs 3',
    'Soft 18 vs 9', 'Soft 18 vs 2', 'Soft 17 vs 3', 'Soft 13 vs 5',
    '9,9 vs 9', '9,9 vs 7', '8,8 vs 10', 'A,A vs Ace', '4,4 vs 5', '2,2 vs 2', '7,7 vs 8', '6,6 vs 2',
  ];
  function drillCards(situation, rng = Math.random) {
    const pick = (arr) => arr[Math.floor(rng() * arr.length)];
    const suit = () => pick(BJ.SUITS);
    const rankFor = (value) => (value === 'A' || value === 'Ace' ? 'A' : value === '10' ? pick(TENS) : String(value));
    const card = (value) => ({ rank: rankFor(value), suit: suit() });
    const upRank = (u) => (u === 'Ace' ? 'A' : u);
    // 딜러 엎은 카드: 보이는 카드와 합쳐 블랙잭이 되는 것만 피함
    const hole = (up) => {
      const ranks = BJ.RANKS.filter((r) => !(up === 'A' && TENS.includes(r)) && !(TENS.includes(up) && r === 'A'));
      return { rank: pick(ranks), suit: suit() };
    };
    let m;
    if ((m = /^Hard (\d+) vs (Ace|\d+)$/.exec(situation))) {
      const total = Number(m[1]);
      const combos = [];
      for (let a = 2; a <= 10; a++) { const b = total - a; if (b >= 2 && b <= 10 && a < b) combos.push([a, b]); }
      if (combos.length === 0) return null;
      const [a, b] = pick(combos);
      const up = rankFor(upRank(m[2]));
      return { player: [card(String(a)), card(String(b))], up: { rank: up, suit: suit() }, hole: hole(up) };
    }
    if ((m = /^Soft (\d+) vs (Ace|\d+)$/.exec(situation))) {
      const other = Number(m[1]) - 11;
      if (other < 2 || other > 9) return null;   // 소프트 13~20만 (21은 블랙잭)
      const up = rankFor(upRank(m[2]));
      return { player: [card('A'), card(String(other))], up: { rank: up, suit: suit() }, hole: hole(up) };
    }
    if ((m = /^(A|\d+),\1 vs (Ace|\d+)$/.exec(situation))) {
      const r = m[1];
      const up = rankFor(upRank(m[2]));
      let a, b;
      if (r === '10') {   // 10끼리는 같은 그림이 아니어도 페어로 치는지에 따라
        const anyTen = BJ.isPair([{ rank: '10', suit: '♠' }, { rank: 'K', suit: '♥' }]);
        a = card(anyTen ? '10' : '10'); b = anyTen ? card('10') : { rank: a.rank, suit: suit() };
      } else { a = card(r); b = card(r); }
      return { player: [a, b], up: { rank: up, suit: suit() }, hole: hole(up) };
    }
    if (situation === 'Insurance offer') {
      const combos = [];
      for (let a = 2; a <= 10; a++) for (let b = a; b <= 10; b++) combos.push([a, b]);   // 블랙잭이 아닌 아무 손
      const [a, b] = pick(combos);
      return { player: [card(String(a)), card(String(b))], up: { rank: 'A', suit: suit() }, hole: hole('A') };
    }
    if (situation === 'Even money offer') {
      return { player: [card('A'), card('10')], up: { rank: 'A', suit: suit() }, hole: hole('A') };
    }
    return null;
  }

  return { UP, ACTION_NAMES, REASONS, chartFor, classify, lookupCode, resolve, recommend, explain, botAction, insuranceAdvice, displayCode, describeRules, drillCards, DRILL_CLASSICS };
})();
