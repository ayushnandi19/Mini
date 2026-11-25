import React, { useState, useEffect } from 'react';
import { Stethoscope, CheckCircle, XCircle, FileText, User } from 'lucide-react';
import { api } from '../../services/api';

export default function DoctorPortal() {
    const [prescriptions, setPrescriptions] = useState([]);
    const [loading, setLoading] = useState(true);
    const [actionMsg, setActionMsg] = useState('');

    const loadPrescriptions = async () => {
        try {
            setLoading(true);
            const data = await api.getPrescriptions();
            setPrescriptions(data);
        } catch (err) {
            console.error('Failed to load prescriptions:', err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadPrescriptions();
    }, []);

    const handleVerify = async (prescriptionId, status) => {
        try {
            await api.verifyPrescription(prescriptionId, { status, notes: `Reviewed by licensed doctor at ${new Date().toLocaleTimeString()}` });
            setActionMsg(`✅ Prescription #${prescriptionId} has been marked ${status}.`);
            loadPrescriptions();
        } catch (err) {
            alert(err.message);
        }
    };

    return (
        <div className="container">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
                <div>
                    <h1 style={{ fontSize: '1.5rem', fontWeight: 800 }}>Doctor Prescription Verification Desk</h1>
                    <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>Verify Schedule H and prescription-only antibiotic orders</p>
                </div>
                <button className="btn btn-outline btn-sm" onClick={loadPrescriptions}>🔄 Refresh</button>
            </div>

            {actionMsg && (
                <div className="alert alert-success" style={{ marginBottom: '1rem', padding: '0.5rem 0.75rem' }}>
                    {actionMsg}
                </div>
            )}

            {loading ? (
                <div style={{ textAlign: 'center', padding: '3rem', color: 'var(--text-muted)' }}>Loading prescription requests...</div>
            ) : prescriptions.length === 0 ? (
                <div className="card" style={{ textAlign: 'center', padding: '3rem' }}>
                    <Stethoscope size={48} style={{ margin: '0 auto 1rem', opacity: 0.3 }} />
                    <h3>No pending prescriptions</h3>
                    <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>All prescription orders have been verified.</p>
                </div>
            ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                    {prescriptions.map(p => (
                        <div key={p.prescription_id} className="card" style={{ borderLeft: `4px solid ${p.prescription_status === 'VERIFIED' ? '#16a34a' : p.prescription_status === 'REJECTED' ? '#dc2626' : '#d97706'}` }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '1rem', marginBottom: '0.75rem' }}>
                                <div>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                        <h3 style={{ fontSize: '1.1rem', fontWeight: 800 }}>Order #{p.order_id}</h3>
                                        <span className={`badge ${p.prescription_status === 'VERIFIED' ? 'badge-success' : p.prescription_status === 'REJECTED' ? 'badge-danger' : 'badge-warning'}`}>
                                            {p.prescription_status}
                                        </span>
                                    </div>
                                    <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginTop: '0.2rem' }}>
                                        Medical Shop: <strong>{p.shop_name || p.shop_owner_name}</strong> • Phone: {p.phone}
                                    </div>
                                </div>

                                <div style={{ textAlign: 'right' }}>
                                    <div style={{ fontSize: '1.1rem', fontWeight: 800 }}>₹{p.total_amount.toFixed(2)}</div>
                                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{new Date(p.order_date).toLocaleString()}</div>
                                </div>
                            </div>

                            {/* Prescription Medicines List */}
                            <div style={{ background: '#f8fafc', padding: '0.75rem', borderRadius: 8, marginBottom: '0.85rem' }}>
                                <div style={{ fontSize: '0.8rem', fontWeight: 700, color: '#475569', marginBottom: '0.35rem' }}>
                                    Prescription Items Requiring Clearance:
                                </div>
                                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
                                    {p.items && p.items.map((it, idx) => (
                                        <span key={idx} className="badge badge-warning" style={{ fontSize: '0.8rem', padding: '0.3rem 0.6rem' }}>
                                            {it.name} ({it.generic_name}) × {it.quantity}
                                        </span>
                                    ))}
                                </div>
                            </div>

                            {/* Actions */}
                            {p.prescription_status === 'PENDING' ? (
                                <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end' }}>
                                    <button className="btn btn-danger btn-sm" onClick={() => handleVerify(p.prescription_id, 'REJECTED')}>
                                        <XCircle size={14} /> Reject Prescription
                                    </button>
                                    <button className="btn btn-success btn-sm" onClick={() => handleVerify(p.prescription_id, 'VERIFIED')}>
                                        <CheckCircle size={14} /> Approve & Clear Order
                                    </button>
                                </div>
                            ) : (
                                <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', textAlign: 'right' }}>
                                    Status resolved: {p.prescription_status} at {p.verified_at ? new Date(p.verified_at).toLocaleTimeString() : 'N/A'}
                                </div>
                            )}
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}
