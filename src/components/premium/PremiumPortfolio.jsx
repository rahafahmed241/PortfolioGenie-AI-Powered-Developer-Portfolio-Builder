import Blueprint from './Blueprint'
import CenterStage from './CenterStage'
import CreativeMotion from './CreativeMotion'
import DevTerminal from './DevTerminal'
import ElegantStudio from './ElegantStudio'
import Glass from './Glass'

/**
 * Draws a premium template — a real, responsive page rather than a static
 * mockup. Every premium layout takes the same props so adding another one later
 * is a single entry in this table.
 */
const RENDERERS = {
  'center-stage': CenterStage,
  'creative-motion': CreativeMotion,
  glass: Glass,
  'dev-terminal': DevTerminal,
  'elegant-studio': ElegantStudio,
  blueprint: Blueprint,
}

export default function PremiumPortfolio({ layout, ...rest }) {
  const Renderer = RENDERERS[layout]
  if (!Renderer) return null
  return <Renderer {...rest} />
}

export function isPremium(layout) {
  return Boolean(RENDERERS[layout])
}

/** Layout ids that are Live Site templates, for menus and notices. */
export const LIVE_SITE_LAYOUTS = Object.keys(RENDERERS)
