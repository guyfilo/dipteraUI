import React, {useContext, useEffect, useState} from 'react';
import {DataContext} from '../../communication/DataContext.jsx';
import './style.css';

async function readJson(url, signal) {
    const response = await fetch(url, {signal});
    const body = await response.json();
    if (!response.ok) throw new Error(body.detail || 'Unable to load images');
    return body;
}

export function ImageBrowser() {
    const {API_BASE} = useContext(DataContext);
    const base = `${API_BASE}/api/image-browser`;
    const [hosts, setHosts] = useState([]);
    const [machine, setMachine] = useState('');
    const [host, setHost] = useState('');
    const machines = [...new Set(hosts.map(item => item.machine))]
        .sort((a, b) => a.localeCompare(b, undefined, {numeric: true}));
    const machineHosts = hosts.filter(item => item.machine === machine);
    const [path, setPath] = useState('');
    const [offset, setOffset] = useState(0);
    const [listing, setListing] = useState({entries: [], total: 0});
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);
    const [revision, setRevision] = useState(0);
    const [thumbnails, setThumbnails] = useState({});
    const [selected, setSelected] = useState(null);
    const [previewError, setPreviewError] = useState(false);
    const imageUrl = (name, thumbnail) => `${base}/image?${new URLSearchParams({host, path: [path, name].filter(Boolean).join('/'), thumbnail})}`;
    const navigate = (next) => {setPath(next); setOffset(0); setSelected(null);};

    useEffect(() => {
        const controller = new AbortController();
        readJson(`${base}/hosts`, controller.signal).then(data => {
            setHosts(data.hosts); setMachine(''); setHost(''); navigate('');
        }).catch(e => {if (e.name !== 'AbortError') setError(e.message);});
        return () => controller.abort();
    }, [base]);

    useEffect(() => {
        if (!host) {
            setListing({entries: [], total: 0}); setThumbnails({}); setLoading(false);
            return;
        }
        const controller = new AbortController();
        const urls = [];
        setLoading(true); setError(''); setListing({entries: [], total: 0}); setThumbnails({});
        readJson(`${base}/entries?${new URLSearchParams({host, path, offset})}`, controller.signal)
            .then(async data => {
                if (controller.signal.aborted) return;
                setListing(data); setLoading(false);
                const pending = data.entries.filter(item => !item.directory);
                // Two workers overlap transfers, leaving capacity for navigation/full previews.
                const loadThumbnails = async () => {
                    while (pending.length) {
                        const entry = pending.shift();
                        if (controller.signal.aborted) break;
                        try {
                            let response;
                            for (let attempt = 0; attempt < 3; attempt++) {
                                response = await fetch(imageUrl(entry.name, true), {signal: controller.signal});
                                if (response.status !== 503) break;
                                await new Promise(resolve => setTimeout(resolve, 300 * (attempt + 1)));
                                if (controller.signal.aborted) return;
                            }
                            if (!response.ok) throw new Error('Preview unavailable');
                            const blob = await response.blob();
                            if (controller.signal.aborted) break;
                            const url = URL.createObjectURL(blob); urls.push(url);
                            setThumbnails(prev => ({...prev, [entry.name]: url}));
                        } catch (e) {
                            if (controller.signal.aborted) break;
                            setThumbnails(prev => ({...prev, [entry.name]: 'error'}));
                        }
                    }
                };
                await Promise.all([loadThumbnails(), loadThumbnails()]);
            }).catch(e => {if (e.name !== 'AbortError') {setError(e.message); setLoading(false);}});
        return () => {controller.abort(); urls.forEach(URL.revokeObjectURL);};
    }, [base, host, path, offset, revision]);

    useEffect(() => {
        if (!selected) return;
        const key = e => {if (e.key === 'Escape') setSelected(null);};
        window.addEventListener('keydown', key);
        return () => window.removeEventListener('keydown', key);
    }, [selected]);

    return <section className="image-browser">
        <h2>Image browser</h2>
        <div className="image-browser-toolbar">
            <label>Machine <select value={machine} onChange={e => {
                setMachine(e.target.value); setHost(''); setError(''); navigate('');
            }}>
                <option value="">Choose machine</option>
                {machines.map(id => <option key={id} value={id}>{id}</option>)}
            </select></label>
            <label>Host <select value={host} disabled={!machine} onChange={e => {setHost(e.target.value); setError(''); navigate('');}}>
                <option value="">Choose host</option>
                {machineHosts.map(item => <option key={item.id} value={item.id}>{item.unit} ({item.address})</option>)}
            </select></label>
            <button onClick={() => setRevision(value => value + 1)} disabled={!host || loading}>Refresh</button>
        </div>
        <nav aria-label="Image folder" className="image-browser-toolbar">
            <button onClick={() => navigate('')}>pics</button>
            {path.split('/').filter(Boolean).map((part, index, parts) => <React.Fragment key={index}>
                <span>/</span><button onClick={() => navigate(parts.slice(0, index + 1).join('/'))}>{part}</button>
            </React.Fragment>)}
        </nav>
        {error && <p role="alert">{error}</p>}
        {loading && <p role="status">Loading folder…</p>}
        {!error && !host && <p>{machine ? 'Choose a host to browse its images.' : 'Choose a machine, then a host to browse images.'}</p>}
        {host && !loading && !error && !listing.entries.length && <p>No folders or supported images here.</p>}
        <div className="image-browser-grid">
            {listing.entries.map(entry => <button className="image-browser-card" key={entry.name}
                onClick={() => entry.directory ? navigate([path, entry.name].filter(Boolean).join('/')) : (setSelected(entry.name), setPreviewError(false))}>
                {entry.directory ? <span className="image-browser-folder">📁</span> :
                    thumbnails[entry.name] && thumbnails[entry.name] !== 'error' ? <img src={thumbnails[entry.name]} alt={entry.name}/> :
                        <span>{thumbnails[entry.name] === 'error' ? 'Preview unavailable' : 'Loading preview…'}</span>}
                <span>{entry.name}</span>
            </button>)}
        </div>
        <div className="image-browser-toolbar">
            <button disabled={!offset || loading} onClick={() => setOffset(value => Math.max(0, value - 48))}>Previous</button>
            <span>{listing.total ? `${offset + 1}–${Math.min(offset + 48, listing.total)} of ${listing.total}` : '0 entries'}</span>
            <button disabled={offset + 48 >= listing.total || loading} onClick={() => setOffset(value => value + 48)}>Next</button>
        </div>
        {selected && <div className="image-browser-overlay" role="dialog" aria-modal="true" aria-label={selected} onClick={() => setSelected(null)}>
            <div onClick={e => e.stopPropagation()}>
                <button autoFocus onClick={() => setSelected(null)}>Close preview (Esc)</button>
                <p>{selected}</p>
                {previewError ? <p role="alert">Unable to preview this image. It may be unavailable or exceed the preview limits.</p> :
                    <img src={imageUrl(selected, false)} alt={selected} onError={() => setPreviewError(true)}/>}
            </div>
        </div>}
    </section>;
}
