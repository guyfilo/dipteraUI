import EndWashDialog from "../components/EndSession/EndWashDialog.jsx";
import "../components/HandleStop/style.css";
import React, {createContext, useCallback, useEffect, useRef, useState} from "react";

const SERVERS = {
    israel: {
        name: "Israel Site",
        API_BASE: "http://office.tailb282fd.ts.net:8000",
        WS_BASE: "ws://office.tailb282fd.ts.net:8000"
    },
    burkina: {
        name: "Burkina Site",
        API_BASE: "http://sorter-burkina.tailb282fd.ts.net:8000",
        WS_BASE: "ws://sorter-burkina.tailb282fd.ts.net:8000"
    },
    local: {
        name: "Local UI Host",
        API_BASE: `http://${window.location.hostname}:8000`,
        WS_BASE: `ws://${window.location.hostname}:8000`
    }
};

export const DataContext = createContext();

const getServerKey = () => {
    const urlParams = new URLSearchParams(window.location.search);
    const key = urlParams.get("site");
    return key === "burkina" ? "burkina" : key === "israel" ? "israel" : "local";
};

const isSudoMode = () => {
    const urlParams = new URLSearchParams(window.location.search);
    return urlParams.get("sudo") === "true";
};

const getSudoParam = () => {
    return isSudoMode() ? "true" : "false";
}

