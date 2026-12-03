import { PixelIcon } from '../../src/soup/PixelIcon'
import { useEffect, useState } from 'react'
import type { CommunityIconName } from './community-icons'

type BrandMarks =
  (typeof import('./community-brand-marks'))['communityBrandMarks']
let brandMarks: BrandMarks | undefined
let request: Promise<void> | undefined

/** Generic catalogues need neither the original platform paths nor a second
 * network request for them. Real community links still get their exact marks. */
export function preloadCommunityBrandMarks() {
  return (request ??= import('./community-brand-marks').then(
    (module) => {
      brandMarks = module.communityBrandMarks
    },
    () => undefined,
  ))
}

/** Platform marks retain their original curves rather than the app's
 * decorative 16-cell pixel grid. The parent link supplies the accessible name. */
export function CommunityIcon({
  name,
  size = 18,
}: {
  name: CommunityIconName
  size?: number
}) {
  const [loaded, setLoaded] = useState(Boolean(brandMarks))
  useEffect(() => {
    if (name === 'globe' || name === 'chat' || loaded) return
    let active = true
    void preloadCommunityBrandMarks().then(() => {
      if (active) setLoaded(Boolean(brandMarks))
    })
    return () => {
      active = false
    }
  }, [name, loaded])
  if (name === 'globe' || name === 'chat') {
    return (
      <PixelIcon name={name} size={size} className="community-platform-icon" />
    )
  }
  const mark = brandMarks?.[name]
  if (!mark)
    return (
      <PixelIcon name="globe" size={size} className="community-platform-icon" />
    )
  return (
    <svg
      className="community-platform-icon community-brand-mark"
      width={size}
      height={size}
      viewBox={mark.viewBox}
      fill="currentColor"
      aria-hidden="true"
      focusable="false"
    >
      <path d={mark.path} />
    </svg>
  )
}
