// Match the reported operation, not a guessed hardware cause. A generic
// remote I/O error also occurs on valves and other devices.
function knownFailure(message, raw) {
    const errno = message.match(/\[Errno \d+\][^\n]*/)?.[0];
    if (/pressure_sensor_i2c\.py[^\n]*\bin read_device_id\b/.test(raw) &&
        /Remote I\/O error/.test(message)) {
        return ["I²C pressure sensor ID read failed", errno];
    }
    if (/No space left on device/i.test(message)) return ["No storage space left on device", errno];
    if (/GPIO not allocated/i.test(message)) return ["GPIO line has not been allocated"];
    if (/Machine calibration stopped/i.test(message)) return ["Machine calibration stopped"];
    if (/got bad arguments for _write_cap_boundaries_to_file/i.test(message))
        return ["Invalid capillary boundaries", message.split("_write_cap_boundaries_to_file: ")[1]];
    if (message.includes("could not be broadcast together with shapes") &&
        raw.includes("in _bg_check") && raw.includes("in quantize_img_diff"))
        return ["Background check failed because image dimensions differ", message.split("shapes ")[1]];
    if (/GPIO busy/i.test(message)) return ["GPIO line is already in use"];
    if (/must setup\(\) the GPIO channel/i.test(message)) return ["GPIO channel has not been configured"];
    if (/pressure wait interrupted because the program is exiting/i.test(message))
        return ["Pressure wait interrupted during shutdown"];
    const wash = message.match(/pump did not reach the wash pressure within ([\d.]+) seconds/i);
    if (wash) return [`Pump did not reach wash pressure within ${wash[1]} seconds`];

    const bottle = message.match(/bottle:?\s+(clean_water|larvae_water)\b/i);
    if (bottle) {
        const label = bottle[1].toLowerCase() === "clean_water" ? "Clean water" : "Larvae water";
        if (/water level is low in bottle/i.test(message)) return [`${label} bottle level is low`];
        if (/bottle \w+ (?:is|reported) empty/i.test(message)) {
            const operation = /wash (?:aborted|failed)/i.test(message) ? "Wash stopped" :
                /complete machine calibration/i.test(message) ? "Calibration failed" : "";
            return [`${label} bottle reported empty`, operation];
        }
    }

    const led = message.match(/try to set led to ([\d.]+) volt while max allowed is ([\d.]+)\s+from ls=([\w-]+)/i);
    if (led) return [`${led[3]} LED voltage exceeds limit`, `Requested ${led[1]} V, maximum ${led[2]} V`];
    const camera = message.match(/(cam\w+): no usable image after (\d+) LS events/i);
    if (camera) return [`${camera[1]} returned no usable image after ${camera[2]} light sensor events`];
    if (/camera __init__ sequence did not complete/i.test(message)) return ["Camera initialization failed"];
    if (/camera is not opened/i.test(message)) return ["Camera is not open"];
    if (/couldn't cache any pics while trying to set bg_img/i.test(message))
        return ["No camera frames available for the background image"];
    if (/new background image is too different/i.test(message))
        return ["Background image rejected because it changed too much"];
    if (/timeout while waiting for machine \w+ to start/i.test(message))
        return ["Machine startup timed out", message.match(/modules not ready.*?:\s*(.+)/i)?.[1]];
    const missing = message.match(/No module named '([\w.]+)'/);
    if (missing) return [`Missing Python module: ${missing[1]}`];
    const valve = message.match(/\/valves\/(set_flow|unlock): .*Remote I\/O error/);
    if (valve) return [valve[1] === "unlock" ? "Valve unlock failed" : "Valve flow command failed", errno];
    if (errno && /Remote I\/O error/.test(errno)) return ["Remote I/O error", errno.match(/Errno \d+/)[0]];
    return null;
}

const shorten = text => text.length > 140 ? text.slice(0, 137) + "…" : text;

export function describeError(error) {
    const raw = typeof error === "string" ? error : JSON.stringify(error, null, 2);
    const header = raw.match(/^(\d{4}-\d\d-\d\d \d\d:\d\d:\d\d)(?:[.,]\d+)?\s+([\w.-]+):\s*/);
    const body = raw.slice(header?.[0].length ?? 0).replace(/^[^\n]*?\|(?:ERROR|CRITICAL)\|\s*/, "");
    const first = body.split(/Traceback \(most recent call last\):|\r?\n/, 1)[0].trim();
    const cause = body.trim().split(/\r?\n/).pop();
    const message = (!first || first === "Run initialization or execution failed") &&
        cause && !cause.startsWith("Traceback") ? cause : first;
    const match = knownFailure(message, raw);
    const [summary, detail] = match ?? [message || "Machine error"];
    return {
        raw,
        summary: shorten(summary),
        context: [header?.[2], header?.[1], detail && shorten(detail)].filter(Boolean).join(" · "),
    };
}
