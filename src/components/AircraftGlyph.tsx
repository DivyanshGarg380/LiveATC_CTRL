import { memo } from 'react';
import { aircraftSymbol, groundScale } from '../lib/aircraft';

/** Pure SVG geometry. Parent owns positioning and the larger input target. */
export default memo(function AircraftGlyph({ type, heading = 0, unitsPerPixel = 1, scale = 1, fill = '#f5c842', realSize = false, opacity }: {
  type: string; heading?: number; unitsPerPixel?: number; scale?: number; fill?: string;
  /** Draw in world metres (parent SVG units are metres) with a per-type minimum pixel size, instead of a fixed pixel icon. */
  realSize?: boolean; opacity?: number;
}) {
  const symbol = aircraftSymbol(type);
  const angle = Number.isFinite(heading) ? ((heading % 360) + 360) % 360 : 0;
  const k = realSize ? groundScale(type, unitsPerPixel) : symbol.scale * unitsPerPixel;
  return <path data-aircraft-type={type} d={symbol.path} fill={fill} fillOpacity={opacity} pointerEvents="none"
    transform={`rotate(${angle}) scale(${k * scale})`} />;
});
