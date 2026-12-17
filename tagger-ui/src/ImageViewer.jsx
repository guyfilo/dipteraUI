import {useEffect, useRef, useState} from 'react';
import {clampView, imagePoint, zoomAt} from './viewerGeometry.js';

export default function ImageViewer({src, points, onPoint, readOnly = false}) {
    const viewport = useRef(null);
    const gesture = useRef(null);
    const image = useRef(null);
    const lens = useRef(null);
    const [showLens, setShowLens] = useState(true);
    const [hover, setHover] = useState(null);
    const [size, setSize] = useState({width: 1, height: 1});
    const [natural, setNatural] = useState(null);
    const [error, setError] = useState(false);
    const [attempt, setAttempt] = useState(0);
    const [view, setView] = useState({zoom: 1, x: 0, y: 0});
    const [panMode, setPanMode] = useState(readOnly);
    useEffect(() => {
        const observer = new ResizeObserver(([entry]) => {
            setSize({width: entry.contentRect.width, height: entry.contentRect.height});
        });
        observer.observe(viewport.current);
        return () => observer.disconnect();
    }, []);
    const fit = natural ? Math.min(size.width / natural.width, size.height / natural.height, 1) : 1;
    const base = natural ? {width: natural.width * fit, height: natural.height * fit} : size;
    const current = clampView(view, size, base);
    const maxZoom = Math.max(8, 1 / fit);
    const changeZoom = (zoom, anchor = {x: 0, y: 0}) => {
        setView(zoomAt(current, Math.max(1, Math.min(maxZoom, zoom)), anchor, size, base));
    };
    const lensPoint = hover && natural && !error && showLens && (!panMode || readOnly)
        ? imagePoint(hover, current, base) : null;
    const lensX = lensPoint?.nx;
    const lensY = lensPoint?.ny;
    const displayWidth = base.width * current.zoom;
    const displayHeight = base.height * current.zoom;
    useEffect(() => {
        if (lensX === undefined || !lens.current || !image.current) return;
        const ctx = lens.current.getContext('2d');
        const width = displayWidth * 2, height = displayHeight * 2;
        ctx.setTransform(2, 0, 0, 2, 0, 0);
        ctx.fillStyle = '#101519';
        ctx.fillRect(0, 0, 180, 180);
        ctx.drawImage(image.current, 90 - lensX * width, 90 - lensY * height, width, height);
        for (const point of points) {
            ctx.beginPath();
            ctx.arc(90 + (point.nx - lensX) * width, 90 + (point.ny - lensY) * height, 4, 0, Math.PI * 2);
            ctx.fillStyle = '#ff3b3b'; ctx.fill();
            ctx.strokeStyle = 'white'; ctx.lineWidth = 1; ctx.stroke();
        }
    }, [lensX, lensY, displayWidth, displayHeight, points]);
    const local = (event) => {
        const rect = viewport.current.getBoundingClientRect();
        return {x: event.clientX - rect.left - size.width / 2, y: event.clientY - rect.top - size.height / 2};
    };
    return <section className="image-viewer" aria-label="Image viewer">
        <div className="viewer-toolbar">
            <button type="button" onClick={() => setView({zoom: 1, x: 0, y: 0})}>Fit</button>
            <button type="button" disabled={!natural} onClick={() => changeZoom(1 / fit)}>100%</button>
            <button type="button" aria-label="Zoom out" disabled={!natural || current.zoom <= 1} onClick={() => changeZoom(current.zoom / 1.5)}>−</button>
            <button type="button" aria-label="Zoom in" disabled={!natural || current.zoom >= maxZoom} onClick={() => changeZoom(current.zoom * 1.5)}>+</button>
            {!readOnly && <button type="button" aria-pressed={panMode} onClick={() => setPanMode(!panMode)}>{panMode ? 'Pan mode' : 'Point tag mode'}</button>}
            <button type="button" aria-pressed={showLens} onClick={() => setShowLens(!showLens)}>Zoom lens</button>
            <span>{natural ? `${Math.round(fit * current.zoom * 100)}% · ${natural.width} × ${natural.height}` : 'Loading image…'}</span>
        </div>
        <div ref={viewport} className={`viewer-viewport ${panMode ? 'pan-mode' : ''}`} tabIndex={0}
            aria-label="Image. Use plus and minus to zoom, zero to fit. Drag to pan."
            onKeyDown={e => {
                if (['+', '=', '-', '0'].includes(e.key)) {
                    e.preventDefault(); e.stopPropagation();
                    if (e.key === '0') setView({zoom: 1, x: 0, y: 0});
                    else changeZoom(current.zoom * (e.key === '-' ? 1 / 1.5 : 1.5));
                }
            }}
            onPointerDown={e => {
                if (!natural || e.button !== 0 || gesture.current) return;
                setHover(null);
                e.currentTarget.setPointerCapture(e.pointerId);
                gesture.current = {id: e.pointerId, start: local(e), view: current, moved: false};
            }}
            onPointerMove={e => {
                const g = gesture.current;
                if (!g) {
                    if (e.pointerType !== 'touch') setHover(local(e));
                    return;
                }
                if (g.id !== e.pointerId) return;
                const pos = local(e), dx = pos.x - g.start.x, dy = pos.y - g.start.y;
                if (Math.hypot(dx, dy) > 5) g.moved = true;
                if (g.moved) setView(clampView({...g.view, x: g.view.x + dx, y: g.view.y + dy}, size, base));
            }}
            onPointerUp={e => {
                const g = gesture.current;
                if (!g || g.id !== e.pointerId) return;
                gesture.current = null;
                e.currentTarget.releasePointerCapture(e.pointerId);
                if (!g.moved && !panMode && !readOnly) {
                    const point = imagePoint(local(e), current, base);
                    if (point) onPoint(point);
                }
            }}
            onPointerLeave={() => setHover(null)}
            onPointerCancel={() => { gesture.current = null; }}
            onLostPointerCapture={() => { gesture.current = null; }}>
            {!natural && !error && <div className="viewer-status" role="status">Loading image…</div>}
            {error && <div className="viewer-status" role="alert">Image could not load. <button onClick={() => {setError(false); setAttempt(attempt + 1);}}>Retry</button></div>}
            <div className="viewer-image-layer" style={{
                width: base.width * current.zoom, height: base.height * current.zoom,
                transform: `translate(calc(-50% + ${current.x}px), calc(-50% + ${current.y}px))`,
                visibility: natural && !error ? 'visible' : 'hidden',
            }}>
                <img ref={image} key={attempt} src={src} alt="Current image for tagging" decoding="async" draggable={false}
                    onLoad={e => {setNatural({width: e.currentTarget.naturalWidth, height: e.currentTarget.naturalHeight}); setError(false);}}
                    onError={() => setError(true)} />
                {points.map((point, i) => <span key={i} className="viewer-point" style={{left: `${point.nx * 100}%`, top: `${point.ny * 100}%`}} />)}
            </div>
            {lensPoint && <canvas ref={lens} width={360} height={360} className="viewer-lens" aria-label="2× magnifying lens"
                style={{left: Math.max(0, Math.min(size.width - 180, hover.x + size.width / 2 - 90)),
                    top: Math.max(0, Math.min(size.height - 180, hover.y + size.height / 2 - 90))}} />}
        </div>
        <div className="viewer-help">{readOnly ? 'Read-only review · Hover for 2× lens · Drag to pan · Use + / − to zoom' : 'Click to add a point · Hover for 2× lens · Drag to pan · Use + / − to zoom · Fit resets the view · Pan mode prevents new tags'}</div>
    </section>;
}
