import React, { useState, useEffect } from 'react';
import { Truck, MapPin, KeyRound, CheckCircle, Navigation, Clock, ShieldCheck, AlertCircle } from 'lucide-react';
import { api } from '../../services/api';

export default function DeliveryDashboard() {
    const [deliveries, setDeliveries] = useState([]);
    const [loading, setLoading] = useState(true);
    const [otpInputs, setOtpInputs] = useState({});
    const [activeDemoOtps, setActiveDemoOtps] = useState({});
    const [statusMsg, setStatusMsg] = useState({});
    const [activeRoute, setActiveRoute] = useState(null);

    const loadDeliveries = async () => {
        try {
            setLoading(true);
            const data = await api.getDeliveries();
            setDeliveries(data);
        } catch (err) {
            console.error('Error fetching deliveries:', err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadDeliveries();
    }, []);

    const handleStartDelivery = async (orderId) => {
        try {
            await api.startDelivery(orderId);
            loadDeliveries();
        } catch (err) {
            alert(err.message);
        }
    };

    const handleGenerateOTP = async (orderId) => {
        try {
            const res = await api.generateDeliveryOTP(orderId);
            setActiveDemoOtps(prev => ({ ...prev, [orderId]: res.demoOtp }));
            setStatusMsg(prev => ({
                ...prev,
                [orderId]: { type: 'info', text: `OTP transmitted via SMS: ${res.demoOtp}` }
            }));
        } catch (err) {
            setStatusMsg(prev => ({
                ...prev,
                [orderId]: { type: 'error', text: err.message }
            }));
        }
    };

    const getCurrentCoordinates = () => {
        return new Promise((resolve) => {
            if (!navigator.geolocation) {
                resolve({ latitude: null, longitude: null });
                return;
            }
            navigator.geolocation.getCurrentPosition(
                (pos) => resolve({
                    latitude: Number(pos.coords.latitude.toFixed(6)),
                    longitude: Number(pos.coords.longitude.toFixed(6))
                }),
                () => resolve({ latitude: null, longitude: null }),
                { enableHighAccuracy: false, timeout: 2500, maximumAge: 60000 }
            );
        });
    };

    const handleVerifyOTP = async (del) => {
        const orderId = del.order_id;
        const otp = otpInputs[orderId];
        if (!otp) {
            alert('Please enter the OTP given by the medical shop owner.');
            return;
        }

        try {
            const coords = await getCurrentCoordinates();
            await api.verifyDeliveryOTP(orderId, {
                otp,
                latitude: coords.latitude,
                longitude: coords.longitude,
                receiverName: del.shop_owner_name || del.shop_name
            });

            setStatusMsg(prev => ({
                ...prev,
                [orderId]: { type: 'success', text: 'Delivery Verified & Stock Dispensed!' }
            }));

            loadDeliveries();
        } catch (err) {
            setStatusMsg(prev => ({
                ...prev,
                [orderId]: { type: 'error', text: err.message }
            }));
        }
    };

    const viewRoute = async (orderId) => {
        try {
            const data = await api.getDeliveryRoute(orderId);
            setActiveRoute(data);
        } catch (err) {
            alert(err.message);
        }
    };

    return (
        <div className="container">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
                <div>
                    <h1 style={{ fontSize: '1.5rem', fontWeight: 800 }}>Delivery Logistics & Doorstep OTP</h1>
                    <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>Secure proof of delivery with GPS verification</p>
                </div>
                <button className="btn btn-outline btn-sm" onClick={loadDeliveries}>🔄 Refresh</button>
            </div>

            {loading ? (
                <div style={{ textAlign: 'center', padding: '3rem', color: 'var(--text-muted)' }}>Loading deliveries...</div>
            ) : deliveries.length === 0 ? (
                <div className="card" style={{ textAlign: 'center', padding: '3rem' }}>
                    <Truck size={48} style={{ margin: '0 auto 1rem', opacity: 0.3 }} />
                    <h3>No active delivery assignments</h3>
                    <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>Dispatched orders will appear here automatically.</p>
                </div>
            ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                    {deliveries.map(del => {
                        const isDelivered = del.delivery_status === 'DELIVERED';
                        const inTransit = del.delivery_status === 'IN_TRANSIT';
                        const msg = statusMsg[del.order_id];

                        return (
                            <div key={del.delivery_id} className="card" style={{ background: isDelivered ? '#fcfdfc' : 'white', borderColor: isDelivered ? '#bbf7d0' : 'var(--border)' }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '1rem', marginBottom: '1rem' }}>
                                    <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'flex-start' }}>
                                        <div style={{ padding: '0.65rem', background: isDelivered ? '#dcfce7' : '#e0f2fe', borderRadius: 8, color: isDelivered ? '#16a34a' : '#0284c7' }}>
                                            <Truck size={24} />
                                        </div>
                                        <div>
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.2rem' }}>
                                                <h3 style={{ fontSize: '1.1rem', fontWeight: 800 }}>Order #{del.order_id}</h3>
                                                <span className={`badge ${isDelivered ? 'badge-success' : inTransit ? 'badge-primary' : 'badge-warning'}`}>
                                                    {del.delivery_status}
                                                </span>
                                                <span className="badge badge-secondary">{del.payment_mode}</span>
                                            </div>

                                            <div style={{ fontSize: '0.9rem', fontWeight: 700, color: '#0f172a' }}>{del.shop_name || del.shop_owner_name}</div>
                                            <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '0.35rem', marginTop: '0.2rem' }}>
                                                <MapPin size={14} /> {del.delivery_address || 'Hubli City Centre'}
                                            </div>
                                            <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '0.2rem' }}>
                                                Contact: <strong>{del.shop_phone}</strong>
                                            </div>
                                        </div>
                                    </div>

                                    <div style={{ textAlign: 'right' }}>
                                        <div style={{ fontSize: '1.25rem', fontWeight: 800 }}>₹{del.total_amount.toFixed(2)}</div>
                                        <button className="btn btn-outline btn-sm" style={{ marginTop: '0.5rem' }} onClick={() => viewRoute(del.order_id)}>
                                            <Navigation size={14} /> View Route & Map
                                        </button>
                                    </div>
                                </div>

                                {msg && (
                                    <div className={`alert ${msg.type === 'success' ? 'alert-success' : msg.type === 'error' ? 'alert-danger' : 'alert-info'}`} style={{ padding: '0.5rem 0.75rem', fontSize: '0.8rem' }}>
                                        {msg.text}
                                    </div>
                                )}

                                {/* Delivery Action Controls */}
                                <div style={{ borderTop: '1px solid var(--border)', paddingTop: '0.85rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
                                    {isDelivered ? (
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: '#16a34a', fontWeight: 700, fontSize: '0.85rem' }}>
                                            <CheckCircle size={18} /> Delivery Completed & Proof-of-Delivery recorded at {new Date(del.delivered_at).toLocaleTimeString()}
                                        </div>
                                    ) : (
                                        <>
                                            <div style={{ display: 'flex', gap: '0.5rem' }}>
                                                {!inTransit && (
                                                    <button className="btn btn-primary btn-sm" onClick={() => handleStartDelivery(del.order_id)}>
                                                        🚀 Mark Out for Delivery
                                                    </button>
                                                )}
                                                <button className="btn btn-outline btn-sm" onClick={() => handleGenerateOTP(del.order_id)}>
                                                    <KeyRound size={14} /> Send Doorstep OTP
                                                </button>
                                            </div>

                                            {/* OTP Entry */}
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                                <input 
                                                    className="input" 
                                                    style={{ width: '130px', padding: '0.35rem 0.65rem', textAlign: 'center', fontWeight: 800, letterSpacing: '2px' }}
                                                    placeholder="6-digit OTP"
                                                    maxLength={6}
                                                    value={otpInputs[del.order_id] || ''}
                                                    onChange={e => setOtpInputs({ ...otpInputs, [del.order_id]: e.target.value })}
                                                />
                                                <button className="btn btn-success btn-sm" onClick={() => handleVerifyOTP(del)}>
                                                    <ShieldCheck size={14} /> Verify & Deliver
                                                </button>
                                            </div>
                                        </>
                                    )}
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}

            {/* Delivery Route Modal */}
            {activeRoute && (
                <div className="modal-overlay" onClick={() => setActiveRoute(null)}>
                    <div className="modal-content" onClick={e => e.stopPropagation()}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                <Navigation size={20} color="var(--primary)" />
                                <h3 style={{ fontSize: '1.15rem', fontWeight: 800 }}>Delivery Route Navigation</h3>
                            </div>
                            <button className="btn btn-outline btn-sm" onClick={() => setActiveRoute(null)}>✕</button>
                        </div>

                        <div className="card" style={{ background: '#f8fafc', marginBottom: '1rem' }}>
                            <div style={{ fontSize: '0.85rem' }}>
                                <div><strong>From:</strong> {activeRoute.origin.label}</div>
                                <div style={{ marginTop: '0.35rem' }}><strong>To:</strong> {activeRoute.destination.label}</div>
                                {activeRoute.address && (
                                    <div style={{ marginTop: '0.35rem', color: 'var(--text-muted)' }}>
                                        <strong>Address:</strong> {activeRoute.address}
                                    </div>
                                )}
                            </div>
                        </div>

                        <div style={{ height: '180px', background: '#e2e8f0', borderRadius: 8, display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: '0.5rem', border: '1px dashed #94a3b8' }}>
                            <MapPin size={32} color="#0284c7" />
                            <div style={{ fontSize: '0.85rem', fontWeight: 700, color: '#334155' }}>
                                {activeRoute.destination.label}
                            </div>
                            <div style={{ fontSize: '0.75rem', color: '#64748b' }}>
                                {activeRoute.destination.lat != null && activeRoute.destination.lng != null
                                    ? `Verified GPS: ${activeRoute.destination.lat}, ${activeRoute.destination.lng}`
                                    : 'GPS coordinates will be captured upon doorstep OTP verification'}
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
