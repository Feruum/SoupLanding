import { useEffect } from 'react'
import type { RefObject } from 'react'
import { initScrollMotion } from './scroll-motion'
import type { ScrollGroup } from './scroll-motion'
import './scroll-motion.css'

export function useScrollMotion(
  root: RefObject<HTMLDivElement | null>,
  groups: readonly ScrollGroup[],
  allowHash = false,
  readingInset = 0,
) {
  useEffect(() => {
    // A hash-route change can mount the next page at the previous page's scroll
    // position. Wait for the router's scroll reset before measuring entrances.
    let dispose: (() => void) | undefined
    const frame = requestAnimationFrame(() => {
      if (root.current)
        dispose = initScrollMotion(
          root.current,
          groups,
          allowHash,
          readingInset,
        )
    })
    return () => {
      cancelAnimationFrame(frame)
      dispose?.()
    }
  }, [root, groups, allowHash, readingInset])
}
