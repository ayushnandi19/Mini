import React, { useState, useEffect } from 'react';
import { Stethoscope, CheckCircle, XCircle, RefreshCw, ShieldAlert } from 'lucide-react';
import { api } from '../../services/api';
import { formatCurrency } from '../../utils/formatters';

export default function DoctorPortal({ notify }) {
    const [prescriptions, setPrescriptions] = useState([]);
    const [filter, setFilter] = useState('PENDING');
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
        let active = true;
        api.getPrescriptions()
            .then(data => {
                if (active) setPrescriptions(data);
            })
            .catch(err => console.error('Failed to load prescriptions:', err))
            .finally(() => {
                if (active) setLoading(false);
            });
        return () => { active = false; };
    }, []);

    const handleVerify = async (prescriptionId, status) => {
        try {
            await api.verifyPrescription(prescriptionId, {
                status,
                notes: `Clinically evaluated and ${status} by verified physician at ${new Date().toLocaleTimeString()}`
            });
            const msg = `Prescription #${prescriptionId} ${status === 'VERIFIED' ? 'approved for warehouse packing' : 'rejected'}.`;
            setActionMsg(msg);
            notify?.(msg, status === 'VERIFIED' ? 'success' : 'error');
            loadPrescriptions();
        } catch (err) {
            notify?.(err.message, 'error');
        }
    };

    const displayedPrescriptions =
        filter === 'PENDING'
            ? prescriptions.filter(p => p.prescription_status === 'PENDING')
            : prescriptions;

    const pendingCount = prescriptions.filter(p => p.prescription_status === 'PENDING').length;
    const verifiedCount = prescriptions.filter(p => p.prescription_status === 'VERIFIED').length;
    const rejectedCount = prescriptions.filter(p => p.prescription_status === 'REJECTED').length;

    return (
        <div className="container">
            <div className="page-header">
                <div>
                    <span className="page-eyebrow">
                        <Stethoscope size={13} /> Clinical Regulatory Gate
                    </span>
                    <h1 className="page-title">Doctor Prescription Clearance Desk</h1>
                    <p className="page-subtitle">
                        Review and authorize Schedule H / H1 antibiotic and controlled wholesale requisitions.
                    </p>
                </div>

                <div style={{ display: 'flex', gap: '0.6rem', alignItems: 'center', flexWrap: 'wrap' }}>
                    <div className="nav-center" role="tablist" aria-label="Prescription queue filter">
                        <button
                            type="button"
                            role="tab"
                            aria-selected={filter === 'PENDING'}
                            className={`nav-tab ${filter === 'PENDING' ? 'active' : ''}`}
                            onClick={() => setFilter('PENDING')}
                        >
                            Pending Review ({pendingCount})
                        </button>
                        <button
                            type="button"
                            role="tab"
                            aria-selected={filter === 'ALL'}
                            className={`nav-tab ${filter === 'ALL' ? 'active' : ''}`}
                            onClick={() => setFilter('ALL')}
                        >
                            All Submissions ({prescriptions.length})
                        </button>
                    </div>
                    <button type="button" className="btn btn-outline btn-sm" onClick={loadPrescriptions}>
                        <RefreshCw size={14} /> Refresh
                    </button>
                </div>
            </div>

            {actionMsg && (
                <div className="alert alert-success" style={{ marginBottom: '1.25rem' }}>
                    <CheckCircle size={16} />
                    <span>{actionMsg}</span>
                </div>
            )}

            {!loading && prescriptions.length > 0 && (
                <div className="grid-4" style={{ marginBottom: '1.25rem' }}>
                    <div className="kpi-card" style={{ borderTop: '3px solid var(--warning)' }}>
                        <div className="kpi-label"><span>Pending Clearance</span></div>
                        <div className="kpi-value">{pendingCount}</div>
                    </div>
                    <div className="kpi-card" style={{ borderTop: '3px solid var(--success)' }}>
                        <div className="kpi-label"><span>Clinically Approved</span></div>
                        <div className="kpi-value">{verifiedCount}</div>
                    </div>
                    <div className="kpi-card" style={{ borderTop: '3px solid var(--danger)' }}>
                        <div className="kpi-label"><span>Rejected</span></div>
                        <div className="kpi-value">{rejectedCount}</div>
                    </div>
                    <div className="kpi-card" style={{ borderTop: '3px solid var(--accent)' }}>
                        <div className="kpi-label"><span>Total Submissions</span></div>
                        <div className="kpi-value">{prescriptions.length}</div>
                    </div>
                </div>
            )}

            {loading ? (
                <div className="card" style={{ textAlign: 'center', padding: '3.5rem', color: 'var(--ink-muted)' }}>
                    Loading prescription clearance queue...
                </div>
            ) : displayedPrescriptions.length === 0 ? (
                <div className="card" style={{ textAlign: 'center', padding: '3.75rem 1.5rem' }}>
                    <CheckCircle size={42} color="var(--success)" style={{ margin: '0 auto 0.75rem', opacity: 0.85 }} />
                    <h3 style={{ fontSize: '1.15rem', marginBottom: '0.3rem' }}>No prescriptions awaiting review</h3>
                    <p style={{ color: 'var(--ink-muted)', fontSize: '0.88rem', maxWidth: 460, margin: '0 auto' }}>
                        All incoming wholesale pharmacy requisitions containing Schedule H items have been evaluated.
                    </p>
                </div>
            ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1.15rem' }}>
                    {displayedPrescriptions.map(p => (
                        <article
                            key={p.prescription_id}
                            className="card"
                            style={{
                                borderLeft: `4px solid ${
                                    p.prescription_status === 'VERIFIED'
                                        ? 'var(--success)'
                                        : p.prescription_status === 'REJECTED'
                                        ? 'var(--danger)'
                                        : 'var(--warning)'
                                }`
                            }}
                        >
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '1rem', marginBottom: '0.85rem' }}>
                                <div>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                                        <h3 className="mono" style={{ fontSize: '1.1rem', fontWeight: 700 }}>
                                            Order #{p.order_id}
                                        </h3>
                                        <span className={`badge ${
                                            p.prescription_status === 'VERIFIED'
                                                ? 'badge-success'
                                                : p.prescription_status === 'REJECTED'
                                                ? 'badge-danger'
                                                : 'badge-warning'
                                        }`}>
                                            {p.prescription_status}
                                        </span>
                                    </div>
                                    <div style={{ fontSize: '0.84rem', color: 'var(--ink-muted)', marginTop: '0.25rem' }}>
                                        Retail Pharmacy: <strong>{p.shop_name || p.shop_owner_name}</strong> • Contact:{' '}
                                        <strong className="mono">{p.phone || 'N/A'}</strong>
                                    </div>
                                </div>

                                <div style={{ textAlign: 'right' }}>
                                    <div className="mono" style={{ fontSize: '1.2rem', fontWeight: 700 }}>
                                        {formatCurrency(p.total_amount)}
                                    </div>
                                    <div className="mono" style={{ fontSize: '0.73rem', color: 'var(--ink-muted)' }}>
                                        {new Date(p.order_date).toLocaleString()}
                                    </div>
                                </div>
                            </div>

                            {p.notes && (
                                <div className="alert alert-info" style={{ fontSize: '0.8rem', marginBottom: '0.85rem' }}>
                                    <strong>Clinical Note:</strong> {p.notes}
                                </div>
                            )}

                            <div style={{ background: 'var(--surface-canvas)', padding: '0.85rem 1rem', borderRadius: 'var(--radius-sm)', marginBottom: '0.9rem', border: '1px solid var(--border)' }}>
                                <div style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--ink-secondary)', marginBottom: '0.5rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                                    <ShieldAlert size={14} color="var(--warning)" /> Controlled / Schedule H Line Items
                                </div>
                                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem' }}>
                                    {p.items && p.items.length > 0 ? (
                                        p.items.map((it, idx) => (
                                            <span key={idx} className="badge badge-warning" style={{ fontSize: '0.78rem', padding: '0.32rem 0.65rem' }}>
                                                {it.name} ({it.generic_name}) &times; <span className="mono">{it.quantity}</span>
                                            </span>
                                        ))
                                    ) : (
                                        <span style={{ fontSize: '0.8rem', color: 'var(--ink-muted)' }}>
                                            Schedule H / Controlled Pharmaceutical Items
                                        </span>
                                    )}
                                </div>
                            </div>

                            {p.prescription_status === 'PENDING' ? (
                                <div style={{ display: 'flex', gap: '0.55rem', justifyContent: 'flex-end', flexWrap: 'wrap' }}>
                                    <button
                                        type="button"
                                        className="btn btn-danger btn-sm"
                                        onClick={() => handleVerify(p.prescription_id, 'REJECTED')}
                                    >
                                        <XCircle size={14} /> Reject Prescription
                                    </button>
                                    <button
                                        type="button"
                                        className="btn btn-success btn-sm"
                                        onClick={() => handleVerify(p.prescription_id, 'VERIFIED')}
                                    >
                                        <CheckCircle size={14} /> Approve &amp; Clear Order
                                    </button>
                                </div>
                            ) : (
                                <div className="mono" style={{ fontSize: '0.76rem', color: 'var(--ink-muted)', textAlign: 'right' }}>
                                    Cleared: <strong>{p.prescription_status}</strong> •{' '}
                                    {p.verified_at ? new Date(p.verified_at).toLocaleTimeString() : 'Recorded'}
                                </div>
                            )}
                        </article>
                    ))}
                </div>
            )}
        </div>
    );
}
