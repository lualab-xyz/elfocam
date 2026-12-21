import { useState } from 'react'
import {
  CircleChevronsDown,
  Dices,
  Eraser,
  Mars,
  MousePointer2,
  Music2,
  Package,
  PaintBucket,
  Scan,
  SlidersHorizontal,
  Sparkles,
  Type,
  Venus,
  VolumeOff,
} from 'lucide-react'
import { getCopy } from '../i18n'
import { assetUrl } from '../lib/assets'
import { ELF_POSES } from '../types'
import type { Language, SandboxTool } from '../types'
import { elfActionForPose, sameTool, toolKey } from '../lib/actions'
import { CLOSEUP_LAUGH_INDEX } from '../lib/sceneAssets'

type PaletteTab = 'objects' | 'elfBoy' | 'elfGirl' | 'edit'

const TAB_IDS: PaletteTab[] = ['objects', 'elfBoy', 'elfGirl', 'edit']

interface ActionPaletteProps {
  language: Language
  selected: SandboxTool | null
  previewSprite: string | null
  onSelect: (tool: SandboxTool) => void
  disabled?: boolean
  musicPlaying?: boolean
  musicPopupOpen?: boolean
  onToggleMusic?: () => void
  frameEnabled?: boolean
  gravityEnabled?: boolean
  filterActive?: boolean
  filterPopupOpen?: boolean
  onToggleFrame?: () => void
  onToggleGravity?: () => void
  onToggleFilter?: () => void
}

