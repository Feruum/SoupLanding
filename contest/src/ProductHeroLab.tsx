import { useState } from 'react'
import type { Project } from './model'
import { heroScene } from './product-hero'
import type { CliExample } from './product-hero'

function CliCommandDemo({
  prefix,
  examples,
}: {
  prefix: string
  examples: CliExample[]
}) {
  const [active, setActive] = useState(examples.length - 1)
  const example = examples[active] ?? examples[0]
  return (
    <div className="hero-lab cli-chat-terminal" dir="ltr" lang="en">
      <div aria-live="polite" aria-atomic="true">
        <p>
          <span aria-hidden="true">$ </span>
          <code>
            {prefix} {example.name} {example.args}
          </code>
        </p>
        <p className="cli-chat-comment"># {example.caption}</p>
        {example.rows.map(([label, value], index) => (
          <p key={index}>
            <span className="cli-chat-speaker">{label}</span>{' '}
            <samp lang={example.lang}>{value}</samp>
          </p>
        ))}
      </div>
      <div
        className="cli-command-picker"
        role="group"
        aria-label="Choose a command"
      >
        {examples.map((item, index) => (
          <button
            type="button"
            key={index}
            aria-pressed={active === index}
            onClick={() => setActive(index)}
          >
            {item.name}
          </button>
        ))}
      </div>
    </div>
  )
}

export function ProductHeroLab({ project }: { project: Project }) {
  const scene = heroScene(project)
  const lab = project.showcase?.lab
  return scene.kind === 'terminal' &&
    lab?.commandPrefix &&
    lab.commands?.length ? (
    <CliCommandDemo prefix={lab.commandPrefix} examples={lab.commands} />
  ) : null
}
