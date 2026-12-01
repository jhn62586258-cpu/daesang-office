// 🎯 다트판 그리기 · 점수 계산 (3D 다트벽 텍스처와 다트 게임 팝업이 함께 사용)
export const DART_ORDER = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5]
// 실제 다트판 비율 (더블 바깥 = 1)
export const DART_R = { bull: 6.35 / 170, outerBull: 15.9 / 170, tripleIn: 99 / 170, tripleOut: 107 / 170, doubleIn: 162 / 170, doubleOut: 1 }

export function drawDartboard(g, cx, cy, R) {
  // 바깥 검은 테두리 + 숫자
  g.fillStyle = '#1c1c1c'
  g.beginPath()
  g.arc(cx, cy, R * 1.22, 0, Math.PI * 2)
  g.fill()
  const seg = (Math.PI * 2) / 20
  for (let i = 0; i < 20; i++) {
    const a0 = -Math.PI / 2 - seg / 2 + i * seg
    const a1 = a0 + seg
    const dark = i % 2 === 0
    const ring = (r0, r1, col) => {
      g.fillStyle = col
      g.beginPath()
      g.arc(cx, cy, r1 * R, a0, a1)
      g.arc(cx, cy, r0 * R, a1, a0, true)
      g.closePath()
      g.fill()
    }
    ring(DART_R.outerBull, DART_R.tripleIn, dark ? '#222' : '#f3e6c4')
    ring(DART_R.tripleIn, DART_R.tripleOut, dark ? '#e03131' : '#2f9e44')
    ring(DART_R.tripleOut, DART_R.doubleIn, dark ? '#222' : '#f3e6c4')
    ring(DART_R.doubleIn, DART_R.doubleOut, dark ? '#e03131' : '#2f9e44')
    // 숫자
    const am = a0 + seg / 2
    g.fillStyle = '#fff'
    g.font = `700 ${Math.round(R * 0.12)}px sans-serif`
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.fillText(String(DART_ORDER[i]), cx + Math.cos(am) * R * 1.11, cy + Math.sin(am) * R * 1.11)
  }
  g.fillStyle = '#2f9e44'
  g.beginPath()
  g.arc(cx, cy, DART_R.outerBull * R, 0, Math.PI * 2)
  g.fill()
  g.fillStyle = '#e03131'
  g.beginPath()
  g.arc(cx, cy, DART_R.bull * R, 0, Math.PI * 2)
  g.fill()
  // 철사
  g.strokeStyle = 'rgba(200,200,200,0.6)'
  g.lineWidth = Math.max(1, R * 0.006)
  ;[DART_R.outerBull, DART_R.tripleIn, DART_R.tripleOut, DART_R.doubleIn, DART_R.doubleOut].forEach((r) => {
    g.beginPath()
    g.arc(cx, cy, r * R, 0, Math.PI * 2)
    g.stroke()
  })
}

// (dx, dy)는 다트판 중심 기준 · R은 더블 바깥 반지름 → { score, label }
export function dartScore(dx, dy, R) {
  const r = Math.hypot(dx, dy) / R
  if (r <= DART_R.bull) return { score: 50, label: '🎯 불스아이!' }
  if (r <= DART_R.outerBull) return { score: 25, label: '아우터 불' }
  if (r > DART_R.doubleOut) return { score: 0, label: '빗나감' }
  let a = Math.atan2(dy, dx) + Math.PI / 2 + Math.PI / 20 // 위쪽(20)부터 시계 방향
  a = ((a % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)
  const n = DART_ORDER[Math.floor(a / ((Math.PI * 2) / 20)) % 20]
  if (r >= DART_R.tripleIn && r <= DART_R.tripleOut) return { score: n * 3, label: `트리플 ${n}` }
  if (r >= DART_R.doubleIn) return { score: n * 2, label: `더블 ${n}` }
  return { score: n, label: `${n}` }
}
