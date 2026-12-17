export function clampView(view, viewport, base) {
    const limitX = Math.max(0, (base.width * view.zoom - viewport.width) / 2);
    const limitY = Math.max(0, (base.height * view.zoom - viewport.height) / 2);
    return {...view, x: Math.max(-limitX, Math.min(limitX, view.x)), y: Math.max(-limitY, Math.min(limitY, view.y))};
}
export function zoomAt(view, zoom, anchor, viewport, base) {
    const ratio = zoom / view.zoom;
    return clampView({zoom, x: anchor.x - (anchor.x - view.x) * ratio, y: anchor.y - (anchor.y - view.y) * ratio}, viewport, base);
}
export function imagePoint(position, view, base) {
    const nx = (position.x - view.x) / (base.width * view.zoom) + 0.5;
    const ny = (position.y - view.y) / (base.height * view.zoom) + 0.5;
    return nx >= 0 && nx <= 1 && ny >= 0 && ny <= 1 ? {nx, ny} : null;
}
