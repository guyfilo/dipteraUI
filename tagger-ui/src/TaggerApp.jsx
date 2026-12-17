import React, {useEffect, useRef, useState} from "react";
import axios from "axios";
import {getKeyboardTag} from "./keyboardTag.js";
import "./style.css";
import ImageViewer from "./ImageViewer.jsx";

axios.defaults.baseURL = "http://100.76.177.32:5555";

function Progress({state}) {
    if (!state || typeof state.cur === "undefined") return null;
    const percent = state.total > 0 ? Math.round((state.tagged / state.total) * 100) : 0;
    return (
        <div className="session-progress">
            <div className="progress-caption"><span>Image <b>{state.cur + 1}</b> / {state.total}</span><span>{state.tagged} tagged <b>· {percent}%</b></span></div>
            <div className="progress-bar-container">
                <div className="progress-bar-fill" style={{width: `${percent}%`}}></div>
            </div>
        </div>
    );
}

const Toggle = ({label, value, onChange}) => (
    <label className="toggle-container" style={{display: "flex", alignItems: "center", gap:"5px"}}>
        <span className="toggle">
            <input
                type="checkbox"
                checked={value}
                onChange={e => onChange(e.target.checked)}
            />
            <span className="toggle-slider" />

        </span>
        <span>{label}</span>
    </label>

);

