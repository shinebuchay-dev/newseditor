import React, { useState, useEffect } from 'react';
import { auth, db, activeTemplates as defaultTemplates } from './firebase';
import Header from './components/Header';
import Editor from './components/Editor';
import Chat from './components/Chat';
import Modals from './components/Modals';
import './index.css';

function App() {
  const [user, setUser] = useState(null);
  const [isDarkMode, setIsDarkMode] = useState(localStorage.getItem('theme') === 'dark');
  const [onlineUsers, setOnlineUsers] = useState({});
  const [modals, setModals] = useState({ login: false, register: false, settings: false });
  const [activeTemplates, setActiveTemplates] = useState(defaultTemplates);

  // Theme Toggle
  useEffect(() => {
    if (isDarkMode) {
      document.body.classList.add('dark-mode');
      localStorage.setItem('theme', 'dark');
    } else {
      document.body.classList.remove('dark-mode');
      localStorage.setItem('theme', 'light');
    }
  }, [isDarkMode]);

  const toggleTheme = () => setIsDarkMode(!isDarkMode);

  // Auth & Presence Listener
  useEffect(() => {
    const authUnsub = auth.onAuthStateChanged(currentUser => {
      setUser(currentUser);
      if (currentUser) {
        // Presence Logic
        const myPresenceRef = db.ref('presence/' + currentUser.uid);
        db.ref('.info/connected').on('value', snap => {
          if (snap.val() === true) {
            myPresenceRef.set(true);
            myPresenceRef.onDisconnect().remove();
          }
        });

        // Load Templates
        db.ref('users/' + currentUser.uid).on('value', snap => {
          if (snap.exists()) {
            const d = snap.val();
            if (d.mm_format || d.en_format) {
              setActiveTemplates({
                mm: d.mm_format || defaultTemplates.mm,
                en: d.en_format || defaultTemplates.en
              });
            }
          }
        });
      } else {
        setActiveTemplates(defaultTemplates);
      }
    });

    return () => authUnsub();
  }, []);

  // Global Connection Counter & Online Users
  useEffect(() => {
    // Logic for connection count is handled in Header independently or here.
    // But we need onlineUsers for Chat.
    const presenceRef = db.ref('presence');
    const listener = presenceRef.on('value', snap => {
      setOnlineUsers(snap.val() || {});
    });
    return () => presenceRef.off('value', listener);
  }, []);

  // Global Connected Ref (Anonymous count) is handled in local header mostly, but good to have global too
  useEffect(() => {
    const connectionsRef = db.ref('connections');
    const connectedRef = db.ref('.info/connected');
    const listener = connectedRef.on('value', snap => {
      if (snap.val() === true) {
        const con = connectionsRef.push();
        con.onDisconnect().remove();
        con.set(true);
      }
    });
    return () => connectedRef.off('value', listener);
  }, []);

  return (
    <>
      <Header
        user={user}
        toggleTheme={toggleTheme}
        isDarkMode={isDarkMode}
        openModal={(name) => setModals(prev => ({ ...prev, [name]: true }))}
        setModals={setModals}
      />

      <Editor
        user={user}
        activeTemplates={activeTemplates}
      />

      <Chat
        user={user}
        onlineUsers={onlineUsers}
      />

      <Modals
        modalState={modals}
        setModals={setModals}
        user={user}
        activeTemplates={activeTemplates}
        setActiveTemplates={setActiveTemplates}
      />
    </>
  );
}

export default App;
