import React, { useState, useEffect, useMemo } from 'react';
import {
    Search,
    ShoppingCart,
    AlertTriangle,
    Plus,
    Minus,
    Layers,
    X,
    ChevronLeft,
    ChevronRight,
    ShieldCheck,
    CreditCard
} from 'lucide-react';
import { api } from '../../services/api';

const PAGE_SIZE = 24;

export default function ShopCatalog({ cart, setCart, openCart, creditInfo, initialFilter, notify }) {
    const [medicines, setMedicines] = useState([]);
    const [knownCategories, setKnownCategories] = useState(['All']);
    const [search, setSearch] = useState(initialFilter?.search || '');
    const [category, setCategory] = useState(initialFilter?.category || '');
    const [inStockOnly, setInStockOnly] = useState(false);
    const [page, setPage] = useState(1);
    const [loading, setLoading] = useState(true);
    const [selectedMedBatches, setSelectedMedBatches] = useState(null);

    useEffect(() => {
        if (initialFilter && initialFilter.nonce > 0) {
            setSearch(initialFilter.search || '');
            setCategory(initialFilter.category || '');
            setPage(1);
        }
    }, [initialFilter]);

    useEffect(() => {
        let active = true;
        api.getMedicines('', '')
            .then(allMeds => {
                if (!active || !Array.isArray(allMeds)) return;
                const counts = new Map();
                for (const m of allMeds) {
                    if (m.category) {
                        counts.set(m.category, (counts.get(m.category) || 0) + 1);
                    }
                }
                const sortedCats = Array.from(counts.entries())
                    .sort((a, b) => b[1] - a[1])
                    .map(([cat]) => cat);
                if (sortedCats.length > 0) setKnownCategories(['All', ...sortedCats]);
            })
            .catch(() => {});
        return () => { active = false; };
    }, []);

    const loadMedicines = async (retry = true) => {
        try {
            setLoading(true);
            const data = await api.getMedicines(search, category);
            setMedicines(data);

            if (!search && !category && data.length > 0) {
                const counts = new Map();
                for (const m of data) {
                    if (m.category) {
                        counts.set(m.category, (counts.get(m.category) || 0) + 1);
                    }
                }
                const sortedCats = Array.from(counts.entries())
                    .sort((a, b) => b[1] - a[1])
                    .map(([cat]) => cat);
                setKnownCategories(['All', ...sortedCats]);
            }
        } catch (err) {
            if (retry) {
                setTimeout(() => loadMedicines(false), 350);
                return;
            }
            console.error('Failed to load medicines:', err);
            notify?.('Could not load medicine formulary.', 'error');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        const timeout = setTimeout(() => {
            setPage(1);
            loadMedicines();
        }, 220);
        return () => clearTimeout(timeout);
    }, [search, category]);

    const filteredMedicines = useMemo(() => {
        if (!inStockOnly) return medicines;
        return medicines.filter(m => m.available_stock > 0);
    }, [medicines, inStockOnly]);

    const totalPages = Math.max(1, Math.ceil(filteredMedicines.length / PAGE_SIZE));
    const currentPage = Math.min(page, totalPages);
    const pagedMedicines = useMemo(() => {
        const start = (currentPage - 1) * PAGE_SIZE;
        return filteredMedicines.slice(start, start + PAGE_SIZE);
    }, [filteredMedicines, currentPage]);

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
    };

    const decrementCart = (med) => {
        setCart(prev =>
            prev
                .map(item =>
                    item.medicine_id === med.medicine_id ? { ...item, quantity: item.quantity - 1 } : item
                )
                .filter(item => item.quantity > 0)
        );
    };

    const inspectBatches = async (medId) => {
        try {
            const full = await api.getMedicineById(medId);
            setSelectedMedBatches(full);
        } catch {
            notify?.('Failed to inspect FEFO batch breakdown.', 'error');
        }
    };

    const availableCredit = creditInfo ? creditInfo.credit_limit - creditInfo.credit_used : 0;

    return (
        <div className="container">
            <div className="page-header">
                <div>
                    <span className="page-eyebrow">
                        <Layers size={13} /> FEFO-Sorted Wholesale Formulary
                    </span>
                    <h1 className="page-title">Medicine Catalogue &amp; Live Stock</h1>
                    <p className="page-subtitle">
                        Automated First-Expiry, First-Out batch reservation across {medicines.length} live formulations.
                    </p>
                </div>

                {creditInfo && (
                    <div
                        className="card"
                        style={{
                            padding: '0.85rem 1.25rem',
                            background: 'linear-gradient(135deg, #f0fdf9 0%, #ffffff 100%)',
                            borderColor: 'var(--accent-border)',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '1.15rem'
                        }}
                    >
                        <div style={{
                            width: 38,
                            height: 38,
                            borderRadius: 10,
                            background: 'var(--accent-soft)',
                            color: 'var(--accent)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center'
                        }}>
                            <CreditCard size={19} />
                        </div>
                        <div>
                            <div className="mono" style={{ fontSize: '0.67rem', fontWeight: 600, color: 'var(--accent)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                                Approved Credit Facility
                            </div>
                            <div className="mono" style={{ fontSize: '1.25rem', fontWeight: 700, color: 'var(--ink-primary)' }}>
                                ₹{availableCredit.toFixed(2)}
                                <span style={{ fontFamily: 'var(--font-body)', fontSize: '0.75rem', color: 'var(--ink-muted)', fontWeight: 500, marginLeft: '0.35rem' }}>
                                    available
                                </span>
                            </div>
                        </div>
                        <div style={{ borderLeft: '1px solid var(--border)', paddingLeft: '1rem', fontSize: '0.78rem', color: 'var(--ink-secondary)' }}>
                            <div>Score: <strong className="mono">{creditInfo.credit_score}</strong></div>
                            <div>Limit: <strong className="mono">₹{creditInfo.credit_limit.toFixed(0)}</strong></div>
                        </div>
                    </div>
                )}
            </div>

            <div className="card" style={{ marginBottom: '1.5rem', padding: '1rem 1.15rem' }}>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.85rem', alignItems: 'center', marginBottom: '0.85rem' }}>
                    <div style={{ flex: '1 1 300px', position: 'relative' }}>
                        <Search size={17} style={{ position: 'absolute', left: 13, top: '50%', transform: 'translateY(-50%)', color: 'var(--ink-faint)' }} />
                        <input
                            className="input"
                            style={{ paddingLeft: '2.45rem' }}
                            placeholder="Search medicine, salt, or formulation..."
                            value={search}
                            onChange={e => setSearch(e.target.value)}
                            aria-label="Search medicines"
                        />
                    </div>

                    <button
                        type="button"
                        className={`filter-pill ${inStockOnly ? 'active' : ''}`}
                        onClick={() => { setInStockOnly(v => !v); setPage(1); }}
                    >
                        In Stock Only
                    </button>

                    {cart.length > 0 && (
                        <button type="button" className="btn btn-primary btn-sm" onClick={openCart}>
                            <ShoppingCart size={14} /> Review Requisition ({cart.reduce((s, i) => s + i.quantity, 0)})
                        </button>
                    )}
                </div>

                <div className="pill-rail" role="tablist" aria-label="Medicine categories">
                    {knownCategories.map(c => {
                        const isActive = (c === 'All' && !category) || category === c;
                        return (
                            <button
                                key={c}
                                type="button"
                                role="tab"
                                aria-selected={isActive}
                                className={`filter-pill ${isActive ? 'active' : ''}`}
                                onClick={() => setCategory(c === 'All' ? '' : c)}
                            >
                                {c}
                            </button>
                        );
                    })}
                </div>
            </div>

            {!loading && filteredMedicines.length > 0 && (
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.9rem', fontSize: '0.82rem', color: 'var(--ink-muted)' }}>
                    <span>
                        Showing <strong className="mono">{(currentPage - 1) * PAGE_SIZE + 1}–{Math.min(currentPage * PAGE_SIZE, filteredMedicines.length)}</strong> of{' '}
                        <strong className="mono">{filteredMedicines.length}</strong> formulations
                    </span>
                    {totalPages > 1 && (
                        <span className="mono" style={{ fontSize: '0.75rem' }}>
                            Page {currentPage} / {totalPages}
                        </span>
                    )}
                </div>
            )}

            {loading ? (
                <div className="card" style={{ textAlign: 'center', padding: '3.5rem 1.5rem', color: 'var(--ink-muted)' }}>
                    Loading pharmaceutical catalogue and FEFO batch stock...
                </div>
            ) : filteredMedicines.length === 0 ? (
                <div className="card" style={{ textAlign: 'center', padding: '3.5rem 1.5rem' }}>
                    <h3 style={{ fontSize: '1.1rem', marginBottom: '0.35rem' }}>No matching formulations</h3>
                    <p style={{ color: 'var(--ink-muted)', fontSize: '0.88rem', marginBottom: '1rem' }}>
                        Adjust your search term or clear active category filters to inspect available inventory.
                    </p>
                    <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        onClick={() => { setSearch(''); setCategory(''); setInStockOnly(false); }}
                    >
                        Reset Filters
                    </button>
                </div>
            ) : (
                <>
                    <div className="grid-3">
                        {pagedMedicines.map(med => {
                            const inCart = cart.find(c => c.medicine_id === med.medicine_id);
                            const isOutOfStock = med.available_stock <= 0;
                            const isLow = med.available_stock > 0 && med.available_stock <= (med.reorder_level || 20);

                            return (
                                <article
                                    key={med.medicine_id}
                                    className="card card-interactive"
                                    style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '0.85rem' }}
                                >
                                    <div>
                                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.4rem', marginBottom: '0.65rem', flexWrap: 'wrap' }}>
                                            <span className="badge badge-secondary">{med.category}</span>
                                            {med.prescription_required === 1 ? (
                                                <span className="badge badge-warning" title="Requires Physician Rx Verification">
                                                    <AlertTriangle size={11} /> Schedule H Rx
                                                </span>
                                            ) : (
                                                <span className="badge badge-primary" title="Over-the-Counter / Standard Wholesale">
                                                    <ShieldCheck size={11} /> Standard Lot
                                                </span>
                                            )}
                                        </div>

                                        <h3 style={{ fontSize: '1.05rem', fontWeight: 700, lineHeight: 1.3, marginBottom: '0.2rem' }}>
                                            {med.name}
                                        </h3>
                                        {med.generic_name && med.generic_name.trim().toLowerCase() !== med.name.trim().toLowerCase() && (
                                            <div style={{ fontSize: '0.82rem', color: 'var(--ink-muted)', fontWeight: 500, marginBottom: '0.55rem' }}>
                                                {med.generic_name}
                                            </div>
                                        )}
                                        {med.description && (
                                            <p style={{ fontSize: '0.79rem', color: 'var(--ink-secondary)', lineHeight: 1.45, marginTop: '0.25rem', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                                                {med.description}
                                            </p>
                                        )}
                                    </div>

                                    <div style={{ borderTop: '1px solid var(--border-light)', paddingTop: '0.85rem' }}>
                                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: '0.8rem', gap: '0.5rem' }}>
                                            <div>
                                                <div className="mono" style={{ fontSize: '1.22rem', fontWeight: 700, color: 'var(--ink-primary)' }}>
                                                    ₹{Number(med.unit_price).toFixed(2)}
                                                </div>
                                                <div style={{ fontSize: '0.72rem', color: 'var(--ink-faint)' }}>per strip / pack</div>
                                            </div>

                                            <div style={{ textAlign: 'right', display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '0.32rem' }}>
                                                {isOutOfStock ? (
                                                    <span className="badge badge-danger">Out of Stock</span>
                                                ) : (
                                                    <span className={`badge ${isLow ? 'badge-warning' : 'badge-success'}`}>
                                                        <span className="mono">{med.available_stock}</span> {med.available_stock === 1 ? 'unit' : 'units'} avail.
                                                    </span>
                                                )}

                                                <button
                                                    type="button"
                                                    onClick={() => inspectBatches(med.medicine_id)}
                                                    className="badge badge-mono badge-info"
                                                    style={{ cursor: 'pointer' }}
                                                >
                                                    <Layers size={11} /> Inspect {med.batch_count} FEFO {med.batch_count === 1 ? 'Lot' : 'Lots'}
                                                </button>
                                            </div>
                                        </div>

                                        {inCart ? (
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                                <div style={{
                                                    flex: 1,
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    justifyContent: 'space-between',
                                                    border: '1px solid var(--accent-border)',
                                                    background: 'var(--accent-soft)',
                                                    borderRadius: 'var(--radius-sm)',
                                                    padding: '0.25rem'
                                                }}>
                                                    <button
                                                        type="button"
                                                        className="btn btn-sm"
                                                        style={{ background: '#ffffff', color: 'var(--ink-primary)', padding: '0.3rem 0.6rem' }}
                                                        onClick={() => decrementCart(med)}
                                                        aria-label={`Decrease ${med.name} quantity`}
                                                    >
                                                        <Minus size={14} />
                                                    </button>
                                                    <span className="mono" style={{ fontSize: '0.84rem', fontWeight: 700, color: 'var(--accent)' }}>
                                                        {inCart.quantity} in cart
                                                    </span>
                                                    <button
                                                        type="button"
                                                        className="btn btn-sm"
                                                        style={{ background: '#ffffff', color: 'var(--ink-primary)', padding: '0.3rem 0.6rem' }}
                                                        onClick={() => addToCart(med)}
                                                        aria-label={`Increase ${med.name} quantity`}
                                                    >
                                                        <Plus size={14} />
                                                    </button>
                                                </div>
                                                <button type="button" className="btn btn-primary btn-sm" style={{ padding: '0.52rem 0.85rem' }} onClick={openCart}>
                                                    Checkout
                                                </button>
                                            </div>
                                        ) : (
                                            <button
                                                type="button"
                                                className="btn btn-primary"
                                                style={{ width: '100%' }}
                                                disabled={isOutOfStock}
                                                onClick={() => addToCart(med)}
                                            >
                                                <ShoppingCart size={15} /> {isOutOfStock ? 'Unavailable' : 'Add to Requisition'}
                                            </button>
                                        )}
                                    </div>
                                </article>
                            );
                        })}
                    </div>

                    {totalPages > 1 && (
                        <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '0.65rem', marginTop: '1.75rem' }}>
                            <button
                                type="button"
                                className="btn btn-outline btn-sm"
                                disabled={currentPage <= 1}
                                onClick={() => { setPage(p => Math.max(1, p - 1)); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
                            >
                                <ChevronLeft size={15} /> Previous
                            </button>
                            <span className="mono" style={{ fontSize: '0.8rem', color: 'var(--ink-secondary)', padding: '0 0.5rem' }}>
                                Page {currentPage} of {totalPages}
                            </span>
                            <button
                                type="button"
                                className="btn btn-outline btn-sm"
                                disabled={currentPage >= totalPages}
                                onClick={() => { setPage(p => Math.min(totalPages, p + 1)); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
                            >
                                Next <ChevronRight size={15} />
                            </button>
                        </div>
                    )}
                </>
            )}

            {selectedMedBatches && (() => {
                const batches = selectedMedBatches.batches || [];
                const activeFefoIndex = batches.findIndex(b => b.available_qty > 0);
                return (
                <div className="modal-overlay" onClick={() => setSelectedMedBatches(null)}>
                    <div
                        className="modal-content"
                        role="dialog"
                        aria-modal="true"
                        aria-label={`${selectedMedBatches.name} FEFO lots`}
                        onClick={e => e.stopPropagation()}
                        style={{ maxWidth: '620px' }}
                    >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1rem', gap: '1rem' }}>
                            <div>
                                <span className="page-eyebrow">FEFO Lot Sequence</span>
                                <h2 style={{ fontSize: '1.2rem', fontWeight: 800 }}>{selectedMedBatches.name}</h2>
                                <p style={{ fontSize: '0.82rem', color: 'var(--ink-muted)' }}>
                                    Active inventory lots ordered by earliest expiration date
                                </p>
                            </div>
                            <button type="button" className="btn btn-outline btn-sm" onClick={() => setSelectedMedBatches(null)} aria-label="Close modal">
                                <X size={15} />
                            </button>
                        </div>

                        <div className="table-container" style={{ marginBottom: '1rem' }}>
                            <table>
                                <thead>
                                    <tr>
                                        <th>Lot / Batch No</th>
                                        <th>Expiry Date</th>
                                        <th>On Hand</th>
                                        <th>Reserved</th>
                                        <th>Available</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {batches.length > 0 ? (
                                        batches.map((b, idx) => {
                                            const isNextFefo = idx === activeFefoIndex;
                                            const isDepleted = b.available_qty <= 0;
                                            return (
                                            <tr key={b.batch_id} style={{ background: isNextFefo ? '#f0fdf9' : 'inherit', opacity: isDepleted ? 0.65 : 1 }}>
                                                <td>
                                                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                                                        <strong className="mono">{b.batch_no}</strong>
                                                        {isNextFefo && <span className="badge badge-mono badge-success">#1 FEFO</span>}
                                                        {isDepleted && <span className="badge badge-mono badge-secondary">Depleted</span>}
                                                    </div>
                                                </td>
                                                <td className="mono">{b.expiry_date}</td>
                                                <td className="mono">{b.qty_on_hand}</td>
                                                <td className="mono">{b.qty_reserved}</td>
                                                <td><strong className="mono">{b.available_qty}</strong></td>
                                            </tr>
                                            );
                                        })
                                    ) : (
                                        <tr>
                                            <td colSpan="5" style={{ textAlign: 'center', color: 'var(--ink-muted)' }}>
                                                No active batches recorded for this formulation.
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>

                        <div className="alert alert-info" style={{ fontSize: '0.8rem' }}>
                            <Layers size={16} />
                            <span>
                                <strong>FEFO Dispatch Guarantee:</strong> Order checkout pulls stock from <span className="mono">#1 FEFO</span> first, preventing shelf obsolescence.
                            </span>
                        </div>
                    </div>
                </div>
                );
            })()}
        </div>
    );
}
