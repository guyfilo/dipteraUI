import test from "node:test";
import assert from "node:assert/strict";
import {describeError} from "../../src/components/MachineError/describeError.js";

test("sensor ID read failure keeps host, timestamp and errno without losing the log", () => {
    const raw = "2026-12-17 15:01:39.091457 jet91: 15:01:39|InitMain|ERROR|Run failed: [Errno 121] Remote I/O error\n" +
        "Traceback (most recent call last):\nFile pressure_sensor_i2c.py, in read_device_id\nOSError: [Errno 121] Remote I/O error";
    assert.deepEqual(describeError(raw), {
        raw, summary: "I²C pressure sensor ID read failed",
        context: "jet91 · 2026-12-17 15:01:39 · [Errno 121] Remote I/O error",
    });
});

test("other tracebacks and plain messages keep their own cause", () => {
    assert.equal(describeError("Traceback (most recent call last):\nFile x\nValueError: missing data").summary, "ValueError: missing data");
    assert.equal(describeError("Camera disconnected").summary, "Camera disconnected");
    assert.equal(describeError("A".repeat(200)).summary.length, 138);
});

test("remote I/O is not necessarily a pressure sensor failure", () => {
    const reason = "[Errno 121] Remote I/O error";
    assert.equal(describeError(reason).summary, "Remote I/O error");
    assert.equal(describeError("Error in handler for topic system/machineM6/valves/set_flow: " + reason).summary,
        "Valve flow command failed");
});

test("historical error summaries preserve the original and distinguish water warnings", () => {
    for (const [raw, expected] of [
        ["water level is low in bottle: larvae_water", "Larvae water bottle level is low"],
        ["Wash aborted because input bottle clean_water reported empty.", "Clean water bottle reported empty"],
        ["Run initialization or execution failed: 'GPIO busy'", "GPIO line is already in use"],
        ["Error in handler for topic state: [Errno 28] No space left on device", "No storage space left on device"],
        ["pump did not reach the wash pressure within 120 seconds", "Pump did not reach wash pressure within 120 seconds"],
        ["cam1: no usable image after 17 LS events over 10.222s", "cam1 returned no usable image after 17 light sensor events"],
        ["Run initialization or execution failed\nTraceback (most recent call last):\nModuleNotFoundError: No module named 'pycuda'", "Missing Python module: pycuda"],
    ]) {
        const result = describeError(raw);
        assert.equal(result.summary, expected);
        assert.equal(result.raw, raw);
    }
    const led = describeError("try to set led to 4.501 volt while max allowed is 4.500  from ls=cam1_of");
    assert.equal(led.summary, "cam1_of LED voltage exceeds limit");
    assert.equal(led.context, "Requested 4.501 V, maximum 4.500 V");
});
