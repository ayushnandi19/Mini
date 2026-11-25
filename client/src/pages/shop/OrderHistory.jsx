import React, { useState, useEffect } from 'react';
import { Package, Clock, CheckCircle2, RotateCcw, AlertCircle, MessageSquare, ChevronDown, ChevronUp, Layers } from 'lucide-react';
import { api } from '../../services/api';

export default function OrderHistory({ onReorderLoaded }) {
    const [orders, setOrders] = useState([]);
    const [loading, setLoading] = useState(true);
    const [selectedOrderId, setSelectedOrderId] = useState(null);
    const [orderDetails, setOrderDetails] = useState({});
    const [reordering, setReordering] = useState(false);

    const loadOrders = async () => {
        try {
            setLoading(true);
            const data = await api.getOrders();
            setOrders(data);
            if (data.length > 0 && !selectedOrderId) {
                viewOrderDetails(data[0].order_id);
            }
        } catch (err) {
            console.error('Failed to load orders:', err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadOrders();
        // Auto poll every 10 seconds for live status updates from distributor/delivery agent
        const interval = setInterval(loadOrders, 10000);
        return () => clearInterval(interval);
    }, []);

    const viewOrderDetails = async (orderId) => {
        if (selectedOrderId === orderId && orderDetails[orderId]) {
            return;
        }
        setSelectedOrderId(orderId);
        try {
            const data = await api.getOrderById(orderId);
            setOrderDetails(prev => ({ ...prev, [orderId]: data }));
        } catch (err) {
            console.error('Failed to load details for order:', orderId, err);
        }
    };

    const handleReorder = async (orderId) => {
        setReordering(true);
        try {
            const res = await api.reorder(orderId);
            if (res.cartItems && res.cartItems.length > 0) {
                onReorderLoaded(res.cartItems);
                alert(`Reorder cart loaded with ${res.cartItems.length} items from Order #${orderId}! Opening cart...`);
            } else {
                alert('All items from this past order are currently out of stock.');
            }
        } catch (err) {
            alert(err.message);
        } finally {
            setReordering(false);
        }
    };

    const steps = [
        { key: 'PLACED', label: 'Placed' },
        { key: 'PACKED', label: 'Packed' },
        { key: 'DISPATCHED', label: 'Dispatched' },
        { key: 'OUT_FOR_DELIVERY', label: 'Out for Delivery' },
        { key: 'DELIVERED', label: 'Delivered' }
    ];

    const getStepClass = (currentStatus, stepKey, stepIndex) => {
        const orderStatusIndex = steps.findIndex(s => s.key === currentStatus);
        if (currentStatus === 'CANCELLED') return '';
        if (stepIndex < orderStatusIndex) return 'completed';
        if (stepIndex === orderStatusIndex) return 'active';
        return '';
    };

    return (
        <div className="container">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
                <div>
                    <h1 style={{ fontSize: '1.5rem', fontWeight: 800 }}>My Orders & Delivery Tracking</h1>
                    <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>Real-time state tracking with audit trace</p>
                </div>
                <button className="btn btn-outline btn-sm" onClick={loadOrders}>
                    🔄 Refresh
                </button>
            </div>

            {loading && orders.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '3rem', color: 'var(--text-muted)' }}>Loading your orders...</div>
            ) : orders.length === 0 ? (
                <div className="card" style={{ textAlign: 'center', padding: '3rem' }}>
                    <Package size={48} style={{ margin: '0 auto 1rem', opacity: 0.3 }} />
                    <h3>No past orders yet</h3>
                    <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>Browse the catalogue and place your first order!</p>
                </div>
            ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                    {orders.map(order => {
                        const isExpanded = selectedOrderId === order.order_id;
                        const details = orderDetails[order.order_id];

                        return (
                            <div key={order.order_id} className="card" style={{ borderColor: isExpanded ? 'var(--primary)' : 'var(--border)' }}>
                                {/* Header */}
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem', cursor: 'pointer' }} onClick={() => viewOrderDetails(order.order_id)}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                                        <div style={{ background: '#e0f2fe', color: '#0284c7', padding: '0.5rem', borderRadius: 8 }}>
                                            <Package size={22} />
                                        </div>
                                        <div>
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                                <h3 style={{ fontSize: '1.05rem', fontWeight: 800 }}>Order #{order.order_id}</h3>
                                                <span className={`badge ${order.status === 'DELIVERED' ? 'badge-success' : order.status === 'CANCELLED' ? 'badge-danger' : 'badge-primary'}`}>
                                                    {order.status.replace(/_/g, ' ')}
                                                </span>
                                                <span className="badge badge-secondary">{order.payment_mode}</span>
                                            </div>
                                            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                                                {new Date(order.order_date).toLocaleString()} • {order.total_items} items
                                            </div>
                                        </div>
                                    </div>

                                    <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                                        <div style={{ textAlign: 'right' }}>
                                            <div style={{ fontSize: '1.15rem', fontWeight: 800 }}>₹{order.total_amount.toFixed(2)}</div>
                                            {order.prescription_status !== 'NONE' && (
                                                <div style={{ fontSize: '0.7rem', color: order.prescription_status === 'VERIFIED' ? '#16a34a' : '#d97706' }}>
                                                    Rx: {order.prescription_status}
                                                </div>
                                            )}
                                        </div>

                                        <button 
                                            className="btn btn-outline btn-sm" 
                                            disabled={reordering}
                                            onClick={(e) => { e.stopPropagation(); handleReorder(order.order_id); }}
                                            title="Copy past items to new order"
                                        >
                                            <RotateCcw size={14} /> Reorder
                                        </button>

                                        {isExpanded ? <ChevronUp size={20} color="var(--text-muted)" /> : <ChevronDown size={20} color="var(--text-muted)" />}
                                    </div>
                                </div>

                                {/* Order State Stepper */}
                                <div style={{ marginTop: '1.25rem', padding: '0 0.5rem' }}>
                                    <div className="timeline">
                                        {steps.map((st, i) => {
                                            const cls = getStepClass(order.status, st.key, i);
                                            return (
                                                <div key={st.key} className={`timeline-step ${cls}`}>
                                                    <div className="timeline-dot">
                                                        {cls === 'completed' ? '✓' : i + 1}
                                                    </div>
                                                    <div className="timeline-label">{st.label}</div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>

                                {/* Detailed Content When Expanded */}
                                {isExpanded && details && (
                                    <div style={{ borderTop: '1px solid var(--border)', marginTop: '1rem', paddingTop: '1rem' }}>
                                        <h4 style={{ fontSize: '0.9rem', fontWeight: 700, marginBottom: '0.5rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                                            <Layers size={16} color="var(--primary)" /> Allocated Batches (FEFO Traceability):
                                        </h4>

                                        <div className="table-container" style={{ marginBottom: '1rem' }}>
                                            <table>
                                                <thead>
                                                    <tr>
                                                        <th>Medicine</th>
                                                        <th>Ordered Qty</th>
                                                        <th>Unit Price</th>
                                                        <th>Allocated Batch(es) (FEFO)</th>
                                                        <th>Subtotal</th>
                                                    </tr>
                                                </thead>
                                                <tbody>
                                                    {details.items && details.items.map(it => (
                                                        <tr key={it.item_id}>
                                                            <td>
                                                                <strong>{it.medicine_name}</strong>
                                                                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{it.generic_name}</div>
                                                            </td>
                                                            <td>{it.quantity}</td>
                                                            <td>₹{it.unit_price.toFixed(2)}</td>
                                                            <td>
                                                                {it.allocations && it.allocations.map(al => (
                                                                    <div key={al.reservation_id} style={{ fontSize: '0.8rem' }}>
                                                                        <span className="badge badge-primary">{al.batch_no}</span>
                                                                        <span style={{ color: 'var(--text-muted)', marginLeft: 6 }}>
                                                                            ({al.quantity} units, exp: {al.expiry_date})
                                                                        </span>
                                                                    </div>
                                                                ))}
                                                            </td>
                                                            <td><strong>₹{it.subtotal.toFixed(2)}</strong></td>
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                        </div>

                                        {/* Stage-wise SMS Log */}
                                        {details.smsHistory && details.smsHistory.length > 0 && (
                                            <div>
                                                <h4 style={{ fontSize: '0.85rem', fontWeight: 700, marginBottom: '0.4rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                                                    <MessageSquare size={14} /> SMS Notifications Sent to Registered Mobile:
                                                </h4>
                                                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                                                    {details.smsHistory.map(sms => (
                                                        <div key={sms.message_id} style={{ fontSize: '0.75rem', padding: '0.4rem 0.65rem', background: '#f8fafc', borderRadius: 6, border: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between' }}>
                                                            <span>📲 <strong>[{sms.stage}]</strong> {sms.message}</span>
                                                            <span style={{ color: 'var(--text-muted)', whiteSpace: 'nowrap', marginLeft: '0.5rem' }}>{new Date(sms.sent_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                                                        </div>
                                                    ))}
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
}