export default function TaggerApp() {
    const [subjects, setSubjects] = useState([]);
    const [subject, setSubject] = useState("");
    const [openSessions, setOpenSessions] = useState([]);
    const [selectedOpen, setSelectedOpen] = useState("");
    const [taggerName, setTaggerName] = useState("");
    const [sessionId, setSessionId] = useState(null);
    const [sessionInfo, setSessionInfo] = useState(null);
    const [imagePath, setImagePath] = useState(null);
    const [tag, setTag] = useState("");
    const [message, setMessage] = useState("");
    const [state, setState] = useState(null);
    const [warning, setWarning] = useState(null);
    const [, setNoImages] = useState(false);
    const [darkMode, setDarkMode] = useState(true);
    const [showPath, setShowPath] = useState(true);
    const [showInstructions, setShowInstructions] = useState(true);

    const [points, setPoints] = useState([]);
    const [review, setReview] = useState(null);
    const [reviewFilter, setReviewFilter] = useState('tagged');
    const [reviewIndex, setReviewIndex] = useState(0);
    const [reviewEditor, setReviewEditor] = useState(null);
    const [newReviewTag, setNewReviewTag] = useState('');
    const [busy, setBusy] = useState(false);
    const actionLock = useRef(false);
    const reviewImages = review ? review.images.filter(image => reviewFilter === 'all' || image.tags.length > 0) : [];
    const reviewImage = reviewImages[reviewIndex];
    const displayedPath = review ? reviewImage?.image_path : imagePath;

    useEffect(() => {
        setPoints([]);
    }, [imagePath]);


    useEffect(() => {
        document.body.classList.toggle("dark", darkMode);
        document.body.classList.toggle("light", !darkMode);
    }, [darkMode]);

    // -------------------- AUTO CONTINUE SESSION --------------------
    useEffect(() => {
        // On page load, try to resume the last session
        const savedSession = localStorage.getItem("tagger_session");
        if (savedSession) {
            const parsed = JSON.parse(savedSession);
            if (parsed.sessionId && parsed.taggerName) {
                // try to continue existing in-memory session
                axios.post("/api/session/continue", {session_id: parsed.sessionId})
                    .then(async (res) => {
                        setSessionId(res.data.session_id);
                        setTaggerName(parsed.taggerName);
                        setSubject(res.data.subject);
                        setSessionInfo(res.data.info);
                        // get current image
                        const next = await axios.get("/api/image/next", {params: {session_id: res.data.session_id}});
                        setImagePath(next.data.image_path);
                        await updateCurrentTag(res.data.session_id, next.data.image_path);
                        setMessage("Session auto-continued");
                    })
                    .catch((err) => {
                        console.warn("No session found in memory:", err);
                        localStorage.removeItem("tagger_session");
                    });
            }
        }
    }, []);


    useEffect(() => {
        axios.get("/api/subjects").then((res) => setSubjects(res.data));
        axios.get("/api/session/open").then((res) => setOpenSessions(res.data.sessions || []));

    }, [sessionId]);

    useEffect(() => {
        const handleKeyDown = async (e) => {
            if ((!imagePath && !review) || !sessionId || actionLock.current || e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey ||
                e.target.closest('input, select, textarea, button, [contenteditable="true"]')) return;
            const char = e.key;
            const keyboardTag = getKeyboardTag(e);

            if (char === "ArrowRight" || char === "ArrowLeft") {
                e.preventDefault();
                await nextImage(char === "ArrowRight" ? 1 : -1);
            } else if ((!review || reviewEditor) && (keyboardTag !== null || char === "Backspace" || char === "Delete")) {
                e.preventDefault();
                await writeTag(keyboardTag, char === "Backspace" || char === "Delete");
            }
        };
        window.addEventListener("keydown", handleKeyDown);
        return () => window.removeEventListener("keydown", handleKeyDown);
    }, [imagePath, sessionId, review, reviewIndex, reviewFilter, reviewEditor]);


    const startSession = async () => {
        if (!subject || !taggerName) {
            setWarning("Please fill in all fields");
            return;
        }
        try {
            const res = await axios.post("/api/session/create", {
                tagger_name: taggerName,
                subject: subject,
                skip_tagged_images: true,
            });
            setSessionId(res.data.session_id);
            setSessionInfo(res.data.info);
            const next = await axios.get("/api/image/next",
                {params: {session_id: res.data.session_id}});
            setImagePath(next.data.image_path);
            await updateCurrentTag(res.data.session_id, next.data.image_path);
            setMessage(next.data.msg);
            console.log(next);
            localStorage.setItem("tagger_session", JSON.stringify({
                sessionId: res.data.session_id,
                taggerName,
                subject
            }));
            return true;
        } catch (err) {
            // Make sure it's an axios error
            if (axios.isAxiosError(err) && err.response) {
                switch (err.response.status) {
                    case 410:               // <-- raised by your FastAPI endpoint
                        // “No Images To Tag”
                        console.log("All done – no more images");
                        // do whatever: set state, navigate away, show a toast, etc.
                        setNoImages(true);
                        return null;

                    case 404:
                        console.error("Session not found");
                        break;

                    default:
                        console.error(`Unexpected error (${err.response.status})`, err);
                }
            } else {
                console.error("Network / CORS / unknown error", err);
            }
            throw err;                 // re-throw if you want the caller to handle it
        }

    };

    const continueSession = async () => {
        if (!selectedOpen) {
            setWarning("Please select a session to continue");
            return;
        }
        try {
            const res = await axios.post("/api/session/continue",
                {session_id: selectedOpen});
            setSessionId(res.data.session_id);
            setSessionInfo(res.data.info);

            // Get next image & state for that session
            const next = await axios.get("/api/image/next", {params: {session_id: res.data.session_id}});
            setImagePath(next.data.image_path);
            await updateCurrentTag(res.data.session_id, next.data.image_path);
            localStorage.setItem("tagger_session", JSON.stringify({
                sessionId: res.data.session_id,
                taggerName,
                subject
            }));
            setMessage("Session continued");
        } catch (err) {
            console.error(err);
            setWarning("Failed to continue session");
        }
    };

    const nextImage = async (step = 1) => {
        if (actionLock.current || reviewEditor) return;
        if (review) {
            setReviewIndex(index => Math.max(0, Math.min(reviewImages.length - 1, index + step)));
            return;
        }
        actionLock.current = true;
        setBusy(true);
        const route = step === 1 ? "next" : "prev";
        try {
            const res = await axios.get(`/api/image/${route}`, {params: {session_id: sessionId}});
            setImagePath(res.data.image_path);
            setMessage(res.data.msg);
            console.log(res.data);
            await updateCurrentTag(sessionId, res.data.image_path);
            return true;
        } catch (err) {
            // Make sure it's an axios error
            if (axios.isAxiosError(err) && err.response) {
                switch (err.response.status) {
                    case 410:               // <-- raised by your FastAPI endpoint
                        // “No Images To Tag”
                        console.log("All done – no more images");
                        setNoImages(true);
                        // do whatever: set state, navigate away, show a toast, etc.
                        return null;

                    case 404:
                        console.error("Session not found");
                        break;

                    default:
                        console.error(`Unexpected error (${err.response.status})`, err);
                }
            } else {
                console.error("Network / CORS / unknown error", err);
            }
            setWarning("Could not change image. Please try again.");
        } finally {
            actionLock.current = false;
            setBusy(false);
        }
    };

    const updateCurrentTag = async (sessId = sessionId, imgPath = imagePath) => {
        const res = await axios.get("/api/image/get_tags", {
            params: {
                session_id: sessId,
                image_path: imgPath,
            },
        });

        const tags = res.data.tags || [];

        const textTags = [];
        const pointTags = [];

        for (const t of tags) {
            const p = parsePointTag(t);
            if (p) {
                pointTags.push(p);
                // textTags.push(t);
                textTags.push(`P(${p.nx.toFixed(2)},${p.ny.toFixed(2)})`);
            } else {
                textTags.push(t);
            }
        }

        setTag(textTags.join(", "));
        setPoints(pointTags);

        await updateState(sessId);
    };

    const writeTag = async (value, remove = false) => {
        if (reviewEditor && !actionLock.current) {
            setReviewEditor(editor => ({...editor, tags: remove ? [] : [...new Set([...editor.tags, value])]}));
            return;
        }
        if (!sessionId || !imagePath || review || actionLock.current) return;
        actionLock.current = true;
        setBusy(true);
        try {
            await axios.post('/api/image/tag', {session_id: sessionId, image_path: imagePath, tag: value, delete: remove});
            await updateCurrentTag();
        } catch (err) {
            console.error(err);
            setWarning('Could not update tags. Please try again.');
        } finally {
            actionLock.current = false;
            setBusy(false);
        }
    };

    const handleImageClick = ({nx, ny}) => writeTag(`(${nx.toFixed(5)}|${ny.toFixed(5)})`);

    const enterReview = async () => {
        if (actionLock.current) return;
        actionLock.current = true;
        setBusy(true);
        setWarning('');
        try {
            // Persist this session before reading the saved annotation snapshot.
            await saveSession(true);
            const reviewUrl = new URL('/api/review', axios.defaults.baseURL);
            reviewUrl.port = '5556';
            const response = await axios.get(reviewUrl.toString(), {params: {session_id: sessionId}, timeout: 30000});
            setReview(response.data);
            setReviewFilter('tagged');
            setReviewIndex(0);
        } catch (err) {
            console.error(err);
            setWarning('Could not open review. Your current image is unchanged. Please try again.');
        } finally {
            actionLock.current = false;
            setBusy(false);
        }
    };

    const reviewEndpoint = (route = '/api/review') => {
        const url = new URL(route, axios.defaults.baseURL);
        url.port = '5556';
        return url.toString();
    };

    const applyReviewSnapshot = (snapshot, path) => {
        const selected = snapshot.images.find(image => image.image_path === path);
        const filter = reviewFilter === 'tagged' && selected && !selected.tags.length ? 'all' : reviewFilter;
        const images = snapshot.images.filter(image => filter === 'all' || image.tags.length);
        setReview(snapshot);
        setReviewFilter(filter);
        setReviewIndex(Math.max(0, images.findIndex(image => image.image_path === path)));
        setReviewEditor(null);
        setNewReviewTag('');
    };

    const saveReviewTags = async () => {
        if (!reviewEditor || actionLock.current) return;
        actionLock.current = true;
        setBusy(true);
        setWarning('');
        try {
            const response = await axios.post(reviewEndpoint('/api/review/tags'), {
                session_id: sessionId, ...reviewEditor,
            }, {timeout: 30000});
            applyReviewSnapshot(response.data, reviewEditor.image_path);
            setMessage('Review changes saved');
        } catch (err) {
            const detail = err.response?.data?.detail;
            setWarning(typeof detail === 'string' ? detail : 'Could not save review changes. Your draft is still here.');
        } finally {
            actionLock.current = false;
            setBusy(false);
        }
    };

    const reloadReviewTags = async () => {
        if (actionLock.current) return;
        actionLock.current = true;
        setBusy(true);
        try {
            const response = await axios.get(reviewEndpoint(), {params: {session_id: sessionId}, timeout: 30000});
            applyReviewSnapshot(response.data, displayedPath);
            setWarning('');
            setMessage('Saved tags reloaded');
        } catch {
            setWarning('Could not reload saved tags. Your draft is still here.');
        } finally {
            actionLock.current = false;
            setBusy(false);
        }
    };

    const parsePointTag = (s) => {
        if (typeof s !== "string") return null;
        if (!s.startsWith("(") || !s.endsWith(")")) return null;

        const inner = s.slice(1, -1);
        const parts = inner.split("|");
        if (parts.length !== 2) return null;

        const nx = Number(parts[0]);
        const ny = Number(parts[1]);

        if (Number.isNaN(nx) || Number.isNaN(ny)) return null;

        return {nx, ny};
    };

    const updateState = async (sessId = sessionId) => {
        const res = await axios.get("/api/image/get_state", {
            params: {session_id: sessId}
        });
        setState(res.data.state);
    };

    const saveSession = async (silent = false) => {
        await axios.post("/api/session/save", sessionId, {
            headers: {'Content-Type': 'application/json'}
        });
        if (!silent) setMessage("Session saved");
    };

    const endSession = async () => {
        await axios.post("/api/session/exit", sessionId, {
            headers: {'Content-Type': 'application/json'}
        });
        localStorage.removeItem("tagger_session");
        setSessionId(null);
        setSessionInfo(null);
        setImagePath(null);
    };

    const parseImgPath = (path) => {
        if (typeof path !== "string") return null;

        const marker = "/data/";
        const idx = path.indexOf(marker);

        if (idx === -1) return path; // data not found

        return path.slice(idx + marker.length);
    };
    useEffect(() => {
        const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
        setDarkMode(prefersDark);
    }, []);



    const reviewTags = reviewEditor?.tags || reviewImage?.tags || [];
    const displayedPoints = review ? reviewTags.map(parsePointTag).filter(Boolean) : points;
    const displayedTag = review ? reviewTags.map(value => {
        const point = parsePointTag(value);
        return point ? `P(${point.nx.toFixed(2)},${point.ny.toFixed(2)})` : value;
    }).join(', ') : tag;

    return (
        <div className="tagger-container">
            <header className="app-header">
                <div className="app-brand"><img alt="" src="/diptera_logo.svg" className="logo"/><span>diptera <b> / Tagger</b></span></div>
                <button className="theme-button" onClick={() => setDarkMode(!darkMode)}>{darkMode ? 'Light Mode' : 'Dark Mode'}</button>
            </header>
            {!sessionId ? (
                    <div className="tagger-content">
                        <h2>Start or Continue Session</h2>
                        <h4>Start new session</h4>
                        tagger name:
                        <input
                            placeholder="Your Name"
                            value={taggerName}
                            onChange={(e) => setTaggerName(e.target.value)}
                        />
                        tagging subject:
                        <select value={subject} onChange={(e) => setSubject(e.target.value)}>
                            <option value="">Select Subject</option>
                            {subjects.map((s) => (
                                <option key={s} value={s}>{s}</option>
                            ))}
                        </select>
                        <button className="tagger-button" onClick={startSession}>Start</button>
                        <h4>Continue open session</h4>
                        <select
                            value={selectedOpen}
                            onChange={(e) => setSelectedOpen(e.target.value)}
                            style={{marginBottom: 10}}
                        >
                            <option value="">Select an open session</option>
                            {openSessions.map((s) => (
                                <option key={s.session_id} value={s.session_id}>
                                    {s.tagger_name} — {s.subject} ({s.progress.tagged}/{s.progress.total})
                                </option>
                            ))}
                        </select>
                        <button className="tagger-button" onClick={continueSession}>Continue</button>

                        {warning && <div className="tagger-warning">{warning}</div>}
                    </div>
                ) :
                (
                    <div className="tagger-content-session">


                        <div className="session-heading">
                            <div className="tagger-headline">
                                <div className="eyebrow">ANNOTATION WORKSPACE</div>
                                <h1 className="tagger-title">{subject || 'Image review'}</h1>
                                <div className="tagger-subtitle">Tagging as <strong>{taggerName || 'Current tagger'}</strong></div>
                            </div>
                            {review ? <div className="session-progress"><div className="progress-caption"><span>Review image <b>{reviewImages.length ? reviewIndex + 1 : 0}</b> / {reviewImages.length}</span><span>{reviewEditor ? 'Editing draft' : 'Browsing'}</span></div></div> : <Progress state={state}/> }
                        </div>
                        <div className="workspace-layout">
                            <main className="workspace-main">
                                {review && <div className="review-banner">
                                    <div><strong>Review saved annotations</strong><span>{reviewEditor ? 'Save or cancel your changes before moving to another image' : 'Your tagging position is preserved · Choose Edit tags to make changes'}</span></div>
                                    <label>Show <select disabled={busy || Boolean(reviewEditor)} aria-label="Review images" value={reviewFilter} onChange={e => {setReviewFilter(e.target.value); setReviewIndex(0);}}>
                                        <option value="tagged">Tagged images</option><option value="all">All images</option>
                                    </select></label>
                                    <button disabled={busy || Boolean(reviewEditor)} onClick={() => {setReview(null); setWarning('');}}>Return to tagging</button>
                                </div>}
                                {displayedPath && <ImageViewer
                                    key={`${sessionId}:${displayedPath}:${Boolean(review)}:${Boolean(reviewEditor)}`}
                                    src={`${axios.defaults.baseURL}/api/image/view?${new URLSearchParams({session_id: sessionId, image_path: displayedPath})}`}
                                    points={displayedPoints}
                                    readOnly={Boolean(review) && !reviewEditor}
                                    onPoint={handleImageClick}
                                />}
                                {review && !reviewImage && <div className="review-empty">No tagged images to review. Choose “All images” to browse this subject.</div>}
                                <div className="navigation-bar">
                                    <span className="navigation-hint">Move through images <kbd>←</kbd> <kbd>→</kbd></span>
                                    <div className="navigation-buttons">
                                        <button className="tagger-button" disabled={busy || Boolean(reviewEditor) || (review && reviewIndex === 0)} onClick={() => nextImage(-1)}>Prev</button>
                                        <button className="tagger-button primary-button" disabled={busy || Boolean(reviewEditor) || (review && reviewIndex >= reviewImages.length - 1)} onClick={() => nextImage(1)}>Next</button>
                                    </div>
                                </div>
                            </main>
                            <aside className="session-sidebar" aria-label="Session details">
                                <section className="detail-card">
                                    <div className="eyebrow">{reviewEditor ? 'EDIT TAGS · UNSAVED DRAFT' : review ? 'SAVED TAGS' : 'CURRENT TAGS'}</div>
                                    <div className={`tagger-tag ${displayedTag ? '' : 'empty-tags'}`}>{displayedTag || 'No tags yet'}</div>
                                    {review ? <>
                                        {reviewEditor ? <div className="review-editor">
                                            <p className="detail-hint">Editing <strong>{reviewEditor.source}</strong>. Only this session’s tags will change.</p>
                                            <div className="editable-tags">{reviewEditor.tags.map((value, index) => <button disabled={busy} key={index} aria-label={`Remove tag ${value}`} onClick={() => setReviewEditor(editor => ({...editor, tags: editor.tags.filter((_, i) => i !== index)}))}>{value} <span aria-hidden="true">×</span></button>)}</div>
                                            <form className="review-add-tag" onSubmit={e => {e.preventDefault(); const value = newReviewTag.trim(); if (value && !busy) {writeTag(value); setNewReviewTag('');}}}>
                                                <input aria-label="New review tag" placeholder="Add a text tag" maxLength={256} disabled={busy} value={newReviewTag} onChange={e => setNewReviewTag(e.target.value)}/>
                                                <button disabled={busy || !newReviewTag.trim()} type="submit">Add</button>
                                            </form>
                                            <p className="detail-hint">Click the image to add a point. Delete or Backspace clears all tags in this draft. Save changes applies your edits.</p>
                                            <button disabled={busy} onClick={() => writeTag(null, true)}>Clear all tags</button>
                                            <div className="session-actions">
                                                <button className="primary-button" disabled={busy} onClick={saveReviewTags}>Save changes</button>
                                                <button disabled={busy} onClick={() => {setReviewEditor(null); setNewReviewTag(''); setWarning('');}}>Cancel</button>
                                            </div>
                                            <button disabled={busy} onClick={reloadReviewTags}>Reload saved tags (discard draft)</button>
                                        </div> : <>
                                            <p className="detail-hint">Saved tags from {reviewImage?.sources.length || 0} session(s). Choose the session to edit.</p>
                                            {(reviewImage?.annotations || []).map(annotation => <div className="review-source" key={annotation.source}>
                                                <span>{annotation.source}</span>
                                                <button disabled={!annotation.editable || busy} onClick={() => {
                                                    setReviewEditor({source: annotation.source, revision: annotation.revision, image_path: displayedPath, tags: [...annotation.tags]});
                                                    setWarning(''); setMessage('');
                                                }}>Edit tags</button>
                                                {!annotation.editable && <p className="detail-hint">{annotation.reason}</p>}
                                            </div>)}
                                            <button className="review-refresh" disabled={busy} onClick={reloadReviewTags}>Reload saved tags</button>
                                        </>}
                                    </> : <>
                                        <p className="detail-hint">Click a point on the image or use a letter or number to add a tag.</p>
                                        <p className="detail-hint"><kbd>Delete</kbd> or <kbd>Backspace</kbd> removes all tags from the current image.</p>
                                    </>}
                                </section>
                                {(sessionInfo && showInstructions) && <section className="detail-card session_info">
                                    <h2>Instructions</h2><p>{sessionInfo}</p>
                                </section>}
                                <section className="detail-card">
                                    <h2>Display</h2>
                                    <Toggle label="Image path" value={showPath} onChange={setShowPath}/>
                                    {sessionInfo && <Toggle label="Instructions" value={showInstructions} onChange={setShowInstructions}/>}
                                    {showPath && <div className="image-path">{parseImgPath(displayedPath)}</div>}
                                </section>
                                {!review && <button disabled={busy} onClick={enterReview}>{busy ? 'Working…' : 'Review tagged images'}</button>}
                                {review?.unreadable_files?.length > 0 && <div className="tagger-warning" role="alert">{review.unreadable_files.length} saved annotation file(s) could not be read. Review may be incomplete.</div>}
                                <div className="session-actions">
                                    <button className="tagger-button" disabled={busy || Boolean(review)} onClick={() => saveSession(false)}>Save</button>
                                    <button className="tagger-button quiet-button" disabled={busy || Boolean(review)} onClick={endSession}>Exit Session</button>
                                </div>
                                {warning && <div className="tagger-warning" role="alert">{warning}</div>}
                                {message && <div className="tagger-message" role="status">{message}</div>}
                            </aside>
                        </div>
                    </div>
                )}
        </div>
    );
}
