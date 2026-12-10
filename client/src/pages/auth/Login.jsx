import React, { useState } from 'react';
import { Pill, ShieldCheck, Truck, Stethoscope, Store, ArrowRight, UserPlus } from 'lucide-react';
import { api, setStoredSession } from '../../services/api';

export default function Login({ onLoginSuccess, sessionMessage = '' }) {
    const [isRegister, setIsRegister] = useState(false);
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('password123');
    const [name, setName] = useState('');
    const [role, setRole] = useState('SHOP_OWNER');
    const [shopName, setShopName] = useState('');
    const [phone, setPhone] = useState('');
    const [address, setAddress] = useState('');
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');
        setLoading(true);

        try {
            if (isRegister) {
                const res = await api.register({ email, password, name, role, shopName, phone, address });
                setStoredSession(res.token, res.user);
                onLoginSuccess(res.user);
            } else {
                const res = await api.login({ email, password });
                setStoredSession(res.token, res.user);
                onLoginSuccess(res.user);
            }
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    };

    const quickLogin = async (demoEmail) => {
        setError('');
        setLoading(true);
        try {
            const res = await api.login({ email: demoEmail, password: 'password123' });
            setStoredSession(res.token, res.user);
            onLoginSuccess(res.user);
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem', background: '#f8fafc' }}>
            <div style={{ maxWidth: '440px', width: '100%' }}>
                {/* Brand Header */}
                <div style={{ textAlign: 'center', marginBottom: '1.5rem' }}>
                    <div style={{ display: 'inline-flex', padding: '0.75rem', background: '#e0f2fe', borderRadius: '50%', color: '#0284c7', marginBottom: '0.5rem' }}>
                        <Pill size={36} />
                    </div>
                    <h1 style={{ fontSize: '1.5rem', fontWeight: 800, color: '#0f172a' }}>PharmaOrder Portal</h1>
                    <p style={{ fontSize: '0.875rem', color: '#64748b' }}>Team 16 • Pharmaceutical Order & Batch Management</p>
                </div>

                {/* Main Card */}
                <div className="card" style={{ marginBottom: '1.25rem' }}>
                    <h2 style={{ fontSize: '1.15rem', fontWeight: 700, marginBottom: '1rem' }}>
                        {isRegister ? 'Create New Account' : 'Sign In to Your Account'}
                    </h2>

                    {(error || sessionMessage) && (
                        <div className="alert alert-danger" style={{ background: '#fee2e2', color: '#dc2626', border: '1px solid #fca5a5' }}>
                            {error || sessionMessage}
                        </div>
                    )}

                    <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                        {isRegister && (
                            <>
                                <div>
                                    <label style={{ fontSize: '0.8rem', fontWeight: 600 }}>Full Name</label>
                                    <input className="input" value={name} onChange={e => setName(e.target.value)} required placeholder="Pranit H" />
                                </div>
                                <div>
                                    <label style={{ fontSize: '0.8rem', fontWeight: 600 }}>Account Role</label>
                                    <select className="select" value={role} onChange={e => setRole(e.target.value)}>
                                        <option value="SHOP_OWNER">Medical Shop Owner (Retailer)</option>
                                        <option value="DISTRIBUTOR">Distributor / Warehouse Staff</option>
                                        <option value="DOCTOR">Registered Medical Doctor</option>
                                        <option value="DELIVERY_AGENT">Delivery Logistics Executive</option>
                                    </select>
                                </div>
                                {role === 'SHOP_OWNER' && (
                                    <div>
                                        <label style={{ fontSize: '0.8rem', fontWeight: 600 }}>Pharmacy Shop Name</label>
                                        <input className="input" value={shopName} onChange={e => setShopName(e.target.value)} placeholder="City Pharma Hubli" />
                                    </div>
                                )}
                            </>
                        )}

                        <div>
                            <label style={{ fontSize: '0.8rem', fontWeight: 600 }}>Email Address</label>
                            <input className="input" type="email" value={email} onChange={e => setEmail(e.target.value)} required placeholder="name@pharmacy.com" />
                        </div>

                        <div>
                            <label style={{ fontSize: '0.8rem', fontWeight: 600 }}>Password</label>
                            <input className="input" type="password" value={password} onChange={e => setPassword(e.target.value)} required />
                        </div>

                        <button type="submit" className="btn btn-primary" style={{ width: '100%', marginTop: '0.5rem' }} disabled={loading}>
                            {loading ? 'Please wait...' : (isRegister ? 'Register & Enter' : 'Sign In')} <ArrowRight size={16} />
                        </button>
                    </form>

                    <div style={{ marginTop: '1rem', textAlign: 'center', fontSize: '0.85rem' }}>
                        {isRegister ? (
                            <span>Already have an account? <a href="#login" onClick={(e) => { e.preventDefault(); setError(''); setIsRegister(false); }} style={{ color: 'var(--primary)', fontWeight: 600 }}>Sign In</a></span>
                        ) : (
                            <span>New to the system? <a href="#register" onClick={(e) => { e.preventDefault(); setError(''); setIsRegister(true); }} style={{ color: 'var(--primary)', fontWeight: 600 }}>Create an account</a></span>
                        )}
                    </div>
                </div>

                {/* One-Click Role Switcher Demo Cards */}
                {!isRegister && (
                    <div className="card" style={{ background: '#f8fafc', border: '1px dashed #cbd5e1' }}>
                        <div style={{ fontSize: '0.75rem', fontWeight: 700, textTransform: 'uppercase', color: '#64748b', marginBottom: '0.5rem' }}>
                            ⚡ 1-Click Demo Evaluation Profiles
                        </div>
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem' }}>
                            <button className="btn btn-outline btn-sm" onClick={() => quickLogin('shop@citypharma.com')} disabled={loading}>
                                <Store size={14} color="#0284c7" /> Shop Owner
                            </button>
                            <button className="btn btn-outline btn-sm" onClick={() => quickLogin('distributor@medix.com')} disabled={loading}>
                                <ShieldCheck size={14} color="#d97706" /> Distributor
                            </button>
                            <button className="btn btn-outline btn-sm" onClick={() => quickLogin('delivery@express.com')} disabled={loading}>
                                <Truck size={14} color="#16a34a" /> Delivery Agent
                            </button>
                            <button className="btn btn-outline btn-sm" onClick={() => quickLogin('doctor@apollo.com')} disabled={loading}>
                                <Stethoscope size={14} color="#9333ea" /> Doctor
                            </button>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
