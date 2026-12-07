import { Shell } from '../components/Shell'
import styles from './Screens.module.css'

export function Ended() {
  return (
    <Shell>
      <div className={styles.centerStack}>
        <h1 className={styles.title}>Drop encerrado!</h1>
        <p className={styles.subtitle}>Obrigada por participar!</p>
        <p className={styles.body}>
          Agora é só ficar de olho no WhatsApp! Se você conquistou alguma peça, entraremos em contato
          para finalizar sua compra.
        </p>
        <p className={styles.subtitle}>Até o próximo Drop!</p>
      </div>
    </Shell>
  )
}
