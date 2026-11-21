import React, {useEffect, useState} from "react";
import {Checkbox} from "../../components/Checkbox";
import "./style.css";
import {SessionDescription} from "./SessionDescription.jsx";
import {Button} from "../../components/Button/index.js";
import {SelectTarget} from "../../components/SelectTarget/SelectTarget.jsx";

const SPECIES_KEY = 'saved_species';
const FORMATS_KEY = 'saved_session_formats';
const DEFAULT_SPECIES = [
    { name: "ANO_YDF", color: "#e3bac2" },
    { name: "ANO_WT", color: "#d6734e" },
    { name: "ANO_PMB1_FC", color: "#ffbd66" },
    { name: "ANO_PMB1_MC", color: "#ffb066" },
    { name: "ANO_3AI", color: "#ff0040" },
    { name: "ALB_DSRED", color: "#00d003" },
    { name: "ALB_WT", color: "#217e21" },
    { name: "DIRT", color: "#373c40" },
];

// Optional whole number of trays; anything else (blank, 0, decimals) means "not set".
const parseTrays = value => {
    const n = Number(value);
    return value !== "" && Number.isInteger(n) && n >= 1 ? n : null;
};

const FixedTarget =({target, label}) => (
    <div className="ydf-fixed-target">
        <span className="ydf-target-icon">
            <img src={`/${target}.svg`} alt=""/>
        </span>
        <span>{label}</span>
    </div>
);

const SpeciesDropdown = ({speciesList, setSpeciesList, selectedSpecies, setSelectedSpecies}) => {
    const [open, setOpen] = useState(false);
    const [addingNew, setAddingNew] = useState(false);
    const [newName, setNewName] = useState("");
    const [newColor, setNewColor] = useState("#000000");

    const saveNewSpecies = () => {
        const trimmedName = newName.trim();
        if (!trimmedName) return;

        const existingSpecies = speciesList.find(
            ({name}) => name.toLowerCase() === trimmedName.toLowerCase()
        );
        if (existingSpecies) {
            setSelectedSpecies(existingSpecies);
            setAddingNew(false);
            setNewName("");
            setNewColor("#000000");
            setOpen(false);
            return;
        }

        const newSpecies = {name: trimmedName, color: newColor};
        const updatedList = [...speciesList, newSpecies];
        setSpeciesList(updatedList);
        setSelectedSpecies(newSpecies);
        localStorage.setItem(SPECIES_KEY, JSON.stringify(updatedList));
        setAddingNew(false);
        setNewName("");
        setNewColor("#000000");
        setOpen(false);
    };

    return (<div className="custom-dropdown">
        <div
            className="custom-dropdown-header"
            onClick={() => setOpen(!open)}
            style={{borderColor: selectedSpecies?.color || '#ccc'}}
        >
            <span className="color-box" style={{backgroundColor: selectedSpecies?.color}}/>
            {selectedSpecies?.name || "Select specie..."}
        </div>
        {open && (<div className="custom-dropdown-list">
            {!addingNew ? (<>
                {speciesList.map((s, idx) => (<div
                    key={idx}
                    className="custom-dropdown-item"
                    onClick={() => {
                        setSelectedSpecies(s);
                        setOpen(false);
                    }}
                >
                    <span className="color-box" style={{backgroundColor: s.color}}/>
                    {s.name}
                </div>))}
                <div className="custom-dropdown-item add-new" onClick={() => setAddingNew(true)}>
                    + Add new
                </div>
            </>) : (<div className="custom-dropdown-add">
                <input
                    type="text"
                    placeholder="New species name"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                />
                <input
                    type="color"
                    value={newColor}
                    onChange={(e) => setNewColor(e.target.value)}
                />
                <div className="custom-dropdown-add-actions">
                    <button onClick={saveNewSpecies} disabled={!newName.trim()}>Save</button>
                    <button onClick={() => setAddingNew(false)}>Cancel</button>
                </div>
            </div>)}
        </div>)}
    </div>);
};


