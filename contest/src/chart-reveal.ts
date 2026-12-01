/** Enhance the static series once it enters the viewport. The plot's grid,
 * geometry, data and controls remain in place throughout the entrance. */
export function initChartReveal(plot: HTMLDivElement): () => void {
  const doc = plot.ownerDocument
  const view = doc.defaultView
  if (!view || typeof view.IntersectionObserver !== 'function') return () => {}
  const media = view.matchMedia('(prefers-reduced-motion: reduce)')
  if (media.matches) return () => {}

  const threshold = 0.15
  let disposed = false
  const finish = () => {
    if (disposed) return
    observer.disconnect()
    plot.dataset.chartReveal = 'done'
  }
  const observer = new view.IntersectionObserver(
    (entries) => {
      if (
        !disposed &&
        plot.dataset.chartReveal === 'pending' &&
        entries.some(
          (entry) =>
            entry.isIntersecting && entry.intersectionRatio >= threshold,
        )
      ) {
        plot.dataset.chartReveal = 'running'
        observer.disconnect()
      }
    },
    { threshold },
  )
  const onAnimationEnd = (event: AnimationEvent) => {
    if (event.animationName === 'download-chart-reveal') finish()
  }
  const onPreference = () => {
    if (media.matches) finish()
  }
  const onVisibility = () => {
    if (doc.hidden && plot.dataset.chartReveal === 'running') finish()
  }

  plot.dataset.chartReveal = 'pending'
  observer.observe(plot)
  // Reading a specific point takes precedence over decorative entrance motion.
  plot.addEventListener('pointermove', finish)
  plot.addEventListener('pointerdown', finish)
  plot.addEventListener('focusin', finish)
  plot.addEventListener('animationend', onAnimationEnd)
  plot.addEventListener('animationcancel', onAnimationEnd)
  media.addEventListener('change', onPreference)
  doc.addEventListener('visibilitychange', onVisibility)
  return () => {
    disposed = true
    observer.disconnect()
    delete plot.dataset.chartReveal
    plot.removeEventListener('pointermove', finish)
    plot.removeEventListener('pointerdown', finish)
    plot.removeEventListener('focusin', finish)
    plot.removeEventListener('animationend', onAnimationEnd)
    plot.removeEventListener('animationcancel', onAnimationEnd)
    media.removeEventListener('change', onPreference)
    doc.removeEventListener('visibilitychange', onVisibility)
  }
}
