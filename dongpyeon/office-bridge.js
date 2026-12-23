// 🏢 대상오피스 연결 다리 — 가상 오피스(부모 창) 안에서 열렸을 때
// 같은 시간에 동편마을에 나온 동료들을 오피스 DB(/dp_live)로 이어 줍니다.
// (단독으로 열면 아무 일도 하지 않음)
;(function () {
  if (window.parent === window) return
  var cb = null
  var room = {
    presence: function (o) {
      try {
        window.parent.postMessage({ type: 'dp:presence', o: o }, location.origin)
      } catch (e) {}
      return Promise.resolve()
    },
    onPeers: function (f) {
      cb = f
      try {
        window.parent.postMessage({ type: 'dp:ready' }, location.origin)
      } catch (e) {}
    },
  }
  window.addEventListener('message', function (e) {
    if (e.origin !== location.origin || !e.data || e.data.type !== 'dp:peers' || !cb) return
    try {
      cb({ peers: e.data.peers || [] })
    } catch (err) {
      console.error(err)
    }
  })
  if (!window.claude) window.claude = {}
  if (!window.claude.use)
    window.claude.use = function (k) {
      return Promise.resolve(k === 'room' ? room : null)
    }
})()