export function ActionPalette({
  language,
  selected,
  previewSprite,
  onSelect,
  disabled = false,
  musicPlaying = false,
  musicPopupOpen = false,
  onToggleMusic,
  frameEnabled = true,
  gravityEnabled = false,
  filterActive = false,
  filterPopupOpen = false,
  onToggleFrame,
  onToggleGravity,
  onToggleFilter,
}: ActionPaletteProps) {
  const copy = getCopy(language)
  const [activeTab, setActiveTab] = useState<PaletteTab>('objects')

  const elfPoseName = (gender: 'boy' | 'girl', pose: number) => {
    if (pose === 10) return gender === 'boy' ? copy.elfBoyLaugh : copy.elfGirlLaugh
    const names = gender === 'boy'
      ? [
          copy.elfBoyPose1, copy.elfBoyPose2, copy.elfBoyPose3,
          copy.elfBoyPose4, copy.elfBoyPose5, copy.elfBoyPose6,
          copy.elfBoyPose7, copy.elfBoyPose8, copy.elfBoyPose9,
        ]
      : [
          copy.elfGirlPose1, copy.elfGirlPose2, copy.elfGirlPose3,
          copy.elfGirlPose4, copy.elfGirlPose5, copy.elfGirlPose6,
          copy.elfGirlPose7, copy.elfGirlPose8, copy.elfGirlPose9,
        ]
    return names[pose - 1] ?? (gender === 'boy' ? copy.elfBoy : copy.elfGirl)
  }

  const tabs: Array<{ id: PaletteTab; label: string; icon: React.ReactNode }> = [
    { id: 'objects', label: copy.paletteObjects, icon: <Package size={14} /> },
    { id: 'elfBoy', label: copy.elfBoy, icon: <Mars size={14} /> },
    { id: 'elfGirl', label: copy.elfGirl, icon: <Venus size={14} /> },
    { id: 'edit', label: copy.paletteEditing, icon: <SlidersHorizontal size={14} /> },
  ]

  const handleTabKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>, index: number) => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return
    event.preventDefault()
    const nextIndex = event.key === 'Home'
      ? 0
      : event.key === 'End'
        ? TAB_IDS.length - 1
        : (index + (event.key === 'ArrowRight' ? 1 : -1) + TAB_IDS.length) % TAB_IDS.length
    const next = TAB_IDS[nextIndex]
    setActiveTab(next)
    window.requestAnimationFrame(() => document.getElementById(`palette-tab-${next}`)?.focus())
  }

  const renderButton = (tool: SandboxTool, key: string, label: string, content: React.ReactNode, className = '') => {
    const active = sameTool(selected, tool)
    return (
      <button
        key={key}
        type="button"
        className={`palette-button ${active ? 'is-selected' : ''} ${className}`}
        aria-pressed={active}
        aria-label={label}
        title={label}
        disabled={disabled}
        data-tool={toolKey(tool)}
        onClick={() => onSelect(tool)}
      >
        {content}
      </button>
    )
  }

  const renderToggle = (
    key: string,
    label: string,
    content: React.ReactNode,
    active: boolean,
    onClick: (() => void) | undefined,
    className: string,
    expanded?: boolean,
    haspopup?: 'dialog',
  ) => (
    <button
      key={key}
      type="button"
      className={`palette-button ${active ? 'is-selected' : ''} ${className}`}
      aria-pressed={active}
      aria-expanded={expanded}
      aria-haspopup={haspopup}
      aria-label={label}
      title={label}
      disabled={!onClick}
      onClick={onClick}
    >
      {content}
    </button>
  )

  const selectedLabel = (() => {
    if (!selected) return copy.paletteEmpty
    if (selected.kind === 'prop') return copy.propLabel(selected.sprite)
    if (selected.kind === 'elf') {
      if (selected.pose) return elfPoseName(selected.gender, selected.pose)
      return selected.gender === 'boy' ? copy.elfBoy : copy.elfGirl
    }
    if (selected.kind === 'dice') return copy.actionDice
    if (selected.kind === 'text') return copy.actionText
    if (selected.kind === 'select') return copy.actionSelect
    return copy.actionEraser
  })()

  const selectedHint = !selected
    ? copy.paletteEmptyHint
    : selected.kind === 'dice'
      ? copy.actionDicePreview
      : selected.kind === 'select'
        ? copy.actionSelectHint
        : copy.palettePlaceHint

  const selectionPreview = (() => {
    if (previewSprite) return <img src={previewSprite} alt="" />
    if (selected?.kind === 'text') return <Type size={22} />
    if (selected?.kind === 'eraser') return <Eraser size={22} />
    if (selected?.kind === 'select') return <MousePointer2 size={22} />
    return <Sparkles size={20} />
  })()

  const musicLabel = copy.sandboxMusic

  const renderElfGrid = (gender: 'boy' | 'girl') => (
    <div className="palette-grid palette-grid--elves">
      {ELF_POSES.map((pose) => {
        const tool: SandboxTool = { kind: 'elf', gender, action: elfActionForPose(pose), pose }
        const isLaugh = pose === 10
        const label = elfPoseName(gender, pose)
        const sprite = isLaugh
          ? `sprites/closeups/${gender}-${String(CLOSEUP_LAUGH_INDEX + 1).padStart(2, '0')}.png`
          : `sprites/elves/${gender}-${String(pose).padStart(2, '0')}.png`
        return renderButton(
          tool,
          `elf-${gender}-${pose}`,
          label,
          <img src={assetUrl(sprite)} alt="" />,
          'palette-button--elf',
        )
      })}
    </div>
  )

  return (
    <div className="action-palette" aria-label={copy.paletteTitle}>
      <div className="palette-hud">
        <div
          className={`palette-selection ${selected?.kind === 'dice' ? 'is-dice' : ''} ${selected ? '' : 'is-empty'}`}
          data-testid={selected?.kind === 'dice' ? 'dice-preview' : 'palette-selection'}
          aria-live="polite"
        >
          <span className="palette-selection__preview" aria-hidden="true">{selectionPreview}</span>
          <div className="palette-selection__copy">
            <small>{copy.paletteSelected}</small>
            <strong>{selectedLabel}</strong>
            <span className="palette-selection__hint">{selectedHint}</span>
          </div>
        </div>
        <div className="palette-hud__actions">
          {renderButton(
            { kind: 'dice' },
            'dice',
            copy.actionDice,
            <Dices size={20} />,
            'palette-button--dice',
          )}
          {onToggleGravity && renderToggle(
            'gravity',
            gravityEnabled ? copy.sandboxGravityDisable : copy.sandboxGravityEnable,
            <CircleChevronsDown size={20} />,
            gravityEnabled,
            onToggleGravity,
            'palette-button--gravity',
          )}
          {onToggleMusic && (
            <button
              type="button"
              className={`palette-button palette-button--music ${musicPlaying ? 'is-selected' : ''} ${musicPopupOpen ? 'is-open' : ''}`}
              aria-pressed={musicPlaying}
              aria-expanded={musicPopupOpen}
              aria-haspopup="dialog"
              aria-label={musicLabel}
              title={musicLabel}
              onClick={onToggleMusic}
            >
              {musicPlaying ? <Music2 size={20} /> : <VolumeOff size={20} />}
            </button>
          )}
        </div>
      </div>

      <div className="palette-deck">
        <div className="palette-tabs" role="tablist" aria-label={copy.paletteTitle}>
          {tabs.map((tab, index) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              id={`palette-tab-${tab.id}`}
              aria-selected={activeTab === tab.id}
              aria-controls="palette-panel"
              aria-label={tab.label}
              tabIndex={activeTab === tab.id ? 0 : -1}
              className={`palette-tab ${activeTab === tab.id ? 'is-active' : ''}`}
              onClick={() => setActiveTab(tab.id)}
              onKeyDown={(event) => handleTabKeyDown(event, index)}
            >
              {tab.icon}
              <span>{tab.label}</span>
            </button>
          ))}
        </div>

        <div
          className="palette-panel"
          role="tabpanel"
          id="palette-panel"
          aria-labelledby={`palette-tab-${activeTab}`}
        >
          {activeTab === 'objects' && (
            <div className="palette-grid palette-grid--props">
              {Array.from({ length: 10 }, (_, index) => {
                const sprite = index + 1
                const tool: SandboxTool = { kind: 'prop', sprite }
                return renderButton(
                  tool,
                  `prop-${sprite}`,
                  copy.propLabel(sprite),
                  <img src={assetUrl(`sprites/props/prop-${String(sprite).padStart(2, '0')}.png`)} alt="" />,
                  'palette-button--prop',
                )
              })}
            </div>
          )}

          {activeTab === 'elfBoy' && renderElfGrid('boy')}
          {activeTab === 'elfGirl' && renderElfGrid('girl')}

          {activeTab === 'edit' && (
            <div className="palette-grid palette-grid--edit">
              {renderButton(
                { kind: 'select' },
                'select',
                copy.actionSelect,
                <MousePointer2 size={20} />,
                'palette-button--utility palette-button--select',
              )}
              {renderButton(
                { kind: 'text' },
                'text',
                copy.actionText,
                <Type size={20} />,
                'palette-button--utility palette-button--text',
              )}
              {renderToggle(
                'frame',
                copy.sandboxFrameToggle,
                <Scan size={20} />,
                frameEnabled,
                onToggleFrame,
                'palette-button--utility palette-button--frame',
              )}
              {renderToggle(
                'filter',
                copy.sandboxFilterLegend,
                <PaintBucket size={20} />,
                filterActive,
                onToggleFilter,
                'palette-button--utility palette-button--filter',
                filterPopupOpen,
                'dialog',
              )}
              {renderButton(
                { kind: 'eraser' },
                'eraser',
                copy.actionEraser,
                <Eraser size={20} />,
                'palette-button--utility palette-button--eraser',
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
