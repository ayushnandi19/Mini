import React, { useState, useEffect } from 'react';
import { ShoppingCart, Trash2, Plus, Minus, CreditCard, Banknote, ShieldAlert, CheckCircle } from 'lucide-react';
import { api } from '../../services/api';

export default function CartModal({ isOpen, onClose, cart, setCart, onOrderPlaced, creditInfo }) {
    const [paymentMode, setPaymentMode] = useState('CASH');
    const [deliveryNotes, setDeliveryNotes] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState('');

    useEffect(() => {
        if (isOpen) {
            setError('');
        }
    }, [isOpen]);

    if (!isOpen) return null;

    const subtotal = cart.reduce((sum, item) => sum + (item.unit_price * item.quantity), 0);
    const hasRx = cart.some(item => item.prescription_required === 1);

    const updateQty = (id, delta) => {
        setCart(prev => prev.map(item => {
            if (item.medicine_id === id) {
                const newQty = item.quantity + delta;
                if (newQty <= 0) return null;
                if (newQty > item.available_stock) {
                    alert(`Maximum available stock is ${item.available_stock}`);
                    return item;
                }
                return { ...item, quantity: newQty };
            }
            return item;
        }).filter(Boolean));
    };

    const removeItem = (id) => {
        setCart(prev => prev.filter(item => item.medicine_id !== id));
    };

    const handlePlaceOrder = async () => {
        setError('');
        if (cart.length === 0) return;

        // Credit check
        if (paymentMode === 'CREDIT' && creditInfo) {
            const availableCredit = creditInfo.credit_limit - creditInfo.credit_used;
            if (subtotal > availableCredit) {
                setError(`Order total (₹${subtotal.toFixed(2)}) exceeds your available credit (₹${availableCredit.toFixed(2)}).`);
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
            onOrderPlaced(res.order);
            onClose();
        } catch (err) {
            setError(err.message);
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className="modal-overlay" onClick={onClose}>
            <div className="modal-content" onClick={e => e.stopPropagation()}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                        <ShoppingCart size={22} color="var(--primary)" />
                        <h2 style={{ fontSize: '1.25rem', fontWeight: 800 }}>Review Order & Checkout</h2>
                    </div>
                    <button className="btn btn-outline btn-sm" onClick={onClose}>✕</button>
                </div>

                {error && (
                    <div className="alert alert-danger" style={{ background: '#fee2e2', color: '#dc2626', border: '1px solid #fca5a5' }}>
                        {error}
                    </div>
                )}

                {cart.length === 0 ? (
                    <div style={{ textAlign: 'center', padding: '2.5rem 0', color: 'var(--text-muted)' }}>
                        <ShoppingCart size={40} style={{ margin: '0 auto 0.75rem', opacity: 0.4 }} />
                        <p>Your order cart is empty.</p>
                    </div>
                ) : (
                    <>
                        {/* Items List */}
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', maxHeight: '240px', overflowY: 'auto', marginBottom: '1rem', paddingRight: '0.25rem' }}>
                            {cart.map(item => (
                                <div key={item.medicine_id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.65rem 0.85rem', background: '#f8fafc', borderRadius: 8, border: '1px solid var(--border)' }}>
                                    <div style={{ flex: 1 }}>
                                        <div style={{ fontWeight: 700, fontSize: '0.9rem' }}>{item.name}</div>
                                        <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                                            ₹{item.unit_price.toFixed(2)} each {item.prescription_required === 1 && <span className="badge badge-warning" style={{ fontSize: '0.65rem', padding: '0.1rem 0.35rem' }}>Rx Required</span>}
                                        </div>
                                    </div>

                                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                                        <div style={{ display: 'flex', alignItems: 'center', border: '1px solid var(--border)', borderRadius: 6, background: 'white' }}>
                                            <button className="btn btn-sm" style={{ padding: '0.2rem 0.5rem' }} onClick={() => updateQty(item.medicine_id, -1)}><Minus size={12} /></button>
                                            <span style={{ padding: '0.2rem 0.5rem', fontWeight: 700, fontSize: '0.85rem' }}>{item.quantity}</span>
                                            <button className="btn btn-sm" style={{ padding: '0.2rem 0.5rem' }} onClick={() => updateQty(item.medicine_id, 1)}><Plus size={12} /></button>
                                        </div>

                                        <div style={{ width: '80px', textAlign: 'right', fontWeight: 800 }}>
                                            ₹{(item.unit_price * item.quantity).toFixed(2)}
                                        </div>

                                        <button className="btn btn-outline btn-sm" style={{ padding: '0.35rem', color: '#dc2626', borderColor: '#fecaca' }} onClick={() => removeItem(item.medicine_id)}>
                                            <Trash2 size={14} />
                                        </button>
                                    </div>
                                </div>
                            ))}
                        </div>

                        {/* Prescription Warning if needed */}
                        {hasRx && (
                            <div className="alert alert-warning" style={{ fontSize: '0.8rem', padding: '0.65rem' }}>
                                <ShieldAlert size={16} />
                                <div>
                                    Contains <strong>Schedule H / Antibiotic</strong> medicines. Order will be submitted for Registered Doctor prescription verification before dispatch.
                                </div>
                            </div>
                        )}

                        {/* Payment Mode Selector */}
                        <div style={{ marginBottom: '1rem' }}>
                            <label style={{ fontSize: '0.8rem', fontWeight: 700, textTransform: 'uppercase', color: 'var(--text-muted)', display: 'block', marginBottom: '0.4rem' }}>
                                Payment Method
                            </label>
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                                <div 
                                    onClick={() => setPaymentMode('CASH')}
                                    style={{
                                        border: `2px solid ${paymentMode === 'CASH' ? 'var(--primary)' : 'var(--border)'}`,
                                        background: paymentMode === 'CASH' ? '#f0f9ff' : 'white',
                                        borderRadius: 8,
                                        padding: '0.75rem',
                                        cursor: 'pointer',
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: '0.5rem'
                                    }}
                                >
                                    <Banknote size={20} color={paymentMode === 'CASH' ? 'var(--primary)' : '#64748b'} />
                                    <div>
                                        <div style={{ fontWeight: 700, fontSize: '0.85rem' }}>Cash on Delivery</div>
                                        <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>Pay at delivery doorstep</div>
                                    </div>
                                </div>

                                <div 
                                    onClick={() => setPaymentMode('CREDIT')}
                                    style={{
                                        border: `2px solid ${paymentMode === 'CREDIT' ? 'var(--primary)' : 'var(--border)'}`,
                                        background: paymentMode === 'CREDIT' ? '#f0fdf4' : 'white',
                                        borderRadius: 8,
                                        padding: '0.75rem',
                                        cursor: 'pointer',
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: '0.5rem'
                                    }}
                                >
                                    <CreditCard size={20} color={paymentMode === 'CREDIT' ? '#16a34a' : '#64748b'} />
                                    <div>
                                        <div style={{ fontWeight: 700, fontSize: '0.85rem' }}>Distributor Credit</div>
                                        <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                                            {creditInfo ? `Avail: ₹${(creditInfo.credit_limit - creditInfo.credit_used).toFixed(0)}` : 'Credit line'}
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Order Summary & Submit */}
                        <div style={{ borderTop: '2px dashed var(--border)', paddingTop: '1rem' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                                <span style={{ fontSize: '1rem', fontWeight: 600 }}>Total Order Payable:</span>
                                <span style={{ fontSize: '1.4rem', fontWeight: 800, color: 'var(--primary)' }}>₹{subtotal.toFixed(2)}</span>
                            </div>

                            <button 
                                className="btn btn-primary" 
                                style={{ width: '100%', padding: '0.75rem' }} 
                                onClick={handlePlaceOrder}
                                disabled={submitting}
                            >
                                {submitting ? 'Allocating batches with FEFO & locking...' : `Confirm & Place Order (₹${subtotal.toFixed(2)})`}
                            </button>
                        </div>
                    </>
                )}
            </div>
        </div>
    );
}
