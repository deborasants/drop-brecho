import { DemoBar } from './components/DemoBar'
import { useDropSession } from './hooks/useDropSession'
import { Countdown } from './screens/Countdown'
import { DropCarousel } from './screens/DropCarousel'
import { Ended } from './screens/Ended'
import { Entry } from './screens/Entry'
import { Landing } from './screens/Landing'

export default function App() {
  const {
    session,
    now,
    demo,
    liberate,
    jumpToDrop,
    goToEntry,
    submitEntry,
    setViewing,
    claim,
    withdraw,
    reset,
  } = useDropSession()

  return (
    <div className="app-root">
      <DemoBar visible={demo} onLiberate={liberate} onJumpDrop={jumpToDrop} onReset={reset} />

      {session.phase === 'landing' ? (
        <Landing onStart={demo ? goToEntry : undefined} />
      ) : null}

      {session.phase === 'entry' ? (
        <Entry initial={session.participant} onSubmit={submitEntry} />
      ) : null}

      {session.phase === 'countdown' && session.countdownEndsAt ? (
        <Countdown endsAt={session.countdownEndsAt} now={now} />
      ) : null}

      {session.phase === 'drop' && session.participant ? (
        <DropCarousel
          session={session}
          participant={session.participant}
          now={now}
          onView={setViewing}
          onClaim={claim}
          onWithdraw={withdraw}
        />
      ) : null}

      {session.phase === 'ended' ? <Ended /> : null}
    </div>
  )
}
