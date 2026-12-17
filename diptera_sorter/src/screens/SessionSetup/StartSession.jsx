import React, {useContext, useEffect, useState} from "react";
import "./style.css";
import {ChargeSession} from "./ChargeSession.jsx";
import {FinishSessionInit} from "./FinishSessionInit.jsx";
import {NewSessionForm} from "./NewSessionForm.jsx";
import {DataContext} from "../../communication/DataContext.jsx";
import {ChooseMachines} from "./ChooseMachines.jsx";
import {compatibleMachines, sessionId, sessionLabels, sortingTypes} from "./sessionTypes.js";

function SessionMenu({available, select, status, capabilities}) {
    return <div className="session-kind-menu">
        <h2>New session</h2>
        <h3>Sorting sessions</h3>
        {Object.entries(sortingTypes).map(([kind, type]) => {
            const ids = compatibleMachines(kind, available, capabilities);
            return ids.length > 0 && <button key={kind} onClick={() => select(kind)}>
                {type.label}<span>{ids.join("  ·  ")}　›</span>
            </button>;
        })}
        {status && <p role="status">{status}</p>}
        {!status && !available.some(id => sortingTypes[capabilities[id]]) &&
            <p>No supported sorters are currently available.</p>}
        <h3>Other sessions</h3>
        <div className="session-other">
            <button onClick={() => select("sizer")}>Sizer<span>Session details　›</span></button>
            <button onClick={() => select("wash")}>Wash<span>Choose machines　›</span></button>
        </div>
    </div>;
}

export const StartSession = ({closeWindowCbk, scannerMode = false}) => {
    const {sendCommand, availableMachines, machineSortingTypes, fetchAvailableMachines} = useContext(DataContext);
    const [sessionInfo, setSessionInfo] = useState({});
    const [kind, setKind] = useState(scannerMode ? "scanner" : null);
    const [step, setStep] = useState(scannerMode ? "new" : "type");
    const [busy, setBusy] = useState(false);
    const [status, setStatus] = useState("Checking available machines…");

    useEffect(() => {
        if (step !== "type" && step !== "choose") return;
        setStatus("Checking available machines…");
        let active = true;
        let timer;
        async function refresh() {
            try {
                await fetchAvailableMachines();
                if (active) setStatus("");
            } catch {
                if (active) setStatus("Could not load machines. Retrying…");
            }
            if (active) timer = setTimeout(refresh, 10000);
        }
        refresh();
        return () => { active = false; clearTimeout(timer); };
    }, [step]);

    function select(next) {
        setKind(next);
        if (next === "wash") {
            setSessionInfo({session_id: sessionId(next), session_title: "Wash", wash_mode: true,
                scanner_mode: false, sizer_mode: false, target1: [], target2: [],
                target1_quanta: 0, target2_quanta: 0, sorting_policy: null});
            setStep("choose");
        } else {
            setSessionInfo({});
            setStep("new");
        }
    }

    const steps = ["type", "new", "choose", "charge", "finish"].filter(name =>
        !(scannerMode && name === "type") && !(kind === "wash" && name === "new"));
    const back = () => {
        if (step === "choose" && kind !== "wash") setStep("new");
        else { setKind(null); setStep("type"); }
    };
    const available = status ? [] : availableMachines;
    return <div className="start-session-window"><div className="div">
        <button type="button" className="session-setup-close" aria-label="Close session setup"
            title="Close session setup" onClick={closeWindowCbk}/>
        {step === "type" && <SessionMenu capabilities={machineSortingTypes} available={available} select={select} status={status}/>}
        {(step === "new" || step === "choose") && <>
            <div className="session-kind-heading">
                {(!scannerMode || step === "choose") && <button disabled={busy} onClick={back}>‹ Back</button>}
                {sessionLabels[kind]}{step === "choose" && " · Choose machines"}
            </div>
            {kind !== "wash" && <div hidden={step !== "new"}>
                <NewSessionForm kind={kind} setSessionInfo={setSessionInfo} onNext={() => setStep("choose")}/>
            </div>}
            {step === "choose" && <ChooseMachines busy={busy} setBusy={setBusy} availableMachines={compatibleMachines(kind, available, machineSortingTypes)}
                status={status} setSessionInfo={setSessionInfo} sessionInfo={sessionInfo}
                onNext={() => setStep("charge")}/>}
        </>}
        {step === "charge" && <ChargeSession sessionInfo={sessionInfo} onNext={() => setStep("finish")}/>}
        {step === "finish" && <FinishSessionInit startSession={() => sendCommand("run", [], [sessionInfo.session_id])}/>}
        <div className="pageChange session-progress">
            {steps.map(name => <span key={name} className={step === name ? "dark_ellipse" : "bright_ellipse"}/>)}
        </div>
    </div></div>;
};