export const DataProvider = ({ children }) => {
    const serverKey = getServerKey();
    const server = SERVERS[serverKey];
    const { API_BASE, WS_BASE } = server;

    const [data, setData] = useState({});
    const [taggerData, setTaggerData] = useState({});
    const [inventory, setInventory] = useState({});
    const {available_machines: availableMachines = [], sorting_types: machineSortingTypes = {}} = inventory;
    const [sessions, setSessions] = useState({});
    const [connected, setConnected] = useState(false);
    const socketRef = useRef(null);
    const [washFailures, setWashFailures] = useState({});
    const seenWashFailures = useRef(new Set());
    const [dismissedWash, setDismissedWash] = useState({});

    // Keep the instruction visible even after the ended session row disappears.
    const rememberWashFailure = (machineId, error) => {
        if (typeof error !== "string" || !error.includes("Wash aborted because input bottle ")) return;
        const key = JSON.stringify([machineId, error]);
        if (seenWashFailures.current.has(key)) return;
        seenWashFailures.current.add(key);
        setWashFailures(prev => ({...prev, [key]: {machineId, error}}));
    };

    const fetchFullState = async () => {
        const res = await fetch(`${API_BASE}/api/state/full?sudo=${getSudoParam()}`);
        const json = await res.json();
        setData(prev => {
            const merged = {};

            for (const [machineId, newMachine] of Object.entries(json.machines)) {
                const existing = prev[machineId] || {};
                merged[machineId] = {
                    ...newMachine,
                    bg_images: existing.bg_images || {}  // preserve existing bg_images
                };
            }

            return merged;
        });
        for (const [machineId, machine] of Object.entries(json.machines)) {
            rememberWashFailure(machineId, machine.error);
        }
        setSessions(json.sessions);
    };
    const fetchSessionsState = async () => {
        const res = await fetch(`${API_BASE}/api/state/full?sudo=${getSudoParam()}`);
        const json = await res.json();
        setSessions(json.sessions);
    };

    const sendEmail = async (formData) => {
        return await fetch(`${API_BASE}/api/send-email`, {
            method: "POST",
            body: formData,
        });
    };

    useEffect(() => {
        let isDisposed = false;
        let fetchInterval = null;
        let reconnectTimer = null;

        const clearFetchInterval = () => {
            if (fetchInterval !== null) {
                clearInterval(fetchInterval);
                fetchInterval = null;
            }
        };

        const connectWebSocket = () => {
            if (isDisposed) return;

            const sudo = isSudoMode();
            const url = new URL(`${WS_BASE}/ws`, window.location.origin);
            if (sudo) url.searchParams.set("sudo", "true");

            const socket = new WebSocket(url.toString());
            socketRef.current = socket;

            socket.onopen = async () => {
                if (isDisposed) return;

                console.log(`✅ WebSocket connected to ${WS_BASE}`);
                setConnected(true);

                try {
                    await fetchFullState();
                } catch (err) {
                    console.error("❌ Failed to fetch full state:", err);
                }

                if (isDisposed || socketRef.current !== socket) return;

                clearFetchInterval();
                fetchInterval = setInterval(async () => {
                    if (isDisposed) return;
                    try {
                        await fetchSessionsState();
                    } catch (err) {
                        console.error("❌ Periodic state fetch failed:", err);
                    }
                }, 10000);
            };

            socket.onmessage = (event) => {
                if (isDisposed) return;

                const update = JSON.parse(event.data);
                rememberWashFailure(update.machine_id, update.error);

            if (update?.machine_id === "tagger") {
                if (update.remove) {
                    setTaggerData(null);
                } else {
                    setTaggerData(update);
                }
                return;
            }

            // Only update if bg_images exists and is non-empty
            const bgImages = update.bg_images;
            if (!bgImages || Object.keys(bgImages).length === 0) {
                setData(prev => {
                    const machineId = update.machine_id;
                    const existingMachine = prev[machineId] || {};

                    return {
                        ...prev,
                        [machineId]: {
                            ...existingMachine,
                            ...update,
                        }
                    };
                });
                return;
            }


            setData(prev => {
                const machineId = update.machine_id;
                const existingMachine = prev[machineId] || {};
                const existingBgImages = existingMachine.bg_images || {};

                const mergedBgImages = { ...existingBgImages };

                for (const cam in bgImages) {
                    const newImage = bgImages[cam];

                    if (!Array.isArray(mergedBgImages[cam])) {
                        mergedBgImages[cam] = [];
                    }

                    if (typeof newImage === "string" || (newImage && typeof newImage === "object" && !Array.isArray(newImage))) {
                        mergedBgImages[cam].push(newImage);
                    } else {
                        console.warn(`⚠️ Unexpected image format for cam '${cam}':`, newImage);
                    }
                }

                return {
                    ...prev,
                    [machineId]: {
                        ...existingMachine,
                        ...update,
                        bg_images: mergedBgImages
                    }
                };
            });
            };

            socket.onerror = (err) => {
                if (isDisposed) return;
                console.warn("⚠️ WebSocket error:", err);
                socket.close();
            };

            socket.onclose = () => {
                clearFetchInterval();
                if (isDisposed) return;

                console.warn("🔌 WebSocket closed, retrying...");
                setConnected(false);
                reconnectTimer = setTimeout(connectWebSocket, 2000);
            };
        };

        connectWebSocket();

        return () => {
            isDisposed = true;
            clearFetchInterval();
            if (reconnectTimer !== null) {
                clearTimeout(reconnectTimer);
                reconnectTimer = null;
            }

            const socket = socketRef.current;
            socketRef.current = null;
            socket?.close();
        };
    }, [serverKey]);
    const answerEndWash = async (machineId, promptId, action) => {
        const response = await fetch(API_BASE + "/api/command", {
            method: "POST", headers: {"Content-Type": "application/json"},
            body: JSON.stringify({command: "wash_end_session", machines: [machineId], sessions: [],
                kwargs: {action, prompt_id: promptId}}),
        });
        if (!response.ok) throw new Error("Command failed");
    };

    const clearImages = (machineId) => {
        setData(prev => {
            if (!prev[machineId]) return prev;

            return {
                ...prev,
                [machineId]: {
                    ...prev[machineId],
                    bg_images: {}  // clear all cams
                }
            };
        });
    };

    const createSession = async (sessionData) => {
        console.log("session_data", sessionData);
        const res = await fetch(`${API_BASE}/api/session/create`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(sessionData),
        });
        const data = await res.json();
        if (!res.ok) throw new Error("Session creation failed");
        setSessions(prev => ({ ...prev, [sessionData.session_id]: sessionData }));
        return data;
    };

    const endSession = async (session_id) => {
        const res = await fetch(`${API_BASE}/api/session/end`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ session_id }),
        });
        return res.json();
    };

    const getErrors = async (machine_id) => {
        console.log("errors machine_id", machine_id);
        const res = await fetch(`${API_BASE}/api/state/errors/?machine_id=${machine_id}`);
        const json = await res.json();
        return json.errors;
    }

    const removeMachine = async (session_id, machine_id) => {
        const res = await fetch(`${API_BASE}/api/session/remove_machine`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ session_id, machine_id }),
        });
        return res.json();
    };

    const restart_machines = async (machines) => {
        const res = await fetch(`${API_BASE}/api/machines/restart`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ machines }),
        });
        return res.json();
    };

    const sendCommand = async (command, machines, sessions, kwargs = {}) => {
        const res = await fetch(`${API_BASE}/api/command`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ command, machines, sessions, kwargs }),
        });
        return res.json();
    };

    const fetchAvailableMachines = async () => {
        const res = await fetch(`${API_BASE}/api/machines/available`);
        const json = await res.json();
        setInventory(json);
        return json;
    };

    const refreshState = async () => {
        await fetch(`${API_BASE}/api/state/refresh_jetson`, { method: "POST" });
    }

    const [reports, setReports] = useState([]);
    const [chartsDataMap, setChartsDataMap] = useState({});

    const [reportsLoading, setReportsLoading] = useState(false);
    const [reportsError, setReportsError] = useState(null);
    const [reportsProgress, setReportsProgress] = useState({loaded: 0, total: 0});
    const reportsRequest = useRef(null);

    const fetchReports = () => {
        if (reportsRequest.current) return reportsRequest.current;
        const request = (async () => {
            setReportsLoading(true);
            setReportsError(null);
            let reader;
            try {
                const response = await fetch(`${API_BASE}/api/reports?stream=true&batch_size=25`);
                if (!response.ok) throw new Error('Failed to load reports');
                reader = response.body.getReader();
                const decoder = new TextDecoder();
                let pending = '';
                let result = null;
                let complete = false;
                const consume = (line) => {
                    if (!line.trim()) return;
                    const message = JSON.parse(line);
                    if (message.type === 'error') throw new Error(message.message);
                    if (message.type === 'metadata') {
                        result = {reports: {}, machines: message.machines, dates: message.dates, lines: message.lines};
                        setReports(result);
                        setChartsDataMap({});
                        setReportsProgress({loaded: 0, total: message.total});
                    } else if (message.type === 'reports') {
                        result = {...result, reports: {...result.reports, ...message.reports}};
                        setReports(result);
                        setReportsProgress(prev => ({...prev, loaded: Object.keys(result.reports).length}));
                    } else if (message.type === 'complete') {
                        complete = true;
                    }
                };
                while (true) {
                    const {value, done} = await reader.read();
                    pending += decoder.decode(value, {stream: !done});
                    const lines = pending.split('\n');
                    pending = lines.pop();
                    lines.forEach(consume);
                    if (done) break;
                }
                consume(pending);
                if (!complete || !result) throw new Error('Report download interrupted. Please retry.');
                return result;
            } catch (error) {
                setReportsError(error.message);
                return null;
            } finally {
                if (reader) {
                    await reader.cancel().catch(() => {});
                    reader.releaseLock();
                }
                setReportsLoading(false);
                reportsRequest.current = null;
            }
        })();
        reportsRequest.current = request;
        return request;
    };

    const editSessionMetadata = async (sessionId, changes) => {
        const response = await fetch(`${API_BASE}/api/sessions/${encodeURIComponent(sessionId)}/metadata`, {
            method: "PATCH", headers: {"Content-Type": "application/json"}, body: JSON.stringify(changes),
        });
        if (!response.ok) {
            const error = await response.json().catch(() => ({}));
            throw new Error(typeof error.detail === "string" ? error.detail : "Could not save session details.");
        }
        await response.json();
        setReports(previous => {
            if (!previous?.reports?.[sessionId]) return previous;
            const updated = {...previous.reports, [sessionId]: {...previous.reports[sessionId],
                session_info: {...previous.reports[sessionId].session_info, ...changes}}};
            return {...previous, reports: updated,
                lines: [...new Set(Object.values(updated).map(r => r.session_info.specie).filter(Boolean))].sort()};
        });
    };

     const fetchChartsData = async (sessionId) =>{
        if (chartsDataMap[sessionId]) {
            return chartsDataMap[sessionId];
        }

        const response = await fetch(`${API_BASE}/api/charts?session_id=${sessionId}`);
        if (!response.ok) {
            throw new Error("Failed to fetch chart data");
        }

        const data = await response.json();

        setChartsDataMap(prev => ({ ...prev, [sessionId]: data }));
        return data;
    }

    const fetchSessionNotebooks = useCallback(async (signal) => {
        const response = await fetch(`${API_BASE}/api/session-notebooks`, {signal});
        if (!response.ok) throw new Error('Could not load session notebooks. Please retry.');
        return response.json();
    }, [API_BASE]);

    const fetchSessionNotebook = useCallback(async (sessionId, signal) => {
        const response = await fetch(`${API_BASE}/api/sessions/${encodeURIComponent(sessionId)}/notebook`, {signal});
        if (!response.ok) throw new Error('Could not load session notes. Please retry.');
        return response.json();
    }, [API_BASE]);

    const addSessionComment = useCallback(async (sessionId, text, author, options = {}) => {
        const response = await fetch(`${API_BASE}/api/sessions/${encodeURIComponent(sessionId)}/notes`, {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({text, author, ...options}),
        });
        if (!response.ok) throw new Error('Note could not be saved. Your text is still here; please retry.');
        return response.json();
    }, [API_BASE]);

    const getTimeline = async (machine_id) => {
        const res = await fetch(`${API_BASE}/api/machines/${machine_id}/timeline`);
        const json = await res.json();
        return json;
    };

    const addTimelineEvent = async (event) => {
        const res = await fetch(`${API_BASE}/api/machines/timeline/event`, {
            method: "POST",
            headers: {"Content-Type": "application/json"},
            body: JSON.stringify(event),
        });

        return await res.json();
    };

    const editTimelineEvent = async (payload) => {
        const res = await fetch(`${API_BASE}/api/machines/timeline/event`, {
            method: "PUT",
            headers: {"Content-Type": "application/json"},
            body: JSON.stringify(payload),
        });

        return await res.json();
    };

    useEffect(() => {
        fetchAvailableMachines();
    }, [serverKey]);

    // An exited host cannot answer a pending prompt. Keep the warning
    // visible without blocking the dashboard or sending a command.
    const waiting = Object.entries(data).filter(([, machine]) =>
        machine.session_id && machine.end_wash_prompt?.status === "waiting");
    const promptKey = machine => JSON.stringify([serverKey, machine.session_id, machine.end_wash_prompt.id]);
    const stopped = waiting.filter(([id, machine]) =>
        machine.machine_state === "Killed" && dismissedWash[id] !== promptKey(machine));

    return (
        <DataContext.Provider value={{
            API_BASE,
            liveData: data,
            refreshState,
            taggerData,
            availableMachines,
            machineSortingTypes,
            isSudoMode,
            createSession,
            endSession,
            sendCommand,
            fetchAvailableMachines,
            sessions,
            sendEmail,
            restart_machines,
            removeMachine,
            serverName: server.name,
            clearImages,
            getErrors,
            reports,
            fetchReports,
            editSessionMetadata,
            reportsLoading,
            reportsError,
            reportsProgress,
            fetchChartsData,
            chartsDataMap,
            fetchSessionNotebooks,
            fetchSessionNotebook,
            addSessionComment,
            getTimeline,
            addTimelineEvent,
            editTimelineEvent,
        }}>
            {(stopped.length > 0 || Object.keys(washFailures).length > 0) && (
                <aside aria-label="Wash failures" style={{position: "fixed", bottom: "1rem", right: "1rem", zIndex: 10000,
                    maxWidth: "32rem", maxHeight: "50vh", overflowY: "auto", padding: "1rem", background: "white",
                    color: "black", border: "2px solid var(--warnning-red)"}}>
                    {stopped.map(([id, machine]) => {
                        const prompt = machine.end_wash_prompt;
                        const key = promptKey(machine);
                        const bottle = {clean_water: "clean-water", larvae_water: "larvae-water"}[prompt.bottle];
                        return <div key={id}>
                            <p role="alert"><strong>{id}: wash aborted.</strong> The {bottle || "input"} bottle reported empty.
                                The machine program has exited. The wash is incomplete.</p>
                            <button type="button" onClick={() => setDismissedWash(prev => ({...prev, [id]: key}))}>
                                Dismiss warning
                            </button>
                        </div>;
                    })}
                    {Object.entries(washFailures).map(([key, failure]) => (
                        <div key={key}>
                            <p role="alert"><strong>{failure.machineId}: </strong>{failure.error}</p>
                            <button type="button" onClick={() => setWashFailures(prev => {
                                const next = {...prev};
                                delete next[key];
                                return next;
                            })}>Dismiss</button>
                        </div>
                    ))}
                </aside>
            )}
            {waiting.filter(([, machine]) => machine.machine_state !== "Killed")
                .map(([machineId, machine]) => (
                    <div className="master-stop-overlay" key={machineId}>
                        <EndWashDialog key={machine.end_wash_prompt.id} machineId={machineId}
                                       machine={machine} onAnswer={answerEndWash}/>
                    </div>
                ))}
            {children}
        </DataContext.Provider>
    );
};
