// Tray count is optional: only a whole number >= 1 counts as set.
export const validTrays = value => {
    const n = typeof value === "string" ? (value.trim() === "" ? NaN : Number(value)) : value;
    return Number.isInteger(n) && n >= 1 ? n : null;
};

// Multi-machine sessions carry an "ALL" row with the session totals; otherwise sum the machine rows.
export const sessionLarvaeTotal = (rows = []) => {
    const all = rows.find(row => String(row.machine_id) === "ALL");
    const used = all ? [all] : rows;
    if (!used.length || used.some(row => !Number.isFinite(row.total_N))) return null;
    return used.reduce((sum, row) => sum + row.total_N, 0);
};

// Larvae per tray = session total_N / trays; null when either is unknown.
export const larvaePerTray = (rows, trays) => {
    const total = sessionLarvaeTotal(rows);
    const count = validTrays(trays);
    return total === null || count === null ? null : total / count;
};
