import { memo } from 'react';
import { aircraftSymbol } from '../lib/aircraft';

/** Pure SVG geometry. Parent owns positioning and the larger input target. */
export default memo(function AircraftGlyph({ type, heading = 0, unitsPerPixel = 1, scale = 1, fill = '#f5c842' }: {
  type: string; heading?: number; unitsPerPixel?: number; scale?: number; fill?: string;
}) {
  const symbol = aircraftSymbol(type);
  const angle = Number.isFinite(heading) ? ((heading % 360) + 360) % 360 : 0;
  return <path data-aircraft-type={type} d={symbol.path} fill={fill} pointerEvents="none"
    transform={`rotate(${angle}) scale(${symbol.scale * unitsPerPixel * scale})`} />;
});
