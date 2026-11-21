const configStart = /\*\*\*(?:config\s*=\s*|\s*(?=\{))/;

export function findSessionConfigBlock(description) {
    const opening = configStart.exec(description);
    if (!opening) return null;

    const jsonStart = opening.index + opening[0].length;
    // A closing marker can also appear inside a JSON string. Only consider
    // markers that follow a complete JSON value.
    for (let marker = description.indexOf("***", jsonStart);
        marker !== -1;
        marker = description.indexOf("***", marker + 1)) {
        let overrides;
        try {
            overrides = JSON.parse(description.slice(jsonStart, marker).trimEnd());
        } catch {
            continue;
        }

        const end = marker + 3;
        if (overrides === null || typeof overrides !== "object" || Array.isArray(overrides)
            || configStart.test(description.slice(end))) {
            return null;
        }
        return {start: opening.index, end};
    }

    return null;
}
