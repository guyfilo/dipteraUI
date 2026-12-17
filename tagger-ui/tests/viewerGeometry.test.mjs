import {test} from 'node:test';
import assert from 'node:assert/strict';
import {clampView, imagePoint, zoomAt} from '../src/viewerGeometry.js';
const viewport = {width: 800, height: 600};
const base = {width: 480, height: 600};
test('fit centers the image and ignores letterbox clicks', () => {
    assert.deepEqual(imagePoint({x: 0, y: 0}, {zoom: 1, x: 0, y: 0}, base), {nx: .5, ny: .5});
    assert.equal(imagePoint({x: 300, y: 0}, {zoom: 1, x: 0, y: 0}, base), null);
});
test('pan stays bounded and resizing clamps it back inside', () => {
    const view = clampView({zoom: 2, x: 999, y: -999}, viewport, base);
    assert.equal(view.x, 80); assert.equal(view.y, -300);
    assert.equal(clampView(view, {width: 1200, height: 1400}, base).x, 0);
});
test('zoom preserves image coordinates beneath the anchor', () => {
    const view = {zoom: 2, x: 0, y: 0}, anchor = {x: 40, y: 80};
    const before = imagePoint(anchor, view, base);
    const after = imagePoint(anchor, zoomAt(view, 4, anchor, viewport, base), base);
    assert.deepEqual(after, before);
});
test('tagging after zoom and pan maps to original normalized coordinates', () => {
    assert.deepEqual(imagePoint({x: 80, y: -300}, {zoom: 2, x: 80, y: -300}, base), {nx: .5, ny: .5});
});
