import React, { useState, useEffect } from 'react';
import { auth, db } from '../firebase';

export default function Modals({ modalState, setModals, user, activeTemplates, setActiveTemplates }) {
    const [loginEmail, setLoginEmail] = useState('');
    const [loginPass, setLoginPass] = useState('');

    const [regName, setRegName] = useState('');
    const [regEmail, setRegEmail] = useState('');
    const [regPass, setRegPass] = useState('');

    const [settingsTab, setSettingsTab] = useState('templates');
    const [tempMM, setTempMM] = useState('');
    const [tempEN, setTempEN] = useState('');

    const [updateName, setUpdateName] = useState('');
    const [newPass, setNewPass] = useState('');
    const [confirmPass, setConfirmPass] = useState('');

    useEffect(() => {
        if (activeTemplates) {
            setTempMM(activeTemplates.mm || '');
            setTempEN(activeTemplates.en || '');
        }
        if (user) {
            setUpdateName(user.displayName || '');
        }
    }, [activeTemplates, user, modalState.settings]);

    const close = () => setModals({ login: false, register: false, settings: false });

    const handleLogin = async () => {
        try {
            await auth.signInWithEmailAndPassword(loginEmail, loginPass);
            close();
            setLoginPass('');
        } catch (e) {
            alert(e.message);
        }
    };

    const handleRegister = async () => {
        try {
            const res = await auth.createUserWithEmailAndPassword(regEmail, regPass);
            await res.user.updateProfile({ displayName: regName });
            await db.ref('users/' + res.user.uid).set({ username: regName });
            close();
        } catch (e) {
            alert(e.message);
        }
    };

    const handleForgotPassword = () => {
        if (!loginEmail) return alert("Enter email first");
        auth.sendPasswordResetEmail(loginEmail).then(() => alert("Reset email sent")).catch(e => alert(e.message));
    };

    const saveTemplates = async () => {
        if (!user) return;
        await db.ref('users/' + user.uid).update({ mm_format: tempMM, en_format: tempEN });
        // Updates usually sync back via auth listener, but we can optimistically set it too if we want
        alert("Saved!");
        close();
    };

    const updateUsername = async () => {
        if (!user) return;
        await user.updateProfile({ displayName: updateName });
        alert("Updated!");
    };

    const changePassword = async () => {
        if (newPass !== confirmPass) return alert("Passwords mismatch");
        if (newPass.length < 6) return alert("Min 6 chars");
        try {
            await user.updatePassword(newPass);
            alert("Success");
            setNewPass('');
            setConfirmPass('');
        } catch (e) {
            alert(e.message);
        }
    };

    const logout = async () => {
        localStorage.removeItem('activeRedRoom');
        await auth.signOut();
        close();
        window.location.reload();
    };

    const deleteAccount = async () => {
        if (window.confirm("Permanently Delete?")) {
            await user.delete();
            window.location.reload();
        }
    };

    if (modalState.login) {
        return (
            <div className="modal-overlay" style={{ display: 'flex' }}>
                <div className="modal-box" style={{ height: 'auto', padding: 0, textAlign: 'center' }}>
                    <div className="modal-header">
                        <div className="modal-title">Welcome Back</div>
                        <div className="close-btn" onClick={close}>&times;</div>
                    </div>
                    <div style={{ padding: '40px' }}>
                        <input type="email" className="form-control" placeholder="Email" value={loginEmail} onChange={e => setLoginEmail(e.target.value)} onKeyDown={e => e.key === 'Enter' && handleLogin()} />
                        <input type="password" className="form-control" placeholder="Password" value={loginPass} onChange={e => setLoginPass(e.target.value)} onKeyDown={e => e.key === 'Enter' && handleLogin()} />
                        <button className="btn btn-copy" style={{ width: '100%', height: '40px' }} onClick={handleLogin}>Login</button>
                        <div style={{ marginTop: '20px', display: 'flex', justifyContent: 'space-between', fontSize: '0.9rem' }}>
                            <a href="#" onClick={handleForgotPassword} style={{ color: 'var(--text-muted)', textDecoration: 'none' }}>Forgot Password?</a>
                            <a href="#" onClick={() => setModals({ login: false, register: true, settings: false })} style={{ color: 'var(--primary)', fontWeight: 'bold', textDecoration: 'none' }}>Create New Account</a>
                        </div>
                    </div>
                </div>
            </div>
        );
    }

    if (modalState.register) {
        return (
            <div className="modal-overlay" style={{ display: 'flex' }}>
                <div className="modal-box" style={{ height: 'auto', padding: 0, textAlign: 'center' }}>
                    <div className="modal-header">
                        <div className="modal-title">Create Account</div>
                        <div className="close-btn" onClick={close}>&times;</div>
                    </div>
                    <div style={{ padding: '40px' }}>
                        <input type="text" className="form-control" placeholder="Name" value={regName} onChange={e => setRegName(e.target.value)} onKeyDown={e => e.key === 'Enter' && handleRegister()} />
                        <input type="email" className="form-control" placeholder="Email" value={regEmail} onChange={e => setRegEmail(e.target.value)} onKeyDown={e => e.key === 'Enter' && handleRegister()} />
                        <input type="password" className="form-control" placeholder="Password" value={regPass} onChange={e => setRegPass(e.target.value)} onKeyDown={e => e.key === 'Enter' && handleRegister()} />
                        <button className="btn btn-copy" style={{ width: '100%', height: '40px' }} onClick={handleRegister}>Sign Up</button>
                    </div>
                </div>
            </div>
        );
    }

    if (modalState.settings && user) {
        return (
            <div className="modal-overlay" style={{ display: 'flex' }}>
                <div className="modal-box">
                    <div className="modal-header">
                        <div className="modal-title">Settings</div>
                        <div className="close-btn" onClick={close}>&times;</div>
                    </div>
                    <div className="modal-tabs">
                        <button className={`tab-btn ${settingsTab === 'templates' ? 'active' : ''}`} onClick={() => setSettingsTab('templates')}>Templates</button>
                        <button className={`tab-btn ${settingsTab === 'profile' ? 'active' : ''}`} onClick={() => setSettingsTab('profile')}>Profile</button>
                    </div>
                    <div className="modal-body">
                        {settingsTab === 'templates' ? (
                            <div className="tab-content active" style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                                <div style={{ background: 'var(--bg-body)', padding: '20px', borderRadius: '12px', border: '1px solid var(--border)' }}>
                                    <label style={{ fontWeight: 600, color: 'var(--text-muted)', fontSize: '0.85rem', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '10px', display: 'block' }}>Myanmar Footer</label>
                                    <textarea className="form-control" rows="5" value={tempMM} onChange={e => setTempMM(e.target.value)} style={{ marginBottom: 0, resize: 'vertical' }}></textarea>
                                </div>
                                <div style={{ background: 'var(--bg-body)', padding: '20px', borderRadius: '12px', border: '1px solid var(--border)' }}>
                                    <label style={{ fontWeight: 600, color: 'var(--text-muted)', fontSize: '0.85rem', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '10px', display: 'block' }}>English Footer</label>
                                    <textarea className="form-control" rows="5" value={tempEN} onChange={e => setTempEN(e.target.value)} style={{ marginBottom: 0, resize: 'vertical' }}></textarea>
                                </div>
                                <button className="btn btn-copy" style={{ width: '100%', height: '45px', fontWeight: 600 }} onClick={saveTemplates}>
                                    <i className="fa-solid fa-floppy-disk" style={{ marginRight: '8px' }}></i> Save Changes
                                </button>
                            </div>
                        ) : (
                            <div className="tab-content active" style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                                {/* User Info Section */}
                                <div style={{ background: 'var(--bg-body)', padding: '20px', borderRadius: '12px', border: '1px solid var(--border)' }}>
                                    <div style={{ marginBottom: '20px' }}>
                                        <label style={{ fontWeight: 600, color: 'var(--text-muted)', fontSize: '0.85rem', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '10px', display: 'block' }}>Email Address</label>
                                        <input type="email" className="form-control" value={user.email || ''} disabled style={{ backgroundColor: 'var(--border)', color: 'var(--text-muted)', cursor: 'not-allowed', opacity: 0.7, marginBottom: 0 }} />
                                    </div>
                                    <div>
                                        <label style={{ fontWeight: 600, color: 'var(--text-muted)', fontSize: '0.85rem', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '10px', display: 'block' }}>Display Name</label>
                                        <div style={{ display: 'flex', gap: '10px' }}>
                                            <input type="text" className="form-control" value={updateName} onChange={e => setUpdateName(e.target.value)} style={{ marginBottom: 0 }} />
                                            <button className="btn btn-copy" style={{ height: '45px', padding: '0 20px', flexShrink: 0 }} onClick={updateUsername}>Update</button>
                                        </div>
                                    </div>
                                </div>

                                {/* Security Section */}
                                <div style={{ background: 'var(--bg-body)', padding: '20px', borderRadius: '12px', border: '1px solid var(--border)' }}>
                                    <label style={{ fontWeight: 600, color: 'var(--text-muted)', fontSize: '0.85rem', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '15px', display: 'block' }}>Security & Password</label>
                                    <input type="password" className="form-control" placeholder="New Password" value={newPass} onChange={e => setNewPass(e.target.value)} />
                                    <input type="password" className="form-control" placeholder="Confirm Password" value={confirmPass} onChange={e => setConfirmPass(e.target.value)} style={{ marginBottom: '15px' }} />
                                    <button className="btn btn-copy" style={{ width: '100%', height: '45px', fontWeight: 600 }} onClick={changePassword}>
                                        <i className="fa-solid fa-lock" style={{ marginRight: '8px' }}></i> Change Password
                                    </button>
                                </div>

                                {/* Danger Zone */}
                                <div style={{ display: 'flex', gap: '10px' }}>
                                    <button className="btn" style={{ flex: 1, height: '45px', fontWeight: 600, borderColor: 'var(--border)', color: 'var(--text-main)', background: 'var(--white)' }} onClick={logout}>
                                        <i className="fa-solid fa-arrow-right-from-bracket" style={{ marginRight: '8px' }}></i> Logout
                                    </button>
                                    <button className="btn" style={{ flex: 1, height: '45px', fontWeight: 600, background: '#fee2e2', color: '#dc2626', borderColor: '#fecaca' }} onClick={deleteAccount}>
                                        <i className="fa-solid fa-trash-can" style={{ marginRight: '8px' }}></i> Delete Account
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        );
    }

    return null;
}
