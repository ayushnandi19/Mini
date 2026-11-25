import React, { useState, useEffect } from 'react';
import { Stethoscope, CheckCircle, XCircle, FileText, User, RefreshCw, AlertCircle } from 'lucide-react';
import { api } from '../../services/api';

export default function DoctorPortal() {
    const [prescriptions, setPrescriptions] = useState([]);
    const [filter, setFilter] = useState('PENDING'); // 'PENDING' or 'ALL'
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
            await api.verifyPrescription(prescriptionId, { 
                status, 
                notes: `Clinically evaluated and ${status} by verified physician at ${new Date().toLocaleTimeString()}` 
            });
            setActionMsg(`✅ Prescription #${prescriptionId} has been successfully ${status === 'VERIFIED' ? 'APPROVED' : 'REJECTED'}.`);
            loadPrescriptions();
        } catch (err) {
            alert(err.message);
        }
    };

    const displayedPrescriptions = filter === 'PENDING' 
        ? prescriptions.filter(p => p.prescription_status === 'PENDING')
        : prescriptions;

    const pendingCount = prescriptions.filter(p => p.prescription_status === 'PENDING').length;

    return (
        <div className="container" style={{ paddingTop: '1.5rem', paddingBottom: '3rem' }}>
            {/* Header */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', flexWrap: 'wrap', gap: '0.75rem' }}>
                <div>
                    <h1 style={{ fontSize: '1.6rem', fontWeight: 800, margin: 0, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                        <Stethoscope size={24} color="#0284c7" /> Doctor Prescription Verification Desk
                    </h1>
                    <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', margin: '0.2rem 0 0' }}>
                        Clinical clearance for Schedule H / H1 antibiotic and controlled medicine orders (/doctor/prescriptions)
                    </p>
                </div>
                <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                    <div style={{ display: 'flex', background: '#e2e8f0', borderRadius: 6, padding: 2 }}>
                        <button 
                            className={`btn btn-sm ${filter === 'PENDING' ? 'btn-primary' : ''}`}
                            style={{ border: 'none', background: filter === 'PENDING' ? undefined : 'transparent' }}
                            onClick={() => setFilter('PENDING')}
                        >
                            Pending ({pendingCount})
                        </button>
                        <button 
                            className={`btn btn-sm ${filter === 'ALL' ? 'btn-primary' : ''}`}
                            style={{ border: 'none', background: filter === 'ALL' ? undefined : 'transparent' }}
                            onClick={() => setFilter('ALL')}
                        >
                            All ({prescriptions.length})
                        </button>
                    </div>
                    <button className="btn btn-outline btn-sm" onClick={loadPrescriptions}>
                        <RefreshCw size={14} /> Refresh
                    </button>
                </div>
            </div>

            {actionMsg && (
                <div className="alert alert-success" style={{ marginBottom: '1.25rem', padding: '0.6rem 0.85rem' }}>
                    {actionMsg}
                </div>
            )}

            {loading ? (
                <div style={{ textAlign: 'center', padding: '3rem', color: 'var(--text-muted)' }}>
                    Loading prescription queue...
                </div>
            ) : displayedPrescriptions.length === 0 ? (
                <div className="card" style={{ textAlign: 'center', padding: '3.5rem 1rem' }}>
                    <CheckCircle size={44} color="#16a34a" style={{ margin: '0 auto 0.75rem', opacity: 0.8 }} />
                    <h3 style={{ fontSize: '1.2rem', fontWeight: 700 }}>No prescriptions pending review</h3>
                    <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', maxWidth: 450, margin: '0.25rem auto 0' }}>
                        All incoming pharmacy orders requiring Schedule H / H1 doctor clearance have been processed.
                    </p>
                </div>
            ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                    {displayedPrescriptions.map(p => (
                        <div 
                            key={p.prescription_id} 
                            className="card" 
                            style={{ 
                                borderLeft: `4px solid ${
                                    p.prescription_status === 'VERIFIED' ? '#16a34a' : 
                                    p.prescription_status === 'REJECTED' ? '#dc2626' : '#f59e0b'
                                }` 
                            }}
                        >
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '1rem', marginBottom: '0.75rem' }}>
                                <div>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                        <h3 style={{ fontSize: '1.15rem', fontWeight: 800, margin: 0 }}>
                                            Order #{p.order_id}
                                        </h3>
                                        <span className={`badge ${
                                            p.prescription_status === 'VERIFIED' ? 'badge-success' : 
                                            p.prescription_status === 'REJECTED' ? 'badge-danger' : 'badge-warning'
                                        }`}>
                                            {p.prescription_status}
                                        </span>
                                    </div>
                                    <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginTop: '0.25rem' }}>
                                        Retail Pharmacy: <strong>{p.shop_name || p.shop_owner_name}</strong> • Contact: <strong>{p.phone || 'N/A'}</strong>
                                    </div>
                                </div>

                                <div style={{ textAlign: 'right' }}>
                                    <div style={{ fontSize: '1.15rem', fontWeight: 800 }}>₹{Number(p.total_amount).toFixed(2)}</div>
                                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Ordered: {new Date(p.order_date).toLocaleString()}</div>
                                </div>
                            </div>

                            {/* Prescription Notes / Rationale */}
                            {p.notes && (
                                <div style={{ fontSize: '0.8rem', color: '#475569', background: '#f1f5f9', padding: '0.5rem 0.75rem', borderRadius: 6, marginBottom: '0.75rem' }}>
                                    <strong>Clinical Notes:</strong> {p.notes}
                                </div>
                            )}

                            {/* Prescription Medicines Requiring Clearance */}
                            <div style={{ background: '#f8fafc', padding: '0.75rem', borderRadius: 8, marginBottom: '0.85rem', border: '1px solid #e2e8f0' }}>
                                <div style={{ fontSize: '0.8rem', fontWeight: 700, color: '#334155', marginBottom: '0.4rem' }}>
                                    Prescription Items Requiring Clearance:
                                </div>
                                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
                                    {p.items && p.items.length > 0 ? (
                                        p.items.map((it, idx) => (
                                            <span key={idx} className="badge badge-warning" style={{ fontSize: '0.8rem', padding: '0.35rem 0.65rem' }}>
                                                {it.name} ({it.generic_name}) &times; {it.quantity} units
                                            </span>
                                        ))
                                    ) : (
                                        <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                                            Antibiotics / Schedule H Items
                                        </span>
                                    )}
                                </div>
                            </div>

                            {/* Action Buttons */}
                            {p.prescription_status === 'PENDING' ? (
                                <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end', paddingTop: '0.25rem' }}>
                                    <button 
                                        className="btn btn-danger btn-sm" 
                                        onClick={() => handleVerify(p.prescription_id, 'REJECTED')}
                                    >
                                        <XCircle size={14} /> Reject Prescription
                                    </button>
                                    <button 
                                        className="btn btn-success btn-sm" 
                                        onClick={() => handleVerify(p.prescription_id, 'VERIFIED')}
                                    >
                                        <CheckCircle size={14} /> Approve & Clear Order
                                    </button>
                                </div>
                            ) : (
                                <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', textAlign: 'right' }}>
                                    Decision recorded: <strong>{p.prescription_status}</strong> at {p.verified_at ? new Date(p.verified_at).toLocaleTimeString() : 'Earlier'}
                                </div>
                            )}
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}