export const NewSessionForm = ({onNext, setSessionInfo, scannerMode}) => {
    const [sessionTitle, setSessionTitle] = useState("");
    const [sessionDescription, setSessionDescription] = useState("");
    const [target1Interval, setTarget1Interval] = useState("");
    const [target2Interval, setTarget2Interval] = useState("");
    const [selectedTarget1, setSelectedTarget1] = useState(null);
    const [selectedTarget2, setSelectedTarget2] = useState(null);
    const [scannerSession, setScannerSession] = useState(scannerMode);
    const [washSession, setWashSession] = useState(false);
    const [sizerSession, setSizerSession] = useState(false);
    const [ydfSession, setYdfSession] = useState(false);
    const [warning, setWarning] = useState("");
    const [speciesList, setSpeciesList] = useState([]);
    const [selectedSpecies, setSelectedSpecies] = useState(null);
    const [customSpecies, setCustomSpecies] = useState("");
    const [age, setAge] = useState("");
    const [bloodFeed, setBloodFeed] = useState("");
    const [stage, setStage] = useState("");
    const [trays, setTrays] = useState("");
    const [formats, setFormats] = useState(() => {
        try {
            const saved = JSON.parse(localStorage.getItem(FORMATS_KEY));
            return Array.isArray(saved) ? saved.filter(f => typeof f?.name === "string" && f.settings) : [];
        } catch {
            return [];
        }
    });
    const [addingFormat, setAddingFormat] = useState(false);
    const [formatName, setFormatName] = useState("");
    const [formatError, setFormatError] = useState("");

    // Store form settings only; each use still creates a fresh session ID.
    const saveFormat = () => {
        const name = formatName.trim();
        if (!name) return;
        if (formats.some(f => f.name.toLowerCase() === name.toLowerCase())) {
            setFormatError("A format with this name already exists.");
            return;
        }
        const settings = {sessionTitle, sessionDescription, target1Interval, target2Interval,
            selectedTarget1, selectedTarget2, scannerSession, washSession, sizerSession,
            ydfSession, selectedSpecies, age, bloodFeed, stage};
        const updated = [...formats, {name, settings}];
        try {
            localStorage.setItem(FORMATS_KEY, JSON.stringify(updated));
        } catch {
            setFormatError("Could not save this format. Browser storage may be unavailable or full.");
            return;
        }
        setFormats(updated);
        setAddingFormat(false);
        setFormatName("");
        setFormatError("");
    };

    const applyFormat = ({settings: f}) => {
        setSessionTitle(f.sessionTitle);
        setSessionDescription(f.sessionDescription);
        setTarget1Interval(f.target1Interval);
        setTarget2Interval(f.target2Interval);
        setSelectedTarget1(f.selectedTarget1);
        setSelectedTarget2(f.selectedTarget2);
        setScannerSession(f.scannerSession);
        setWashSession(f.washSession);
        setSizerSession(f.sizerSession);
        setYdfSession(f.ydfSession);
        setSelectedSpecies(f.selectedSpecies);
        setAge(f.age);
        setBloodFeed(f.bloodFeed);
        setStage(f.stage);
    };

    useEffect(() => {
        let storedSpecies = [];
        try {
            const savedSpecies = JSON.parse(localStorage.getItem(SPECIES_KEY));
            storedSpecies = Array.isArray(savedSpecies) ? savedSpecies : [];
        } catch {
            storedSpecies = [];
        }

        const merged = [...DEFAULT_SPECIES];
        storedSpecies.forEach((species) => {
            if (species?.name && !merged.some(({name}) => name.toLowerCase() === species.name.toLowerCase())) {
                merged.push(species);
            }
        });
        setSpeciesList(merged);
        setSelectedSpecies(merged[0]);
        localStorage.setItem(SPECIES_KEY, JSON.stringify(merged));
    }, []);

    useEffect(() => {
        if (!selectedTarget1) {
            setWarning("you must select target1");
        } else if (!selectedTarget2) {
            setWarning("you must select target2");
        } else {
            setWarning("");
        }
        // if (selectedTarget2 && selectedTarget1) {
        //     const target1 = selectedTarget1.split("_");
        //     const target2 = selectedTarget2.split("_");
        //     if (target2.every(item => target1.includes(item))) {
        //         setWarning("target2 cannot be contained in taget1");
        //     } else if (target1.every(item => target2.includes(item))) {
        //         setWarning("target1 cannot be contained in taget2");
        //     } else {
        //         setWarning("");
        //     }
        // }
    }, [selectedTarget1, selectedTarget2]);

    useEffect(() => {
        if (washSession) {
            setSessionTitle("Wash");
        } else if (scannerSession) {
            if (sessionTitle === "Scanner") setSessionTitle(""); else if (sessionTitle && !sessionTitle.startsWith("Scanner ")) {
                setSessionTitle(prev => `Scanner ${prev}`);
            }
        } else if (sizerSession) {
            if (sessionTitle === "Sizer") setSessionTitle(""); else if (sessionTitle && !sessionTitle.startsWith("Sizer ")) {
                setSessionTitle(prev => `Sizer ${prev}`);
            }
        }
    });

    const getSessionId = () => {
        const now = new Date();
        const pad = (n) => n.toString().padStart(2, '0');
        return `${washSession ? "WASH_" : ""}${scannerSession ? "SCAN_" : ""}${sizerSession ? "SIZER" : ""}SESS` + pad(now.getFullYear() % 100) + pad(now.getMonth() + 1) + pad(now.getDate()) + '_' + pad(now.getHours()) + pad(now.getMinutes()) + pad(now.getSeconds());
    };

    const trayCount = parseTrays(trays);
    const autoDescription = `Line: ${selectedSpecies?.name}, Age: ${age}, Blood Feed: ${bloodFeed}, Stage: ${stage}` +
        `${trayCount ? `, Trays: ${trayCount}` : ""}\n`;

    const setSession = () => {
        const normalSession = !scannerSession && !washSession && !sizerSession;
        const scanner = scannerSession && !washSession;
        const washMode = washSession;
        if (normalSession && warning) return;
        const baseInfo = {
            session_id: getSessionId(),
            session_title: sessionTitle,
            session_description: sessionDescription || autoDescription,
            wash_mode: washMode,
            scanner_mode: scanner,
            sizer_mode: sizerSession,
            sorting_policy: normalSession && ydfSession ? {
                junk: [["female", "nfl"]],
                default: "recycle",
            } : null,
            specie: selectedSpecies?.name,
            age: age ? parseInt(age) : null,
            blood_feed: bloodFeed,
            stage: stage,
            trays: trayCount,
        };
        const targetsInfo = normalSession ? {
            target1_quanta: target1Interval ? parseInt(target1Interval) : 0,
            target2_quanta: target2Interval ? parseInt(target2Interval) : 0,
            target1: selectedTarget1.split("_"),
            target2: selectedTarget2.split("_"),
        } : sizerSession ? {
            target1_quanta: 0,
            target2_quanta: 0,
            target1: ["male", "fl"],
            target2: ["female", "nfl"],
            } :
            {
            target1_quanta: 0, target2_quanta: 0, target1: [], target2: [],
        };
        setSessionInfo(prev => ({...prev, ...baseInfo, ...targetsInfo}));
        onNext();
    };

    return (<div className={`start-new-session${ydfSession ? " ydf-session" : ""}`}>
        <div className="div">
            <div className="sessionTittle">Session Title:</div>
            <input type="text" placeholder="Type here.." className="startNewSessionChild"
                   onChange={(e) => setSessionTitle(e.target.value)}
                   value={sessionTitle}/>
            <label className="description" htmlFor="session-description">Description:</label>
            <SessionDescription value={sessionDescription || autoDescription} onChange={setSessionDescription}/>

            <div className="species-section">
                <div className="species-label">Line/Specie:</div>
                <SpeciesDropdown
                    speciesList={speciesList}
                    setSpeciesList={setSpeciesList}
                    selectedSpecies={selectedSpecies}
                    setSelectedSpecies={(species) => {
                        setSelectedSpecies(species);
                        if (species?.name !== "ANO_YDF") setYdfSession(false);
                    }}
                />

            </div>

            <div className="additional-info">
                <div className="form-field">
                    <label>Age:</label>
                    <input type="number" value={age} onChange={(e) => setAge(e.target.value)}/>
                </div>
                <div className="form-field">
                    <label>Blood Feed:</label>
                    <input type="text" value={bloodFeed} onChange={(e) => setBloodFeed(e.target.value)}/>
                </div>
                <div className="form-field">
                    <label>Stage:</label>
                    <select value={stage} onChange={(e) => setStage(e.target.value)}>
                        <option value="L4">L4</option>
                        <option value="PUPA">PUPA</option>
                        <option value="L3">L3</option>
                        <option value="L2">L2</option>
                    </select>
                </div>
                <div className="form-field form-field-trays">
                    <label htmlFor="session-trays" title="Number of trays (optional)">Trays:</label>
                    <input id="session-trays" type="number" min="1" step="1" inputMode="numeric"
                           placeholder="opt." title="Number of trays (optional)" value={trays}
                           onChange={(e) => setTrays(e.target.value)}/>
                </div>
            </div>

            {scannerSession || washSession || sizerSession ? null : <>
                <div className={"sortingTarget1"}>
                    Sorting target 1:
                </div>
                <div className={"sortingTarget2"}>
                    Sorting target 2:
                </div>
                <div className={"setLimit"}>
                    <div className={"limitLarvaInterval"}>Limit larva interval:</div>
                    <input className={"setLimitChild"}
                           aria-label="Target 1 interval"
                           onChange={(e) => setTarget1Interval(e.target.value)}
                           type="number"
                           value={target1Interval}
                    />
                </div>
                <div className={"setLimit1"}>
                    <div className={"limitLarvaInterval"}>Limit larva interval:</div>
                    <input className={"setLimitChild"}
                           aria-label="Target 2 interval"
                           onChange={(e) => setTarget2Interval(e.target.value)}
                           type="number"
                           value={target2Interval}
                    />
                </div>
                <div className={"start-new-session-target2"}>
                    <div className={"select-target2"}>
                        {ydfSession ? <FixedTarget target="male_nfl" label="Male not Fluorescent"/> :
                            <SelectTarget selectedTarget={selectedTarget2}
                                          setSelectedTarget={setSelectedTarget2}/>}
                    </div>
                </div>
                <div className={"vertical-sep-line"}></div>
                <div className={"start-new-session-target1"}>
                    <div className={"select-target1"}>
                        {ydfSession ? <FixedTarget target="male_fl" label="Male Fluorescent"/> :
                            <SelectTarget selectedTarget={selectedTarget1}
                                          setSelectedTarget={setSelectedTarget1}/>}
                    </div>
                </div>
                {ydfSession && <div className="ydf-junk-target">
                    <div className="ydf-junk-label">Junk:</div>
                    <FixedTarget target="female_nfl" label="Female not Fluorescent"/>
                    <p className="ydf-recycle-note">Everything else goes to recycle.</p>
                </div>}
                <div className={"select-target-warning"}>{warning}</div>
            </>}
            <Button className={"next-step-button button"}
                    text={"Next Step"}
                    onClick={setSession}
                    once={false}></Button>
            <div className={"template-buttons"}>
                <div className={"template-buttons-wrapper"}>
                    {!scannerSession && <>
                    <Button className={"startSetup1"} ButtonClassName={"bwButten"}
                            text={"default sorting session"}
                            onClick={() => {
                                setScannerSession(false);
                                setWashSession(false);
                                setSizerSession(false);
                                setYdfSession(false);
                                if (sessionTitle === "YDF_sorting") setSessionTitle("");
                                setSelectedSpecies(speciesList.at(0));
                                setSelectedTarget1("male_fl");
                                setSelectedTarget2("female_nfl");
                                setTarget1Interval("1000");
                                setTarget2Interval("1000");
                            }}>

                    </Button>

                    <Button className={"startSetup1"} text={"YDF_sorting"}
                            ButtonClassName={ydfSession ? "bwButten2-pressed" : "bwButten2"}
                            onClick={() => {
                                setScannerSession(false);
                                setWashSession(false);
                                setSizerSession(false);
                                setYdfSession(true);
                                setSessionTitle("YDF_sorting");
                                setSelectedSpecies(speciesList.find(({name}) => name === "ANO_YDF") || DEFAULT_SPECIES[0]);
                                setSelectedTarget1("male_fl");
                                setSelectedTarget2("male_nfl");
                                setTarget1Interval("");
                                setTarget2Interval("");
                            }}/>

                    <Button className={"startSetup1"} text={"wash session"}
                            ButtonClassName={washSession ? "bwButten1-pressed" : "bwButten1"}
                            onClick={() => {
                                setWashSession(!washSession);
                                setSizerSession(false);
                                setYdfSession(false);
                            }}
                    >
                    </Button>
                    <Button className={"startSetup1"} text={"sizer session"}
                            ButtonClassName={sizerSession ? "bwButten2-pressed" : "bwButten2"}
                            onClick={() => {
                                setSizerSession(!sizerSession);
                                setWashSession(false);
                                setYdfSession(false);
                            }}>
                    </Button>
                    </>}
                    {formats.map(format => <button key={format.name} type="button"
                        className="saved-session-format bwButten"
                        title={`Apply ${format.name} (${format.settings.selectedSpecies?.name || "no species"})`}
                        onClick={() => applyFormat(format)}>{format.name}</button>)}
                <button type="button" className="add-session-format" aria-label="Add session format"
                    title="Save current settings as a session format"
                    onClick={() => { setAddingFormat(true); setFormatError(""); }}>+</button>
                </div>

            </div>
            {addingFormat && <div className="session-format-backdrop">
                <div className="session-format-editor" role="dialog" aria-modal="true" aria-labelledby="session-format-heading"
                    onKeyDown={e => {
                        if (e.key === "Escape") setAddingFormat(false);
                        if (e.key === "Enter") { e.preventDefault(); saveFormat(); }
                    }}>
                    <h3 id="session-format-heading">Add session format</h3>
                    <p>Save the current form settings for future sessions in this browser.</p>
                    <label htmlFor="session-format-name">Format name</label>
                    <input id="session-format-name" autoFocus value={formatName}
                        onChange={e => { setFormatName(e.target.value); setFormatError(""); }}/>
                    {formatError && <p role="alert">{formatError}</p>}
                    <div className="session-format-actions">
                        <button type="button" onClick={() => setAddingFormat(false)}>Cancel</button>
                        <button type="button" disabled={!formatName.trim()} onClick={saveFormat}>Save format</button>
                    </div>
                </div>
            </div>}
        </div>


    </div>);
};
