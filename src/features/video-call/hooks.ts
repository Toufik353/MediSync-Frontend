import { useCallback, useEffect, useReducer, useRef, useState } from 'react'
import { CallSession, type CallRole } from './callSession'

/** Owns one CallSession for the page and re-renders on its events (StrictMode-safe). */
export function useCallSession(appointmentId: string, role: CallRole) {
  const [session, setSession] = useState<CallSession | null>(null)
  const [, force] = useReducer((x: number) => x + 1, 0)
  useEffect(() => {
    const s = new CallSession(appointmentId, role)
    const off = s.subscribe(force)
    setSession(s)
    return () => {
      off()
      s.dispose()
    }
  }, [appointmentId, role])
  return session
}

/** Set when someone chose the test video in the pre-call check, so the call page uses it too. */
export const TEST_VIDEO_KEY = 'ms_test_video'

export type MediaError = 'denied' | 'not_found' | 'in_use' | 'no_answer' | 'unknown' | null

/** A moving test pattern plus a quiet tone: lets you try a call on a machine with no camera (or two tabs on one laptop). */
export function testPatternStream(label: string): MediaStream {
  const c = document.createElement('canvas')
  c.width = 640
  c.height = 360
  const g = c.getContext('2d')!
  let t = 0
  const draw = () => {
    t++
    g.fillStyle = '#0f766e'
    g.fillRect(0, 0, 640, 360)
    g.fillStyle = 'rgba(255,255,255,0.15)'
    g.beginPath()
    g.arc(320 + Math.sin(t / 30) * 180, 180 + Math.cos(t / 45) * 80, 60, 0, Math.PI * 2)
    g.fill()
    g.fillStyle = '#fff'
    g.font = '600 28px system-ui, sans-serif'
    g.textAlign = 'center'
    g.fillText(label, 320, 170)
    g.font = '16px system-ui, sans-serif'
    g.fillText(`Test video · ${new Date().toLocaleTimeString()}`, 320, 200)
  }
  draw()
  const timer = setInterval(draw, 1000 / 15)
  const video = c.captureStream(15)
  const ctx = new AudioContext()
  const dest = ctx.createMediaStreamDestination()
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  gain.gain.value = 0.0005
  osc.connect(gain).connect(dest)
  osc.start()
  const stream = new MediaStream([...video.getVideoTracks(), ...dest.stream.getAudioTracks()])
  stream
    .getTracks()
    .forEach((tr) => tr.addEventListener('ended', () => (clearInterval(timer), void ctx.close())))
  return stream
}

/** Camera + microphone with device selection, mute/camera toggles and front/back flip on phones. */
export function useLocalMedia(opts: { video?: boolean; audio?: boolean } = { video: true, audio: true }) {
  const [stream, setStream] = useState<MediaStream | null>(null)
  const [error, setError] = useState<MediaError>(null)
  const [micOn, setMicOn] = useState(true)
  const [camOn, setCamOn] = useState(true)
  const [facing, setFacing] = useState<'user' | 'environment'>('user')
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([])
  const [camId, setCamId] = useState<string | undefined>()
  const [micId, setMicId] = useState<string | undefined>()
  const streamRef = useRef<MediaStream | null>(null)

  const testMode = useRef(false)
  const start = useCallback(async () => {
    if (sessionStorage.getItem(TEST_VIDEO_KEY)) {
      testMode.current = true
      streamRef.current?.getTracks().forEach((t) => t.stop())
      const s = testPatternStream(opts.video === false ? 'Audio only' : 'Test camera')
      streamRef.current = s
      setStream(s)
      setError(null)
      return s
    }
    try {
      streamRef.current?.getTracks().forEach((t) => t.stop())
      // Some embedded browsers never answer the permission request: give up after 12 s with a clear message.
      const s = await withTimeout(
        navigator.mediaDevices.getUserMedia({
          video:
            opts.video === false
              ? false
              : camId
                ? { deviceId: { exact: camId } }
                : { facingMode: facing, width: { ideal: 1280 }, height: { ideal: 720 } },
          audio:
            opts.audio === false
              ? false
              : micId
                ? { deviceId: { exact: micId }, echoCancellation: true, noiseSuppression: true }
                : { echoCancellation: true, noiseSuppression: true },
        }),
        12_000,
      )
      if (testMode.current) {
        s.getTracks().forEach((t) => t.stop()) // answered after the user switched to the test video
        return null
      }
      s.getAudioTracks().forEach((t) => (t.enabled = micOn))
      s.getVideoTracks().forEach((t) => (t.enabled = camOn))
      streamRef.current = s
      setStream(s)
      setError(null)
      setDevices(await navigator.mediaDevices.enumerateDevices())
      return s
    } catch (e) {
      if (testMode.current) return null
      const name = (e as DOMException).name
      setError(
        name === 'TimeoutError'
          ? 'no_answer'
          : name === 'NotAllowedError' || name === 'SecurityError'
            ? 'denied'
            : name === 'NotFoundError' || name === 'OverconstrainedError'
              ? 'not_found'
              : name === 'NotReadableError'
                ? 'in_use'
                : 'unknown',
      )
      return null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [camId, micId, facing, opts.video, opts.audio])

  useEffect(() => {
    void start()
  }, [start])
  useEffect(() => () => streamRef.current?.getTracks().forEach((t) => t.stop()), [])

  return {
    stream,
    error,
    retry: start,
    /** Swap in a synthetic camera + mic (demo / testing without a camera). */
    useTestSource: (label: string) => {
      testMode.current = true
      sessionStorage.setItem(TEST_VIDEO_KEY, '1')
      streamRef.current?.getTracks().forEach((t) => t.stop())
      const s = testPatternStream(label)
      streamRef.current = s
      setStream(s)
      setError(null)
    },
    devices,
    camId,
    micId,
    setCamId,
    setMicId,
    micOn,
    camOn,
    toggleMic: () => {
      const v = !micOn
      streamRef.current?.getAudioTracks().forEach((t) => (t.enabled = v))
      setMicOn(v)
    },
    toggleCam: () => {
      const v = !camOn
      streamRef.current?.getVideoTracks().forEach((t) => (t.enabled = v))
      setCamOn(v)
    },
    flip: () => {
      setCamId(undefined)
      setFacing((f) => (f === 'user' ? 'environment' : 'user'))
    },
  }
}

/** Mic level 0–100 from an analyser node, for the pre-call meter. */
export function useMicLevel(stream: MediaStream | null) {
  const [level, setLevel] = useState(0)
  useEffect(() => {
    if (!stream?.getAudioTracks().length) return
    const ctx = new AudioContext()
    const src = ctx.createMediaStreamSource(stream)
    const an = ctx.createAnalyser()
    an.fftSize = 512
    src.connect(an)
    const data = new Uint8Array(an.frequencyBinCount)
    let raf = 0
    const loop = () => {
      an.getByteTimeDomainData(data)
      let sum = 0
      for (const v of data) sum += (v - 128) ** 2
      setLevel(Math.min(100, Math.round(Math.sqrt(sum / data.length) * 4)))
      raf = requestAnimationFrame(loop)
    }
    loop()
    return () => {
      cancelAnimationFrame(raf)
      void ctx.close()
    }
  }, [stream])
  return level
}

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const t = setTimeout(
      () => reject(new DOMException('No answer to the camera request', 'TimeoutError')),
      ms,
    )
    p.then(
      (v) => (clearTimeout(t), resolve(v)),
      (e) => (clearTimeout(t), reject(e)),
    )
  })
}
