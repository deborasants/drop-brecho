import styles from './DemoBar.module.css'

type Props = {
  visible: boolean
  onLiberate: () => void
  onJumpDrop: () => void
  onReset: () => void
}

export function DemoBar({ visible, onLiberate, onJumpDrop, onReset }: Props) {
  if (!visible) return null

  return (
    <div className={styles.bar}>
      <span className={styles.label}>demo</span>
      <button type="button" onClick={onLiberate}>
        Liberar countdown
      </button>
      <button type="button" onClick={onJumpDrop}>
        Ir ao Drop
      </button>
      <button type="button" onClick={onReset}>
        Reset
      </button>
    </div>
  )
}
