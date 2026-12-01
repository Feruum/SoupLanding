import { useEffect, useRef, useState } from 'react'
import { PixelIcon } from '../../src/soup/PixelIcon'
import { useLocale } from './locale'

export function CliCopy({
  value,
  label = 'Copy',
}: {
  value: string
  label?: string
}) {
  const { tr } = useLocale()
  const [status, setStatus] = useState<'idle' | 'copied' | 'failed'>('idle')
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])
  async function copy() {
    clearTimeout(timer.current)
    try {
      await navigator.clipboard.writeText(value)
      setStatus('copied')
    } catch {
      setStatus('failed')
    }
    timer.current = setTimeout(() => setStatus('idle'), 2400)
  }
  return (
    <button
      className="cli-copy"
      type="button"
      onClick={() => void copy()}
      aria-label={tr(label)}
    >
      <PixelIcon name={status === 'copied' ? 'check' : 'copy'} size={14} />
      <span aria-live="polite">
        {tr(
          status === 'copied'
            ? 'Copied'
            : status === 'failed'
              ? 'Copy failed'
              : label,
        )}
      </span>
    </button>
  )
}

export function CliCodeBlock({ file, code }: { file: string; code: string }) {
  return (
    <div className="cli-code-block">
      <div className="cli-code-header">
        <span>
          <PixelIcon
            name={file === 'terminal' ? 'terminal' : 'file'}
            size={14}
          />
          {file}
        </span>
        <CliCopy key={code} value={code} />
      </div>
      <pre dir="ltr">
        <code>
          {code.split('\n').map((line, index) => (
            <span key={index} className="cli-code-line">
              {file === 'terminal' && (
                <span className="cli-prompt" aria-hidden="true">
                  ${' '}
                </span>
              )}
              {line}
            </span>
          ))}
        </code>
      </pre>
    </div>
  )
}
