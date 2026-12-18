import React, { useEffect, useRef, useState } from 'react';
import { db, auth } from '../firebase';
import '../backup.css';

const cleanOldHtml = (str) => {
    if (!str || !str.includes('<')) return str;
    let text = str.replace(/<\/p>\s*<p>/gi, '\n');
    text = text.replace(/<br\s*\/?>/gi, '\n');
    text = text.replace(/<[^>]*>?/gm, '');
    return text.replace(/&nbsp;/g, ' ');
};

export default function Editor({ user, activeTemplates }) {
    const editorRef = useRef(null);
    const overlayRef = useRef(null);
    const [backups, setBackups] = useState([]);
    const [showBackups, setShowBackups] = useState(true);
    const [content, setContent] = useState('');
    const [fontSize, setFontSize] = useState(18);
    const debounceTimer = useRef(null);

    const updateStats = (text = '') => {
        const charCount = text.replace(/\n| /g, '').length;
        const wordCount = text.trim() === '' ? 0 : text.trim().split(/\s+/).length;

        const wordEl = document.getElementById('word-count');
        const charEl = document.getElementById('char-count');
        if (wordEl) wordEl.innerText = wordCount + ' Words';
        if (charEl) charEl.innerText = charCount + ' Characters';
    };

    const handleTextChange = (e) => {
        const text = e.target.value;
        setContent(text);
        updateStats(text);

        if (debounceTimer.current) clearTimeout(debounceTimer.current);
        debounceTimer.current = setTimeout(() => {
            localStorage.setItem('editorContent', text);
        }, 2000);
    };

    const handleScroll = (e) => {
        if (overlayRef.current) {
            overlayRef.current.scrollTop = e.target.scrollTop;
            overlayRef.current.scrollLeft = e.target.scrollLeft;
        }
    };

    // Force safe parsing of html if needed
    const safeClean = (str) => {
        if (!str || typeof str !== 'string') return str || '';
        return str.includes('<') ? cleanOldHtml(str) : str;
    };

    useEffect(() => {
        // Run ONLY ONCE at mount
        let savedContent = localStorage.getItem('editorContent');
        if (savedContent) {
            savedContent = safeClean(savedContent);

            if (savedContent.trim().length > 0) {
                const newBackup = {
                    id: Date.now(),
                    timestamp: Date.now(),
                    content: savedContent
                };

                let existing = [];
                try {
                    existing = JSON.parse(localStorage.getItem('editorBackups') || '[]');
                } catch (e) {
                    existing = [];
                }

                // Prevent duplicate consecutive backups
                if (existing.length === 0 || existing[0].content !== savedContent) {
                    const updated = [newBackup, ...existing];
                    localStorage.setItem('editorBackups', JSON.stringify(updated));
                }
            }
            setContent('');
            updateStats('');
            localStorage.removeItem('editorContent');
        } else {
            setContent('');
            updateStats('');
        }

        const handleBeforeUnload = () => {
            if (editorRef.current && editorRef.current.value && editorRef.current.value.trim().length > 0) {
                localStorage.setItem('editorContent', editorRef.current.value);
            }
        };
        window.addEventListener('beforeunload', handleBeforeUnload);

        // Load backups into state immediately
        const loadBackups = () => {
            try {
                const raw = localStorage.getItem('editorBackups');
                if (raw) {
                    let list = JSON.parse(raw);
                    const now = Date.now();
                    const oneDay = 24 * 60 * 60 * 1000;
                    list = list.filter(b => (now - b.timestamp) < oneDay);
                    list = list.map(b => ({ ...b, content: safeClean(b.content) }));
                    setBackups(list);
                    localStorage.setItem('editorBackups', JSON.stringify(list));
                }
            } catch (e) {
                console.error('Backup load error:', e);
            }
        };
        loadBackups();

        return () => window.removeEventListener('beforeunload', handleBeforeUnload);
    }, []);

    useEffect(() => {
        if (user && user.uid) {
            db.ref('users/' + user.uid).on('value', snap => {
                if (snap.exists()) {
                    const d = snap.val();
                    if (d.fontSize) {
                        setFontSize(Number(d.fontSize));
                        localStorage.setItem('editorFontSize', d.fontSize);
                    }
                }
            });
        } else {
            const savedFontSize = localStorage.getItem('editorFontSize');
            if (savedFontSize) {
                setFontSize(Number(savedFontSize));
            }
        }
    }, [user]);

    const changeFontSize = (dir) => {
        let newSize = fontSize + (dir * 2);
        if (newSize < 12) newSize = 12;
        setFontSize(newSize);
        localStorage.setItem('editorFontSize', newSize);
        if (user) db.ref('users/' + user.uid).update({ fontSize: newSize });
    };

    const copyContent = (e) => {
        const text = content || '';
        navigator.clipboard.writeText(text).then(() => {
            const btn = e.target.closest('button');
            if (btn) {
                const originalHtml = btn.innerHTML;
                btn.innerHTML = `<i class="fa-solid fa-check"></i> Copied!`;
                setTimeout(() => btn.innerHTML = originalHtml, 1500);
            }
        });
    };

    const searchSelectedText = () => {
        const textarea = editorRef.current;
        if (!textarea) return;

        const start = textarea.selectionStart;
        const end = textarea.selectionEnd;
        if (start !== end) {
            const text = textarea.value.substring(start, end);
            if (text && text.trim().length > 0) {
                window.open('https://www.google.com/search?q=' + encodeURIComponent(text.trim()));
            } else {
                alert("Please select text to search.");
            }
        } else {
            alert("Please select text to search.");
        }
    };

    const pasteContent = async () => {
        const textarea = editorRef.current;
        if (!textarea) return;
        textarea.focus();
        try {
            const pastedText = await navigator.clipboard.readText();
            const start = textarea.selectionStart;
            const end = textarea.selectionEnd;
            const newText = content.substring(0, start) + pastedText + content.substring(end);
            setContent(newText);
            updateStats(newText);
            setTimeout(() => {
                textarea.selectionStart = textarea.selectionEnd = start + pastedText.length;
            }, 0);
            if (debounceTimer.current) clearTimeout(debounceTimer.current);
            localStorage.setItem('editorContent', newText);
        } catch (err) {
            alert("Please use Ctrl+V / Cmd+V to paste.");
        }
    };

    const appendTemplate = (type) => {
        const textarea = editorRef.current;
        if (!textarea) return;
        textarea.focus();
        const text = activeTemplates[type] || "";
        const start = textarea.selectionStart;
        const end = textarea.selectionEnd;
        const insertBlock = (content.length > 0 ? "\n" + text : text);
        const newText = content.substring(0, start) + insertBlock + content.substring(end);
        setContent(newText);
        updateStats(newText);
        setTimeout(() => {
            textarea.selectionStart = textarea.selectionEnd = start + insertBlock.length;
        }, 0);
        if (debounceTimer.current) clearTimeout(debounceTimer.current);
        localStorage.setItem('editorContent', newText);
    };

    const reset = () => {
        if (debounceTimer.current) clearTimeout(debounceTimer.current);
        if (content.trim().length > 0) {
            const newBackup = {
                id: Date.now(),
                timestamp: Date.now(),
                content: content
            };
            const existing = JSON.parse(localStorage.getItem('editorBackups') || '[]');
            const updated = [newBackup, ...existing];
            localStorage.setItem('editorBackups', JSON.stringify(updated));
            setBackups(updated);
        }
        localStorage.removeItem('editorContent');
        setContent('');
        updateStats('');
    };

    const restoreBackup = (backup) => {
        if (!editorRef.current) return;
        if (window.confirm("Restore this backup? Current text will be replaced.")) {
            setContent(backup.content);
            setShowBackups(false);
            updateStats(backup.content);

            if (debounceTimer.current) clearTimeout(debounceTimer.current);
            localStorage.setItem('editorContent', backup.content);
        }
    };

    const deleteBackup = (e, id) => {
        e.stopPropagation();
        if (window.confirm("Delete this backup?")) {
            const newList = backups.filter(b => b.id !== id);
            setBackups(newList);
            localStorage.setItem('editorBackups', JSON.stringify(newList));
        }
    };

    const clearAllBackups = (e) => {
        e.stopPropagation();
        if (window.confirm("Are you sure you want to delete ALL backups?")) {
            setBackups([]);
            localStorage.removeItem('editorBackups');
        }
    };

    const formatTime = (ts) => {
        return new Date(ts).toLocaleString('en-US', {
            month: 'short',
            day: 'numeric',
            hour: 'numeric',
            minute: 'numeric',
            hour12: true
        });
    };

    const handleWrapperClick = (e) => {
        if (e.target.closest('button') || e.target.closest('textarea') || e.target.closest('.backup-list')) return;
        if (editorRef.current) editorRef.current.focus();
    };

    return (
        <div className="main-wrapper" onClick={handleWrapperClick}>
            <div className="editor-card" style={{ marginLeft: '10px' }}>
                <nav className="toolbar" id="mainToolbar">
                    <div style={{ display: 'flex', gap: '10px' }}>
                        <button className="btn btn-copy" onClick={copyContent}><i className="fa-regular fa-copy"></i> Copy Text</button>
                        <button className="btn" onClick={searchSelectedText}><i className="fa-solid fa-magnifying-glass"></i> Search</button>
                        <button className="btn" onClick={pasteContent}><i className="fa-solid fa-paste"></i> Paste</button>
                    </div>
                    <div style={{ display: 'flex', gap: '10px', marginLeft: 'auto' }}>
                        <button className="btn btn-format" onClick={() => appendTemplate('mm')}>MM Format</button>
                        <button className="btn btn-format" onClick={() => appendTemplate('en')}>EN Format</button>
                        <button className="btn" onClick={reset}><i className="fa-solid fa-rotate-right"></i> Reset</button>
                    </div>
                </nav>
                <div className="editor-area" style={{ padding: '0', height: '100%', position: 'relative' }}>

                    {/* Synchronized Transparent Data Layer for GREEN DOTS mapping each line exactly */}
                    <div
                        ref={overlayRef}
                        className="bullet-overlay"
                        style={{
                            position: 'absolute',
                            top: 0, left: 0, right: 0, bottom: 0,
                            padding: '30px 40px 30px 50px',
                            fontFamily: 'inherit',
                            fontSize: `${fontSize}px`,
                            lineHeight: '1.8',
                            whiteSpace: 'pre-wrap',
                            wordWrap: 'break-word',
                            color: 'transparent',
                            pointerEvents: 'none',
                            overflowY: 'auto',
                            overflowX: 'hidden',
                            zIndex: 1,
                            scrollbarWidth: 'none',
                            msOverflowStyle: 'none'
                        }}
                    >
                        {content.split('\n').map((line, i) => (
                            <div key={i} className={`bullet-line ${line.trim().length === 0 ? 'empty-line' : 'active-line'}`} style={{ position: 'relative' }}>
                                {line || ' '}
                            </div>
                        ))}
                    </div>

                    <textarea
                        ref={editorRef}
                        value={content}
                        onChange={handleTextChange}
                        onScroll={handleScroll}
                        placeholder="ခေါင်းစဉ် နှင့် သတင်းအကြောင်းအရာများကို ဤနေရာတွင် ရေးသားပါ..."
                        style={{
                            position: 'relative',
                            zIndex: 2,
                            width: '100%',
                            height: '100%',
                            minHeight: '400px',
                            border: 'none',
                            outline: 'none',
                            resize: 'none',
                            padding: '30px 40px 30px 50px',
                            background: 'transparent',
                            color: 'var(--text-main)',
                            fontFamily: 'inherit',
                            fontSize: `${fontSize}px`,
                            lineHeight: '1.8',
                            whiteSpace: 'pre-wrap'
                        }}
                    ></textarea>
                </div>
                <footer className="status-footer">
                    <span id="word-count">0 Words</span>
                    <span id="footer-msg" style={{ fontSize: '0.75rem' }}>
                        {user ? <><i className="fa-solid fa-heart" style={{ color: 'var(--primary)' }}></i> အသုံးပြုပေးတဲ့အတွက် ကျေးဇူးတင်ပါသည်။</> : <><i className="fa-regular fa-lightbulb"></i> မိတ်ဆွေတို့ သတင်းဌာနမှ Format နှင့်အသုံးပြုရန် Login ဝင်ပေးပါ။</>}
                    </span>
                    <span id="char-count">0 Characters</span>
                </footer>
            </div>

            <div className="side-floater">
                <div className="tools-box">
                    <button className="size-btn" onClick={() => changeFontSize(1)}>+</button>
                    <div style={{ width: '20px', height: '1px', background: 'var(--border)' }}></div>
                    <button className="size-btn" onClick={() => changeFontSize(-1)}>−</button>
                </div>

                {backups.length > 0 && (
                    <div style={{ marginTop: '15px', position: 'relative' }}>
                        <div className="tools-box" onClick={() => setShowBackups(!showBackups)} style={{ cursor: 'pointer' }} title="Backups">
                            <i className="fa-solid fa-clock-rotate-left" style={{ color: 'var(--text-muted)' }}></i>
                        </div>
                        {showBackups && (
                            <div className="backup-list">
                                <div style={{ padding: '8px', borderBottom: '1px solid var(--border)', textAlign: 'center' }}>
                                    <button onClick={clearAllBackups} style={{ background: 'transparent', border: 'none', color: '#ff4d4f', fontSize: '0.8rem', cursor: 'pointer', fontWeight: 'bold' }}>
                                        <i className="fa-solid fa-trash-can" style={{ marginRight: '5px' }}></i> Clear All Backups
                                    </button>
                                </div>
                                {backups.map(b => (
                                    <div key={b.id} className="backup-item" onClick={() => restoreBackup(b)}>
                                        <div className="backup-info">
                                            <span>Backup</span>
                                            <small>{formatTime(b.timestamp)}</small>
                                        </div>
                                        <i className="fa-solid fa-trash backup-delete" onClick={(e) => deleteBackup(e, b.id)} title="Delete"></i>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
}
