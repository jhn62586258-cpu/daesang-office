// 좌측 하단 채팅창: [📢 전체 채팅] + [👥 그룹 채팅(비밀방)]
import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useStore } from './store'
import { myUid } from './db'
import { getSessionKey } from './net'
import { sendGlobal, deleteGlobal, clearGlobal, createRoom, sendRoom, clearRoom, leaveRoom, markRead, unreadCount } from './chat'
import { askConfirm } from './UI'
import { openDm, closeDm, sendDm, subscribeDm, markDmRead, dmUnread } from './dm'
import { seats } from './layout'
import { REACTIONS } from './store'

export function Chat() {
  const joined = useStore((s) => s.joined)
  const modal = useStore((s) => s.modal)
  const rooms = useStore((s) => s.rooms)
  useStore((s) => s.readTick) // 읽음 처리 시 배지 갱신
  const [open, setOpen] = useState(true)
  // v10: '—' 최소화 → 한 줄 입력창만 (브라우저에 기억)
  const [mini, setMiniState] = useState(() => {
    try {
      return localStorage.getItem('archi-office-3d-chat-mini') === '1'
    } catch {
      return false
    }
  })
  const [miniSince, setMiniSince] = useState(() => Date.now())
  const setMini = (v) => {
    setMiniState(v)
    setMiniSince(Date.now())
    try {
      localStorage.setItem('archi-office-3d-chat-mini', v ? '1' : '0')
    } catch {}
  }
  const [tab, setTab] = useState('global')
  const [roomId, setRoomId] = useState(null)
  const [creating, setCreating] = useState(false)
  // v11 · 1:1 대화 탭
  const dmTabs = useStore((s) => s.dmTabs)
  const dmInbox = useStore((s) => s.dmInbox)
  const dmRead = useStore((s) => s.dmRead)
  const chatFocus = useStore((s) => s.chatFocus)
  useEffect(() => {
    // 인원 현황 [💬 1:1 대화] · 알림 토스트 → 해당 탭으로
    if (!chatFocus) return
    setTab(chatFocus.tab)
    setOpen(true)
    if (mini) setMini(false)
  }, [chatFocus && chatFocus.key])
  useEffect(() => {
    useStore.getState().set({ chatTab: tab, chatMini: mini })
    if (tab.startsWith('dm:') && !mini) markDmRead(tab.slice(3))
  }, [tab, mini])
  useEffect(() => {
    // 닫힌 탭을 보고 있었다면 전체 채팅으로
    if (tab.startsWith('dm:') && !dmTabs.includes(tab.slice(3))) setTab('global')
  }, [dmTabs, tab])
  const dmUnreadAll = dmTabs.reduce((n, p) => n + (tab === 'dm:' + p && !mini && open ? 0 : dmUnread({ dmInbox, dmRead }, p)), 0)

  const room = roomId ? rooms[roomId] : null
  useEffect(() => {
    if (roomId && !rooms[roomId]) setRoomId(null) // 방이 사라짐 / 나감
  }, [rooms, roomId])

  const groupUnread = Object.values(rooms).reduce((n, r) => n + (open && tab === 'group' && r.id === roomId ? 0 : unreadCount(r)), 0)

  if (!joined) return null
  // v15: 안 읽은 1:1 대화가 있는 상대 (최소화 · 접힘 상태에서도 바로 보이게)
  const dmAlert = dmTabs.find((p) => !(tab === 'dm:' + p && !mini && open) && dmUnread({ dmInbox, dmRead }, p) > 0) || null
  const tabLabel = tab === 'global' ? '📢 전체 채팅' : tab === 'group' ? '👥 그룹 채팅' : `🔒 ${tab.slice(3)} ${(seats.find((x) => x.name === tab.slice(3)) || {}).title || ''}님과 1:1`
  if (mini) return <ChatMini since={miniSince} groupUnread={groupUnread + dmUnreadAll} dmAlert={dmAlert} onExpand={(t) => (setMini(false), setOpen(true), t && setTab(t))} dim={!!modal} />
  return (
    <div className={'chat' + (open ? '' : ' closed') + (modal ? ' dim' : '') + (dmTabs.length ? ' has-dm' : '') + (tab.startsWith('dm:') ? ' on-dm' : '')}>
      <div className="chat-head">
        <div className="chat-tabs">
          <button className={tab === 'global' ? 'on' : ''} onClick={() => (setTab('global'), setOpen(true))}>
            📢 전체 채팅
          </button>
          <button className={tab === 'group' ? 'on' : ''} onClick={() => (setTab('group'), setOpen(true))}>
            👥 그룹 채팅
            {groupUnread > 0 && <span className="red-dot">{groupUnread > 99 ? '99+' : groupUnread}</span>}
          </button>
        </div>
        <div className="chat-head-right">
          {open && tab === 'global' && (
            <button
              className="mini-btn"
              title="모든 사람의 전체 채팅을 비웁니다"
              onClick={() =>
                askConfirm({
                  title: '🗑️ 전체 대화를 비울까요?',
                  body: '접속 중인 모든 직원의 전체 채팅창이 함께 비워지고, 되돌릴 수 없어요.',
                  okText: '대화 비우기',
                  danger: true,
                  onOk: async () => {
                    await clearGlobal()
                    useStore.getState().set({ messages: [] })
                  },
                })
              }
            >
              🗑️ 대화 비우기
            </button>
          )}
          <button className="mini-btn ghosty" onClick={() => setOpen(!open)} title={open ? '대화 목록 접기' : '대화 목록 펼치기'}>
            {open ? '▾' : '▴'}
          </button>
          <button className="mini-btn min-btn" onClick={() => setMini(true)} title="채팅창 최소화 (한 줄 입력창으로)">
            —
          </button>
        </div>
      </div>
      {/* v15: 1:1 대화 상대는 두 번째 줄에 모두 보이게 (가로로 숨지 않고 줄바꿈) */}
      {dmTabs.length > 0 && (
        <div className="dm-strip" aria-label="1:1 대화 목록">
          <span className="dm-strip-l">🔒 1:1</span>
          {dmTabs.map((p) => {
            const seat = seats.find((x) => x.name === p)
            const unread = tab === 'dm:' + p && open ? 0 : dmUnread({ dmInbox, dmRead }, p)
            return (
              <button key={p} className={'dm-tab' + (tab === 'dm:' + p ? ' on' : '') + (unread > 0 ? ' new' : '')} onClick={() => (setTab('dm:' + p), setOpen(true))} title={`${p}님과 1:1 비밀 대화`}>
                {p} {seat ? seat.title : ''}
                {unread > 0 && <span className="red-dot">N</span>}
                <span
                  className="dm-x"
                  role="button"
                  title="탭 닫기 (대화 내용은 남아 있어요)"
                  onClick={(e) => {
                    e.stopPropagation()
                    closeDm(p)
                  }}
                >
                  ×
                </span>
              </button>
            )
          })}
        </div>
      )}
      {!open && (
        <button className={'chat-peek' + (dmAlert ? ' alert' : '')} onClick={() => (dmAlert && setTab('dm:' + dmAlert), setOpen(true))} title="대화 펼치기">
          <span>{dmAlert ? `🔔 ${dmAlert}님의 새 1:1 메시지가 있어요` : `${tabLabel} 대화가 접혀 있어요`}</span>
          <b>▴ 펼쳐 보기</b>
        </button>
      )}
      {open && tab === 'global' && <GlobalView />}
      {open && tab === 'group' && !room && <RoomList rooms={rooms} onOpen={setRoomId} onCreate={() => setCreating(true)} />}
      {open && tab === 'group' && room && <RoomView room={room} onBack={() => setRoomId(null)} />}
      {open && tab.startsWith('dm:') && <DmView key={tab} partner={tab.slice(3)} />}
      <ReactionBar />
      {creating && (
        <NewRoomModal
          onClose={() => setCreating(false)}
          onCreated={(id) => {
            setCreating(false)
            setTab('group')
            setRoomId(id)
          }}
        />
      )}
    </div>
  )
}

