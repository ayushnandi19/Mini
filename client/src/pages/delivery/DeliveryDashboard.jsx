import React, { useState, useEffect } from 'react';
import { Truck, MapPin, KeyRound, CheckCircle, Navigation, ShieldCheck, RefreshCw, X } from 'lucide-react';
import { api } from '../../services/api';
import DeliveryRouteMap from '../../components/DeliveryRouteMap';
import { formatCurrency } from '../../utils/formatters';

export default function DeliveryDashboard({ notify }) {
    const [deliveries, setDeliveries] = useState([]);
    const [loading, setLoading] = useState(true);
    const [otpInputs, setOtpInputs] = useState({});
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

    useEffect(() => {
        if (!activeRoute) return;
        const onKey = (e) => {
            if (e.key === 'Escape') setActiveRoute(null);
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [activeRoute]);

    const assignedCount = deliveries.filter(d => d.delivery_status === 'ASSIGNED').length;
    const inTransitCount = deliveries.filter(d => d.delivery_status === 'IN_TRANSIT').length;
    const deliveredCount = deliveries.filter(d => d.delivery_status === 'DELIVERED').length;

    const handleStartDelivery = async (orderId) => {
        try {
            await api.startDelivery(orderId);
            notify?.(`Order #${orderId} marked Out for Delivery.`, 'success');
            loadDeliveries();
        } catch (err) {
            notify?.(err.message, 'error');
        }
    };

    const handleGenerateOTP = async (orderId) => {
        try {
            const res = await api.generateDeliveryOTP(orderId);
            setStatusMsg(prev => ({
                ...prev,
                [orderId]: { type: 'info', text: `Doorstep OTP generated & dispatched via SMS: ${res.demoOtp}` }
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
            notify?.('Enter the 6-digit OTP provided by the pharmacy owner.', 'error');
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
                [orderId]: { type: 'success', text: 'OTP verified. Stock dispensed & Proof-of-Delivery recorded.' }
            }));
            notify?.(`Order #${orderId} delivered and dispensed cleanly.`, 'success');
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
            notify?.(err.message, 'error');
        }
    };

    return (
        <div className="container">
            <div className="page-header">
                <div>
                    <span className="page-eyebrow">
                        <Truck size={13} /> Sliding-Window OTP Handover
                    </span>
                    <h1 className="page-title">Delivery Logistics &amp; Doorstep OTP</h1>
                    <p className="page-subtitle">
                        Single-use replay-proof OTP verification with GPS handover coordinates.
                    </p>
                </div>
                <button type="button" className="btn btn-outline btn-sm" onClick={loadDeliveries}>
                    <RefreshCw size={14} /> Refresh
                </button>
            </div>

            {!loading && deliveries.length > 0 && (
                <div className="grid-4" style={{ marginBottom: '1.25rem' }}>
                    <div className="kpi-card" style={{ borderTop: '3px solid var(--warning)' }}>
                        <div className="kpi-label"><span>Ready for Pickup</span></div>
                        <div className="kpi-value">{assignedCount}</div>
                    </div>
                    <div className="kpi-card" style={{ borderTop: '3px solid var(--info)' }}>
                        <div className="kpi-label"><span>In Transit</span></div>
                        <div className="kpi-value">{inTransitCount}</div>
                    </div>
                    <div className="kpi-card" style={{ borderTop: '3px solid var(--success)' }}>
                        <div className="kpi-label"><span>OTP Delivered</span></div>
                        <div className="kpi-value">{deliveredCount}</div>
                    </div>
                    <div className="kpi-card" style={{ borderTop: '3px solid var(--accent)' }}>
                        <div className="kpi-label"><span>Total Dispatches</span></div>
                        <div className="kpi-value">{deliveries.length}</div>
                    </div>
                </div>
            )}

            {loading ? (
                <div className="card" style={{ textAlign: 'center', padding: '3.5rem', color: 'var(--ink-muted)' }}>
                    Loading assigned dispatches...
                </div>
            ) : deliveries.length === 0 ? (
                <div className="card" style={{ textAlign: 'center', padding: '3.5rem 1.5rem' }}>
                    <Truck size={44} style={{ margin: '0 auto 0.85rem', opacity: 0.35, color: 'var(--ink-muted)' }} />
                    <h3 style={{ fontSize: '1.1rem', marginBottom: '0.25rem' }}>No active delivery assignments</h3>
                    <p style={{ color: 'var(--ink-muted)', fontSize: '0.88rem' }}>
                        Dispatched orders from the distributor queue will appear here automatically.
                    </p>
                </div>
            ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1.15rem' }}>
                    {deliveries.map(del => {
                        const isDelivered = del.delivery_status === 'DELIVERED';
                        const inTransit = del.delivery_status === 'IN_TRANSIT';
                        const msg = statusMsg[del.order_id];

                        return (
                            <article
                                key={del.delivery_id}
                                className="card"
                                style={{
                                    borderLeft: `4px solid ${isDelivered ? 'var(--success)' : inTransit ? 'var(--info)' : 'var(--warning)'}`
                                }}
                            >
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '1rem', marginBottom: '0.9rem' }}>
                                    <div style={{ display: 'flex', gap: '0.85rem', alignItems: 'flex-start' }}>
                                        <div style={{
                                            padding: '0.65rem',
                                            background: isDelivered ? 'var(--success-soft)' : 'var(--info-soft)',
                                            borderRadius: 10,
                                            color: isDelivered ? 'var(--success)' : 'var(--info)'
                                        }}>
                                            <Truck size={22} />
                                        </div>
                                        <div>
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', marginBottom: '0.2rem', flexWrap: 'wrap' }}>
                                                <h3 className="mono" style={{ fontSize: '1.08rem', fontWeight: 700 }}>Order #{del.order_id}</h3>
                                                <span className={`badge ${isDelivered ? 'badge-success' : inTransit ? 'badge-info' : 'badge-warning'}`}>
                                                    {del.delivery_status}
                                                </span>
                                                <span className="badge badge-mono badge-secondary">{del.payment_mode}</span>
                                            </div>

                                            <div style={{ fontSize: '0.92rem', fontWeight: 700, color: 'var(--ink-primary)' }}>
                                                {del.shop_name || del.shop_owner_name}
                                            </div>
                                            <div style={{ fontSize: '0.8rem', color: 'var(--ink-muted)', display: 'flex', alignItems: 'center', gap: '0.35rem', marginTop: '0.2rem' }}>
                                                <MapPin size={13} /> {del.delivery_address || 'Hubballi City Centre'}
                                            </div>
                                            <div style={{ fontSize: '0.8rem', color: 'var(--ink-muted)', marginTop: '0.15rem' }}>
                                                Contact: <strong className="mono">{del.shop_phone || 'N/A'}</strong>
                                            </div>
                                        </div>
                                    </div>

                                    <div style={{ textAlign: 'right' }}>
                                        <div className="mono" style={{ fontSize: '1.22rem', fontWeight: 700 }}>
                                            {formatCurrency(del.total_amount)}
                                        </div>
                                        <button type="button" className="btn btn-outline btn-sm" style={{ marginTop: '0.45rem' }} onClick={() => viewRoute(del.order_id)}>
                                            <Navigation size={13} /> Route &amp; GPS
                                        </button>
                                    </div>
                                </div>

                                {msg && (
                                    <div
                                        className={`alert ${msg.type === 'success' ? 'alert-success' : msg.type === 'error' ? 'alert-danger' : 'alert-info'}`}
                                        style={{ marginBottom: '0.9rem', fontSize: '0.82rem' }}
                                    >
                                        {msg.text}
                                    </div>
                                )}

                                <div style={{ borderTop: '1px solid var(--border-light)', paddingTop: '0.85rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
                                    {isDelivered ? (
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--success)', fontWeight: 600, fontSize: '0.85rem' }}>
                                            <CheckCircle size={17} /> Delivery Completed &amp; Proof-of-Delivery logged at{' '}
                                            <span className="mono">{new Date(del.delivered_at).toLocaleTimeString()}</span>
                                        </div>
                                    ) : (
                                        <>
                                            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                                                {!inTransit && (
                                                    <button type="button" className="btn btn-primary btn-sm" onClick={() => handleStartDelivery(del.order_id)}>
                                                        Mark Out for Delivery
                                                    </button>
                                                )}
                                                <button type="button" className="btn btn-outline btn-sm" onClick={() => handleGenerateOTP(del.order_id)}>
                                                    <KeyRound size={14} /> Send Doorstep OTP
                                                </button>
                                            </div>

                                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                                <input
                                                    className="input mono"
                                                    style={{ width: '138px', padding: '0.4rem 0.65rem', textAlign: 'center', fontWeight: 700, letterSpacing: '2px' }}
                                                    placeholder="6-digit OTP"
                                                    maxLength={6}
                                                    value={otpInputs[del.order_id] || ''}
                                                    onChange={e => setOtpInputs({ ...otpInputs, [del.order_id]: e.target.value })}
                                                    aria-label={`Enter OTP for order ${del.order_id}`}
                                                />
                                                <button type="button" className="btn btn-success btn-sm" onClick={() => handleVerifyOTP(del)}>
                                                    <ShieldCheck size={14} /> Verify &amp; Deliver
                                                </button>
                                            </div>
                                        </>
                                    )}
                                </div>
                            </article>
                        );
                    })}
                </div>
            )}

            {activeRoute && (
                <div className="modal-overlay" onClick={() => setActiveRoute(null)}>
                    <div className="modal-content" onClick={e => e.stopPropagation()}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                <Navigation size={19} color="var(--accent)" />
                                <h3 style={{ fontSize: '1.15rem', fontWeight: 800 }}>Dispatch Route Blueprint</h3>
                            </div>
                            <button type="button" className="btn btn-outline btn-sm" onClick={() => setActiveRoute(null)} aria-label="Close">
                                <X size={15} />
                            </button>
                        </div>

                        <div className="card" style={{ background: 'var(--surface-canvas)', marginBottom: '1rem' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.45rem', fontSize: '0.84rem' }}>
                                <span style={{ color: 'var(--ink-muted)' }}>Route Distance</span>
                                <strong className="mono">{activeRoute.distanceKm || 'N/A'}</strong>
                            </div>
                            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.55rem', fontSize: '0.84rem' }}>
                                <span style={{ color: 'var(--ink-muted)' }}>Estimated Transit</span>
                                <strong className="mono">{activeRoute.estimatedTimeMin || 'N/A'}</strong>
                            </div>
                            <div style={{ borderTop: '1px solid var(--border)', paddingTop: '0.55rem', fontSize: '0.84rem' }}>
                                <div><strong>Origin:</strong> {activeRoute.origin.label}</div>
                                <div style={{ marginTop: '0.35rem' }}><strong>Destination:</strong> {activeRoute.destination.label}</div>
                                {activeRoute.address && (
                                    <div style={{ marginTop: '0.35rem', color: 'var(--ink-muted)' }}>
                                        <strong>Address:</strong> {activeRoute.address}
                                    </div>
                                )}
                            </div>
                        </div>

                        <DeliveryRouteMap
                            origin={activeRoute.origin}
                            destination={activeRoute.destination}
                            address={activeRoute.address}
                            hasVerifiedProofGps={activeRoute.hasVerifiedProofGps}
                        />
                    </div>
                </div>
            )}
        </div>
    );
}
