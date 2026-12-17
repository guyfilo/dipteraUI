import React from "react";
import "./style.css";

export const ChooseTitle = ({options, selected, setSelected, title_key="session_title"}) => {
    // Resolve the current position by ID, even for duplicate titles and live list changes.
    const id = title_key === "machine_title" ? "machine_id" : "session_id";
    const move = direction => {
        if (!options.length) return;
        const index = options.findIndex(option => option[id] === selected[id]);
        setSelected(options[(index + direction + options.length) % options.length]);
    };
    return (<div className="choose-title">
        <img className="choose-left" src="/choose-left.svg" alt="<"
             onClick={() => move(-1)}></img>
        <b className="choose-title-text">{selected[title_key] || selected[id]}</b>
        <img className="choose-right" src="/choose-right.svg" alt=">"
             onClick={() => move(1)}></img>

    </div>)
}