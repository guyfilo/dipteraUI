import React, {useLayoutEffect, useRef} from "react";
import {findSessionConfigBlock} from "./sessionConfigBlock.js";

export function SessionDescription({value, onChange}) {
    const input = useRef(null);
    const backdrop = useRef(null);
    const block = findSessionConfigBlock(value);

    function syncScroll() {
        backdrop.current.scrollTop = input.current.scrollTop;
    }

    useLayoutEffect(syncScroll, [value]);

    return (
        <div className="startNewSessionItem">
            <div ref={backdrop} className="session-description-backdrop" aria-hidden="true">
                {block && <>
                    {value.slice(0, block.start)}
                    <mark>{value.slice(block.start, block.end)}</mark>
                    {value.slice(block.end)}
                    {value.endsWith("\n") && "\n"}
                </>}
            </div>
            <textarea
                ref={input}
                id="session-description"
                placeholder="Type here.."
                onChange={event => onChange(event.target.value)}
                onScroll={syncScroll}
                value={value}
            />
        </div>
    );
}
