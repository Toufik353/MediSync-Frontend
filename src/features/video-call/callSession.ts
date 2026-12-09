/**
 * Video call session.
 *
 * Production uses LiveKit (livekit-client): the patient joins with a subscribe-only token, the doctor's
 * "Admit" makes the backend grant publish permission, and data messages carry chat and file ids.
 * There is no LiveKit server yet, so this class gives the UI the same shape using a real WebRTC
 * peer connection between two browser tabs, with signalling over a BroadcastChannel. Swapping to LiveKit
 * only changes this file.
 */
export type CallRole = 'doctor' | 'patient'
export type CallState =
  'idle' | 'waiting' | 'connecting' | 'connected' | 'reconnecting' | 'disconnected' | 'ended'
export type Quality = 'good' | 'fair' | 'poor' | 'unknown'

export interface ChatMessage {
  id: string
  from: CallRole
  at: string
  text?: string
  file?: { fileId: string; name: string; mime: string }
}

type Signal =
  | { type: 'presence'; from: CallRole; state: 'waiting' | 'in-call' }
  // `n` numbers each negotiation, so messages from an older attempt (a re-admit, a rejoin) are ignored.
  | { type: 'admit'; n: number }
  | { type: 'ready'; n: number }
  | { type: 'offer'; n: number; sdp: RTCSessionDescriptionInit }
  | { type: 'answer'; n: number; sdp: RTCSessionDescriptionInit }
  | { type: 'ice'; n: number; from: CallRole; candidate: RTCIceCandidateInit }
  | { type: 'leave'; from: CallRole }
  | { type: 'end' }

type Listener = () => void

export class CallSession {
  readonly role: CallRole
  state: CallState = 'idle'
  remoteStream: MediaStream | null = null
  peerWaiting = false
  peerPresent = false
  quality: Quality = 'unknown'
  rttMs = 0
  reconnects = 0
  messages: ChatMessage[] = []
  disconnectedSince: number | null = null

  private channel: BroadcastChannel
  private pc: RTCPeerConnection | null = null
  private dc: RTCDataChannel | null = null
  private local: MediaStream | null = null
  private listeners = new Set<Listener>()
  private presenceTimer: ReturnType<typeof setInterval> | undefined
  private statsTimer: ReturnType<typeof setInterval> | undefined
  private lastPeerSeen = 0
  private admittedOnce = false
  private admittedAt = 0
  private nego = 0
  private pendingIce: RTCIceCandidateInit[] = []
  private rttSamples: number[] = []

  constructor(appointmentId: string, role: CallRole) {
    this.role = role
    this.channel = new BroadcastChannel(`medisync-call-${appointmentId}`)
    this.channel.onmessage = (e) => void this.onSignal(e.data as Signal)
    this.presenceTimer = setInterval(() => this.tick(), 1500)
  }

  subscribe(fn: Listener) {
    this.listeners.add(fn)
    return () => {
      this.listeners.delete(fn)
    }
  }
  private emit() {
    this.listeners.forEach((l) => l())
  }
  private send(s: Signal) {
    this.channel.postMessage(s)
  }

  setLocalStream(stream: MediaStream | null) {
    this.local = stream
  }

  /** Patient: enter the waiting room (subscribe-only until admitted). */
  joinWaitingRoom() {
    this.state = 'waiting'
    this.send({ type: 'presence', from: this.role, state: 'waiting' })
    this.emit()
  }

  /** Doctor: admit the waiting patient (grants publish permission in LiveKit terms). */
  admit() {
    this.admittedOnce = true
    this.admittedAt = Date.now()
    this.nego = Date.now()
    this.state = 'connecting'
    this.send({ type: 'admit', n: this.nego })
    this.emit()
  }

  /** Swap the outgoing video track (screen share, camera flip, device change). */
  async replaceVideoTrack(track: MediaStreamTrack | null) {
    const sender =
      this.pc?.getSenders().find((s) => s.track?.kind === 'video') ??
      this.pc?.getTransceivers().find((t) => t.receiver.track.kind === 'video')?.sender
    if (sender) await sender.replaceTrack(track)
  }
  async replaceAudioTrack(track: MediaStreamTrack | null) {
    const sender = this.pc?.getSenders().find((s) => s.track?.kind === 'audio')
    if (sender) await sender.replaceTrack(track)
  }

