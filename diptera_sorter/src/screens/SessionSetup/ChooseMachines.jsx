import React, {useContext, useState} from "react";
import "./style.css";
import {DataContext} from "../../communication/DataContext.jsx";
import {Checkbox} from "../../components/Checkbox/index.jsx";
import {Button} from "../../components/Button/index.js";

export const ChooseMachines = ({availableMachines, status, setSessionInfo, onNext, sessionInfo, busy, setBusy}) => {
    const [selection, setSelection] = useState([]);
    const [error, setError] = useState("");
    const {createSession} = useContext(DataContext);
    const selected = availableMachines.filter(id => selection.includes(id));

    const setMachines = async () => {
        if (!selected.length || busy) return;
        const updatedSession = {...sessionInfo, machine_ids: selected};
        setBusy(true);
        setError("");
        try {
            await createSession(updatedSession);
            setSessionInfo(updatedSession);
            onNext();
        } catch {
            setError("Could not create session. Check machine availability and try again.");
        } finally {
            setBusy(false);
        }
    };

    return <>
        <div className="choose-machines-window">
            {availableMachines.length === 0 ? <p role="status">{status || "No compatible machines are available."}</p> :
                <fieldset disabled={busy} style={{pointerEvents: busy ? "none" : "auto"}}>
                    <div className="choose-all-machines-new-session">
                        <Checkbox text="Choose All Available Machines"
                            boolVar={selected.length === availableMachines.length}
                            setBoolVar={checked => setSelection(checked ? availableMachines : [])}/>
                    </div>
                    <div className="optional-machines-new-session">
                        {availableMachines.map(machine => <div key={machine} className="machine-option-line">
                            <Checkbox text={`Machine ${machine}`} id={machine}
                                boolVar={selected.includes(machine)}
                                setBoolVar={checked => setSelection(checked ? [...selected, machine] :
                                    selected.filter(id => id !== machine))}/>
                        </div>)}
                    </div>
                </fieldset>}
            {error && <p role="alert">{error}</p>}
        </div>
        {selected.length > 0 && <Button className="next-step-button" text={busy ? "Creating…" : "Next Step"} onClick={setMachines}/>}
    </>;
};
