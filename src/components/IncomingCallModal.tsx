import { useStore } from '../store'
import { sipService } from '../services/sip/SipService'
import { Phone, PhoneOff } from 'lucide-react'

export default function IncomingCallModal() {
  const incomingCall = useStore((s) => s.incomingCall)
  const setIncomingCall = useStore((s) => s.setIncomingCall)
  const setActiveCall = useStore((s) => s.setActiveCall)
  const contacts = useStore((s) => s.contacts)

  if (!incomingCall) return null

  const contact = contacts.find((c) => c.sipNumber === incomingCall.remoteNumber)
  const displayName = contact?.name || incomingCall.remoteNumber

  const handleAnswer = async () => {
    if (incomingCall.isNative) {
      // Native incoming call has no sip.js session — answer via IPC.
      await sipService.answerNativeCall({
        accountId: incomingCall.accountId,
        remoteNumber: incomingCall.remoteNumber,
        callId: incomingCall.callId || '',
      })
      setActiveCall({
        id: Date.now().toString(),
        remoteNumber: incomingCall.remoteNumber,
        remoteName: contact?.name,
        direction: 'incoming',
        state: 'connecting',
        startTime: Date.now(),
        duration: 0,
        isMuted: false,
        isHeld: false,
        accountId: incomingCall.accountId,
      })
      // Native 'active' call-state will arrive via IPC and start the audio bridge.
      setIncomingCall(null)
      return
    }
    if (!incomingCall.session) return
    await sipService.answerCall(incomingCall.session)
    setActiveCall({
      id: Date.now().toString(),
      remoteNumber: incomingCall.remoteNumber,
      remoteName: contact?.name,
      direction: 'incoming',
      state: 'active',
      startTime: Date.now(),
      duration: 0,
      isMuted: false,
      isHeld: false,
      accountId: incomingCall.accountId,
    })
    setIncomingCall(null)
  }

  const handleReject = async () => {
    if (incomingCall.isNative) {
      await sipService.rejectNativeCall({
        accountId: incomingCall.accountId,
        remoteNumber: incomingCall.remoteNumber,
        callId: incomingCall.callId || '',
      })
      setIncomingCall(null)
      await window.electronAPI.db.addCallHistory({
        number: incomingCall.remoteNumber,
        name: contact?.name,
        direction: 'incoming',
        status: 'missed',
        duration: 0,
        timestamp: Date.now(),
        accountId: incomingCall.accountId,
      })
      return
    }
    if (!incomingCall.session) { setIncomingCall(null); return }
    await sipService.rejectCall(incomingCall.session)
    setIncomingCall(null)
    await window.electronAPI.db.addCallHistory({
      number: incomingCall.remoteNumber,
      name: contact?.name,
      direction: 'incoming',
      status: 'missed',
      duration: 0,
      timestamp: Date.now(),
      accountId: incomingCall.accountId,
    })
  }

  return (
    <div className="absolute bottom-0 left-0 right-0 z-50 p-2 animate-slide-up">
      <div className="hs-incoming">
        <span className="hs-led flex-shrink-0" data-tone="busy" aria-hidden="true" />
        <div className="flex-1 min-w-0">
          <div className="hs-miss-title">Incoming call</div>
          <div className="text-[13px] font-semibold text-[#e9ebe7] truncate leading-tight">
            {displayName}
          </div>
          {contact?.name && (
            <div className="text-[10px] text-[#9dc0ad] truncate leading-none font-mono">
              {incomingCall.remoteNumber}
            </div>
          )}
        </div>
        <button
          onClick={handleReject}
          className="hs-round hs-round-hang"
          title="Decline"
          aria-label="Decline"
        >
          <PhoneOff size={14} />
        </button>
        <button
          onClick={handleAnswer}
          className="hs-round hs-round-call"
          title="Answer"
          aria-label="Answer"
        >
          <Phone size={14} />
        </button>
      </div>
    </div>
  )
}
