// Unknown bounds must not become plausible-looking default thresholds.
export function areaBoundaryMarkers(bounds = []) {
    const groups = new Map();
    for (const bound of bounds) {
        if (!bound || !Number.isFinite(bound.min) || !Number.isFinite(bound.max) || bound.min > bound.max) continue;
        const key = JSON.stringify([bound.min, bound.max]);
        const group = groups.get(key) || {min: bound.min, max: bound.max, labels: []};
        if (bound.label && !group.labels.includes(bound.label)) group.labels.push(bound.label);
        groups.set(key, group);
    }
    return [...groups.values()].flatMap(group => [group.min, group.max].map(value => ({
        value,
        text: [groups.size > 1 ? group.labels.join(", ") : "", value].filter(part => part !== "").join(": "),
    })));
}

const isValidBound = bound => bound && Number.isFinite(bound.min) && Number.isFinite(bound.max) && bound.min <= bound.max;

// Machines in one session share limits; use the first machine that has reported them.
export const sharedAreaBound = (bounds = []) => bounds.find(isValidBound);

// Compare individual measurements, never histogram bin centers.
export function areaSizeSummary(values, bound) {
    const samples = (Array.isArray(values) ? values : []).filter(Number.isFinite);
    if (!isValidBound(bound) || !samples.length) return {total: samples.length, small: null, big: null};
    return {
        total: samples.length,
        small: samples.filter(value => value < bound.min).length / samples.length * 100,
        big: samples.filter(value => value > bound.max).length / samples.length * 100,
    };
}

// A size card turns orange only when its share is strictly above this percentage.
export const HIGH_SIZE_RATE_PERCENT = 10;
export const isHighSizeRate = percent => Number.isFinite(percent) && percent > HIGH_SIZE_RATE_PERCENT;
