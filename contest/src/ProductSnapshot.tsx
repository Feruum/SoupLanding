import { MemoryBoardScene } from './MemoryBoardScene'
import type { productSnapshot } from './product-snapshot'
import { WallTrafficScene } from './WallTrafficScene'
import { ZeroStudio } from './ZeroStudio'
import './ProductSnapshot.css'

export function ProductSnapshot({
  snapshot,
}: {
  snapshot: NonNullable<ReturnType<typeof productSnapshot>>
}) {
  return (
    <section
      className={`hero-lab product-snapshot ${snapshot.kind === 'shield' ? 'product-snapshot--wall' : snapshot.kind === 'workspace' ? 'product-snapshot--zero' : 'product-snapshot--layers'}`}
      data-kind={snapshot.kind}
      lang="en"
      dir="ltr"
      aria-label={snapshot.title}
    >
      <header className="snapshot-heading">
        <span>
          <span aria-hidden="true"># </span>
          {snapshot.title}
        </span>
        <small>
          {snapshot.kind === 'workspace'
            ? 'CONCEPT'
            : snapshot.kind === 'layers'
              ? 'ILLUSTRATIVE'
              : 'EXAMPLE'}
        </small>
      </header>

      {snapshot.kind === 'layers' && <MemoryBoardScene snapshot={snapshot} />}

      {snapshot.kind === 'shield' && <WallTrafficScene />}

      {snapshot.kind === 'workspace' && <ZeroStudio snapshot={snapshot} />}
    </section>
  )
}
