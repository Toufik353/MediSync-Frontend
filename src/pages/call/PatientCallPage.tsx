import { useEffect, useRef, useState } from 'react'
import { Link, Navigate, useParams } from 'react-router'
import {
  Mic,
  MicOff,
  Video,
  VideoOff,
  SwitchCamera,
  MessageSquare,
  PhoneOff,
  Headphones,
  Loader2,
  CheckCircle2,
  Clock,
} from 'lucide-react'
import { api, friendlyMessage } from '@/shared/api/client'
import { cn, fmtTime } from '@/shared/lib/utils'
import { Button, Card } from '@/shared/ui/primitives'
import { Countdown, ErrorState, PageSkeleton } from '@/shared/ui/domain'
import { usePageTitle } from '@/features/auth/session'
import { useCallSession, useLocalMedia } from '@/features/video-call/hooks'
import { ChatPanel, QualityBadge, ReconnectingOverlay, VideoTile } from '@/features/video-call/components'
import { callApi, useCallInfo } from '@/features/video-call/api'
import { PatientGate } from '@/features/video-call/PatientCallGate'
import { CtrlButton } from '@/pages/clinic/DoctorCallPage'

/** FE-024/025/026: patient's waiting room and call, built for a phone screen. */
export function PatientCallPage() {
  usePageTitle('Video consultation')
  return (
    <PatientGate title="Join your video consultation" subtitle="Confirm your mobile number to continue.">
      <PatientCall />
    </PatientGate>
  )
}

function PatientCall() {
  const { appointmentId: id = '' } = useParams()
  const info = useCallInfo(id, 'patient')
  if (info.isLoading) return <PageSkeleton />
  if (info.error || !info.data)
    return (
      <div className="p-6">
        <ErrorState message={friendlyMessage(info.error)} onRetry={() => info.refetch()} />
      </div>
    )
  if (!info.data.consentGiven) return <Navigate to={`/call/${id}/check`} replace />
  if (!info.data.canJoin)
    return (
      <div className="patient-ui grid min-h-dvh place-items-center bg-background p-4">
        <Card className="grid max-w-sm gap-3 p-6 text-center">
          <Clock className="mx-auto size-8 text-primary" />
          <p className="font-semibold">
            Your call with {info.data.appointment.doctor.name} is at {fmtTime(info.data.appointment.start)}
          </p>
          <p className="text-sm text-muted-foreground">
            The waiting room opens in{' '}
            <Countdown until={info.data.joinOpensAt} onExpire={() => void info.refetch()} />.
          </p>
          <Button variant="outline" asChild>
            <Link to="/me">Back to my appointments</Link>
          </Button>
        </Card>
      </div>
    )
  return (
    <Room
      id={id}
      patientId={info.data.appointment.patientId}
      doctorName={info.data.appointment.doctor.name}
    />
  )
}

