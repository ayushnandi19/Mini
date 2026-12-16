import React, { useState, useEffect, useMemo } from 'react';
import {
    Search,
    ArrowRight,
    Pill,
    Syringe,
    FlaskConical,
    Stethoscope,
    Layers,
    Package,
    CreditCard,
    ShieldCheck,
    Lock,
    Truck,
    ShoppingCart,
    Activity
} from 'lucide-react';
import { api } from '../../services/api';
import { formatCurrency, formatShortDate } from '../../utils/formatters';

const CATEGORY_ICONS = {
    'Tablets': Pill,
    'Capsules': Pill,
    'Injections': Syringe,
    'Syrups & Suspensions': FlaskConical,
    'Surgicals & Dressings': Stethoscope,
    'Antibiotics & Rx': ShieldCheck,
    'General Healthcare': Activity
};

export default function ShopHome({
    user,
    creditInfo,
    cart,
    setCart,
    onOpenCatalog,
    onOpenOrders,
    onOpenCart,
    notify
}) {
    const [medicines, setMedicines] = useState([]);
    const [orders, setOrders] = useState([]);
    const [quickSearch, setQuickSearch] = useState('');
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        let mounted = true;
        async function loadDashboard() {
            try {
                setLoading(true);
                const [medsData, ordersData] = await Promise.all([
                    api.getMedicines('', ''),
                    api.getOrders()
                ]);
                if (!mounted) return;
                setMedicines(Array.isArray(medsData) ? medsData : []);
                setOrders(Array.isArray(ordersData) ? ordersData : []);
            } catch (err) {
                console.error('Failed to load home overview:', err);
            } finally {
                if (mounted) setLoading(false);
            }
        }
        loadDashboard();
        return () => {
            mounted = false;
        };
    }, []);

    const categorySummary = useMemo(() => {
        const map = new Map();
        for (const m of medicines) {
            if (!m.category) continue;
            const prev = map.get(m.category) || { name: m.category, count: 0, inStock: 0 };
            prev.count += 1;
            if (m.available_stock > 0) prev.inStock += 1;
            map.set(m.category, prev);
        }
        return Array.from(map.values())
            .sort((a, b) => b.count - a.count)
            .slice(0, 6);
    }, [medicines]);

    const featuredMedicines = useMemo(() => {
        return medicines
            .filter(m => m.available_stock > 0)
            .sort((a, b) => b.batch_count - a.batch_count || b.available_stock - a.available_stock)
            .slice(0, 6);
    }, [medicines]);

    const activeOrdersCount = useMemo(
        () => orders.filter(o => !['DELIVERED', 'CANCELLED'].includes(o.status)).length,
        [orders]
    );

    const availableCredit = creditInfo ? creditInfo.credit_limit - creditInfo.credit_used : 0;
    const totalLots = useMemo(
        () => medicines.reduce((sum, m) => sum + (m.batch_count || 0), 0),
        [medicines]
    );

    const handleSearchSubmit = (e) => {
        e.preventDefault();
        onOpenCatalog({ search: quickSearch.trim(), category: '' });
    };

    const addToCart = (med) => {
        setCart(prev => {
            const existing = prev.find(item => item.medicine_id === med.medicine_id);
            if (existing) {
                if (existing.quantity >= med.available_stock) {
                    notify?.(`Maximum available stock reached (${med.available_stock} units).`, 'error');
                    return prev;
                }
                return prev.map(item =>
                    item.medicine_id === med.medicine_id ? { ...item, quantity: item.quantity + 1 } : item
                );
            }
            return [...prev, { ...med, quantity: 1 }];
        });
        notify?.(`Added ${med.name} to requisition cart.`, 'success');
    };

    return (
        <div className="container">
            <section className="home-hero">
                <div className="home-hero-grid">
                    <div>
                        <div className="mono" style={{ fontSize: '0.7rem', fontWeight: 600, color: '#5eead4', letterSpacing: '0.08em', textTransform: 'uppercase', marginBottom: '0.65rem' }}>
                            M/S Shivasagar Wholesale Portal &bull; Live FEFO Engine
                        </div>
                        <h1 style={{ color: '#ffffff', fontSize: 'clamp(1.6rem, 2.8vw, 2.2rem)', fontWeight: 800, lineHeight: 1.15, marginBottom: '0.65rem' }}>
                            Welcome back, {user?.shopName || user?.name?.split('(')[0]?.trim() || 'Partner Pharmacy'}
                        </h1>
                        <p style={{ color: '#cbd5e1', fontSize: '0.94rem', lineHeight: 1.55, maxWidth: '560px', marginBottom: '1.35rem' }}>
                            Source regulated formulations directly from batch-tracked wholesale stock. Every requisition allocates earliest-expiring lots automatically and clears Schedule H requirements seamlessly.
                        </p>

                        <form onSubmit={handleSearchSubmit} className="home-search-bar">
                            <div style={{ flex: 1, position: 'relative' }}>
                                <Search size={17} style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', color: '#64748b' }} />
                                <input
                                    className="input"
                                    style={{ paddingLeft: '2.55rem', height: '44px', borderColor: 'transparent' }}
                                    placeholder="Search medicine name, salt, or formulation..."
                                    value={quickSearch}
                                    onChange={e => setQuickSearch(e.target.value)}
                                    aria-label="Quick search formulary"
                                />
                            </div>
                            <button type="submit" className="btn btn-primary" style={{ height: '44px', padding: '0 1.25rem' }}>
                                Search Formulary <ArrowRight size={15} />
                            </button>
                        </form>

                        <div style={{ display: 'flex', gap: '0.65rem', flexWrap: 'wrap', marginTop: '1rem' }}>
                            <button
                                type="button"
                                className="btn btn-sm"
                                style={{ background: 'rgba(255,255,255,0.14)', color: '#ffffff', border: '1px solid rgba(255,255,255,0.22)' }}
                                onClick={() => onOpenCatalog({ search: '', category: '' })}
                            >
                                <Pill size={14} /> Browse All Formulations
                            </button>
                            <button
                                type="button"
                                className="btn btn-sm"
                                style={{ background: 'rgba(255,255,255,0.08)', color: '#e2e8f0', border: '1px solid rgba(255,255,255,0.16)' }}
                                onClick={onOpenOrders}
                            >
                                <Package size={14} /> Track Orders ({activeOrdersCount} active)
                            </button>
                            {cart.length > 0 && (
                                <button
                                    type="button"
                                    className="btn btn-sm"
                                    style={{ background: '#5eead4', color: '#0f2422', fontWeight: 700 }}
                                    onClick={onOpenCart}
                                >
                                    <ShoppingCart size={14} /> Open Cart ({cart.reduce((s, i) => s + i.quantity, 0)})
                                </button>
                            )}
                        </div>
                    </div>

                    <div className="home-hero-stats">
                        <div className="hero-stat-tile">
                            <div className="hero-stat-label">
                                <span>Available Credit</span>
                                <CreditCard size={14} color="#5eead4" />
                            </div>
                            <div className="hero-stat-value mono">
                                ₹{availableCredit.toFixed(0)}
                            </div>
                            <div className="hero-stat-sub">
                                Score {creditInfo?.credit_score ?? 750} &bull; Limit ₹{creditInfo?.credit_limit?.toFixed(0) ?? '50000'}
                            </div>
                        </div>

                        <div className="hero-stat-tile">
                            <div className="hero-stat-label">
                                <span>Wholesale Inventory</span>
                                <Layers size={14} color="#5eead4" />
                            </div>
                            <div className="hero-stat-value mono">
                                {loading ? '—' : medicines.length}
                            </div>
                            <div className="hero-stat-sub">
                                {loading ? 'Syncing lots...' : `${totalLots} active FEFO batches`}
                            </div>
                        </div>

                        <div className="hero-stat-tile">
                            <div className="hero-stat-label">
                                <span>Active Orders</span>
                                <Truck size={14} color="#5eead4" />
                            </div>
                            <div className="hero-stat-value mono">
                                {loading ? '—' : activeOrdersCount}
                            </div>
                            <div className="hero-stat-sub">
                                {orders.length} total requisitions placed
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            <section style={{ marginBottom: '2rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: '1rem', flexWrap: 'wrap', gap: '0.5rem' }}>
                    <div>
                        <span className="page-eyebrow">
                            <Layers size={13} /> Therapeutic Departments
                        </span>
                        <h2 style={{ fontSize: '1.25rem', fontWeight: 800 }}>Browse Formulary by Category</h2>
                    </div>
                    <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        onClick={() => onOpenCatalog({ search: '', category: '' })}
                    >
                        View Full Catalogue <ArrowRight size={14} />
                    </button>
                </div>

                {loading ? (
                    <div className="card" style={{ padding: '2rem', textAlign: 'center', color: 'var(--ink-muted)' }}>
                        Loading therapeutic departments...
                    </div>
                ) : (
                    <div className="dept-grid">
                        {categorySummary.map(cat => {
                            const IconComp = CATEGORY_ICONS[cat.name] || Pill;
                            return (
                                <button
                                    key={cat.name}
                                    type="button"
                                    className="dept-card"
                                    onClick={() => onOpenCatalog({ search: '', category: cat.name })}
                                >
                                    <div className="dept-icon">
                                        <IconComp size={19} />
                                    </div>
                                    <div style={{ flex: 1, minWidth: 0, textAlign: 'left' }}>
                                        <div style={{ fontWeight: 700, fontSize: '0.94rem', color: 'var(--ink-primary)', marginBottom: '0.15rem' }}>
                                            {cat.name}
                                        </div>
                                        <div className="mono" style={{ fontSize: '0.75rem', color: 'var(--ink-muted)' }}>
                                            {cat.count} items &bull; {cat.inStock} in stock
                                        </div>
                                    </div>
                                    <ArrowRight size={16} color="var(--ink-faint)" />
                                </button>
                            );
                        })}
                    </div>
                )}
            </section>

            <section className="home-two-col" style={{ marginBottom: '2rem' }}>
                <div className="card">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                        <div>
                            <h3 style={{ fontSize: '1.05rem', fontWeight: 800 }}>Recent Requisitions</h3>
                            <p style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>Latest wholesale orders and live dispatch states</p>
                        </div>
                        <button type="button" className="btn btn-outline btn-sm" onClick={onOpenOrders}>
                            All Orders
                        </button>
                    </div>

                    {orders.length === 0 ? (
                        <div style={{ padding: '1.75rem 1rem', textAlign: 'center', background: 'var(--surface-canvas)', borderRadius: 'var(--radius-sm)', color: 'var(--ink-muted)', fontSize: '0.85rem' }}>
                            No orders placed yet. Explore a department above to start your first requisition.
                        </div>
                    ) : (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                            {orders.slice(0, 3).map(o => (
                                <div
                                    key={o.order_id}
                                    style={{
                                        display: 'flex',
                                        justifyContent: 'space-between',
                                        alignItems: 'center',
                                        padding: '0.72rem 0.9rem',
                                        borderRadius: 'var(--radius-sm)',
                                        background: 'var(--surface-canvas)',
                                        border: '1px solid var(--border)',
                                        gap: '0.75rem'
                                    }}
                                >
                                    <div>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                                            <strong className="mono" style={{ fontSize: '0.9rem' }}>Order #{o.order_id}</strong>
                                            <span className={`badge ${o.status === 'DELIVERED' ? 'badge-success' : o.status === 'CANCELLED' ? 'badge-danger' : 'badge-primary'}`}>
                                                {o.status.replace(/_/g, ' ')}
                                            </span>
                                        </div>
                                        <div style={{ fontSize: '0.75rem', color: 'var(--ink-muted)', marginTop: '0.15rem' }}>
                                            {formatShortDate(o.order_date)} &bull; {o.total_items} {o.total_items === 1 ? 'item' : 'items'}
                                        </div>
                                    </div>
                                    <div style={{ textAlign: 'right' }}>
                                        <div className="mono" style={{ fontWeight: 700, fontSize: '0.95rem' }}>
                                            {formatCurrency(o.total_amount)}
                                        </div>
                                        <div className="mono" style={{ fontSize: '0.7rem', color: 'var(--ink-muted)' }}>{o.payment_mode}</div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>

                <div className="card">
                    <div style={{ marginBottom: '1rem' }}>
                        <h3 style={{ fontSize: '1.05rem', fontWeight: 800 }}>Regulated Fulfillment Architecture</h3>
                        <p style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>Guarantees enforced automatically on every order</p>
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.7rem' }}>
                        <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'flex-start', padding: '0.65rem 0.8rem', background: 'var(--surface-canvas)', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-light)' }}>
                            <Layers size={18} color="var(--accent)" style={{ flexShrink: 0, marginTop: 2 }} />
                            <div>
                                <div style={{ fontWeight: 700, fontSize: '0.86rem' }}>FEFO Earliest-Expiry Priority</div>
                                <div style={{ fontSize: '0.77rem', color: 'var(--ink-muted)' }}>
                                    Stable merge sort selects shortest unexpired shelf-life batches first to minimize write-off loss.
                                </div>
                            </div>
                        </div>

                        <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'flex-start', padding: '0.65rem 0.8rem', background: 'var(--surface-canvas)', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-light)' }}>
                            <Lock size={18} color="var(--accent)" style={{ flexShrink: 0, marginTop: 2 }} />
                            <div>
                                <div style={{ fontWeight: 700, fontSize: '0.86rem' }}>Deadlock-Free Batch Reservations</div>
                                <div style={{ fontSize: '0.77rem', color: 'var(--ink-muted)' }}>
                                    Per-batch mutex locking and ACID SQLite transactions guarantee zero double-selling.
                                </div>
                            </div>
                        </div>

                        <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'flex-start', padding: '0.65rem 0.8rem', background: 'var(--surface-canvas)', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-light)' }}>
                            <ShieldCheck size={18} color="var(--accent)" style={{ flexShrink: 0, marginTop: 2 }} />
                            <div>
                                <div style={{ fontWeight: 700, fontSize: '0.86rem' }}>Schedule H Rx &amp; Doorstep OTP</div>
                                <div style={{ fontSize: '0.77rem', color: 'var(--ink-muted)' }}>
                                    Controlled antibiotics require physician clearance and 6-digit single-use OTP handover.
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            {featuredMedicines.length > 0 && (
                <section>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: '1rem', flexWrap: 'wrap', gap: '0.5rem' }}>
                        <div>
                            <span className="page-eyebrow">
                                <ShieldCheck size={13} /> Ready for Immediate Dispatch
                            </span>
                            <h2 style={{ fontSize: '1.25rem', fontWeight: 800 }}>High-Availability Multi-Batch Stock</h2>
                        </div>
                        <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            onClick={() => onOpenCatalog({ search: '', category: '' })}
                        >
                            Explore All {medicines.length} Medicines <ArrowRight size={14} />
                        </button>
                    </div>

                    <div className="grid-3">
                        {featuredMedicines.map(med => (
                            <article key={med.medicine_id} className="card card-interactive" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '0.85rem' }}>
                                <div>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.55rem' }}>
                                        <span className="badge badge-secondary">{med.category}</span>
                                        <span className="badge badge-mono badge-info">{med.batch_count} FEFO {med.batch_count === 1 ? 'Lot' : 'Lots'}</span>
                                    </div>
                                    <h3 style={{ fontSize: '1rem', fontWeight: 700, lineHeight: 1.3 }}>{med.name}</h3>
                                    {med.generic_name && med.generic_name.trim().toLowerCase() !== med.name.trim().toLowerCase() && (
                                        <div style={{ fontSize: '0.8rem', color: 'var(--ink-muted)', marginTop: '0.15rem' }}>{med.generic_name}</div>
                                    )}
                                </div>

                                <div style={{ borderTop: '1px solid var(--border-light)', paddingTop: '0.75rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem' }}>
                                    <div>
                                        <div className="mono" style={{ fontSize: '1.15rem', fontWeight: 700 }}>{formatCurrency(med.unit_price)}</div>
                                        <div className="mono" style={{ fontSize: '0.72rem', color: 'var(--success)' }}>{med.available_stock} units avail.</div>
                                    </div>
                                    <button type="button" className="btn btn-outline btn-sm" onClick={() => addToCart(med)}>
                                        <ShoppingCart size={14} /> Quick Add
                                    </button>
                                </div>
                            </article>
                        ))}
                    </div>
                </section>
            )}
        </div>
    );
}
