// 모임 규칙 (순수 함수). 서버(src/worker.js)와 화면(app.js)이 같이 쓴다.

export const STAGES = [
  { min: 0, name: '미니미 거북이' },
  { min: 30, name: '꼬마 거북이' },
  { min: 50, name: '씩씩한 거북이' },
  { min: 70, name: '달리는 거북이' },
  { min: 100, name: '토끼' },
]

// 내림이라서 마지막 쪽까지 읽어야만 100% 가 된다.
export const pct = (read, total) => (total > 0 ? Math.min(100, Math.floor((read / total) * 100)) : 0)

export const stageOf = (percent) => STAGES.findLastIndex((s) => percent >= s.min)

export function phaseOf(cycle, today) {
  if (!cycle.title) return 'picking'
  if (!cycle.discussion_date) return 'scheduling'
  if (today < cycle.discussion_date) return 'reading'
  return today === cycle.discussion_date ? 'dday' : 'over'
}

// en-CA 로케일은 YYYY-MM-DD 로 찍는다.
export const todayKST = (now = new Date()) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul' }).format(now)

// 전원이 확정하기 전에는 null, 확정했으면 모두가 고른 미래 날짜(없으면 빈 배열).
export function unanimous(avail, memberIds, today) {
  const mine = memberIds.map((id) => avail.find((a) => a.user_id === id))
  if (!mine.every((a) => a?.confirmed)) return null
  const sets = mine.map((a) => new Set(a.dates))
  return [...sets[0]].filter((d) => d >= today && sets.every((s) => s.has(d))).sort()
}

// 완독한 순서대로 사람 id. 같은 순간이면 id 가 작은 쪽이 앞 (서버의 ORDER BY finished_at, user_id 와 같다).
export function finishOrder(progress) {
  return progress
    .filter((p) => p.finished_at != null)
    .sort((a, b) => a.finished_at - b.finished_at || a.user_id - b.user_id)
    .map((p) => p.user_id)
}

// 가장 먼저 완독한 사람 = 이번 책의 왕관 주인. 두 번째는 은왕관, 세 번째는 머리에 똥.
export const crownOf = (progress) => finishOrder(progress)[0] ?? null

export function nextPicker(users, currentId) {
  const order = [...users].sort((a, b) => a.ord - b.ord)
  const i = order.findIndex((u) => u.id === currentId)
  return order[(i + 1) % order.length].id
}

// 명예의 전당: 우승(가장 빨리 읽은) 횟수, 완독 권수(모임 도서 + 개인 책).
// 끝난 책은 마감 때 적어 둔 우승자를, 지금 읽는 책은 왕관을 쓰고 있는 사람을 센다(먼저 다 읽은 순간 바로 올라간다).
export const fame = (users, cycles, progress, books) => {
  const winners = cycles.map((c) => (c.closed ? c.winner_id : crownOf(progress.filter((p) => p.cycle_id === c.id))))
  return users.map((u) => ({
    user_id: u.id,
    wins: winners.filter((w) => w === u.id).length,
    read:
      progress.filter((p) => p.user_id === u.id && p.finished_at != null).length +
      books.filter((b) => b.user_id === u.id && b.finished_at != null).length,
  }))
}

// 카드 문구의 {주인공}, {주인공:이} 자리에 이름을 넣는다. 조사는 이름 끝 글자의 받침에 맞춘다(안진진이 / 싱클레어가).
// 이름이 없으면 그냥 '주인공'. 한글로 끝나지 않는 이름은 받침이 없는 쪽으로 쓴다.
const JOSA = { 이: '가', 은: '는', 을: '를', 이라면: '라면' }
export function withHero(body, hero) {
  const name = hero || '주인공'
  const last = name.charCodeAt(name.length - 1)
  const closed = last >= 0xac00 && last <= 0xd7a3 && (last - 0xac00) % 28 !== 0
  return body.replace(/\{주인공(?::([가-힣]+))?\}/g, (_, josa) => name + (josa ? (closed ? josa : JOSA[josa]) : ''))
}

// 친구가 직접 고른 색(#rrggbb)을 화면에 칠할 두 값으로 바꾼다: c 는 바탕(캐릭터 몸, 이름표), cd 는 진한 쪽(테두리, 무늬).
// 바탕 위에 갈색 글자와 캐릭터 얼굴이 올라간다. 너무 어두운 색은 글자가 읽힐 때까지(명암비 4.5) 흰색을 섞어 밝힌다.
export const isHex = (color) => /^#[0-9a-f]{6}$/.test(color)
const INK = [90, 70, 60] // style.css 의 --ink
const WEIGHT = [0.2126, 0.7152, 0.0722]
const light = (rgb) => rgb.reduce((sum, v, i) => sum + WEIGHT[i] * (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4), 0)
const hexOf = (rgb) => '#' + rgb.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')
export function tone(hex) {
  let rgb = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
  while ((light(rgb) + 0.05) / (light(INK) + 0.05) < 4.5) rgb = rgb.map((v) => v + (255 - v) * 0.1)
  return { c: hexOf(rgb), cd: hexOf(rgb.map((v) => v * 0.78)) }
}
