import { useEffect, useState } from 'react'
import { CheckCircle2, AlertTriangle, XCircle, Camera, Mic, Volume2, Wifi, RefreshCw } from 'lucide-react'
import { cn } from '@/shared/lib/utils'
import { Button, NativeSelect, Progress } from '@/shared/ui/primitives'
import { TEST_VIDEO_KEY, useLocalMedia, useMicLevel } from './hooks'
import { VideoTile } from './components'

type Check = 'pass' | 'warn' | 'fail' | 'pending'

function browserHelp() {
  const ua = navigator.userAgent
  if (/iPhone|iPad/.test(ua))
    return 'On iPhone: open Settings → Safari → Camera and Microphone → Allow, then reload this page.'
  if (/Android/.test(ua))
    return 'On Android Chrome: tap the lock icon next to the address, then Permissions → allow Camera and Microphone.'
  if (/Edg\//.test(ua))
    return 'In Edge: click the lock icon in the address bar → Permissions for this site → allow Camera and Microphone.'
  if (/Firefox/.test(ua))
    return 'In Firefox: click the camera icon in the address bar and remove the block, then reload.'
  if (/Safari/.test(ua) && !/Chrome/.test(ua))
    return 'In Safari: Safari menu → Settings for this website → Camera and Microphone → Allow.'
  return 'In Chrome: click the camera icon on the right of the address bar → Always allow → Done, then reload.'
}

/** Measures round-trip to the API a few times. Production also runs LiveKit's connection test. */
async function networkTest(): Promise<{ result: Check; ms: number }> {
  const samples: number[] = []
  for (let i = 0; i < 4; i++) {
    const t = performance.now()
    try {
      await fetch(`/api/public/clinics/__ping__?t=${Date.now()}`, { cache: 'no-store' })
    } catch {
      return { result: 'fail', ms: 0 }
    }
    samples.push(performance.now() - t)
  }
  const ms = Math.round(samples.reduce((a, b) => a + b, 0) / samples.length)
  const conn = (navigator as Navigator & { connection?: { effectiveType?: string } }).connection
    ?.effectiveType
  const result: Check = !navigator.onLine
    ? 'fail'
    : conn === '2g' || conn === 'slow-2g' || ms > 800
      ? 'warn'
      : 'pass'
  return { result, ms }
}

/** FE-021: catch camera/mic permission and network problems before the call. */
export function PreCallCheck({
  onReady,
  readyLabel = 'Continue',
}: {
  onReady: () => void
  readyLabel?: string
}) {
  const media = useLocalMedia()
  const level = useMicLevel(media.stream)
  const [speaker, setSpeaker] = useState<Check>('pending')
  const [net, setNet] = useState<{ result: Check; ms: number }>({ result: 'pending', ms: 0 })
  const [heardMic, setHeardMic] = useState(false)
  useEffect(() => {
    if (level > 8) setHeardMic(true)
  }, [level])
  useEffect(() => {
    void networkTest().then(setNet)
  }, [])

  const camCheck: Check = media.error ? 'fail' : media.stream?.getVideoTracks().length ? 'pass' : 'pending'
  const micCheck: Check = media.error ? 'fail' : heardMic ? 'pass' : media.stream ? 'warn' : 'pending'
  const cams = media.devices.filter((d) => d.kind === 'videoinput')
  const mics = media.devices.filter((d) => d.kind === 'audioinput')

  const playTone = () => {
    const ctx = new AudioContext()
    const o = ctx.createOscillator()
    const g = ctx.createGain()
    g.gain.value = 0.15
    o.frequency.value = 660
    o.connect(g).connect(ctx.destination)
    o.start()
    setTimeout(() => (o.stop(), void ctx.close()), 700)
  }

  return (
    <div className="grid gap-4 md:grid-cols-[1.3fr_1fr]">
      <div className="grid gap-3">
        <VideoTile
          stream={media.stream}
          muted
          mirror
          className="aspect-video rounded-xl"
          label="Your camera"
        />
        {media.error && (
          <div role="alert" className="grid gap-2 rounded-lg bg-danger-soft p-3 text-sm text-danger">
            <b>
              {media.error === 'denied'
                ? 'Camera and microphone are blocked.'
                : media.error === 'not_found'
                  ? 'No camera or microphone found.'
                  : media.error === 'in_use'
                    ? 'Your camera is being used by another app. Close it and try again.'
                    : media.error === 'no_answer'
                      ? 'The browser did not ask for camera access. Allow it from the address bar, or use another browser.'
                      : 'We could not start your camera.'}
            </b>
            {media.error === 'denied' && <span>{browserHelp()}</span>}
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="outline" className="w-fit" onClick={() => void media.retry()}>
                <RefreshCw /> Try again
              </Button>
              <Button
                size="sm"
                variant="ghost"
                className="w-fit"
                onClick={() => {
                  sessionStorage.setItem(TEST_VIDEO_KEY, '1')
                  media.useTestSource('Test camera')
                }}
              >
                Use a test video instead
              </Button>
            </div>
          </div>
        )}
        <div className="grid gap-2 sm:grid-cols-2">
          <label className="grid gap-1 text-xs font-medium text-muted-foreground">
            Camera
            <NativeSelect
              value={media.camId ?? ''}
              onChange={(e) => media.setCamId(e.target.value || undefined)}
            >
              <option value="">Default</option>
              {cams.map((d, i) => (
                <option key={d.deviceId || i} value={d.deviceId}>
                  {d.label || `Camera ${i + 1}`}
                </option>
              ))}
            </NativeSelect>
          </label>
          <label className="grid gap-1 text-xs font-medium text-muted-foreground">
            Microphone
            <NativeSelect
              value={media.micId ?? ''}
              onChange={(e) => media.setMicId(e.target.value || undefined)}
            >
              <option value="">Default</option>
              {mics.map((d, i) => (
                <option key={d.deviceId || i} value={d.deviceId}>
                  {d.label || `Microphone ${i + 1}`}
                </option>
              ))}
            </NativeSelect>
          </label>
        </div>
      </div>
      <div className="grid content-start gap-2">
        <CheckRow
          icon={<Camera />}
          title="Camera"
          state={camCheck}
          detail={camCheck === 'pass' ? 'Working' : 'Allow camera access'}
        />
        <CheckRow
          icon={<Mic />}
          title="Microphone"
          state={micCheck}
          detail={heardMic ? 'We can hear you' : 'Say something to test'}
        >
          <Progress value={level} className="mt-1.5 h-1.5" />
        </CheckRow>
        <CheckRow icon={<Volume2 />} title="Speaker" state={speaker} detail="Play a short sound">
          <div className="mt-1.5 flex gap-1.5">
            <Button size="sm" variant="outline" onClick={playTone}>
              Play sound
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setSpeaker('pass')}>
              I heard it
            </Button>
          </div>
        </CheckRow>
        <CheckRow
          icon={<Wifi />}
          title="Network"
          state={net.result}
          detail={
            net.result === 'pending'
              ? 'Testing…'
              : net.result === 'pass'
                ? `Good (${net.ms} ms)`
                : net.result === 'warn'
                  ? 'Slow. Video may be choppy; audio-only will work.'
                  : 'Offline'
          }
        />
        <Button
          size="lg"
          className="mt-2"
          disabled={camCheck === 'fail' && micCheck === 'fail'}
          onClick={onReady}
        >
          {readyLabel}
        </Button>
        {camCheck === 'fail' && micCheck !== 'fail' && (
          <p className="text-xs text-muted-foreground">You can still join with audio only.</p>
        )}
      </div>
    </div>
  )
}

function CheckRow({
  icon,
  title,
  state,
  detail,
  children,
}: {
  icon: React.ReactNode
  title: string
  state: Check
  detail: string
  children?: React.ReactNode
}) {
  const badge = {
    pass: <CheckCircle2 className="size-5 text-success" />,
    warn: <AlertTriangle className="size-5 text-warning" />,
    fail: <XCircle className="size-5 text-danger" />,
    pending: <span className="size-5 animate-pulse rounded-full bg-muted" />,
  }[state]
  return (
    <div className={cn('rounded-lg border bg-surface p-3', state === 'fail' && 'border-danger/40')}>
      <div className="flex items-center gap-3">
        <span className="text-muted-foreground [&_svg]:size-5">{icon}</span>
        <div className="flex-1">
          <div className="text-sm font-medium">{title}</div>
          <div className="text-xs text-muted-foreground">{detail}</div>
        </div>
        {badge}
      </div>
      {children}
    </div>
  )
}
