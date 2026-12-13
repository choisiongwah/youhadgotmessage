export function pointInHitArea(point, area) {
  if (!point || !area || !Number.isFinite(point.x) || !Number.isFinite(point.y)) return false;
  if (area.type === 'rectangle') return point.x >= area.x && point.x <= area.x + area.width && point.y >= area.y && point.y <= area.y + area.height;
  if (area.type === 'ellipse') {
    if (!(area.radiusX > 0) || !(area.radiusY > 0)) return false;
    const dx = (point.x - area.x) / area.radiusX;
    const dy = (point.y - area.y) / area.radiusY;
    return dx * dx + dy * dy <= 1;
  }
  if (area.type === 'polygon' && Array.isArray(area.points) && area.points.length >= 3) {
    let inside = false;
    for (let i = 0, j = area.points.length - 1; i < area.points.length; j = i++) {
      const a = area.points[i], b = area.points[j];
      if (isPointOnSegment(point, a, b)) return true;
      const crosses = (a.y > point.y) !== (b.y > point.y) && point.x < ((b.x - a.x) * (point.y - a.y)) / (b.y - a.y) + a.x;
      if (crosses) inside = !inside;
    }
    return inside;
  }
  return false;
}
function isPointOnSegment(point, a, b) {
  const cross = (point.y - a.y) * (b.x - a.x) - (point.x - a.x) * (b.y - a.y);
  if (Math.abs(cross) > 1e-7) return false;
  const dot = (point.x - a.x) * (b.x - a.x) + (point.y - a.y) * (b.y - a.y);
  const lengthSquared = (b.x - a.x) ** 2 + (b.y - a.y) ** 2;
  return dot >= 0 && dot <= lengthSquared;
}
export function screenToScene({ screenX, screenY, scrollX = 0, scrollY = 0, zoom = 1 }) {
  if (![screenX, screenY, scrollX, scrollY, zoom].every(Number.isFinite) || zoom <= 0) throw new TypeError('Screen coordinates and camera values must be finite; zoom must be positive.');
  return { x: scrollX + screenX / zoom, y: scrollY + screenY / zoom };
}
