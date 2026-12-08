import { Shell } from '../components/Shell'
import { formatCountdown } from '../lib/format'
import styles from './Screens.module.css'

type Props = {
  endsAt: number
  now: number
}

export function Countdown({ endsAt, now }: Props) {
  const remaining = Math.max(0, endsAt - now)

  return (
    <Shell>
      <div className={styles.centerStack}>
        <h1 className={styles.title}>Nosso Drop está prestes a começar!</h1>
        <p className={styles.timerHuge} aria-live="polite">
          {formatCountdown(remaining)}
        </p>
      </div>
    </Shell>
  )
}
