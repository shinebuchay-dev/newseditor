import React, { useState, useEffect, useRef, Suspense } from 'react';
import { db, auth } from '../firebase';
import firebase from 'firebase/compat/app';

const EmojiPicker = React.lazy(() => import('emoji-picker-react'));

const getColorFromString = (str) => {
    if (!str) return '#cbd5e1';
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
        hash = str.charCodeAt(i) + ((hash << 5) - hash);
    }
    const h = Math.abs(hash) % 360;
    return `hsl(${h}, 65%, 45%)`;
};

export default function Chat({ user, onlineUsers }) {
    const [isOpen, setIsOpen] = useState(false);
    const [mode, setMode] = useState('green'); // 'green' or 'red'
    const [activeRedRoom, setActiveRedRoom] = useState(localStorage.getItem('activeRedRoom'));
    const [messages, setMessages] = useState([]);
    const [inputText, setInputText] = useState('');
    const [showEmojiPicker, setShowEmojiPicker] = useState(false);
    const [unreadPublic, setUnreadPublic] = useState(0);
    const [unreadPrivate, setUnreadPrivate] = useState(0);
    const [redTab, setRedTab] = useState('create'); // 'create' or 'join'

    // Refs to track last seen timestamps
    const publicLastSeen = useRef(Date.now());
    const privateLastSeen = useRef(Date.now());
    const messagesEndRef = useRef(null);

    // Load active red room on mount
    useEffect(() => {
        const stored = localStorage.getItem('activeRedRoom');
        if (stored) setActiveRedRoom(stored);
    }, []);

    // Public Chat Listener (for badges and messages)
    useEffect(() => {
        const ref = db.ref('public_chat');
        // For badges: listen to last added
        const listener = ref.limitToLast(1).on('child_added', snap => {
            const msg = snap.val();
            if (!msg || !auth.currentUser || msg.uid === auth.currentUser.uid) return;
            if (msg.timestamp > publicLastSeen.current) {
                if (isOpen && mode === 'green') {
                    publicLastSeen.current = msg.timestamp;
                } else {
                    setUnreadPublic(prev => prev + 1);
                }
            }
        });

        return () => ref.off('child_added', listener);
    }, [isOpen, mode]);

    // Private Chat Listener
    useEffect(() => {
        if (!activeRedRoom) return;
        const ref = db.ref(`private_rooms/${activeRedRoom}/messages`);
        const listener = ref.limitToLast(1).on('child_added', snap => {
            const msg = snap.val();
            if (!msg || !auth.currentUser || msg.uid === auth.currentUser.uid) return;
            if (msg.timestamp > privateLastSeen.current) {
                if (isOpen && mode === 'red') {
                    privateLastSeen.current = msg.timestamp;
                } else {
                    setUnreadPrivate(prev => prev + 1);
                }
            }
        });
        return () => ref.off('child_added', listener);
    }, [activeRedRoom, isOpen, mode]);

    // Load Messages when chat is open
    useEffect(() => {
        if (!isOpen) return;

        let ref;
        if (mode === 'green') {
            ref = db.ref('public_chat');
            publicLastSeen.current = Date.now();
            setUnreadPublic(0);
        } else if (mode === 'red' && activeRedRoom) {
            ref = db.ref(`private_rooms/${activeRedRoom}/messages`);
            privateLastSeen.current = Date.now();
            setUnreadPrivate(0);
        } else {
            setMessages([]);
            return;
        }

        const listener = ref.orderByChild('timestamp').limitToLast(50).on('value', snap => {
            const data = snap.val();
            const now = Date.now();
            const THREE_DAYS = 3 * 24 * 60 * 60 * 1000;
            const validMessages = [];

            if (data) {
                Object.entries(data).forEach(([key, val]) => {
                    if (now - val.timestamp <= THREE_DAYS) {
                        validMessages.push({ id: key, ...val });
                    }
                });
            }
            setMessages(validMessages);
            scrollToBottom();
        });

        return () => ref.off('value', listener);
    }, [isOpen, mode, activeRedRoom]);

    const scrollToBottom = () => {
        setTimeout(() => messagesEndRef.current?.scrollIntoView({ behavior: "smooth" }), 100);
    };

    const toggleChat = (targetMode) => {
        if (isOpen && mode === targetMode) {
            setIsOpen(false);
        } else {
            setMode(targetMode);
            setIsOpen(true);
        }
    };

    const sendMessage = () => {
        if (!inputText.trim() || !user) return;
        const initial = (user.displayName || "U").charAt(0).toUpperCase();
        const payload = {
            text: inputText.trim(),
            uid: user.uid,
            initial: initial,
            timestamp: firebase.database.ServerValue.TIMESTAMP
        };

        if (mode === 'green') {
            db.ref('public_chat').push(payload);
        } else if (mode === 'red' && activeRedRoom) {
            db.ref(`private_rooms/${activeRedRoom}/messages`).push(payload);
        }
        setInputText('');
        setShowEmojiPicker(false);
    };

    const onEmojiClick = (emojiObject) => {
        setInputText(prevInput => prevInput + emojiObject.emoji);
    };

    const deleteMessage = (msgId) => {
        if (!window.confirm("Delete?")) return;
        const path = mode === 'green' ? 'public_chat' : `private_rooms/${activeRedRoom}/messages`;
        db.ref(path).child(msgId).remove();
    };

    const createRoom = async () => {
        const name = document.getElementById('createRoomName').value.trim();
        const code = document.getElementById('createPasscode').value.trim();
        if (!name || code.length !== 4) return alert("Invalid Input");

        const userSnap = await db.ref(`users/${user.uid}/active_room`).once('value');
        if (userSnap.exists()) return alert("Already in a room");

        const roomSnap = await db.ref(`private_rooms/${name}`).once('value');
        if (roomSnap.exists()) return alert("Name Taken");

        await db.ref().update({
            [`private_rooms/${name}`]: { passcode: code, owner: user.uid, createdAt: firebase.database.ServerValue.TIMESTAMP },
            [`users/${user.uid}/active_room`]: name
        });

        enterRedRoom(name);
    };

    const joinRoom = async () => {
        const name = document.getElementById('joinRoomName').value.trim();
        const code = document.getElementById('joinPasscode').value.trim();

        const snap = await db.ref(`private_rooms/${name}`).once('value');
        if (snap.exists() && snap.val().passcode === code) {
            await db.ref(`users/${user.uid}/active_room`).set(name);
            enterRedRoom(name);
        } else {
            alert("Invalid Room or Passcode");
        }
    };

    const enterRedRoom = (name) => {
        setActiveRedRoom(name);
        localStorage.setItem('activeRedRoom', name);
    };

    const leaveRedRoom = async () => {
        if (user) {
            await db.ref(`users/${user.uid}/active_room`).remove();
        }
        localStorage.removeItem('activeRedRoom');
        setActiveRedRoom(null);
    };

    const deleteRedRoom = async () => {
        if (!window.confirm("Delete Room?")) return;
        await db.ref(`private_rooms/${activeRedRoom}`).remove();
        await db.ref(`users/${user.uid}/active_room`).remove();
        leaveRedRoom();
    };

    const shareRoom = () => {
        navigator.clipboard.writeText(`${window.location.origin}?room=${activeRedRoom}`);
        alert("Link Copied");
    };

    return (
        <>
            <div className="chat-fab-container">
                {user && (
                    <div id="redFab" className="chat-fab red-fab" onClick={() => toggleChat('red')} title="Secret Room" style={{ display: 'flex', background: '#ef4444' }}>
                        <i className="fa-solid fa-user-secret"></i>
                        {unreadPrivate > 0 && <span className="notification-badge" style={{ display: 'flex' }}>{unreadPrivate}</span>}
                    </div>
                )}
                <div id="chatFab" className="chat-fab" onClick={() => toggleChat('green')} title="Public Chat">
                    <i className="fa-solid fa-comment-dots"></i>
                    {unreadPublic > 0 && <span className="notification-badge" style={{ display: 'flex' }}>{unreadPublic}</span>}
                </div>
            </div>

            {isOpen && (
                <div className="chat-container" style={{ display: 'flex' }}>
                    <div className="chat-header" style={{ background: mode === 'red' ? '#ef4444' : 'var(--primary)', position: 'sticky', top: 0, zIndex: 100, flexShrink: 0 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <span>{mode === 'green' ? 'Community Chat' : (activeRedRoom ? `Secret: ${activeRedRoom}` : 'Secret Room Setup')}</span>
                        </div>
                        <div style={{ display: 'flex', gap: '15px', alignItems: 'center' }}>
                            {mode === 'red' && activeRedRoom && (
                                <>
                                    <i className="fa-solid fa-share-nodes" style={{ cursor: 'pointer' }} onClick={shareRoom} title="Share"></i>
                                    <i className="fa-solid fa-right-from-bracket" style={{ cursor: 'pointer' }} onClick={leaveRedRoom} title="Leave"></i>
                                    <i className="fa-solid fa-trash-can" style={{ cursor: 'pointer' }} onClick={deleteRedRoom} title="Delete"></i>
                                </>
                            )}
                            <i className="fa-solid fa-xmark" style={{ cursor: 'pointer' }} onClick={() => setIsOpen(false)}></i>
                        </div>
                    </div>

                    {mode === 'red' && !activeRedRoom ? (
                        <div id="redEntryArea" style={{ display: 'flex' }}>
                            <div className="red-tabs">
                                <button className={`red-tab-btn ${redTab === 'create' ? 'active' : ''}`} onClick={() => setRedTab('create')}>Create Room</button>
                                <button className={`red-tab-btn ${redTab === 'join' ? 'active' : ''}`} onClick={() => setRedTab('join')}>Join Room</button>
                            </div>
                            {redTab === 'create' ? (
                                <div className="red-tab-content active">
                                    <p style={{ textAlign: 'center', fontSize: '0.9rem', color: 'var(--text-muted)' }}>တစ်ယောက်လျှင် အခန်း ၁ ခန်းသာ ဖန်တီးခွင့်ရှိပါသည်။</p>
                                    <input type="text" id="createRoomName" className="form-control" placeholder="Room Name (New)" />
                                    <input type="password" id="createPasscode" className="form-control" placeholder="4-Digit Passcode" maxLength="4" />
                                    <button className="btn btn-copy" style={{ background: '#ef4444', borderColor: '#ef4444', width: '100%' }} onClick={createRoom}>Create & Enter</button>
                                </div>
                            ) : (
                                <div className="red-tab-content active">
                                    <p style={{ textAlign: 'center', fontSize: '0.9rem', color: 'var(--text-muted)' }}>သူငယ်ချင်းများ ဖန်တီးထားသော အခန်းထဲသို့ ဝင်ရောက်ပါ။</p>
                                    <input type="text" id="joinRoomName" className="form-control" placeholder="Room Name" />
                                    <input type="password" id="joinPasscode" className="form-control" placeholder="Enter Passcode" maxLength="4" />
                                    <button className="btn btn-copy" style={{ background: '#ef4444', borderColor: '#ef4444', width: '100%' }} onClick={joinRoom}>Join Secret Room</button>
                                </div>
                            )}
                        </div>
                    ) : (
                        <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
                            <div className="chat-messages">
                                {messages.map(msg => {
                                    const isMe = user && msg.uid === user.uid;
                                    const isOnline = onlineUsers && onlineUsers[msg.uid];
                                    return (
                                        <div key={msg.id} className={`chat-row ${isMe ? 'me' : 'others'}`}>
                                            {!isMe && (
                                                <div className="avatar-wrapper">
                                                    <div className="chat-avatar" style={{ backgroundColor: getColorFromString(msg.uid), color: 'white' }}>{msg.initial}</div>
                                                    {isOnline && <div className="user-online-dot" style={{ display: 'block' }}></div>}
                                                </div>
                                            )}
                                            {isMe && (
                                                <i className="fa-solid fa-trash delete-btn" onClick={() => deleteMessage(msg.id)} style={{ alignSelf: 'center', marginRight: '5px' }}></i>
                                            )}
                                            <div className="chat-bubble">{msg.text}</div>
                                            {(!isMe && user) && (
                                                <i className="fa-solid fa-trash delete-btn" onClick={() => deleteMessage(msg.id)} style={{ alignSelf: 'center', marginLeft: '5px' }}></i>
                                            )}
                                            {isMe && (
                                                <div className="avatar-wrapper">
                                                    <div className="chat-avatar" style={{ backgroundColor: getColorFromString(msg.uid), color: 'white' }}>{msg.initial}</div>
                                                    {isOnline && <div className="user-online-dot" style={{ display: 'block' }}></div>}
                                                </div>
                                            )}
                                        </div>
                                    );
                                })}
                                <div ref={messagesEndRef} />
                            </div>
                            <div className="chat-input-area" style={{ position: 'relative' }}>
                                {showEmojiPicker && (
                                    <div style={{ position: 'absolute', bottom: '100%', right: '10px', zIndex: 1000, marginBottom: '10px' }}>
                                        <Suspense fallback={<div style={{padding: '20px', background: 'var(--card-bg)', borderRadius: '12px', border: '1px solid var(--border)'}}>Loading emojis...</div>}>
                                            <EmojiPicker
                                                onEmojiClick={onEmojiClick}
                                                theme="light"
                                                width={280}
                                                height={320}
                                                searchDisabled={true}
                                                skinTonesDisabled={true}
                                                previewConfig={{ showPreview: false }}
                                                style={{ boxShadow: '0 5px 20px rgba(0,0,0,0.15)', border: '1px solid var(--border)', borderRadius: '12px' }}
                                            />
                                        </Suspense>
                                    </div>
                                )}
                                <input
                                    type="text"
                                    className="form-control"
                                    style={{ marginBottom: 0 }}
                                    placeholder={user ? "Type a message..." : "Login to chat..."}
                                    value={inputText}
                                    onChange={e => setInputText(e.target.value)}
                                    onKeyDown={e => {
                                        if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
                                            e.preventDefault();
                                            sendMessage();
                                        }
                                    }}
                                    disabled={!user}
                                />
                                <button className="btn" style={{ padding: '0 15px', background: 'transparent', border: '1px solid var(--border)', marginLeft: '5px' }} onClick={() => setShowEmojiPicker(prev => !prev)} disabled={!user}>
                                    <i className="fa-regular fa-face-smile"></i>
                                </button>
                                <button className="btn btn-copy" style={{ padding: '0 15px', marginLeft: '5px' }} onClick={sendMessage} disabled={!user}>
                                    <i className="fa-solid fa-paper-plane"></i>
                                </button>
                            </div>
                        </div>
                    )}
                </div>
            )}
        </>
    );
}
