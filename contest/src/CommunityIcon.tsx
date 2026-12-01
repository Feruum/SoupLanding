import { PixelIcon } from '../../src/soup/PixelIcon'
import { communityBrandMarks } from './community-brand-marks'
import type { CommunityIconName } from './community-icons'

/** Platform marks retain their original curves rather than the app's
 * decorative 16-cell pixel grid. The parent link supplies the accessible name. */
export function CommunityIcon({
  name,
  size = 18,
}: {
  name: CommunityIconName
  size?: number
}) {
  if (name === 'globe' || name === 'chat') {
    return (
      <PixelIcon name={name} size={size} className="community-platform-icon" />
    )
  }
  const mark = communityBrandMarks[name]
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
