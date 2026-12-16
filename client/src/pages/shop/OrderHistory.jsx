import React, { useState, useEffect, useCallback } from 'react';
import { Package, RotateCcw, MessageSquare, ChevronDown, ChevronUp, Layers, RefreshCw } from 'lucide-react';
import { api } from '../../services/api';

export default function OrderHistory({ onReorderLoaded, notify }) {
    const [orders, setOrders] = useState([]);
    const [loading, setLoading] = useState(true);
    const [selectedOrderId, setSelectedOrderId] = useState(null);
    const [orderDetails, setOrderDetails] = useState({});
    const [reordering, setReordering] = useState(false);

    const viewOrderDetails = useCallback(async (orderId) => {
        if (selectedOrderId === orderId && orderDetails[orderId]) {
            setSelectedOrderId(null);
            return;
        }
        setSelectedOrderId(orderId);
        if (orderDetails[orderId]) return;
        try {
            const data = await api.getOrderById(orderId);
            setOrderDetails(prev => ({ ...prev, [orderId]: data }));
        } catch (err) {
            console.error('Failed to load details for order:', orderId, err);
        }
    }, [selectedOrderId, orderDetails]);

    const loadOrders = useCallback(async () => {
        try {
            const data = await api.getOrders();
            setOrders(data);
        } catch (err) {
            console.error('Failed to load orders:', err);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        let active = true;
        async function initOrders() {
            try {
                const data = await api.getOrders();
                if (!active) return;
                setOrders(data);
                if (data.length > 0) {
                    setSelectedOrderId(data[0].order_id);
                    const detail = await api.getOrderById(data[0].order_id);
                    if (active) {
                        setOrderDetails(prev => ({ ...prev, [data[0].order_id]: detail }));
                    }
                }
            } catch (err) {
                console.error('Failed to load orders:', err);
            } finally {
                if (active) setLoading(false);
            }
        }
        initOrders();
        const interval = setInterval(loadOrders, 10000);
        return () => {
            active = false;
            clearInterval(interval);
        };
    }, [loadOrders]);

    const handleReorder = async (orderId) => {
        setReordering(true);
        try {
            const res = await api.reorder(orderId);
            if (res.cartItems && res.cartItems.length > 0) {
                onReorderLoaded(res.cartItems);
                notify?.(`Loaded ${res.cartItems.length} available items from Order #${orderId} into cart.`, 'success');
            } else {
                notify?.('All items from this past order are currently out of stock.', 'error');
            }
        } catch (err) {
            notify?.(err.message, 'error');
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

    const getStepClass = (currentStatus, stepIndex) => {
        const orderStatusIndex = steps.findIndex(s => s.key === currentStatus);
        if (currentStatus === 'CANCELLED') return '';
        if (currentStatus === 'DELIVERED') return 'completed';
        if (stepIndex < orderStatusIndex) return 'completed';
        if (stepIndex === orderStatusIndex) return 'active';
        return '';
    };

    return (
        <div className="container">
            <div className="page-header">
                <div>
                    <span className="page-eyebrow">
                        <Package size={13} /> Regulated Order Traceability
                    </span>
                    <h1 className="page-title">My Orders &amp; Delivery Tracking</h1>
                    <p className="page-subtitle">
                        Live dispatch state machine with FEFO batch lineage and SMS audit history.
                    </p>
                </div>
                <button type="button" className="btn btn-outline btn-sm" onClick={loadOrders}>
                    <RefreshCw size={14} /> Refresh
                </button>
            </div>

            {loading && orders.length === 0 ? (
                <div className="card" style={{ textAlign: 'center', padding: '3.5rem', color: 'var(--ink-muted)' }}>
                    Loading order history...
                </div>
            ) : orders.length === 0 ? (
                <div className="card" style={{ textAlign: 'center', padding: '3.5rem 1.5rem' }}>
                    <Package size={44} style={{ margin: '0 auto 0.85rem', opacity: 0.35, color: 'var(--ink-muted)' }} />
                    <h3 style={{ fontSize: '1.1rem', marginBottom: '0.25rem' }}>No requisitions placed yet</h3>
                    <p style={{ color: 'var(--ink-muted)', fontSize: '0.88rem' }}>
                        Browse the wholesale formulary and submit your first order for FEFO batch allocation.
                    </p>
                </div>
            ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1.15rem' }}>
                    {orders.map(order => {
                        const isExpanded = selectedOrderId === order.order_id;
                        const details = orderDetails[order.order_id];

                        return (
                            <article
                                key={order.order_id}
                                className="card"
                                style={{ borderColor: isExpanded ? 'var(--accent-border)' : 'var(--border)' }}
                            >
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
                                    <button
                                        type="button"
                                        onClick={() => viewOrderDetails(order.order_id)}
                                        aria-expanded={isExpanded}
                                        style={{
                                            flex: '1 1 260px',
                                            display: 'flex',
                                            alignItems: 'center',
                                            gap: '0.85rem',
                                            background: 'none',
                                            border: 'none',
                                            padding: 0,
                                            cursor: 'pointer',
                                            textAlign: 'left'
                                        }}
                                    >
                                        <div style={{ background: 'var(--accent-soft)', color: 'var(--accent)', padding: '0.6rem', borderRadius: 10 }}>
                                            <Package size={20} />
                                        </div>
                                        <div>
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                                                <h3 className="mono" style={{ fontSize: '1.05rem', fontWeight: 700 }}>Order #{order.order_id}</h3>
                                                <span className={`badge ${order.status === 'DELIVERED' ? 'badge-success' : order.status === 'CANCELLED' ? 'badge-danger' : 'badge-primary'}`}>
                                                    {order.status.replace(/_/g, ' ')}
                                                </span>
                                                <span className="badge badge-mono badge-secondary">{order.payment_mode}</span>
                                            </div>
                                            <div style={{ fontSize: '0.78rem', color: 'var(--ink-muted)', marginTop: '0.15rem' }}>
                                                {new Date(order.order_date).toLocaleString()} • {order.total_items} {order.total_items === 1 ? 'line item' : 'line items'}
                                            </div>
                                        </div>
                                    </button>

                                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.9rem' }}>
                                        <div style={{ textAlign: 'right' }}>
                                            <div className="mono" style={{ fontSize: '1.15rem', fontWeight: 700 }}>
                                                ₹{Number(order.total_amount).toFixed(2)}
                                            </div>
                                            {order.prescription_status !== 'NONE' && (
                                                <div className="mono" style={{ fontSize: '0.7rem', color: order.prescription_status === 'VERIFIED' ? 'var(--success)' : 'var(--warning)' }}>
                                                    Rx: {order.prescription_status}
                                                </div>
                                            )}
                                        </div>

                                        <button
                                            type="button"
                                            className="btn btn-outline btn-sm"
                                            disabled={reordering}
                                            onClick={() => handleReorder(order.order_id)}
                                        >
                                            <RotateCcw size={13} /> Reorder
                                        </button>

                                        <button
                                            type="button"
                                            className="btn btn-ghost btn-sm"
                                            onClick={() => viewOrderDetails(order.order_id)}
                                            aria-label={isExpanded ? 'Collapse order details' : 'Expand order details'}
                                            style={{ padding: '0.3rem' }}
                                        >
                                            {isExpanded ? <ChevronUp size={19} color="var(--ink-muted)" /> : <ChevronDown size={19} color="var(--ink-muted)" />}
                                        </button>
                                    </div>
                                </div>

                                {order.status !== 'CANCELLED' && (
                                    <div style={{ marginTop: '1.1rem', paddingTop: '0.65rem', borderTop: '1px solid var(--border-light)' }}>
                                        <div className="timeline">
                                            {steps.map((st, i) => {
                                                const cls = getStepClass(order.status, i);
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
                                )}

                                {isExpanded && details && (
                                    <div style={{ borderTop: '1px solid var(--border)', marginTop: '1rem', paddingTop: '1rem' }}>
                                        <h4 style={{ fontSize: '0.88rem', fontWeight: 700, marginBottom: '0.65rem', display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                                            <Layers size={15} color="var(--accent)" /> Allocated Batches (FEFO Traceability)
                                        </h4>

                                        <div className="table-container" style={{ marginBottom: '1rem' }}>
                                            <table>
                                                <thead>
                                                    <tr>
                                                        <th>Medicine</th>
                                                        <th>Ordered Qty</th>
                                                        <th>Unit Price</th>
                                                        <th>FEFO Lot Allocations</th>
                                                        <th>Subtotal</th>
                                                    </tr>
                                                </thead>
                                                <tbody>
                                                    {details.items && details.items.map(it => (
                                                        <tr key={it.item_id}>
                                                            <td>
                                                                <strong>{it.medicine_name}</strong>
                                                                {it.generic_name && it.generic_name.trim().toLowerCase() !== it.medicine_name.trim().toLowerCase() && (
                                                                    <div style={{ fontSize: '0.74rem', color: 'var(--ink-muted)' }}>{it.generic_name}</div>
                                                                )}
                                                            </td>
                                                            <td className="mono">{it.quantity}</td>
                                                            <td className="mono">₹{Number(it.unit_price).toFixed(2)}</td>
                                                            <td>
                                                                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
                                                                    {it.allocations && it.allocations.map(al => (
                                                                        <div key={al.reservation_id} style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap', fontSize: '0.78rem' }}>
                                                                            <span className="badge badge-mono badge-primary">{al.batch_no}</span>
                                                                            <span className="mono" style={{ color: 'var(--ink-muted)' }}>
                                                                                {al.quantity} {al.quantity === 1 ? 'unit' : 'units'} • exp {al.expiry_date}
                                                                            </span>
                                                                        </div>
                                                                    ))}
                                                                </div>
                                                            </td>
                                                            <td><strong className="mono">₹{Number(it.subtotal).toFixed(2)}</strong></td>
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                        </div>

                                        {details.smsHistory && details.smsHistory.length > 0 && (
                                            <div>
                                                <h4 style={{ fontSize: '0.82rem', fontWeight: 700, marginBottom: '0.45rem', color: 'var(--ink-muted)', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                                                    <MessageSquare size={14} /> Dispatch Notification Log
                                                </h4>
                                                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                                                    {details.smsHistory.map(sms => (
                                                        <div
                                                            key={sms.message_id}
                                                            style={{
                                                                fontSize: '0.77rem',
                                                                padding: '0.48rem 0.75rem',
                                                                background: 'var(--surface-canvas)',
                                                                borderRadius: 'var(--radius-xs)',
                                                                border: '1px solid var(--border)',
                                                                display: 'flex',
                                                                justifyContent: 'space-between',
                                                                gap: '0.75rem'
                                                            }}
                                                        >
                                                            <span>
                                                                <strong className="mono">[{sms.stage}]</strong> {sms.message}
                                                            </span>
                                                            <span className="mono" style={{ color: 'var(--ink-muted)', whiteSpace: 'nowrap' }}>
                                                                {new Date(sms.sent_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                                            </span>
                                                        </div>
                                                    ))}
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                )}
                            </article>
                        );
                    })}
                </div>
            )}
        </div>
    );
}
