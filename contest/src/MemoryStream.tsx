import { useRef, useState } from 'react'
import { PixelIcon } from '../../src/soup/PixelIcon'
import type { HeroScene } from './product-hero'
import { memoryResidency, toggleLayer } from './memory-stream'
import { MemoryArt } from './ProductDiagramArt'
import './ProductIllustrations.css'

export default function MemoryStream({ scene }: { scene: HeroScene }) {
  const root = useRef<HTMLElement>(null)
  const [selected, setSelected] = useState<string | null>(null)
  const { ram, vram } = memoryResidency(scene.steps, selected)
  function returnToRam() {
    if (!vram) return
    root.current
      ?.querySelector<HTMLButtonElement>(`[data-module-button="${vram.id}"]`)
      ?.focus({ preventScroll: true })
    setSelected(null)
  }
  return (
    <section
      ref={root}
      className="memory-stream"
      data-open-part={vram?.id ?? ''}
      data-step={vram?.index ?? -1}
      lang="en"
      aria-label="Illustrative layer streaming between RAM and VRAM"
      onKeyDown={(event) => {
        if (event.key === 'Escape' && selected) {
          event.preventDefault()
          returnToRam()
        }
      }}
    >
      <div className="hero-lab-header">
        <span className="lab-header-indicator" aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
        <span className="hero-lab-title">{scene.title}</span>
        <span className="lab-example-label">ILLUSTRATIVE MODEL</span>
      </div>
      <div className="memory-board">
        <div className="memory-scene-labels">
          <span data-memory="ram">
            <PixelIcon name="layers" size={16} /> RAM{' '}
            <b>
              {ram.length - (vram ? 1 : 0)}/{ram.length}
            </b>
          </span>
          <span className="memory-transfer-track" aria-hidden="true">
            <PixelIcon name="arrowRight" size={20} />
          </span>
          <span data-memory="vram">
            <PixelIcon name="chip" size={16} /> VRAM <b>{vram ? 1 : 0}/1</b>
          </span>
        </div>
        <MemoryArt layers={ram} selected={vram} />
        <div
          className="memory-layer-picker"
          role="group"
          aria-label="Transfer a model layer to or from VRAM"
          style={{ '--layer-count': ram.length } as React.CSSProperties}
        >
          {ram.map((layer) => (
            <button
              key={layer.id}
              type="button"
              data-module-button={layer.id}
              aria-pressed={layer.resident}
              aria-label={layer.label}
              onClick={() =>
                setSelected((current) =>
                  toggleLayer(scene.steps, current, layer.id),
                )
              }
            >
              <span className="memory-layer-chip" aria-hidden="true">
                {Array.from({ length: 12 }, (_, index) => (
                  <i
                    key={index}
                    style={{
                      opacity:
                        0.25 + ((index * 17 + layer.index * 13) % 8) / 10,
                    }}
                  />
                ))}
              </span>
              <span className="memory-layer-number">{layer.label}</span>
            </button>
          ))}
        </div>
      </div>
      <div className="memory-readout">
        <p role="status">
          <PixelIcon name={vram ? 'check' : 'layers'} size={17} />{' '}
          {vram
            ? `${vram.label} in VRAM`
            : 'Choose a layer to move it into VRAM'}
        </p>
        <button
          type="button"
          className="memory-reset"
          onClick={returnToRam}
          disabled={!vram}
        >
          Return to RAM <PixelIcon name="arrowRight" size={14} />
        </button>
      </div>
    </section>
  )
}
