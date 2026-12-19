import { useEffect, useRef } from 'react'
import type { ReactNode } from 'react'
import { X } from 'lucide-react'
import { getCopy } from '../i18n'
import type { Language } from '../types'

interface InfoDialogProps {
  open: boolean
  title: string
  children: ReactNode
  onClose: () => void
  language: Language
}

export function InfoDialog({ open, title, children, onClose, language }: InfoDialogProps) {
  const ref = useRef<HTMLDialogElement>(null)
  const copy = getCopy(language)

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (open && !dialog.open) dialog.showModal()
    if (!open && dialog.open) dialog.close()
  }, [open])

  return (
    <dialog
      className="info-dialog"
      ref={ref}
      onCancel={onClose}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div className="info-dialog__content">
        <button className="icon-button info-dialog__close" type="button" onClick={onClose} aria-label={copy.infoClose}>
          <X size={20} />
        </button>
        <span className="eyebrow">{copy.infoEyebrow}</span>
        <h2>{title}</h2>
        <div className="info-dialog__body">{children}</div>
      </div>
    </dialog>
  )
}
