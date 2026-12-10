import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  pct, stageOf, phaseOf, todayKST, unanimous, crownOf, finishOrder, nextPicker, fame, withHero, isHex, tone,
} from '../public/rules.js'

test('tone: 직접 고른 색은 그대로 쓰되, 글자가 안 읽힐 만큼 어두우면 밝힌다', () => {
  // 갈색 글자(#5a463c)와의 명암비
  const lum = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
    .reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0)
  const contrast = (hex) => (lum(hex) + 0.05) / (lum('#5a463c') + 0.05)

  assert.deepEqual(tone('#ffc4a3'), { c: '#ffc4a3', cd: '#c7997f' }) // 밝은 색은 고른 그대로
  for (const hex of ['#a8e0c4', '#aad6f2', '#fbe38a', '#cdb9f0', '#f7b3c6', '#ffffff']) assert.equal(tone(hex).c, hex)
  for (const hex of ['#000000', '#1b2a6b', '#ff0000', '#0000ff', '#6a3d9a', '#2e7d32', '#5a463c']) {
    const { c, cd } = tone(hex)
    assert.notEqual(c, hex, `${hex} 는 밝혀야 한다`)
    assert.ok(contrast(c) >= 4.5, `${hex} → ${c} 의 명암비 ${contrast(c).toFixed(2)}`)
    assert.ok(lum(cd) < lum(c), '진한 쪽은 바탕보다 어둡다')
    assert.match(c + cd, /^#[0-9a-f]{6}#[0-9a-f]{6}$/)
  }
  // 색감은 남는다: 파랑을 밝혀도 파란 기가 가장 세다
  const blue = tone('#0000ff').c
  assert.ok(parseInt(blue.slice(5), 16) > parseInt(blue.slice(1, 3), 16))

  assert.ok(isHex('#a1b2c3'))
  for (const bad of ['#A1B2C3', '#abc', 'a1b2c3', '#a1b2c3;', 'peach', '', 'custom', '#a1b2cg']) assert.ok(!isHex(bad), bad)
})

test('pct: 다 읽어야만 100', () => {
  assert.equal(pct(0, 300), 0)
  assert.equal(pct(299, 300), 99)
  assert.equal(pct(300, 300), 100)
  assert.equal(pct(999, 300), 100)
  assert.equal(pct(10, 0), 0)
  assert.equal(pct(10, null), 0)
})

test('stageOf: 30/50/70/100 에서 진화', () => {
  assert.deepEqual([0, 29, 30, 49, 50, 69, 70, 99, 100].map(stageOf), [0, 0, 1, 1, 2, 2, 3, 3, 4])
})

test('phaseOf: 책 선정 → 날짜 정하기 → 읽기 → 토론일 → 종료', () => {
  const today = '2026-11-05'
  assert.equal(phaseOf({ title: null }, today), 'picking')
  assert.equal(phaseOf({ title: '모순', discussion_date: null }, today), 'scheduling')
  assert.equal(phaseOf({ title: '모순', discussion_date: '2026-11-20' }, today), 'reading')
  assert.equal(phaseOf({ title: '모순', discussion_date: '2026-11-05' }, today), 'dday')
  assert.equal(phaseOf({ title: '모순', discussion_date: '2026-11-04' }, today), 'over')
})

test('todayKST: UTC 15시 이후는 한국 날짜로 다음 날', () => {
  assert.equal(todayKST(new Date('2026-11-05T14:59:00Z')), '2026-11-05')
  assert.equal(todayKST(new Date('2026-11-05T15:00:00Z')), '2026-11-06')
})

test('unanimous: 전원 확정 전에는 null', () => {
  const avail = [
    { user_id: 1, dates: ['2026-11-20'], confirmed: 1 },
    { user_id: 2, dates: ['2026-11-20'], confirmed: 0 },
  ]
  assert.equal(unanimous(avail, [1, 2, 3], '2026-11-05'), null)
})

test('unanimous: 전원이 고른 오늘 이후 날짜만, 정렬해서', () => {
  const avail = [
    { user_id: 1, dates: ['2026-11-22', '2026-11-20', '2026-11-05', '2026-11-01'], confirmed: 1 },
    { user_id: 2, dates: ['2026-11-20', '2026-11-22', '2026-11-05', '2026-11-25'], confirmed: 1 },
    { user_id: 3, dates: ['2026-11-01', '2026-11-05', '2026-11-22', '2026-11-20'], confirmed: 1 },
  ]
  // 11-05 는 오늘이라 고를 수 있다(당일 모임). 11-01 은 과거 + 2번이 안 골랐음
  assert.deepEqual(unanimous(avail, [1, 2, 3], '2026-11-05'), ['2026-11-05', '2026-11-20', '2026-11-22'])
})

