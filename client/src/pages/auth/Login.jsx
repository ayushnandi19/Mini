import React, { useState } from 'react';
import { Pill, ShieldCheck, Truck, Stethoscope, Store, ArrowRight, Layers, Lock, Database, CheckCircle2 } from 'lucide-react';
import { api, setStoredSession } from '../../services/api';

export default function Login({ onLoginSuccess, sessionMessage = '' }) {
    const [isRegister, setIsRegister] = useState(false);
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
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
        <div className="auth-shell">
            <aside className="auth-showcase">
                <div style={{ position: 'relative', zIndex: 1 }}>
                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.65rem', marginBottom: '2.5rem' }}>
                        <div style={{
                            width: 40,
                            height: 40,
                            borderRadius: 11,
                            background: 'rgba(255,255,255,0.14)',
                            border: '1px solid rgba(255,255,255,0.22)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center'
                        }}>
                            <Pill size={21} color="#5eead4" />
                        </div>
                        <div>
                            <div style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: '1.15rem', letterSpacing: '-0.02em' }}>
                                PharmaFlow ERP
                            </div>
                            <div className="mono" style={{ fontSize: '0.68rem', color: '#99f6e4', letterSpacing: '0.07em', textTransform: 'uppercase' }}>
                                Shivasagar Pharmaceuticals &bull; Team&nbsp;16
                            </div>
                        </div>
                    </div>

                    <h1 style={{ color: '#ffffff', fontSize: 'clamp(1.75rem, 3vw, 2.35rem)', fontWeight: 800, lineHeight: 1.15, marginBottom: '1rem', maxWidth: '520px' }}>
                        Regulated batch allocation, from warehouse lot to pharmacy counter.
                    </h1>
                    <p style={{ color: '#cbd5e1', fontSize: '0.96rem', lineHeight: 1.6, maxWidth: '490px', marginBottom: '2rem' }}>
                        Wholesale pharmaceutical distribution powered by First-Expiry-First-Out merge sorting,
                        deadlock-free batch locking, Schedule H prescription gating, and OTP proof-of-delivery.
                    </p>

                    <div style={{
                        background: 'rgba(255, 255, 255, 0.07)',
                        border: '1px solid rgba(255, 255, 255, 0.14)',
                        borderRadius: '14px',
                        padding: '1.15rem 1.25rem',
                        maxWidth: '490px',
                        backdropFilter: 'blur(8px)'
                    }}>
                        <div className="mono" style={{ fontSize: '0.68rem', color: '#5eead4', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: '0.75rem' }}>
                            Active Warehouse Telemetry • Marg ERP 9+ Dataset
                        </div>
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.75rem', marginBottom: '0.9rem' }}>
                            <div>
                                <div className="mono" style={{ fontSize: '1.35rem', fontWeight: 700, color: '#ffffff' }}>308</div>
                                <div style={{ fontSize: '0.75rem', color: '#cbd5e1' }}>Formulations</div>
                            </div>
                            <div>
                                <div className="mono" style={{ fontSize: '1.35rem', fontWeight: 700, color: '#ffffff' }}>438</div>
                                <div style={{ fontSize: '0.75rem', color: '#cbd5e1' }}>Tracked Lots</div>
                            </div>
                            <div>
                                <div className="mono" style={{ fontSize: '1.35rem', fontWeight: 700, color: '#5eead4' }}>FEFO</div>
                                <div style={{ fontSize: '0.75rem', color: '#cbd5e1' }}>O(n log n) Sort</div>
                            </div>
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem', borderTop: '1px solid rgba(255,255,255,0.12)', paddingTop: '0.75rem', fontSize: '0.8rem', color: '#e2e8f0' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                <Layers size={14} color="#5eead4" /> Stable Merge Sort allocates earliest-expiring lots first
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                <Lock size={14} color="#5eead4" /> Ascending-order per-batch mutex prevents checkout races
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                <Database size={14} color="#5eead4" /> Append-only SQLite stock ledger preserves full audit history
                            </div>
                        </div>
                    </div>
                </div>

                <div className="mono" style={{ position: 'relative', zIndex: 1, fontSize: '0.72rem', color: '#94a3b8', marginTop: '2rem' }}>
                    KLE Technological University • 23ECSP303 Mini Project • Theme 4
                </div>
            </aside>

            <section className="auth-panel">
                <div style={{ maxWidth: '430px', width: '100%' }}>
                    <div className="card" style={{ padding: '1.75rem', marginBottom: '1rem' }}>
                        <div style={{ marginBottom: '1.25rem' }}>
                            <span className="page-eyebrow">
                                <CheckCircle2 size={13} /> Role-Verified Access
                            </span>
                            <h2 style={{ fontSize: '1.35rem', fontWeight: 800 }}>
                                {isRegister ? 'Register Partner Account' : 'Sign In to Workspace'}
                            </h2>
                            <p style={{ fontSize: '0.84rem', color: 'var(--ink-muted)', marginTop: '0.2rem' }}>
                                {isRegister
                                    ? 'Enroll a retail pharmacy, distributor, physician, or delivery profile.'
                                    : 'Enter your registered credentials or choose a quick evaluation role below.'}
                            </p>
                        </div>

                        {(error || sessionMessage) && (
                            <div className="alert alert-danger" style={{ marginBottom: '1rem' }}>
                                {error || sessionMessage}
                            </div>
                        )}

                        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                            {isRegister && (
                                <>
                                    <div>
                                        <label className="field-label" htmlFor="reg-name">Full Name</label>
                                        <input
                                            id="reg-name"
                                            className="input"
                                            value={name}
                                            onChange={e => setName(e.target.value)}
                                            required
                                            placeholder="e.g. Pranit Halapanavar"
                                        />
                                    </div>
                                    <div>
                                        <label className="field-label" htmlFor="reg-role">Workspace Role</label>
                                        <select
                                            id="reg-role"
                                            className="select"
                                            value={role}
                                            onChange={e => setRole(e.target.value)}
                                        >
                                            <option value="SHOP_OWNER">Medical Shop Owner (Retailer)</option>
                                            <option value="DISTRIBUTOR">Distributor / Warehouse Staff</option>
                                            <option value="DOCTOR">Registered Medical Doctor</option>
                                            <option value="DELIVERY_AGENT">Delivery Logistics Executive</option>
                                        </select>
                                    </div>
                                    {role === 'SHOP_OWNER' && (
                                        <div>
                                            <label className="field-label" htmlFor="reg-shop">Pharmacy Shop Name</label>
                                            <input
                                                id="reg-shop"
                                                className="input"
                                                value={shopName}
                                                onChange={e => setShopName(e.target.value)}
                                                placeholder="e.g. City Pharma Hubballi"
                                            />
                                        </div>
                                    )}
                                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.65rem' }}>
                                        <div>
                                            <label className="field-label" htmlFor="reg-phone">Phone (Optional)</label>
                                            <input
                                                id="reg-phone"
                                                className="input"
                                                value={phone}
                                                onChange={e => setPhone(e.target.value)}
                                                placeholder="98450xxxxx"
                                            />
                                        </div>
                                        <div>
                                            <label className="field-label" htmlFor="reg-address">City / Area</label>
                                            <input
                                                id="reg-address"
                                                className="input"
                                                value={address}
                                                onChange={e => setAddress(e.target.value)}
                                                placeholder="Vidyanagar, Hubballi"
                                            />
                                        </div>
                                    </div>
                                </>
                            )}

                            <div>
                                <label className="field-label" htmlFor="auth-email">Email Address</label>
                                <input
                                    id="auth-email"
                                    className="input"
                                    type="email"
                                    value={email}
                                    onChange={e => setEmail(e.target.value)}
                                    required
                                    placeholder="name@pharmacy.com"
                                />
                            </div>

                            <div>
                                <label className="field-label" htmlFor="auth-password">Password</label>
                                <input
                                    id="auth-password"
                                    className="input"
                                    type="password"
                                    value={password}
                                    onChange={e => setPassword(e.target.value)}
                                    required
                                    placeholder="Enter your password"
                                />
                            </div>

                            <button
                                type="submit"
                                className="btn btn-primary btn-lg"
                                style={{ width: '100%', marginTop: '0.35rem' }}
                                disabled={loading}
                            >
                                {loading ? 'Authenticating...' : (isRegister ? 'Create Account & Continue' : 'Sign In to Portal')}
                                <ArrowRight size={16} />
                            </button>
                        </form>

                        <div style={{ marginTop: '1.1rem', textAlign: 'center', fontSize: '0.84rem', color: 'var(--ink-muted)' }}>
                            {isRegister ? (
                                <span>
                                    Already registered?{' '}
                                    <button
                                        type="button"
                                        onClick={() => { setIsRegister(false); setError(''); }}
                                        style={{ background: 'none', border: 'none', color: 'var(--accent)', fontWeight: 700, cursor: 'pointer' }}
                                    >
                                        Sign In
                                    </button>
                                </span>
                            ) : (
                                <span>
                                    New partner onboarding?{' '}
                                    <button
                                        type="button"
                                        onClick={() => { setIsRegister(true); setError(''); }}
                                        style={{ background: 'none', border: 'none', color: 'var(--accent)', fontWeight: 700, cursor: 'pointer' }}
                                    >
                                        Create an account
                                    </button>
                                </span>
                            )}
                        </div>
                    </div>

                    {!isRegister && (
                        <div className="card" style={{ background: 'var(--surface-elevated)', padding: '1rem 1.15rem' }}>
                            <div className="mono" style={{ fontSize: '0.68rem', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--ink-muted)', marginBottom: '0.65rem' }}>
                                Instant Evaluation Profiles (1-Click Sign In)
                            </div>
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.55rem' }}>
                                <button type="button" className="btn btn-outline btn-sm" aria-label="Quick sign in as Shop Owner" onClick={() => quickLogin('shop@citypharma.com')} disabled={loading} style={{ justifyContent: 'flex-start' }}>
                                    <Store size={14} color="#0d7a6f" /> Shop Owner
                                </button>
                                <button type="button" className="btn btn-outline btn-sm" aria-label="Quick sign in as Distributor" onClick={() => quickLogin('distributor@medix.com')} disabled={loading} style={{ justifyContent: 'flex-start' }}>
                                    <ShieldCheck size={14} color="#b45309" /> Distributor
                                </button>
                                <button type="button" className="btn btn-outline btn-sm" aria-label="Quick sign in as Delivery Agent" onClick={() => quickLogin('delivery@express.com')} disabled={loading} style={{ justifyContent: 'flex-start' }}>
                                    <Truck size={14} color="#0369a1" /> Delivery Agent
                                </button>
                                <button type="button" className="btn btn-outline btn-sm" aria-label="Quick sign in as Doctor" onClick={() => quickLogin('doctor@apollo.com')} disabled={loading} style={{ justifyContent: 'flex-start' }}>
                                    <Stethoscope size={14} color="#6d28d9" /> Doctor
                                </button>
                            </div>
                        </div>
                    )}
                </div>
            </section>
        </div>
    );
}