  sendChat(msg: Omit<ChatMessage, 'id' | 'from' | 'at'>) {
    const m: ChatMessage = { id: crypto.randomUUID(), from: this.role, at: new Date().toISOString(), ...msg }
    this.messages = [...this.messages, m]
    if (this.dc?.readyState === 'open') this.dc.send(JSON.stringify(m))
    this.emit()
  }

  leave() {
    this.send({ type: 'leave', from: this.role })
    this.teardown('ended')
  }

  endForAll() {
    this.send({ type: 'end' })
    this.teardown('ended')
  }

  /** Patient: rejoin after a long disconnect. */
  rejoin() {
    this.teardownPc()
    this.joinWaitingRoom()
  }

  dispose() {
    clearInterval(this.presenceTimer)
    clearInterval(this.statsTimer)
    this.teardownPc()
    this.channel.close()
    this.listeners.clear()
  }

  stats() {
    const avg = this.rttSamples.length
      ? Math.round(this.rttSamples.reduce((a, b) => a + b, 0) / this.rttSamples.length)
      : 0
    return { rttMs: avg, reconnects: this.reconnects, ok: this.state !== 'disconnected' }
  }

  // ---------------------------------------------------------------------------
  private tick() {
    if (
      this.state === 'waiting' ||
      this.state === 'connected' ||
      this.state === 'connecting' ||
      this.state === 'reconnecting'
    )
      this.send({
        type: 'presence',
        from: this.role,
        state: this.state === 'waiting' ? 'waiting' : 'in-call',
      })
    if (this.role === 'doctor' && this.state === 'idle')
      this.send({ type: 'presence', from: 'doctor', state: 'in-call' })
    const present = Date.now() - this.lastPeerSeen < 5000
    if (present !== this.peerPresent) {
      this.peerPresent = present
      if (!present) this.peerWaiting = false
      this.emit()
    }
    if (this.disconnectedSince) this.emit() // drives the 30 s rejoin timer in the UI
  }

  private async onSignal(s: Signal) {
    switch (s.type) {
      case 'presence':
        if (s.from === this.role) return
        this.lastPeerSeen = Date.now()
        this.peerPresent = true
        if (this.role === 'doctor') {
          const wasWaiting = this.peerWaiting
          this.peerWaiting = s.state === 'waiting'
          // The patient dropped and rejoined during an admitted call: let them straight back in.
          // A 'waiting' ping sent just before our admit arrived is not a rejoin, hence the grace period.
          if (
            this.peerWaiting &&
            this.admittedOnce &&
            this.state !== 'ended' &&
            Date.now() - this.admittedAt > 4000
          ) {
            this.teardownPc()
            this.admit()
          }
          if (wasWaiting !== this.peerWaiting) this.emit()
        }
        break
      case 'admit':
        if (this.role !== 'patient' || this.state === 'ended') return
        this.state = 'connecting'
        this.nego = s.n
        this.pendingIce = []
        this.createPc()
        this.send({ type: 'ready', n: s.n })
        this.emit()
        break
      case 'ready':
        if (this.role !== 'doctor' || s.n !== this.nego) return
        this.pendingIce = []
        this.createPc()
        this.dc = this.pc!.createDataChannel('chat')
        this.wireDc(this.dc)
        await this.pc!.setLocalDescription(await this.pc!.createOffer())
        this.send({ type: 'offer', n: s.n, sdp: this.pc!.localDescription!.toJSON() })
        break
      case 'offer':
        if (this.role !== 'patient' || !this.pc || s.n !== this.nego) return
        await this.pc.setRemoteDescription(s.sdp)
        await this.flushIce()
        await this.pc.setLocalDescription(await this.pc.createAnswer())
        this.send({ type: 'answer', n: s.n, sdp: this.pc.localDescription!.toJSON() })
        break
      case 'answer':
        if (this.role !== 'doctor' || !this.pc || s.n !== this.nego) return
        await this.pc.setRemoteDescription(s.sdp)
        await this.flushIce()
        break
      case 'ice':
        if (s.from === this.role || s.n !== this.nego) return
        if (this.pc?.remoteDescription) await this.pc.addIceCandidate(s.candidate).catch(() => {})
        else this.pendingIce.push(s.candidate)
        break
      case 'leave':
        if (s.from === this.role) return
        // Doctor: the patient left, back to waiting for them. Patient: the doctor left, the call is over.
        this.remoteStream = null
        this.peerWaiting = false
        this.teardownPc()
        this.state = this.role === 'doctor' ? 'idle' : 'ended'
        this.emit()
        break
      case 'end':
        this.teardown('ended')
        break
    }
  }