test('unanimous: 겹치는 날이 없으면 빈 배열', () => {
  const avail = [
    { user_id: 1, dates: ['2026-11-20'], confirmed: 1 },
    { user_id: 2, dates: ['2026-11-21'], confirmed: 1 },
  ]
  assert.deepEqual(unanimous(avail, [1, 2], '2026-11-05'), [])
})

test('crownOf: 가장 먼저 완독한 사람, 없으면 null', () => {
  assert.equal(crownOf([]), null)
  assert.equal(crownOf([{ user_id: 1, finished_at: null }]), null)
  assert.equal(crownOf([
    { user_id: 1, finished_at: 300 },
    { user_id: 2, finished_at: 100 },
    { user_id: 3, finished_at: null },
  ]), 2)
})

test('finishOrder: 완독한 순서, 같은 순간이면 id 순, 안 읽은 사람은 빠진다', () => {
  assert.deepEqual(finishOrder([]), [])
  assert.deepEqual(finishOrder([
    { user_id: 4, finished_at: 300 },
    { user_id: 2, finished_at: 100 },
    { user_id: 3, finished_at: null },
    { user_id: 1, finished_at: 300 },
  ]), [2, 1, 4])
})

test('nextPicker: 순번대로 돌고 마지막 다음은 처음', () => {
  const users = [{ id: 7, ord: 2 }, { id: 5, ord: 0 }, { id: 6, ord: 1 }]
  assert.equal(nextPicker(users, 5), 6)
  assert.equal(nextPicker(users, 6), 7)
  assert.equal(nextPicker(users, 7), 5)
  assert.equal(nextPicker(users, null), 5) // 첫 사이클
})

test('fame: 우승 횟수와 완독 권수(모임 도서 + 개인 책)', () => {
  const users = [{ id: 1 }, { id: 2 }]
  const cycles = [{ id: 1, closed: 1, winner_id: 2 }, { id: 2, closed: 1, winner_id: 2 }, { id: 3, closed: 0, winner_id: null }]
  const progress = [
    { cycle_id: 1, user_id: 1, finished_at: 5 },
    { cycle_id: 1, user_id: 2, finished_at: 3 },
    { cycle_id: 2, user_id: 1, finished_at: null },
  ]
  const books = [{ user_id: 1, finished_at: 9 }, { user_id: 1, finished_at: null }, { user_id: 2, finished_at: 9 }]
  assert.deepEqual(fame(users, cycles, progress, books), [
    { user_id: 1, wins: 0, read: 2 },
    { user_id: 2, wins: 2, read: 2 },
  ])
  // 지금 읽는 책(3)을 1번이 먼저 다 읽으면, 책이 마감되기 전에도 바로 한 번으로 센다
  const reading = [...progress, { cycle_id: 3, user_id: 2, finished_at: 8 }, { cycle_id: 3, user_id: 1, finished_at: 7 }]
  assert.deepEqual(fame(users, cycles, reading, books).map((r) => r.wins), [1, 2])
})

// ---- 토론 카드 덱 ----
import { buildDeck, drawCard } from '../src/deck.js'
import { CARDS, PLAN } from '../src/cards.js'

test('buildDeck: 분류 순서와 장수대로, base 카드는 늘 들어가고 중복 없음', () => {
  for (const genre of ['fiction', 'nonfiction', 'essay', '모르는 장르'])
    for (let i = 0; i < 200; i++) {
      const g = genre in CARDS ? genre : 'fiction'
      const deck = buildDeck(genre)
      assert.deepEqual(deck.map((c) => c.cat), PLAN[g].flatMap(([cat, n]) => Array(n).fill(cat)))
      assert.equal(new Set(deck.map((c) => c.body)).size, deck.length)
      assert.ok(deck.every((c) => c.sec === 1 && c.body && Object.keys(c).length === 3))
      for (const base of CARDS[g].filter((c) => c.base)) assert.ok(deck.some((c) => c.body === base.body))
    }
})

