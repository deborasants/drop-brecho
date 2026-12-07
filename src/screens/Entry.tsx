import { useState, type FormEvent } from 'react'
import { Shell } from '../components/Shell'
import { formatWhatsapp, onlyDigits } from '../lib/format'
import type { Participant } from '../lib/types'
import styles from './Screens.module.css'

type Props = {
  initial?: Participant | null
  onSubmit: (participant: Participant) => void
}

export function Entry({ initial, onSubmit }: Props) {
  const [name, setName] = useState(initial?.name ?? '')
  const [whatsapp, setWhatsapp] = useState(initial?.whatsapp ?? '')
  const [error, setError] = useState('')

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    const trimmed = name.trim()
    const digits = onlyDigits(whatsapp)

    if (trimmed.length < 2) {
      setError('Informe seu nome.')
      return
    }
    if (digits.length < 10 || digits.length > 11) {
      setError('Informe um WhatsApp válido com DDD.')
      return
    }

    setError('')
    onSubmit({ name: trimmed, whatsapp: digits })
  }

  return (
    <Shell>
      <div className={styles.centerStack}>
        <h1 className={styles.title}>Seja bem-vinda ao nosso Drop!</h1>
        <p className={styles.subtitle}>Está quase na hora!</p>
      </div>

      <form className={styles.form} onSubmit={handleSubmit}>
        <label className={styles.field}>
          <span>Seu nome</span>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Digite seu nome"
            autoComplete="name"
          />
        </label>

        <label className={styles.field}>
          <span>Seu WhatsApp com DDD</span>
          <input
            value={formatWhatsapp(whatsapp)}
            onChange={(e) => setWhatsapp(onlyDigits(e.target.value))}
            placeholder="(00) 00000-0000"
            inputMode="tel"
            autoComplete="tel"
          />
        </label>

        {error ? <p className={styles.error}>{error}</p> : null}

        <button type="submit" className={styles.button}>
          Entrar no Drop
        </button>
        <p className={styles.hint}>
          Seus dados serão utilizados para identificar suas compras e entrar em contato pelo WhatsApp.
        </p>
      </form>
    </Shell>
  )
}
