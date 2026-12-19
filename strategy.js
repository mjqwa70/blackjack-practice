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
    return {
      action, code,
      situation: `${info.label} vs ${up}`,
      reason: explain(action, code, info, up, can, hand),
    };
  }

  const ACTION_NAMES = { hit: 'Hit', stand: 'Stand', double: 'Double', split: 'Split', surrender: 'Surrender' };

  // 왜 그 행동이 맞는지 짧게 설명 (영어, 테이블 용어 그대로)
  function explain(action, code, info, up, can, hand) {
    const weakUp = ['2', '3', '4', '5', '6'].includes(up);
    const bustUp = ['4', '5', '6'].includes(up);
    const { total, soft, section, row } = info;
    let text;

    if (section === 'pairs' && action === 'split') {
      text = {
        A: 'Two aces as 12 is weak, but two hands that start with an ace are strong. Always split aces.',
        8: '16 is the worst total in blackjack. Two hands starting with 8 are much better. Always split 8s.',
        9: `Two 9s make two strong hands against the dealer's ${up}, better than standing on 18.`,
        4: `Split 4s only against a 5 or 6 when you can double after splitting.`,
      }[row] || `Small pairs are weak as one hand. Against the dealer's ${up} it pays to make two hands.`;
    } else if (section === 'pairs' && row === '10') {
      text = '20 is a great hand. Never split tens.';
    } else if (section === 'pairs' && row === '5') {
      text = action === 'double'
        ? `Two 5s are a 10. Never split them; double against the dealer's ${up} instead.`
        : `Two 5s are a 10. Never split them. Against a ${up} just hit.`;
    } else if (section === 'pairs' && row === '9' && action === 'stand') {
      text = `Your 18 already beats the dealer's likely 17 when they show a 7, and 18 is strong against a ${up}.`;
    } else if (action === 'surrender') {
      text = `Hard ${total} against a ${up} loses more than half the time. Giving up half the bet costs less.`;
    } else if (action === 'double' && soft) {
      text = `A soft hand can't bust on one card, and the dealer's ${up} is weak. Press the bet while you have the edge.`;
    } else if (action === 'double') {
      text = total >= 10
        ? `${total} has a great chance of landing a strong total with one card${weakUp ? `, and the dealer's ${up} is weak` : ''}. Double.`
        : `${total} against a weak ${up}: one card makes a strong hand often enough to double.`;
    } else if (action === 'stand' && soft && total >= 19) {
      text = `Soft ${total} is already a strong hand. Stand.`;
    } else if (action === 'stand' && soft && total === 18) {
      text = `Soft 18 holds up against a ${up}. Stand.`;
    } else if (action === 'stand' && total >= 17) {
      text = `${total} or more: never take another card.`;
    } else if (action === 'stand') {
      text = bustUp
        ? `The dealer's ${up} is a bust card. Don't risk busting yourself; let the dealer take the risk.`
        : `The dealer's ${up} busts often enough that standing on ${total} is the better play.`;
    } else if (action === 'hit' && soft) {
      text = total === 18
        ? `18 isn't enough against a ${up}. A soft hand can't bust, so take a card.`
        : `Soft ${total} can't bust on the next card. Take a card to improve.`;
    } else if (action === 'hit' && total <= 11) {
      text = `${total} can't bust. Take a card.`;
    } else if (action === 'hit' && total === 12 && (up === '2' || up === '3')) {
      text = `A 2 or 3 busts less often than people think, and 12 only busts on a ten. Hit.`;
    } else if (action === 'hit') {
      text = `The dealer's ${up} is strong. ${total} rarely wins without improving, so hit.`;
    } else {
      text = `Basic strategy: ${ACTION_NAMES[action]}.`;
    }

    // 표에서는 더블/스플릿인데 지금은 할 수 없을 때 덧붙이는 설명
    if ((code === 'Dh' || code === 'Ds') && !can.double) {
      text += hand.cards.length > 2 ? ' (Double is only allowed on the first two cards.)' : ' (Double is not available right now.)';
    }
    if (/^P|^Rp/.test(code) && action !== 'split' && action !== 'surrender' && !can.split) {
      text += ' (Splitting is not available right now, so play it as one hand.)';
    }
    return text;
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

  return { UP, ACTION_NAMES, chartFor, classify, lookupCode, resolve, recommend, explain, insuranceAdvice, displayCode, describeRules };
})();