test('카드: 분류마다 장수가 모자라지 않고, 책을 평가하거나 진행만 하는 카드는 없다', () => {
  for (const [g, cards] of Object.entries(CARDS)) {
    for (const [cat, n] of PLAN[g]) {
      const inCat = cards.filter((c) => c.cat === cat)
      assert.ok(inCat.length >= n && inCat.filter((c) => c.base).length <= n, `${g} ${cat}`)
    }
    assert.ok(cards.every((c) => PLAN[g].some(([cat]) => cat === c.cat)), `${g}: 덱에 안 쓰이는 분류`)
    for (const c of cards) assert.doesNotMatch(c.body, /별점|별 다섯|한줄평|평판|소리 내어|추천|권하고|약점|덜어낸다면|하나 둘 셋/)
  }
  assert.ok(Object.values(CARDS).flat().every((c) => !/\{주인공/.test(c.body)) === false) // 소설 카드에는 주인공 자리가 있다
  assert.ok([...CARDS.nonfiction, ...CARDS.essay].every((c) => !c.body.includes('{')))
})

test('drawCard: 덱에 없는 카드만 뽑고, 다 뽑으면 null', () => {
  const have = new Set(buildDeck('fiction').map((c) => c.body))
  for (let card; (card = drawCard('fiction', have)); have.add(card.body)) assert.ok(!have.has(card.body))
  assert.equal(have.size, CARDS.fiction.length)
  assert.equal(drawCard('fiction', have), null)
})

test('withHero: 주인공 이름을 넣고 조사를 받침에 맞춘다', () => {
  const body = '내가 {주인공:이라면}? {주인공:이} {주인공:은} {주인공:을} {주인공}에게'
  assert.equal(withHero(body, '안진진'), '내가 안진진이라면? 안진진이 안진진은 안진진을 안진진에게')
  assert.equal(withHero(body, '싱클레어'), '내가 싱클레어라면? 싱클레어가 싱클레어는 싱클레어를 싱클레어에게')
  assert.equal(withHero(body, null), '내가 주인공이라면? 주인공이 주인공은 주인공을 주인공에게')
  assert.equal(withHero(body, 'K'), '내가 K라면? K가 K는 K를 K에게')
  assert.equal(withHero('주인공 없는 질문 [가 / 나]', '안진진'), '주인공 없는 질문 [가 / 나]')
  // 카드에 쓴 조사는 모두 바꿀 줄 아는 것이어야 한다
  for (const c of CARDS.fiction) assert.doesNotMatch(withHero(c.body, '싱클레어'), /[{}]|undefined/)
})

// ---- 책 찾기 (예스24 응답 → 우리 형식) ----
import { cleanAuthor, genreOf, toBook } from '../src/books.js'

test('cleanAuthor: 역할 표기와 옮긴이를 떼어 낸다', () => {
  assert.equal(cleanAuthor('양귀자'), '양귀자')
  assert.equal(cleanAuthor('양귀자 저'), '양귀자')
  assert.equal(cleanAuthor('유발 하라리 저/조현욱 역/이태수 감수'), '유발 하라리')
  assert.equal(cleanAuthor('김가, 이나 공저'), '김가, 이나')
  assert.equal(cleanAuthor('로버트 C. 마틴'), '로버트 C. 마틴')
  assert.equal(cleanAuthor(undefined), '')
})

test('genreOf: 분류명으로 종류를 짐작하고, 모르면 null', () => {
  assert.equal(genreOf('한국소설'), 'fiction')
  assert.equal(genreOf('에세이'), 'essay')
  assert.equal(genreOf('인문'), 'nonfiction')
  assert.equal(genreOf('국내도서'), null)
  assert.equal(genreOf(undefined), null)
})

test('toBook: 쪽수는 양수일 때만, 표지·링크는 예스24 주소만', () => {
  const item = { itemId: 11681152, title: ' 클린 코드 ', author: '로버트 C. 마틴 저/박재호 역', publisher: '인사이트', publishDate: '2013-12-24',
    cover: 'https://image.yes24.com/goods/11681152/XL', link: 'https://www.yes24.com/product/goods/11681152', goodsSortNm: 'IT 모바일', pages: 584 }
  assert.deepEqual(toBook(item), { id: 11681152, title: '클린 코드', author: '로버트 C. 마틴', publisher: '인사이트', year: '2013',
    cover: 'https://image.yes24.com/goods/11681152/XL', link: 'https://www.yes24.com/product/goods/11681152', genre: 'nonfiction', pages: 584 })
  const odd = toBook({ itemId: 7, title: 'x', cover: 'https://evil.example/a.jpg', link: 'javascript:alert(1)', pages: 0 })
  assert.deepEqual([odd.cover, odd.link, odd.pages, odd.year], ['', 'https://www.yes24.com/product/goods/7', null, ''])
})