  private async flushIce() {
    for (const c of this.pendingIce.splice(0)) await this.pc?.addIceCandidate(c).catch(() => {})
  }

  private createPc() {
    this.teardownPc()
    const pc = new RTCPeerConnection({ iceServers: [] })
    this.pc = pc
    this.local?.getTracks().forEach((t) => pc.addTrack(t, this.local!))
    // Still receive the other side when we have no camera or mic (audio-only / blocked devices).
    // The doctor makes the offer, so it reserves both m-lines (also lets screen share start without a camera).
    if (this.role === 'doctor')
      for (const kind of ['audio', 'video'] as const)
        if (!this.local?.getTracks().some((t) => t.kind === kind))
          pc.addTransceiver(kind, { direction: 'sendrecv' })
    pc.onicecandidate = (e) =>
      e.candidate &&
      this.send({ type: 'ice', n: this.nego, from: this.role, candidate: e.candidate.toJSON() })
    pc.ontrack = (e) => {
      this.remoteStream = e.streams[0] ?? new MediaStream([e.track])
      this.emit()
    }
    pc.ondatachannel = (e) => {
      this.dc = e.channel
      this.wireDc(e.channel)
    }
    pc.onconnectionstatechange = () => {
      const st = pc.connectionState
      if (st === 'connected') {
        if (this.state === 'reconnecting') this.reconnects++
        this.state = 'connected'
        this.disconnectedSince = null
      } else if (st === 'disconnected') {
        this.state = 'reconnecting'
        this.disconnectedSince ??= Date.now()
      } else if (st === 'failed') {
        this.state = 'disconnected'
        this.disconnectedSince ??= Date.now()
      }
      this.emit()
    }
    clearInterval(this.statsTimer)
    this.statsTimer = setInterval(() => void this.sampleStats(), 2000)
  }

  private wireDc(dc: RTCDataChannel) {
    dc.onmessage = (e) => {
      try {
        const m = JSON.parse(e.data) as ChatMessage
        this.messages = [...this.messages, m]
        this.emit()
      } catch {
        /* ignore malformed */
      }
    }
  }

  private async sampleStats() {
    if (!this.pc || this.pc.connectionState !== 'connected') return
    const report = await this.pc.getStats()
    let rtt: number | null = null
    let lost = 0
    let received = 0
    report.forEach((s) => {
      if (
        s.type === 'candidate-pair' &&
        s.state === 'succeeded' &&
        typeof s.currentRoundTripTime === 'number'
      )
        rtt = s.currentRoundTripTime * 1000
      if (s.type === 'inbound-rtp' && s.kind === 'video') {
        lost += s.packetsLost ?? 0
        received += s.packetsReceived ?? 0
      }
    })
    const lossPct = received ? (lost / (lost + received)) * 100 : 0
    if (rtt != null) {
      this.rttMs = Math.round(rtt)
      this.rttSamples.push(this.rttMs)
    }
    const q: Quality =
      this.rttMs > 400 || lossPct > 8 ? 'poor' : this.rttMs > 200 || lossPct > 3 ? 'fair' : 'good'
    if (q !== this.quality) {
      this.quality = q
      this.emit()
    }
  }

  private teardownPc() {
    clearInterval(this.statsTimer)
    this.dc?.close()
    this.dc = null
    this.pc?.close()
    this.pc = null
    this.pendingIce = []
  }

  private teardown(state: CallState) {
    this.teardownPc()
    this.remoteStream = null
    this.state = state
    this.emit()
  }
}
