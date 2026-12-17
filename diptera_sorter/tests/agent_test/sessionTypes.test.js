import test from "node:test";
import assert from "node:assert/strict";
import {compatibleMachines, formatMatches, sortingTypes, sessionTarget, targetWarning} from "../../src/screens/SessionSetup/sessionTypes.js";

test("sorting only offers available machines of the requested type", () => {
    const ids = ["A", "B", "C", "D", "E"];
    const types = {A: "combined", B: "fluorescence", C: "pupae", D: "fluorescence"};
    assert.deepEqual(compatibleMachines("combined", ids, types), ["A"]);
    assert.deepEqual(compatibleMachines("fluorescence", ids, types), ["B", "D"]);
    assert.deepEqual(compatibleMachines("pupae", ids, types), ["C"]);
    assert.deepEqual(compatibleMachines("combined", ["B"], types), []);
    assert.deepEqual(compatibleMachines("combined", ids, {}), []);
    for (const kind of ["wash", "sizer", "scanner"]) assert.deepEqual(compatibleMachines(kind, ids), ids);
});

test("formats cannot switch modes or replace the fixed pair", () => {
    const [a, b] = sortingTypes.pupae.targets;
    const legacy = {selectedTarget1: b, selectedTarget2: a};
    assert.ok(formatMatches("pupae", legacy));
    assert.ok(!formatMatches("pupae", {...legacy, selectedTarget1: a}));
    assert.ok(!formatMatches("pupae", {...legacy, kind: "combined"}));
    assert.ok(!formatMatches("fluorescence", legacy));
    assert.ok(!formatMatches("combined", {sizerSession: true}));
    assert.ok(formatMatches("sizer", {sizerSession: true}));
});

test("overlap requires matching sex and FL state", () => {
    assert.ok(targetWarning("male_fl_nfl", "male_female_fl"));
    assert.ok(targetWarning("male_fl", "male_fl"));
    assert.equal(targetWarning("male_fl", "male_nfl"), "");
    for (const type of [sortingTypes.pupae, sortingTypes.fluorescence])
        assert.equal(targetWarning(...type.targets), "");
});

test("pupae send sex-only targets while combined sessions retain both labels", () => {
    const [male, female] = sortingTypes.pupae.targets;
    assert.deepEqual(sessionTarget("pupae", male), ["male"]);
    assert.deepEqual(sessionTarget("pupae", female), ["female"]);
    assert.deepEqual(sessionTarget("combined", male), ["male", "fl", "nfl"]);
});