function Room({ id, patientId, doctorName }: { id: string; patientId: string; doctorName: string }) {
  const [audioOnly, setAudioOnly] = useState(false)
  const media = useLocalMedia(audioOnly ? { video: false, audio: true } : { video: true, audio: true })
  const session = useCallSession(id, 'patient')
  const [chat, setChat] = useState(false)
  const [pos, setPos] = useState({ x: 12, y: 12 })
  const landscape = useLandscapePhone()
  // FE-024: after a rotation the self-view may sit off-screen; snap it back to the top corner.
  useEffect(() => setPos({ x: 12, y: 12 }), [landscape])
  const drag = useRef<{ dx: number; dy: number } | null>(null)
  const joinedSession = useRef<object | null>(null)

  // Enter the waiting room once media is ready (or has failed: audio/video-less still works for chat).
  useEffect(() => {
    if (!session || joinedSession.current === session || (!media.stream && !media.error)) return
    joinedSession.current = session
    session.setLocalStream(media.stream)
    void callApi.waiting(id).catch(() => {})
    session.joinWaitingRoom()
  }, [session, media.stream, media.error, id])

  useEffect(() => {
    if (!session) return
    session.setLocalStream(media.stream)
    if (session.state === 'connected' || session.state === 'connecting') {
      void session.replaceAudioTrack(media.stream?.getAudioTracks()[0] ?? null)
      void session.replaceVideoTrack(media.stream?.getVideoTracks()[0] ?? null)
    }
  }, [session, media.stream])

  useEffect(() => {
    if (session?.state === 'ended') void callApi.stats(id, session.stats(), 'patient')
  }, [session?.state, session, id])

  if (!session) return <PageSkeleton />
  const st = session.state

  if (st === 'ended')
    return (
      <div className="patient-ui grid min-h-dvh place-items-center bg-background p-4">
        <Card className="grid max-w-sm gap-3 p-6 text-center">
          <CheckCircle2 className="mx-auto size-10 text-success" />
          <p className="text-lg font-semibold">Your consultation has ended</p>
          <p className="text-sm text-muted-foreground">
            Your prescription will arrive on WhatsApp and appear in your account shortly.
          </p>
          <Button asChild>
            <Link to="/me">Go to my account</Link>
          </Button>
        </Card>
      </div>
    )

  const live = st === 'connected' || st === 'reconnecting' || st === 'disconnected' || st === 'connecting'
  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    drag.current = { dx: e.clientX - r.left, dy: e.clientY - r.top }
    e.currentTarget.setPointerCapture(e.pointerId)
  }
  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!drag.current) return
    const parent = e.currentTarget.parentElement!.getBoundingClientRect()
    setPos({
      x: Math.max(
        4,
        Math.min(
          parent.width - e.currentTarget.offsetWidth - 4,
          parent.right - e.clientX - (e.currentTarget.offsetWidth - drag.current.dx),
        ),
      ),
      y: Math.max(
        4,
        Math.min(parent.height - e.currentTarget.offsetHeight - 4, e.clientY - parent.top - drag.current.dy),
      ),
    })
  }

  return (
    <div className={cn('flex h-dvh bg-slate-950 text-white', landscape ? 'flex-row' : 'flex-col')}>
      <div className="relative min-h-0 flex-1">
        {live ? (
          <VideoTile
            stream={session.remoteStream}
            className="h-full w-full bg-black object-contain"
            label={doctorName}
          />
        ) : (
          <div className="grid h-full place-items-center p-6 text-center">
            <div className="grid justify-items-center gap-3">
              <Loader2 className="size-8 animate-spin text-white/60" />
              <p className="text-lg font-semibold">You're in the waiting room</p>
              <p className="max-w-xs text-sm text-white/60">
                {doctorName} will let you in shortly. Please keep this page open.
              </p>
            </div>
          </div>
        )}
        {(st === 'reconnecting' || st === 'disconnected') && (
          <ReconnectingOverlay
            since={session.disconnectedSince}
            canRejoin
            onRejoin={() => session.rejoin()}
          />
        )}
        {st === 'connecting' && (
          <div className="absolute inset-0 z-10 grid place-items-center bg-black/60" role="status">
            <div className="grid justify-items-center gap-3">
              <Loader2 className="size-8 animate-spin" />
              <p className="text-lg">Connecting to {doctorName}…</p>
            </div>
          </div>
        )}
        {st === 'connected' && (
          <div className="absolute top-3 left-3">
            <QualityBadge quality={session.quality} rtt={session.rttMs} />
          </div>
        )}
        {!audioOnly && (
          <div
            className="absolute w-28 touch-none cursor-grab active:cursor-grabbing sm:w-44"
            style={{ right: pos.x, top: pos.y }}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={() => (drag.current = null)}
          >
            <VideoTile
              stream={media.stream}
              muted
              mirror
              className={cn(
                'rounded-lg ring-2 ring-white/30',
                landscape ? 'aspect-video' : 'aspect-[3/4] sm:aspect-video',
              )}
              label="You"
            />
          </div>
        )}
        {media.error && (
          <div className="absolute bottom-3 left-3 flex flex-wrap items-center gap-2 rounded bg-red-600/90 px-3 py-1.5 text-xs">
            Camera or microphone blocked. Allow access in your browser settings.
            <button className="underline" onClick={() => void media.retry()}>
              Try again
            </button>
            <button className="underline" onClick={() => media.useTestSource('Patient camera (test)')}>
              Use test video
            </button>
          </div>
        )}
        {chat && (
          <div className="absolute inset-y-0 right-0 flex w-full max-w-sm flex-col bg-background text-foreground shadow-xl">
            <div className="flex items-center justify-between border-b p-2 pl-3">
              <b className="text-sm">Chat with {doctorName}</b>
              <Button size="sm" variant="ghost" onClick={() => setChat(false)}>
                Close
              </Button>
            </div>
            <ChatPanel
              className="min-h-0 flex-1"
              messages={session.messages}
              me="patient"
              auth="patient"
              onSend={(m) => session.sendChat(m)}
              onFileShared={async (f) => {
                await api('/patient/attachments', {
                  method: 'POST',
                  auth: 'patient',
                  body: { ...f, patientId, kind: 'other' },
                })
              }}
            />
          </div>
        )}
      </div>
      <footer
        className={cn(
          'flex items-center justify-center gap-2 border-white/10',
          // Landscape phone: controls move to a column on the right so the video keeps the full height.
          landscape
            ? 'flex-col overflow-y-auto border-l p-2 pr-[max(0.5rem,env(safe-area-inset-right))]'
            : 'flex-wrap border-t p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]',
        )}
      >
        <CtrlButton
          on={media.micOn}
          onClick={media.toggleMic}
          label={media.micOn ? 'Mute' : 'Unmute'}
          icon={media.micOn ? <Mic /> : <MicOff />}
        />
        {!audioOnly && (
          <CtrlButton
            on={media.camOn}
            onClick={media.toggleCam}
            label={media.camOn ? 'Stop video' : 'Start video'}
            icon={media.camOn ? <Video /> : <VideoOff />}
          />
        )}
        {!audioOnly && <CtrlButton on onClick={media.flip} label="Switch camera" icon={<SwitchCamera />} />}
        <CtrlButton
          on={!audioOnly}
          onClick={() => setAudioOnly(!audioOnly)}
          label={audioOnly ? 'Turn video back on' : 'Audio only (weak network)'}
          icon={<Headphones />}
        />
        <CtrlButton on={!chat} onClick={() => setChat(!chat)} label="Chat" icon={<MessageSquare />} />
        <Button
          variant="danger"
          className={cn('rounded-full', landscape ? 'mt-2' : 'ml-2')}
          onClick={() => session.leave()}
        >
          <PhoneOff /> Leave
        </Button>
      </footer>
    </div>
  )
}

/** True on a phone held sideways (short and wide). Tracks rotation through matchMedia, which fires on orientationchange. */
function useLandscapePhone() {
  const query = '(orientation: landscape) and (max-height: 500px)'
  const [on, setOn] = useState(() => window.matchMedia(query).matches)
  useEffect(() => {
    const mq = window.matchMedia(query)
    const update = () => setOn(mq.matches)
    mq.addEventListener('change', update)
    window.addEventListener('orientationchange', update)
    return () => {
      mq.removeEventListener('change', update)
      window.removeEventListener('orientationchange', update)
    }
  }, [])
  return on
}
