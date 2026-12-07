import type { ReactNode } from 'react'
import { dropConfig } from '../mocks/drop'
import styles from './Shell.module.css'

type Props = {
  children: ReactNode
  footer?: ReactNode
  compact?: boolean
  wide?: boolean
  showTagline?: boolean
}

export function Shell({ children, footer, compact, wide, showTagline }: Props) {
  return (
    <div className={`${styles.shell} ${compact ? styles.compact : ''} ${wide ? styles.wide : ''}`}>
      <header className={styles.brand}>
        <p className={styles.logo}>{dropConfig.brandName}</p>
        {showTagline ? <p className={styles.tagline}>{dropConfig.tagline}</p> : null}
      </header>
      <main className={`${styles.main} ${compact || wide ? styles.mainTop : ''}`}>{children}</main>
      {footer ? <footer className={styles.footer}>{footer}</footer> : null}
    </div>
  )
}
