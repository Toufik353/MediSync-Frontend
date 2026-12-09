import { useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { toast } from 'sonner'
import {
  ArrowLeft,
  Mic,
  MicOff,
  Video,
  VideoOff,
  MonitorUp,
  PhoneOff,
  MessageSquare,
  ClipboardList,
  UserCheck,
  Loader2,
} from 'lucide-react'
import { api, friendlyMessage } from '@/shared/api/client'
import { useConsultation } from '@/shared/api/queries'
import { useCan } from '@/shared/hooks/useCan'
import { cn } from '@/shared/lib/utils'
import { Button } from '@/shared/ui/primitives'
import { ConfirmDialog } from '@/shared/ui/overlays'
import { AllergyBadges, ErrorState, PageSkeleton } from '@/shared/ui/domain'
import { usePageTitle } from '@/features/auth/session'
import { useCallSession, useLocalMedia } from '@/features/video-call/hooks'
import { ChatPanel, QualityBadge, ReconnectingOverlay, VideoTile } from '@/features/video-call/components'
import { callApi, useCallInfo } from '@/features/video-call/api'
import { ConsultationWorkspace } from '@/features/consultation/ConsultationWorkspace'

/** FE-022/023: doctor's video room with the consultation notes alongside. */
export function DoctorCallPage() {
  usePageTitle('Video consultation')
  const { appointmentId = '' } = useParams()
  const nav = useNavigate()
  const can = useCan()
  const info = useCallInfo(appointmentId, 'staff')
  const consult = useConsultation(appointmentId)
  const media = useLocalMedia()
  const session = useCallSession(appointmentId, 'doctor')
  const [panel, setPanel] = useState<'notes' | 'chat' | null>('notes')
  const [sharing, setSharing] = useState(false)
  const [confirmEnd, setConfirmEnd] = useState(false)
  const screenTrack = useRef<MediaStreamTrack | null>(null)
  const seenMsgs = useRef(0)
  const [unread, setUnread] = useState(0)

  useEffect(() => {
    session?.setLocalStream(media.stream)
    if (session && media.stream && (session.state === 'connected' || session.state === 'connecting')) {
      if (!screenTrack.current) void session.replaceVideoTrack(media.stream.getVideoTracks()[0] ?? null)
      void session.replaceAudioTrack(media.stream.getAudioTracks()[0] ?? null)
    }
  }, [session, media.stream])

  const msgCount = session?.messages.length ?? 0
  useEffect(() => {
    if (panel === 'chat') seenMsgs.current = msgCount
    setUnread(msgCount - seenMsgs.current)
  }, [msgCount, panel])

  if (!can('visit.write')) return <ErrorState message="Only doctors can host video consultations." />
  if (info.isLoading || consult.isLoading || !session) return <PageSkeleton />
  if (info.error || !info.data)
    return <ErrorState message={friendlyMessage(info.error)} onRetry={() => info.refetch()} />

  const a = info.data.appointment
  const st = session.state
  const inCall = st === 'connected' || st === 'connecting' || st === 'reconnecting' || st === 'disconnected'

  const shareScreen = async () => {
    if (sharing) return stopShare()
    try {
      const s = await navigator.mediaDevices.getDisplayMedia({ video: true })
      const t = s.getVideoTracks()[0]
      screenTrack.current = t
      t.onended = () => stopShare()
      await session.replaceVideoTrack(t)
      setSharing(true)
    } catch {
      toast.info('Screen sharing was cancelled.')
    }
  }
  function stopShare() {
    screenTrack.current?.stop()
    screenTrack.current = null
    setSharing(false)
    void session?.replaceVideoTrack(media.stream?.getVideoTracks()[0] ?? null)
  }

  const endCall = () => {
    void callApi.stats(appointmentId, session.stats(), 'staff')
    stopShare()
    session.endForAll()
    toast.success('Call ended. Finish the consultation to send the prescription.')
    setPanel('notes')
  }

  return (
    <div className="flex h-dvh flex-col bg-slate-950 text-white">
      <header className="flex items-center gap-3 border-b border-white/10 px-3 py-2">
        <Button
          variant="ghost"
          size="icon-sm"
          className="text-white hover:bg-white/10"
          aria-label="Back"
          onClick={() => nav('/clinic')}
        >
          <ArrowLeft />
        </Button>
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-semibold">
            {a.patient.name}{' '}
            <span className="font-normal text-white/60">
              · {a.patient.ageYears ?? '–'}y {a.patient.gender?.[0]?.toUpperCase()}
            </span>
          </div>
          <AllergyBadges allergies={a.patient.allergies} />
        </div>
        {st === 'connected' && <QualityBadge quality={session.quality} rtt={session.rttMs} />}
        <span className="rounded-full bg-white/10 px-2.5 py-1 text-xs">{label(st, session.peerWaiting)}</span>
      </header>

      <div className="flex min-h-0 flex-1">
        <main className="relative flex min-w-0 flex-1 items-center justify-center p-3">
          {inCall ? (
            <VideoTile
              stream={session.remoteStream}
              className="h-full w-full rounded-xl bg-black object-contain"
              label={a.patient.name}
            />
          ) : st === 'ended' ? (
            <div className="grid max-w-sm gap-3 text-center">
              <p className="text-lg font-semibold">The call has ended.</p>
              <p className="text-sm text-white/60">
                Complete the notes and prescription on the right, then press Finish to send them to the
                patient.
              </p>
            </div>
          ) : (
            <div className="grid max-w-sm justify-items-center gap-4 text-center">
              {session.peerWaiting ? (
                <>
                  <span className="relative flex size-16 items-center justify-center rounded-full bg-emerald-500/20">
                    <UserCheck className="size-8 text-emerald-400" />
                    <span className="absolute inset-0 animate-ping rounded-full bg-emerald-500/20" />
                  </span>
                  <p className="text-lg font-semibold">
                    {a.patient.name.split(' ')[0]} is in the waiting room
                  </p>
                  <Button size="lg" onClick={() => session.admit()}>
                    Admit patient
                  </Button>
                </>
              ) : (
                <>
                  <Loader2 className="size-8 animate-spin text-white/50" />
                  <p className="text-lg font-semibold">Waiting for the patient to join</p>
                  <p className="text-sm text-white/60">
                    They will appear here once they open their call link. You will be able to admit them.
                  </p>
                </>
              )}
            </div>
          )}
          {(st === 'reconnecting' || st === 'disconnected') && (
            <ReconnectingOverlay since={session.disconnectedSince} canRejoin={false} />
          )}
          <VideoTile
            stream={media.stream}
            muted
            mirror={!sharing}
            className="absolute right-5 bottom-5 aspect-video w-40 rounded-lg ring-2 ring-white/20 md:w-56"
            label="You"
          />
          {media.error && (
            <div className="absolute top-5 left-5 flex items-center gap-2 rounded bg-red-600/90 px-3 py-1.5 text-xs">
              Camera or microphone unavailable. The patient will not see or hear you.
              <button className="underline" onClick={() => void media.retry()}>
                Try again
              </button>
              <button className="underline" onClick={() => media.useTestSource('Dr. camera (test)')}>
                Use test video
              </button>
            </div>
          )}
        </main>

        {panel && (
          <aside className="flex w-full max-w-[480px] min-w-[340px] flex-col border-l border-white/10 bg-background text-foreground">
            {panel === 'notes' ? (
              <div className="min-h-0 flex-1 overflow-y-auto p-3">
                {consult.data ? (
                  <ConsultationWorkspace
                    data={consult.data}
                    layout="panel"
                    onFinished={() => nav('/clinic')}
                  />
                ) : (
                  <ErrorState message={friendlyMessage(consult.error)} />
                )}
              </div>
            ) : (
              <ChatPanel
                className="min-h-0 flex-1"
                messages={session.messages}
                me="doctor"
                auth="staff"
                onSend={(m) => session.sendChat(m)}
                // FE-025: files the doctor shares (diet charts, instructions) are saved to the patient's record too.
                onFileShared={async (f) => {
                  await api(`/patients/${a.patient.id}/attachments`, {
                    method: 'POST',
                    body: { ...f, kind: 'other', visitId: a.visitId ?? undefined },
                  })
                }}
              />
            )}
          </aside>
        )}
      </div>

      <footer className="flex items-center justify-center gap-2 border-t border-white/10 p-3">
        <CtrlButton
          on={media.micOn}
          onClick={media.toggleMic}
          label={media.micOn ? 'Mute' : 'Unmute'}
          icon={media.micOn ? <Mic /> : <MicOff />}
        />
        <CtrlButton
          on={media.camOn}
          onClick={media.toggleCam}
          label={media.camOn ? 'Stop video' : 'Start video'}
          icon={media.camOn ? <Video /> : <VideoOff />}
        />
        <CtrlButton
          on={!sharing}
          onClick={shareScreen}
          label={sharing ? 'Stop sharing' : 'Share screen'}
          icon={<MonitorUp />}
          disabled={!inCall}
        />
        <CtrlButton
          on={panel !== 'notes'}
          onClick={() => setPanel(panel === 'notes' ? null : 'notes')}
          label="Notes"
          icon={<ClipboardList />}
        />
        <span className="relative">
          <CtrlButton
            on={panel !== 'chat'}
            onClick={() => setPanel(panel === 'chat' ? null : 'chat')}
            label="Chat"
            icon={<MessageSquare />}
          />
          {unread > 0 && (
            <span className="absolute -top-1 -right-1 rounded-full bg-red-500 px-1.5 text-[10px] font-bold">
              {unread}
            </span>
          )}
        </span>
        {st !== 'ended' && (
          <Button
            variant="danger"
            className="ml-3 rounded-full"
            onClick={() => (inCall ? setConfirmEnd(true) : nav('/clinic'))}
          >
            <PhoneOff /> {inCall ? 'End call' : 'Leave'}
          </Button>
        )}
      </footer>
      <ConfirmDialog
        open={confirmEnd}
        onOpenChange={setConfirmEnd}
        title="End the call for everyone?"
        description="The patient will be disconnected. Your notes stay open so you can finish the prescription."
        confirmLabel="End call"
        onConfirm={endCall}
      />
    </div>
  )
}

function label(st: string, waiting: boolean) {
  if (st === 'idle') return waiting ? 'Patient waiting' : 'Waiting room open'
  return (
    {
      connecting: 'Connecting…',
      connected: 'Live',
      reconnecting: 'Reconnecting…',
      disconnected: 'Connection lost',
      ended: 'Call ended',
      waiting: 'Waiting',
    }[st] ?? st
  )
}

export function CtrlButton({
  on,
  onClick,
  label,
  icon,
  disabled,
}: {
  on: boolean
  onClick: () => void
  label: string
  icon: React.ReactNode
  disabled?: boolean
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={label}
      className={cn(
        'flex size-12 items-center justify-center rounded-full transition disabled:opacity-40 [&_svg]:size-5',
        on ? 'bg-white/10 hover:bg-white/20' : 'bg-white text-slate-900 hover:bg-white/90',
      )}
    >
      {icon}
    </button>
  )
}