/* ───────── v11 · 💬 1:1 비밀 대화 ───────── */
function DmView({ partner }) {
  const me = useStore((s) => s.me)
  const online = useStore((s) => Object.values(s.remotes).some((r) => r.name === partner))
  const [list, setList] = useState([])
  const listRef = useRef()
  useEffect(() => subscribeDm(partner, setList), [partner])
  useEffect(() => {
    if (listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight
    markDmRead(partner)
  }, [list.length])
  const seat = seats.find((x) => x.name === partner)
  const send = async (text) => {
    try {
      await sendDm(partner, text)
    } catch (e) {
      console.warn(e)
      useStore.getState().addMessage({ id: 'err' + Date.now(), system: true, text: '⚠️ 1:1 메시지를 보내지 못했어요. (Firebase 보안 규칙을 확인해 주세요)', at: Date.now() })
    }
  }
  return (
    <>
      <div className="chat-list dm">
        <div className="dm-info">
          🔒 {partner} {seat ? seat.title : ''}님과의 1:1 대화 · {online ? <b className="on">● 접속 중</b> : <span>미접속 (접속하면 알림이 가요)</span>}
        </div>
        <div ref={listRef} className="dm-scroll">
          {list.length === 0 && <div className="sys">아직 대화가 없어요. 첫 메시지를 보내 보세요 💬</div>}
          {list.map((m) =>
            m.from === me.name ? (
              <div key={m.id} className="msg mine">
                <span className="time">{new Date(m.at).toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' })}</span>
                <div className="txt">{m.text}</div>
              </div>
            ) : (
              <div key={m.id} className="msg">
                <div className="ava" style={{ background: '#6c8ea0' }}>
                  {m.from[0]}
                </div>
                <div>
                  <div className="who">
                    {m.from} {seat ? seat.title : ''}
                  </div>
                  <div className="row">
                    <div className="txt">{m.text}</div>
                    <span className="time">{new Date(m.at).toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' })}</span>
                  </div>
                </div>
              </div>
            )
          )}
        </div>
      </div>
      <ChatInput onSend={send} placeholder={`${partner}님에게 1:1 메시지 (Enter 전송)`} max={200} />
    </>
  )
}

/* ───────── v11 · 퀵 이모지 리액션 (버튼 + 숫자 1~5) ───────── */
const typing = () => {
  const a = document.activeElement
  return a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA' || a.tagName === 'SELECT' || a.isContentEditable)
}
export function sendReaction(e) {
  const st = useStore.getState()
  if (!st.joined) return
  st.react(e)
}
export function ReactionKeys() {
  const joined = useStore((s) => s.joined)
  useEffect(() => {
    if (!joined) return
    const k = (ev) => {
      if (ev.repeat || ev.ctrlKey || ev.metaKey || ev.altKey || typing() || useStore.getState().modal) return
      const i = ['1', '2', '3', '4', '5'].indexOf(ev.key)
      if (i < 0) return
      ev.preventDefault()
      sendReaction(REACTIONS[i])
    }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [joined])
  return null
}
function ReactionBar() {
  const cur = useStore((s) => s.reaction)
  return (
    <div className="react-bar" aria-label="퀵 이모지 리액션">
      {REACTIONS.map((e, i) => (
        <button key={e} className={cur && cur.e === e ? 'on' : ''} onMouseDown={(ev) => ev.preventDefault()} onClick={() => sendReaction(e)} title={`${e} 리액션 (숫자 ${i + 1})`}>
          {e}
        </button>
      ))}
    </div>
  )
}

/* ───────── 전체 채팅 ───────── */
// 전체 채팅 보내기 (말풍선 + Firebase)
async function sendGlobalMsg(text) {
  useStore.getState().setBubble(text)
  try {
    await sendGlobal(text, getSessionKey())
  } catch (e) {
    console.warn(e)
    useStore.getState().addMessage({ id: 'err' + Date.now(), system: true, text: '⚠️ 메시지 전송에 실패했어요. (Firebase 보안 규칙을 확인해 주세요)', at: Date.now() })
  }
}

// v10: 최소화된 채팅 — 💬 아이콘 + 최신 메시지 한 줄 + 한 줄 입력창
function ChatMini({ since, groupUnread, onExpand, dim, dmAlert }) {
  const globalChat = useStore((s) => s.globalChat)
  const uidMe = myUid()
  const last = globalChat.length ? globalChat[globalChat.length - 1] : null
  const unread = globalChat.filter((m) => (m.at || 0) > since && m.uid !== uidMe).length
  return (
    <div className={'chat-mini' + (dim ? ' dim' : '')}>
      <button className="cm-ic" onClick={() => onExpand()} title="채팅창 펼치기">
        💬{unread + groupUnread > 0 && <span className="red-dot">{unread + groupUnread > 99 ? '99+' : unread + groupUnread}</span>}
      </button>
      <div className="cm-body">
        {dmAlert ? (
          <button className="cm-last dm" onClick={() => onExpand('dm:' + dmAlert)} title="1:1 대화 열기">
            <b>🔒 {dmAlert}</b>님의 새 1:1 메시지 · 눌러서 보기
          </button>
        ) : last && (
          <button className="cm-last" onClick={() => onExpand()} title="펼쳐서 전체 대화 보기">
            <b>{last.name || '알림'}</b> {last.text}
          </button>
        )}
        <ChatInput onSend={sendGlobalMsg} placeholder="전체에게 메시지 (Enter 전송)" max={80} />
      </div>
      <ReactionBar />
      <button className="cm-up" onClick={() => onExpand()} title="채팅창 펼치기">
        ▴
      </button>
    </div>
  )
}

function GlobalView() {
  const globalChat = useStore((s) => s.globalChat)
  const local = useStore((s) => s.messages)
  const me = useStore((s) => s.me)
  const uidMe = myUid()
  const list = useMemo(
    () => [...globalChat.map((m) => ({ ...m, mine: m.uid === uidMe })), ...local].sort((a, b) => (a.at || 0) - (b.at || 0)),
    [globalChat, local, uidMe]
  )
  const listRef = useRef()
  useEffect(() => {
    if (listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight
  }, [list.length])
  const send = sendGlobalMsg
  return (
    <>
      <div className="chat-list" ref={listRef}>
        {list.length === 0 && <div className="sys">아직 대화가 없어요. 첫 인사를 남겨 보세요 👋</div>}
        {list.map((m) => (
          <MsgRow key={m.id} m={m} me={me} onDelete={m.mine && !m.system ? () => deleteGlobal(m) : null} />
        ))}
      </div>
      <ChatInput onSend={send} placeholder="전체에게 메시지 (Enter 전송)" max={80} />
    </>
  )
}

function MsgRow({ m, onDelete }) {
  if (m.system || m.uid === 'system')
    return <div className={'sys' + (m.spin ? ' spin' : '')}>{m.text}</div>
  if (m.mine)
    return (
      <div className="msg mine">
        {onDelete && (
          <button className="msg-del" title="내 메시지 삭제" onClick={onDelete}>
            ×
          </button>
        )}
        <span className="time">{m.time}</span>
        <div className="txt">{m.text}</div>
      </div>
    )
  return (
    <div className="msg">
      <div className="ava" style={{ background: m.shirt }}>
        {(m.name || '?')[0]}
      </div>
      <div>
        <div className="who">
          {m.name} {m.title}
        </div>
        <div className="row">
          <div className="txt">{m.text}</div>
          <span className="time">{m.time}</span>
        </div>
      </div>
    </div>
  )
}

function ChatInput({ onSend, placeholder, max }) {
  const [text, setText] = useState('')
  const inputRef = useRef()
  useEffect(() => {
    // Enter: 채팅 입력창으로 바로 이동
    const k = (e) => {
      if (e.key !== 'Enter' || useStore.getState().modal || useStore.getState().confirm) return
      const tag = document.activeElement?.tagName
      if (document.activeElement === inputRef.current || tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'BUTTON' || tag === 'SELECT') return
      e.preventDefault()
      inputRef.current?.focus()
    }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [])
  const submit = (e) => {
    e.preventDefault()
    const t = text.trim()
    if (!t) return
    onSend(t)
    setText('')
  }
  return (
    <form className="chat-input" onSubmit={submit}>
      <input
        ref={inputRef}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => e.key === 'Escape' && e.currentTarget.blur()}
        placeholder={placeholder}
        maxLength={max}
      />
      <button type="submit" disabled={!text.trim()}>
        전송
      </button>
    </form>
  )
}

/* ───────── 그룹 채팅: 방 목록 ───────── */
function RoomList({ rooms, onOpen, onCreate }) {
  const list = Object.values(rooms).sort((a, b) => {
    const la = a.messages.length ? a.messages[a.messages.length - 1].at : a.createdAt
    const lb = b.messages.length ? b.messages[b.messages.length - 1].at : b.createdAt
    return lb - la
  })
  return (
    <div className="room-list">
      <button className="new-room" onClick={onCreate}>
        + 새 그룹방 만들기
      </button>
      {list.length === 0 && (
        <div className="room-empty">
          🔒 초대받은 그룹방이 없어요.
          <br />
          방을 만들면 초대한 멤버에게만 보여요.
        </div>
      )}
      {list.map((r) => {
        const last = r.messages[r.messages.length - 1]
        const n = unreadCount(r)
        return (
          <button key={r.id} className="room-item" onClick={() => onOpen(r.id)}>
            <div className="ri-ico">🔒</div>
            <div className="ri-body">
              <div className="ri-top">
                <b>{r.name}</b>
                <span>{r.members.length}명</span>
              </div>
              <div className="ri-last">{last ? (last.uid === 'system' ? last.text : `${last.name}: ${last.text}`) : '대화를 시작해 보세요'}</div>
            </div>
            {n > 0 && <span className="red-dot big">{n > 99 ? '99+' : n}</span>}
          </button>
        )
      })}
    </div>
  )
}

/* ───────── 그룹 채팅: 방 안 ───────── */
function RoomView({ room, onBack }) {
  const me = useStore((s) => s.me)
  const uidMe = myUid()
  const listRef = useRef()
  const msgs = room.messages.map((m) => ({ ...m, mine: m.uid === uidMe }))
  useEffect(() => {
    markRead(room.id)
    if (listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight
  }, [room.id, room.messages.length])
  return (
    <>
      <div className="room-head">
        <button className="mini-btn ghosty" onClick={onBack}>
          ←
        </button>
        <div className="rh-info">
          <b>🔒 {room.name}</b>
          <span title={room.members.map((m) => `${m.name} ${m.title}`).join(', ')}>{room.members.map((m) => m.name).join(', ')}</span>
        </div>
        <button
          className="mini-btn"
          onClick={() =>
            askConfirm({
              title: `🧹 '${room.name}' 대화를 비울까요?`,
              body: '이 방 멤버 모두의 대화 기록이 지워져요.',
              okText: '대화 비우기',
              danger: true,
              onOk: () => clearRoom(room.id),
            })
          }
        >
          🧹 비우기
        </button>
        <button
          className="mini-btn danger"
          onClick={() =>
            askConfirm({
              title: `🚪 '${room.name}' 방을 나갈까요?`,
              body: room.members.length <= 1 ? '마지막 멤버라서 방이 삭제돼요.' : '다시 들어오려면 다른 멤버가 새 방에 초대해야 해요.',
              okText: '방 나가기',
              danger: true,
              onOk: async () => {
                await leaveRoom(room)
                onBack()
              },
            })
          }
        >
          🚪 나가기
        </button>
      </div>
      <div className="chat-list room" ref={listRef}>
        {msgs.length === 0 && <div className="sys">대화가 비어 있어요 🤫</div>}
        {msgs.map((m) => (
          <MsgRow key={m.id} m={m} me={me} />
        ))}
      </div>
      <ChatInput onSend={(t) => sendRoom(room.id, t)} placeholder={`🔒 ${room.name}에 메시지`} max={200} />
    </>
  )
}

/* ───────── 새 그룹방 만들기 ───────── */
function NewRoomModal({ onClose, onCreated }) {
  const remotes = useStore((s) => s.remotes)
  const me = useStore((s) => s.me)
  const [name, setName] = useState('')
  const [picked, setPicked] = useState({})
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const uidMe = myUid()
  // 현재 접속 중인 직원 (같은 사람이 탭을 여러 개 열어도 한 번만)
  const people = useMemo(() => {
    const m = new Map()
    for (const r of Object.values(remotes)) if (r.uid && r.name && r.uid !== uidMe && !m.has(r.uid)) m.set(r.uid, { uid: r.uid, name: r.name, title: r.title, shirt: r.shirt, mood: r.mood })
    return [...m.values()].sort((a, b) => a.name.localeCompare(b.name, 'ko'))
  }, [remotes, uidMe])
  useEffect(() => {
    const k = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', k)
    useStore.getState().set({ modal: 'newRoom' })
    return () => {
      window.removeEventListener('keydown', k)
      if (useStore.getState().modal === 'newRoom') useStore.getState().set({ modal: null })
    }
  }, [])
  const chosen = people.filter((p) => picked[p.uid])
  const submit = async (e) => {
    e.preventDefault()
    if (!name.trim()) return setErr('방 이름을 입력해 주세요.')
    if (!chosen.length) return setErr('초대할 멤버를 1명 이상 선택해 주세요.')
    setBusy(true)
    try {
      const id = await createRoom(name.trim(), chosen)
      onCreated(id)
    } catch (e2) {
      console.warn(e2)
      setErr('방을 만들지 못했어요. (Firebase 보안 규칙을 확인해 주세요)')
      setBusy(false)
    }
  }
  return createPortal(
    <div className="modal-bg soft" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <form className="sheet" onSubmit={submit}>
        <button type="button" className="x" onClick={onClose}>
          ✕
        </button>
        <h2>👥 새 그룹방 만들기</h2>
        <p className="sub">초대한 멤버에게만 방이 보이는 비밀방이에요.</p>
        <label className="field">
          <span>방 이름</span>
          <input value={name} onChange={(e) => (setName(e.target.value), setErr(''))} maxLength={20} placeholder="예: 3층 도면 TF, 점심 메이트" autoFocus />
        </label>
        <div className="field" style={{ marginTop: 12 }}>
          <span>
            초대할 멤버 · 현재 접속 중 {people.length}명 {chosen.length > 0 && <em className="pick-count">{chosen.length}명 선택</em>}
          </span>
          <div className="people">
            {people.length === 0 && <div className="room-empty">지금 접속 중인 다른 직원이 없어요.</div>}
            {people.map((p) => (
              <label key={p.uid} className={'person' + (picked[p.uid] ? ' on' : '')}>
                <input type="checkbox" checked={!!picked[p.uid]} onChange={(e) => setPicked({ ...picked, [p.uid]: e.target.checked })} />
                <span className="ava" style={{ background: p.shirt }}>
                  {p.name[0]}
                </span>
                <span className="pn">
                  {p.name} <small>{p.title}</small>
                </span>
                {p.mood && <span>{p.mood}</span>}
              </label>
            ))}
          </div>
        </div>
        <div className="me-line">
          👑 방장: {me.name} {me.title} (자동 포함)
        </div>
        {err && <div className="err">{err}</div>}
        <button className="go" disabled={busy}>
          {busy ? '만드는 중…' : `🔒 방 만들기${chosen.length ? ` (${chosen.length + 1}명)` : ''}`}
        </button>
      </form>
    </div>,
    document.body
  )
}
