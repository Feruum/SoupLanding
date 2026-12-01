import { useState } from 'react'
import { PixelIcon } from '../../src/soup/PixelIcon'
import { useLocale } from './locale'

export function CopyCommand({
  command,
  compact = false,
}: {
  command: string
  compact?: boolean
}) {
  const { language, copy: labels } = useLocale()
  const [status, setStatus] = useState<'idle' | 'copied' | 'failed'>('idle')
  async function copy() {
    try {
      await navigator.clipboard.writeText(command)
      setStatus('copied')
    } catch {
      setStatus('failed')
    }
  }
  const label = status === 'copied' ? labels.copied : labels.copy
  const button = (
    <button
      type="button"
      onClick={copy}
      lang={language}
      aria-label={label}
      title={label}
    >
      <PixelIcon name={status === 'copied' ? 'check' : 'copy'} />
      {!compact && <> {label}</>}
    </button>
  )
  const feedback = (
    <p
      className={compact && status !== 'failed' ? 'sr-only' : 'copy-feedback'}
      role="status"
      lang={language}
    >
      {status === 'copied'
        ? labels.copied
        : status === 'failed'
          ? labels.copyFailed
          : ''}
    </p>
  )
  if (compact)
    return (
      <div className="hero-command" data-hero-quiet>
        <div className="hero-install" dir="ltr">
          <span className="hero-install-prompt" aria-hidden="true">
            $
          </span>
          <code>{command}</code>
          {button}
        </div>
        {feedback}
      </div>
    )
  return (
    <div className="command">
      <div className="command-bar">
        <span className="terminal-dots" aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
        <span lang="en">Install command</span>
        {button}
      </div>
      <pre dir="ltr">
        <code>{command}</code>
      </pre>
      {feedback}
    </div>
  )
}
