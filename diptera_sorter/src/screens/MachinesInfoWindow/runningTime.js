// Timestamp is Unix seconds, sampled with running_time on the machine host.
export function runningTimeAt(machine, now = Date.now()) {
    const value = machine?.running_time;
    if (typeof value !== 'number' || !Number.isFinite(value)) return null;
    const updatedAt = machine?.running_time_updated_at;
    if (machine?.machine_state !== 'Running' ||
        typeof updatedAt !== 'number' || !Number.isFinite(updatedAt)) return value;
    return value + Math.max(0, now / 1000 - updatedAt);
}
