import { useEffect, useCallback } from 'react'
import { Phone, PhoneOff, Mic, MicOff, Pause, Play, Delete, PhoneForwarded, CornerUpLeft } from 'lucide-react'
import { useStore } from '../store'
import { sipService } from '../services/sip/SipService'
import clsx from 'clsx'

const PAD_BUTTONS = [
  { digit: '1', sub: '' },
  { digit: '2', sub: 'ABC' },
  { digit: '3', sub: 'DEF' },
  { digit: '4', sub: 'GHI' },
  { digit: '5', sub: 'JKL' },
  { digit: '6', sub: 'MNO' },
  { digit: '7', sub: 'PQRS' },
  { digit: '8', sub: 'TUV' },
  { digit: '9', sub: 'WXYZ' },
  { digit: '*', sub: '' },
  { digit: '0', sub: '+' },
  { digit: '#', sub: '' },
]

function formatDuration(seconds: number) {
  const m = Math.floor(seconds / 60)
  const s = seconds % 60
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

function formatAgo(ts: number) {
  const s = Math.max(0, Math.floor((Date.now() - ts) / 1000))
  if (s < 60) return 'Just now'
  const m = Math.floor(s / 60)
  if (m < 60) return m === 1 ? '1 min ago' : `${m} min ago`
  const h = Math.floor(m / 60)
  if (h < 24) return h === 1 ? '1h ago' : `${h}h ago`
  const d = Math.floor(h / 24)
  return d === 1 ? '1d ago' : `${d}d ago`
}

export default function Dialer() {
  const dialNumber = useStore((s) => s.dialNumber)
  const setDialNumber = useStore((s) => s.setDialNumber)
  const activeCall = useStore((s) => s.activeCall)
  const setActiveCall = useStore((s) => s.setActiveCall)
  const updateCallState = useStore((s) => s.updateCallState)
  const accounts = useStore((s) => s.accounts)
  const selectedAccountId = useStore((s) => s.selectedAccountId)
  const contacts = useStore((s) => s.contacts)
  const callHistory = useStore((s) => s.callHistory)

  const activeAccount =
    accounts.find((a) => a.id === selectedAccountId && a.isEnabled) ||
    accounts.find((a) => a.isDefault && a.isEnabled) ||
    accounts.find((a) => a.isEnabled)

  const speedDial = [...contacts]
    .sort((a, b) => Number(b.isFavorite) - Number(a.isFavorite) || a.name.localeCompare(b.name))
    .slice(0, 3)

  const missed = [...callHistory]
    .filter((c) => c.status === 'missed')
    .sort((a, b) => b.timestamp - a.timestamp)[0]

  useEffect(() => {
    if (activeCall?.state === 'active' && activeCall.startTime) {
      const interval = setInterval(() => {
        updateCallState({ duration: Math.floor((Date.now() - activeCall.startTime!) / 1000) })
      }, 1000)
      return () => clearInterval(interval)
    }
  }, [activeCall?.state, activeCall?.startTime])

  const handleDigit = useCallback((digit: string) => {
    if (activeCall?.state === 'active') {
      sipService.sendDTMF(digit)
    } else if (!activeCall) {
      setDialNumber(dialNumber + digit)
    }
  }, [activeCall, dialNumber, setDialNumber])

  const handleCall = async () => {
    if (!activeAccount || !dialNumber) return
    try {
      await sipService.makeCall(activeAccount.id, dialNumber)
      setActiveCall({
        id: Date.now().toString(),
        remoteNumber: dialNumber,
        direction: 'outgoing',
        state: 'connecting',
        duration: 0,
        isMuted: false,
        isHeld: false,
        accountId: activeAccount.id,
      })
    } catch (err) {
      console.error('Call failed:', err)
    }
  }

  const handleHangup = async () => {
    if (!activeCall) return
    await sipService.hangup()
    setActiveCall(null)
    setDialNumber('')
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return
      if ('0123456789*#'.includes(e.key)) handleDigit(e.key)
      if (e.key === 'Backspace' && !activeCall) setDialNumber(dialNumber.slice(0, -1))
      if (e.key === 'Enter' && !activeCall && dialNumber) handleCall()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [handleDigit, dialNumber, activeCall, activeAccount?.id])

  const handleMute = async () => {
    if (!activeCall) return
    if (activeCall.isMuted) { await sipService.unmute(); updateCallState({ isMuted: false }) }
    else                    { await sipService.mute();   updateCallState({ isMuted: true  }) }
  }

  const handleHold = async () => {
    if (!activeCall) return
    if (activeCall.isHeld) { await sipService.unhold(); updateCallState({ isHeld: false }) }
    else                   { await sipService.hold();   updateCallState({ isHeld: true  }) }
  }

  const handleBackspace = () => {
    if (activeCall) return
    setDialNumber(dialNumber.slice(0, -1))
  }

  const handleMissed = () => {
    if (!missed || activeCall) return
    setDialNumber(missed.number)
  }

  const loadContact = (number: string) => {
    if (activeCall) return
    setDialNumber(number)
  }

  const inCall = Boolean(activeCall)
  const canCall = Boolean(dialNumber && activeAccount)
  const shownNumber = inCall ? activeCall!.remoteNumber : dialNumber

  let tone: 'ready' | 'live' | 'busy' | 'idle' = 'idle'
  let stateLabel = 'Offline'
  if (!inCall) {
    if (!activeAccount) stateLabel = 'No line'
    else if (activeAccount.registrationState === 'registering') { tone = 'busy'; stateLabel = 'Registering' }
    else if (activeAccount.registrationState === 'failed') stateLabel = 'Registration failed'
    else if (activeAccount.registrationState === 'registered') { tone = 'ready'; stateLabel = 'Ready' }
    else stateLabel = 'Offline'
  } else if (activeCall!.state === 'connecting') { tone = 'busy'; stateLabel = 'Connecting' }
  else if (activeCall!.state === 'ringing') { tone = 'busy'; stateLabel = 'Ringing' }
  else if (activeCall!.isHeld) { tone = 'busy'; stateLabel = 'On hold' }
  else if (activeCall!.state === 'active') { tone = 'live'; stateLabel = 'On call' }
  else stateLabel = activeCall!.state

  if (inCall && activeCall!.remoteName) stateLabel = `${stateLabel} · ${activeCall!.remoteName}`

  const showTimer = activeCall?.state === 'active'

  return (
    <div className="flex flex-col h-full min-h-0 gap-1.5 px-2.5 pt-1.5 pb-2">
      <section className="hs-readout flex-shrink-0" aria-label="Dial display">
        <div className="hs-readout-line">
          <span className="hs-dot" data-tone={tone} aria-hidden="true" />
          <span className="hs-state">{stateLabel}</span>
          {showTimer && (
            <span className="hs-timer">· {formatDuration(activeCall!.duration)}</span>
          )}
          <button
            type="button"
            className="hs-bs"
            onClick={handleBackspace}
            onDoubleClick={() => { if (!activeCall) setDialNumber('') }}
            disabled={!dialNumber || inCall}
            aria-label="Delete last digit"
            title="Delete last digit"
          >
            <Delete size={14} />
          </button>
        </div>
        {inCall ? (
          <p className={clsx('hs-number', !shownNumber && 'is-empty')}>{shownNumber || '—'}</p>
        ) : (
          <input
            type="text"
            value={dialNumber}
            onChange={(e) => setDialNumber(e.target.value)}
            placeholder="Number"
            aria-label="Dialed number"
            className="hs-number"
          />
        )}
      </section>

      {missed && (
        <button
          type="button"
          className="hs-missed flex-shrink-0"
          onClick={handleMissed}
          disabled={inCall}
          aria-label={`Missed call from ${missed.name ? `${missed.name}, ` : ''}${missed.number}, ${formatAgo(missed.timestamp)}. Load this number.`}
        >
          <span className="hs-miss-dot" aria-hidden="true" />
          <span className="min-w-0">
            <span className="hs-miss-title">{missed.name ? `Missed · ${missed.name}` : 'Missed call'}</span>
            <span className="hs-miss-num">{missed.number}</span>
          </span>
          <span className="hs-miss-time">{formatAgo(missed.timestamp)}</span>
          <CornerUpLeft size={13} className="text-[#7f8881]" aria-hidden="true" />
        </button>
      )}

      <section className="flex flex-col gap-1.5 flex-shrink-0" aria-label="Speed dial">
        <div className="hs-speed-head">
          <span className="hs-micro">Speed dial</span>
          <span className="hs-micro hs-micro-hint">Loads to dial</span>
        </div>
        {speedDial.length === 0 ? (
          <p className="hs-empty">No contacts yet</p>
        ) : (
          <div className="hs-speed-row">
            {speedDial.map((c) => (
              <button
                key={c.id}
                type="button"
                className="hs-contact"
                disabled={inCall}
                onClick={() => loadContact(c.sipNumber)}
                aria-label={`Load ${c.name}, ${c.sipNumber}`}
              >
                <span className="hs-contact-name">{c.name}</span>
                <span className="hs-contact-sub">{c.sipNumber}</span>
              </button>
            ))}
          </div>
        )}
      </section>

      <div className="hs-pad" role="group" aria-label="Dial pad">
        {PAD_BUTTONS.map((btn) => (
          <button
            key={btn.digit}
            type="button"
            className="hs-key"
            onClick={() => handleDigit(btn.digit)}
            aria-label={btn.sub ? `${btn.digit}, ${btn.sub}` : btn.digit}
          >
            <span className="hs-digit">{btn.digit}</span>
            <span className="hs-legend">{btn.sub || '\u00a0'}</span>
          </button>
        ))}
      </div>

      <div className="hs-dock" role="group" aria-label="Call controls">
        <button
          type="button"
          className="hs-dock-key"
          onClick={handleMute}
          disabled={!inCall}
          aria-pressed={Boolean(activeCall?.isMuted)}
          aria-label={activeCall?.isMuted ? 'Unmute' : 'Mute'}
        >
          {activeCall?.isMuted ? <MicOff size={16} /> : <Mic size={16} />}
          <span className="hs-dock-label">{activeCall?.isMuted ? 'Unmute' : 'Mute'}</span>
        </button>
        <button
          type="button"
          className="hs-dock-key"
          onClick={handleHold}
          disabled={!inCall}
          aria-pressed={Boolean(activeCall?.isHeld)}
          aria-label={activeCall?.isHeld ? 'Resume' : 'Hold'}
        >
          {activeCall?.isHeld ? <Play size={16} /> : <Pause size={16} />}
          <span className="hs-dock-label">{activeCall?.isHeld ? 'Resume' : 'Hold'}</span>
        </button>
        <button
          type="button"
          className="hs-dock-key"
          onClick={() => {}}
          disabled={!inCall}
          aria-label="Transfer"
        >
          <PhoneForwarded size={16} />
          <span className="hs-dock-label">Transfer</span>
        </button>
        <button
          type="button"
          className={clsx('hs-dock-key is-call', inCall && 'is-hangup')}
          onClick={inCall ? handleHangup : handleCall}
          disabled={!inCall && !canCall}
          aria-label={inCall ? 'End call' : 'Call'}
        >
          {inCall ? <PhoneOff size={18} /> : <Phone size={18} />}
          <span className="hs-dock-label">{inCall ? 'End' : 'Call'}</span>
        </button>
      </div>
    </div>
  )
}
