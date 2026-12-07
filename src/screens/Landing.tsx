import { Shell } from '../components/Shell'
import { dropConfig } from '../mocks/drop'
import styles from './Screens.module.css'

type Props = {
  onStart?: () => void
}

export function Landing({ onStart }: Props) {
  return (
    <Shell
      footer={
        <>
          <a className={styles.button} href={dropConfig.whatsappGroupUrl} target="_blank" rel="noreferrer">
            Entrar no grupo do WhatsApp
          </a>
          <p className={styles.hint}>
            Para acompanhar as novidades e atualizações, participe do nosso grupo no WhatsApp.
          </p>
          {onStart ? (
            <button type="button" className={styles.linkish} onClick={onStart}>
              Continuar para a entrada (demo)
            </button>
          ) : null}
        </>
      }
    >
      <div className={styles.centerStack}>
        <p className={styles.eyebrow}>O próximo Drop será</p>
        <h1 className={styles.heroDate}>{dropConfig.nextDropLabel}</h1>
      </div>
    </Shell>
  )
}
