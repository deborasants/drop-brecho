import { useEffect, useMemo, useState } from 'react'
import { formatClock, formatCountdown, formatMoney } from '../lib/format'
import { leaderOf } from '../lib/session'
import type { DropSession, Participant } from '../lib/types'
import { dropConfig } from '../mocks/drop'
import styles from './DropCarousel.module.css'

type Props = {
  session: DropSession
  participant: Participant
  now: number
  onView: (index: number) => void
  onClaim: (index: number) => void
  onWithdraw: (index: number) => void
}

export function DropCarousel({
  session,
  participant,
  now,
  onView,
  onClaim,
  onWithdraw,
}: Props) {
  const [imageIndex, setImageIndex] = useState(0)
  const [confirmWithdraw, setConfirmWithdraw] = useState(false)

  const index = session.viewingPieceIndex
  const piece = dropConfig.pieces[index]
  const runtime = session.runtimes[index]
  const isActive = index === session.activePieceIndex
  const closed = index < session.activePieceIndex

  const readingLeft = runtime ? runtime.readingEndsAt - now : 0
  const claimLeft = runtime ? runtime.claimEndsAt - now : 0
  const inReading = isActive && readingLeft > 0
  const inClaim = isActive && readingLeft <= 0 && claimLeft > 0

  const myEntry = runtime?.queue.find((entry) => entry.whatsapp === participant.whatsapp)
  const leader = runtime ? leaderOf(runtime.queue) : null
  const myOpenPosition =
    myEntry && !myEntry.withdrawn
      ? runtime!.queue.filter((e) => !e.withdrawn && e.claimedAt <= myEntry.claimedAt).length
      : null

  const sortedQueue = useMemo(
    () => [...(runtime?.queue ?? [])].sort((a, b) => a.claimedAt - b.claimedAt),
    [runtime],
  )

  useEffect(() => {
    setImageIndex(0)
    setConfirmWithdraw(false)
  }, [index])

  if (!piece || !runtime) return null

  const images = piece.images
  const currentImage = images[Math.min(imageIndex, images.length - 1)]

  const goPrev = () => {
    if (index <= 0) return
    onView(index - 1)
  }

  const goNext = () => {
    if (index >= session.activePieceIndex) return
    onView(index + 1)
  }

  return (
    <section className={styles.page}>
      <header className={styles.header}>
        <div className={styles.brandBlock}>
          <h1 className={styles.brand}>{dropConfig.brandName}</h1>
          <p className={styles.tagline}>{dropConfig.tagline}</p>
        </div>

        <div className={styles.pieceNav}>
          <button type="button" className={styles.navArrow} disabled={index <= 0} onClick={goPrev}>
            ‹
          </button>
          <span className={styles.pieceCount}>
            Peça {index + 1} de {dropConfig.pieces.length}
          </span>
          <button
            type="button"
            className={styles.navArrow}
            disabled={index >= session.activePieceIndex}
            onClick={goNext}
          >
            ›
          </button>
        </div>

        <span className={styles.adminLink}>Admin</span>
      </header>

      <div className={styles.grid}>
        <div className={styles.mediaCol}>
          <div className={styles.media}>
            <img key={currentImage.id} src={currentImage.src} alt={currentImage.alt} />
            {images.length > 1 ? (
              <>
                <button
                  type="button"
                  className={`${styles.mediaArrow} ${styles.mediaPrev}`}
                  aria-label="Foto anterior"
                  onClick={() => setImageIndex((i) => (i - 1 + images.length) % images.length)}
                >
                  ‹
                </button>
                <button
                  type="button"
                  className={`${styles.mediaArrow} ${styles.mediaNext}`}
                  aria-label="Próxima foto"
                  onClick={() => setImageIndex((i) => (i + 1) % images.length)}
                >
                  ›
                </button>
              </>
            ) : null}
          </div>
          {images.length > 1 ? (
            <div className={styles.thumbs}>
              {images.map((image, i) => (
                <button
                  key={image.id}
                  type="button"
                  className={i === imageIndex ? styles.thumbActive : styles.thumb}
                  onClick={() => setImageIndex(i)}
                >
                  <img src={image.src} alt="" />
                </button>
              ))}
            </div>
          ) : null}
        </div>

        <div className={styles.detailCard}>
          {isActive ? <span className={styles.live}>Ao vivo</span> : null}
          {!isActive && closed ? <span className={styles.closed}>Encerrada</span> : null}

          <h2 className={styles.name}>{piece.name}</h2>
          <p className={styles.price}>{formatMoney(piece.price)}</p>
          <p className={styles.size}>Tamanho {piece.size}</p>

          <ul className={styles.measures}>
            {piece.measurements.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
          {piece.notes ? <p className={styles.notes}>{piece.notes}</p> : null}

          <div className={styles.action}>
            {inReading ? (
              <>
                <p className={styles.timerLabel}>
                  O botão libera em <strong>{formatCountdown(readingLeft)}</strong>
                </p>
                <button type="button" className={styles.quero} disabled>
                  Quero
                </button>
                <p className={styles.help}>
                  Conferência liberada. Em seguida a disputa abre para todas ao mesmo tempo.
                </p>
              </>
            ) : null}

            {inClaim ? (
              myEntry && !myEntry.withdrawn ? (
                <div className={styles.statusBox}>
                  {myOpenPosition === 1
                    ? 'Você é a 1ª da fila!'
                    : `Você é a ${myOpenPosition}ª da fila`}
                </div>
              ) : (
                <>
                  <p className={styles.timerLabel}>
                    Janela aberta · <strong>{formatCountdown(claimLeft)}</strong>
                  </p>
                  <button type="button" className={styles.quero} onClick={() => onClaim(index)}>
                    Quero
                  </button>
                </>
              )
            ) : null}

            {closed ? <p className={styles.help}>A janela desta peça já foi encerrada.</p> : null}

            {myEntry && !myEntry.withdrawn ? (
              confirmWithdraw ? (
                <div className={styles.confirm}>
                  <p>
                    Tem certeza de que deseja desistir desta peça? Sua posição será liberada para a
                    próxima pessoa da fila.
                  </p>
                  <button
                    type="button"
                    className={styles.dangerBtn}
                    onClick={() => {
                      onWithdraw(index)
                      setConfirmWithdraw(false)
                    }}
                  >
                    Confirmar desistência
                  </button>
                  <button
                    type="button"
                    className={styles.ghostBtn}
                    onClick={() => setConfirmWithdraw(false)}
                  >
                    Cancelar
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  className={styles.ghostBtn}
                  onClick={() => setConfirmWithdraw(true)}
                >
                  Desistir desta peça
                </button>
              )
            ) : null}
          </div>
        </div>

        <aside className={styles.queueCard}>
          <h3>Fila do &quot;Quero&quot;</h3>
          {sortedQueue.length === 0 ? (
            <p className={styles.help}>Ninguém na fila ainda.</p>
          ) : (
            <ol>
              {sortedQueue.map((entry, position) => {
                const isLeader = leader?.id === entry.id
                const mine = entry.whatsapp === participant.whatsapp
                return (
                  <li
                    key={entry.id}
                    className={[
                      entry.withdrawn ? styles.withdrawn : '',
                      isLeader ? styles.leader : '',
                      mine ? styles.mine : '',
                    ]
                      .filter(Boolean)
                      .join(' ')}
                  >
                    <div className={styles.queueMain}>
                      <span className={styles.queuePos}>{position + 1}º</span>
                      <span>
                        {entry.name}
                        {entry.withdrawn ? ' (desistiu)' : ''}
                        {mine && !entry.withdrawn ? ' (você)' : ''}
                      </span>
                    </div>
                    <div className={styles.queueMeta}>
                      {isLeader ? <span aria-hidden>🏆</span> : null}
                      <time>{formatClock(entry.claimedAt)}</time>
                    </div>
                  </li>
                )
              })}
            </ol>
          )}
        </aside>
      </div>
    </section>
  )
}
