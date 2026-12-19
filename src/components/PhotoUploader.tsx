import { useId, useState } from 'react'
import { ImagePlus, LoaderCircle, X } from 'lucide-react'
import { getCopy } from '../i18n'
import { createPhotoAsset } from '../lib/photos'
import type { Language, PhotoAsset, PhotoKey } from '../types'

interface PhotoUploaderProps {
  slot: PhotoKey
  photo: PhotoAsset | null
  onSelect: (photo: PhotoAsset) => void
  onRemove: () => void
  language: Language
}

export function PhotoUploader({ slot, photo, onSelect, onRemove, language }: PhotoUploaderProps) {
  const inputId = useId()
  const [dragging, setDragging] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const copy = getCopy(language)
  const content = {
    before: {
      label: copy.slotBeforeLabel,
      title: copy.slotBeforeTitle,
    },
    after: {
      label: copy.slotAfterLabel,
      title: copy.slotAfterTitle,
    },
  }[slot]

  const processFile = async (file?: File) => {
    if (!file) return
    setError('')
    setLoading(true)
    try {
      onSelect(await createPhotoAsset(file, file.name, true, language))
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : copy.photoLoadFallback)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className={`photo-slot photo-slot--${slot}`}>
      <div
        className={`drop-zone ${dragging ? 'is-dragging' : ''} ${photo ? 'has-photo' : ''}`}
        onDragOver={(event) => {
          event.preventDefault()
          setDragging(true)
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(event) => {
          event.preventDefault()
          setDragging(false)
          void processFile(event.dataTransfer.files[0])
        }}
      >
        {photo ? (
          <>
            <img className="drop-zone__preview" src={photo.url} alt={`${copy.previewAltPrefix}${content.title}`} />
            <div className="drop-zone__shade" />
            <div className="drop-zone__file">
              <span>{photo.name}</span>
              <small>{photo.width} × {photo.height}</small>
            </div>
            <button
              className="icon-button drop-zone__remove"
              type="button"
              onClick={onRemove}
              aria-label={copy.removePhoto(content.title)}
            >
              <X size={17} />
            </button>
            <label className="drop-zone__change" htmlFor={inputId}>{copy.changePhoto}</label>
          </>
        ) : (
          <label className="drop-zone__empty" htmlFor={inputId}>
            <span className="drop-zone__icon">
              {loading ? (
                <LoaderCircle className="spin" size={26} />
              ) : (
                <ImagePlus size={27} />
              )}
            </span>
            <strong>{dragging ? copy.dragHere : content.label}</strong>
            <span className="drop-zone__empty-hint">{copy.fileHint}</span>
            <span className="drop-zone__action">{copy.selectImage}</span>
          </label>
        )}
        <input
          className="sr-only"
          id={inputId}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          disabled={loading}
          onChange={(event) => {
            void processFile(event.target.files?.[0])
            event.target.value = ''
          }}
        />
      </div>
      <p className="field-error" aria-live="polite">{error}</p>
    </div>
  )
}
