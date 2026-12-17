import React, {useMemo, useState} from "react";
import {describeError} from "./describeError.js";
import "./style.css";

function Action({label, onClick, once}) {
    const [disabled, setDisabled] = useState(false);
    return <button type="button" disabled={disabled} onClick={() => {
        if (once) setDisabled(true);
        return onClick();
    }}>{label}</button>;
}

export function MachineError({error, onRestart, onRemove, once = false}) {
    const {raw, summary, context} = useMemo(() => describeError(error), [error]);
    return <div className="machine-error-panel">
        <div className="machine-error-heading">
            <div className="machine-error-message">
                <strong>{summary}</strong>
                {context && <div>{context}</div>}
            </div>
            <div className="machine-error-actions">
                <Action label="Restart" onClick={onRestart} once={once}/>
                <Action label="Remove" onClick={onRemove} once={once}/>
            </div>
        </div>
        <details>
            <summary>Technical details</summary>
            <pre tabIndex={0}>{raw}</pre>
        </details>
    </div>;
}
