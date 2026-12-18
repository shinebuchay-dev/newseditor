import React, { useState, useEffect } from 'react';
import { auth, db } from '../firebase';

export default function Header({ user, toggleTheme, isDarkMode, openModal, setModals }) {
    const [dateTime, setDateTime] = useState({ date: '...', time: '...' });
    const [liveCount, setLiveCount] = useState('...');

    useEffect(() => {
        const updateDateTime = () => {
            const d = new Date();
            const ms = ["ဇန်နဝါရီ", "ဖေဖော်ဝါရီ", "မတ်", "ဧပြီ", "မေ", "ဇွန်", "ဇူလိုင်", "ဩဂုတ်", "စက်တင်ဘာ", "အောက်တိုဘာ", "နိုဝင်ဘာ", "ဒီဇင်ဘာ"];
            const ds = ["တနင်္ဂနွေ", "တနင်္လာ", "အင်္ဂါ", "ဗုဒ္ဓဟူး", "ကြာသပတေး", "သောကြာ", "စနေ"];
            const toMM = n => n.toString().replace(/\d/g, d => "၀၁၂၃၄၅၆၇၈၉"[d]);

            const h = d.getHours() % 12 || 12;
            const m = d.getMinutes();
            const s = d.getSeconds();
            const ampm = d.getHours() >= 12 ? 'ညနေ' : 'နံနက်';

            setDateTime({
                date: `${ms[d.getMonth()]} ${toMM(d.getDate())} ရက် ${toMM(d.getFullYear())} (${ds[d.getDay()]})`,
                time: `${ampm} ${toMM(h)} နာရီ ${toMM(m)} မိနစ် ${toMM(s)} စက္ကန့်`
            });
        };

        updateDateTime();
        const interval = setInterval(updateDateTime, 1000);
        return () => clearInterval(interval);
    }, []);

    useEffect(() => {
        const connectionsRef = db.ref('connections');
        const listener = connectionsRef.on('value', snap => {
            setLiveCount(snap.numChildren());
        });
        return () => connectionsRef.off('value', listener);
    }, []);

    return (
        <header className="app-header">
            <a href="/" className="brand">
                <img id="logo" src="https://editor.shinebuchay.com/Access/001.png" alt="Logo" onError={(e) => { e.target.style.display = 'none' }} />
                <div className="brand-text">
                    <h1>Make Your News</h1>
                    <span>Professional News Editor</span>
                </div>
            </a>
            <div className="header-center">
                <div className="date-display">{dateTime.date}</div>
                <div className="time-display">{dateTime.time}</div>
            </div>
            <div className="header-right">
                <button className="theme-btn" onClick={toggleTheme} title="Toggle Day/Night Mode">
                    <i id="themeIcon" className={isDarkMode ? "fa-solid fa-sun" : "fa-solid fa-moon"}></i>
                </button>

                {!user ? (
                    <button className="btn btn-copy" onClick={() => setModals(prev => ({ ...prev, login: true }))}>Login</button>
                ) : (
                    <div className="user-section" style={{ display: 'flex' }}>
                        <div className="profile-icon" onClick={() => setModals(prev => ({ ...prev, settings: true }))} title="Settings">
                            {user.displayName ? user.displayName.charAt(0).toUpperCase() : 'U'}
                        </div>
                        <span className="username-display">{user.displayName || 'User'}</span>
                        <button className="settings-btn" onClick={() => setModals(prev => ({ ...prev, settings: true }))} title="Settings">
                            <i className="fa-solid fa-gear"></i>
                        </button>
                    </div>
                )}

                <div className="live-badge" title="Active Users">
                    <span className="pulse-dot"></span> <span>{liveCount}</span>
                </div>
            </div>
        </header>
    );
}
