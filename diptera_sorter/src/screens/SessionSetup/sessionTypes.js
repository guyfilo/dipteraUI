export const sortingTypes = {
    combined: {label: "Larvae · Sex + fluorescence"},
    fluorescence: {label: "Larvae · Fluorescence only",
        targets: ["male_female_fl", "male_female_nfl"]},
    pupae: {label: "Pupae · Sex only",
        targets: ["male_fl_nfl", "female_fl_nfl"]},
};

export const sessionLabels = {
    ...Object.fromEntries(Object.entries(sortingTypes).map(([key, type]) => [key, type.label])),
    sizer: "Sizer", wash: "Wash", scanner: "Scanner",
};

export const targetLabels = {
    male_female_fl: "Fluorescent", male_female_nfl: "Non-fluorescent",
    male_fl_nfl: "Male", female_fl_nfl: "Female",
};

export function compatibleMachines(kind, available, capabilities = {}) {
    const type = sortingTypes[kind];
    return type ? available.filter(id => capabilities[id] === kind) : available;
}

export function formatMatches(kind, settings) {
    if (settings.washSession) return false;
    if (settings.scannerSession) return kind === "scanner";
    if (settings.sizerSession) return kind === "sizer";
    const type = sortingTypes[kind];
    if (!type || (settings.kind && settings.kind !== kind)) return false;
    if (!type.targets) return settings.stage !== "PUPA";
    const {selectedTarget1, selectedTarget2} = settings;
    return !settings.ydfSession && selectedTarget1 !== selectedTarget2 &&
        type.targets.includes(selectedTarget1) && type.targets.includes(selectedTarget2);
}

export function sessionId(kind) {
    const prefix = {wash: "WASH_", scanner: "SCAN_", sizer: "SIZER"}[kind] || "";
    const now = new Date();
    const pad = n => String(n).padStart(2, "0");
    return prefix + "SESS" + pad(now.getFullYear() % 100) + pad(now.getMonth() + 1) +
        pad(now.getDate()) + "_" + pad(now.getHours()) + pad(now.getMinutes()) + pad(now.getSeconds());
}

// Each combined target describes a set of sexes and a set of FL states.
export function targetWarning(first, second) {
    if (!first || !second) return "Choose both sorting targets.";
    const a = first.split("_");
    const b = second.split("_");
    const shared = values => values.some(value => a.includes(value) && b.includes(value));
    return shared(["male", "female"]) && shared(["fl", "nfl"])
        ? "Targets overlap. Choose two distinct groups." : "";
}

// The form uses the combined icon names, but visible-only junctions reject FL labels.
export function sessionTarget(kind, icon) {
    const labels = icon.split("_");
    return kind === "pupae" ? labels.filter(label => label === "male" || label === "female") : labels;
}
