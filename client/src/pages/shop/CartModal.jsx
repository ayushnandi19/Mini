import React, { useState, useEffect } from 'react';
import { ShoppingCart, Trash2, Plus, Minus, CreditCard, Banknote, ShieldAlert, X, Lock } from 'lucide-react';
import { api } from '../../services/api';
import { formatCurrency } from '../../utils/formatters';

export default function CartModal({ isOpen, onClose, cart, setCart, onOrderPlaced, creditInfo, notify }) {
    const [paymentMode, setPaymentMode] = useState('CASH');
    const [deliveryNotes, setDeliveryNotes] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState('');

    useEffect(() => {
        if (!isOpen) return;
        const onKey = (e) => {
            if (e.key === 'Escape') {
                setError('');
                onClose();
            }
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [isOpen, onClose]);

    if (!isOpen) return null;

    const handleCloseModal = () => {
        setError('');
        onClose();
    };

    const subtotal = cart.reduce((sum, item) => sum + item.unit_price * item.quantity, 0);
    const hasRx = cart.some(item => item.prescription_required === 1);

    const updateQty = (id, delta) => {
        setCart(prev =>
            prev
                .map(item => {
                    if (item.medicine_id === id) {
                        const newQty = item.quantity + delta;
                        if (newQty <= 0) return null;
                        if (newQty > item.available_stock) {
                            notify?.(`Maximum available stock is ${item.available_stock} units.`, 'error');
                            return item;
                        }
                        return { ...item, quantity: newQty };
                    }
                    return item;
                })
                .filter(Boolean)
        );
    };

    const removeItem = (id) => {
        setCart(prev => prev.filter(item => item.medicine_id !== id));
    };

    const handlePlaceOrder = async () => {
        setError('');
        if (cart.length === 0) return;

        if (paymentMode === 'CREDIT' && creditInfo) {
            const availableCredit = creditInfo.credit_limit - creditInfo.credit_used;
            if (subtotal > availableCredit) {
                setError(`Order total (${formatCurrency(subtotal)}) exceeds available credit (${formatCurrency(availableCredit)}).`);
                return;
            }
        }

        setSubmitting(true);
        try {
            const payload = {
                items: cart.map(item => ({ medicineId: item.medicine_id, quantity: item.quantity })),
                paymentMode,
                deliveryNotes,
                prescriptionUrl: hasRx ? 'uploads/rx_sample.jpg' : null
            };

            const res = await api.placeOrder(payload);
            setCart([]);
            setDeliveryNotes('');
            onOrderPlaced(res.order);
            onClose();
        } catch (err) {
            setError(err.message);
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className="modal-overlay" onClick={handleCloseModal}>
            <div className="modal-content" role="dialog" aria-modal="true" aria-label="Requisition and Checkout" onClick={e => e.stopPropagation()} style={{ maxWidth: '580px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                        <div style={{
                            width: 36,
                            height: 36,
                            borderRadius: 10,
                            background: 'var(--accent-soft)',
                            color: 'var(--accent)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center'
                        }}>
                            <ShoppingCart size={18} />
                        </div>
                        <div>
                            <h2 style={{ fontSize: '1.2rem', fontWeight: 800 }}>Requisition &amp; Checkout</h2>
                            <div style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>
                                FEFO batch allocation locked atomically on confirmation
                            </div>
                        </div>
                    </div>
                    <button type="button" className="btn btn-outline btn-sm" onClick={handleCloseModal} aria-label="Close cart">
                        <X size={15} />
                    </button>
                </div>

                {error && (
                    <div className="alert alert-danger" style={{ marginBottom: '1rem' }}>
                        {error}
                    </div>
                )}

                {cart.length === 0 ? (
                    <div style={{ textAlign: 'center', padding: '2.75rem 1rem', color: 'var(--ink-muted)' }}>
                        <ShoppingCart size={38} style={{ margin: '0 auto 0.75rem', opacity: 0.35 }} />
                        <div style={{ fontWeight: 700, color: 'var(--ink-primary)', marginBottom: '0.25rem' }}>Your requisition cart is empty</div>
                        <p style={{ fontSize: '0.85rem' }}>Select medicines from the wholesale formulary to build an order.</p>
                    </div>
                ) : (
                    <>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem', maxHeight: '230px', overflowY: 'auto', marginBottom: '1rem', paddingRight: '0.25rem' }}>
                            {cart.map(item => (
                                <div
                                    key={item.medicine_id}
                                    style={{
                                        display: 'flex',
                                        justifyContent: 'space-between',
                                        alignItems: 'center',
                                        gap: '0.75rem',
                                        padding: '0.7rem 0.85rem',
                                        background: 'var(--surface-canvas)',
                                        borderRadius: 'var(--radius-sm)',
                                        border: '1px solid var(--border)'
                                    }}
                                >
                                    <div style={{ flex: 1, minWidth: 0 }}>
                                        <div style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--ink-primary)' }}>{item.name}</div>
                                        <div style={{ fontSize: '0.76rem', color: 'var(--ink-muted)', display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                                            <span className="mono">{formatCurrency(item.unit_price)} / unit</span>
                                            {item.prescription_required === 1 && (
                                                <span className="badge badge-warning" style={{ fontSize: '0.65rem', padding: '0.1rem 0.4rem' }}>Schedule H Rx</span>
                                            )}
                                        </div>
                                    </div>

                                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
                                        <div style={{ display: 'flex', alignItems: 'center', border: '1px solid var(--border-strong)', borderRadius: 7, background: '#ffffff' }}>
                                            <button type="button" className="btn btn-sm btn-ghost" style={{ padding: '0.25rem 0.45rem' }} onClick={() => updateQty(item.medicine_id, -1)} aria-label="Decrease quantity">
                                                <Minus size={12} />
                                            </button>
                                            <span className="mono" style={{ padding: '0 0.45rem', fontWeight: 700, fontSize: '0.82rem' }}>{item.quantity}</span>
                                            <button type="button" className="btn btn-sm btn-ghost" style={{ padding: '0.25rem 0.45rem' }} onClick={() => updateQty(item.medicine_id, 1)} aria-label="Increase quantity">
                                                <Plus size={12} />
                                            </button>
                                        </div>

                                        <div className="mono" style={{ width: '78px', textAlign: 'right', fontWeight: 700, fontSize: '0.88rem' }}>
                                            {formatCurrency(item.unit_price * item.quantity)}
                                        </div>

                                        <button
                                            type="button"
                                            className="btn btn-outline btn-sm"
                                            style={{ padding: '0.32rem', color: 'var(--danger)', borderColor: 'var(--danger-border)' }}
                                            onClick={() => removeItem(item.medicine_id)}
                                            aria-label={`Remove ${item.name}`}
                                        >
                                            <Trash2 size={14} />
                                        </button>
                                    </div>
                                </div>
                            ))}
                        </div>

                        {hasRx && (
                            <div className="alert alert-warning" style={{ fontSize: '0.8rem', marginBottom: '1rem' }}>
                                <ShieldAlert size={16} />
                                <div>
                                    Contains <strong>Schedule H / Controlled</strong> medicines. Order will require Registered Physician verification prior to warehouse packing.
                                </div>
                            </div>
                        )}

                        <div style={{ marginBottom: '0.9rem' }}>
                            <span className="field-label">Settlement Method</span>
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.65rem' }}>
                                <button
                                    type="button"
                                    onClick={() => setPaymentMode('CASH')}
                                    style={{
                                        textAlign: 'left',
                                        border: `1.5px solid ${paymentMode === 'CASH' ? 'var(--accent)' : 'var(--border)'}`,
                                        background: paymentMode === 'CASH' ? 'var(--accent-soft)' : '#ffffff',
                                        borderRadius: 'var(--radius-sm)',
                                        padding: '0.7rem 0.85rem',
                                        cursor: 'pointer',
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: '0.6rem'
                                    }}
                                >
                                    <Banknote size={19} color={paymentMode === 'CASH' ? 'var(--accent)' : 'var(--ink-muted)'} />
                                    <div>
                                        <div style={{ fontWeight: 700, fontSize: '0.84rem', color: 'var(--ink-primary)' }}>Cash on Delivery</div>
                                        <div style={{ fontSize: '0.72rem', color: 'var(--ink-muted)' }}>Settle upon OTP handover</div>
                                    </div>
                                </button>

                                <button
                                    type="button"
                                    onClick={() => setPaymentMode('CREDIT')}
                                    style={{
                                        textAlign: 'left',
                                        border: `1.5px solid ${paymentMode === 'CREDIT' ? 'var(--accent)' : 'var(--border)'}`,
                                        background: paymentMode === 'CREDIT' ? 'var(--accent-soft)' : '#ffffff',
                                        borderRadius: 'var(--radius-sm)',
                                        padding: '0.7rem 0.85rem',
                                        cursor: 'pointer',
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: '0.6rem'
                                    }}
                                >
                                    <CreditCard size={19} color={paymentMode === 'CREDIT' ? 'var(--accent)' : 'var(--ink-muted)'} />
                                    <div>
                                        <div style={{ fontWeight: 700, fontSize: '0.84rem', color: 'var(--ink-primary)' }}>Distributor Credit</div>
                                        <div className="mono" style={{ fontSize: '0.71rem', color: 'var(--ink-muted)' }}>
                                            {creditInfo ? `Avail: ₹${(creditInfo.credit_limit - creditInfo.credit_used).toFixed(0)}` : 'Credit Line'}
                                        </div>
                                    </div>
                                </button>
                            </div>
                        </div>

                        <div style={{ marginBottom: '1rem' }}>
                            <label className="field-label" htmlFor="delivery-notes">Dispatch / Cold-Chain Instructions (Optional)</label>
                            <input
                                id="delivery-notes"
                                className="input"
                                placeholder="e.g. Deliver before 6 PM at counter #2"
                                value={deliveryNotes}
                                onChange={e => setDeliveryNotes(e.target.value)}
                            />
                        </div>

                        <div style={{ borderTop: '1px solid var(--border)', paddingTop: '1rem' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.9rem' }}>
                                <span style={{ fontSize: '0.95rem', fontWeight: 600, color: 'var(--ink-secondary)' }}>Total Order Payable</span>
                                <span className="mono" style={{ fontSize: '1.4rem', fontWeight: 800, color: 'var(--accent)' }}>
                                    {formatCurrency(subtotal)}
                                </span>
                            </div>

                            <button
                                type="button"
                                className="btn btn-primary btn-lg"
                                style={{ width: '100%' }}
                                onClick={handlePlaceOrder}
                                disabled={submitting}
                            >
                                <Lock size={15} />
                                {submitting ? 'Acquiring Batch Locks & Committing...' : `Confirm & Place Order (${formatCurrency(subtotal)})`}
                            </button>
                        </div>
                    </>
                )}
            </div>
        </div>
    );
}
