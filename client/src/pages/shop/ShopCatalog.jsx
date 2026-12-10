import React, { useState, useEffect } from 'react';
import { Search, ShoppingCart, Info, AlertTriangle, ShieldCheck, Plus, Minus, CreditCard, Banknote, CheckCircle } from 'lucide-react';
import { api } from '../../services/api';

export default function ShopCatalog({ cart, setCart, openCart, creditInfo, refreshCredit }) {
    const [medicines, setMedicines] = useState([]);
    const [categories, setCategories] = useState(['All']);
    const [search, setSearch] = useState('');
    const [category, setCategory] = useState('');
    const [loading, setLoading] = useState(true);
    const [selectedMedBatches, setSelectedMedBatches] = useState(null);

    const loadMedicines = async () => {
        try {
            setLoading(true);
            const data = await api.getMedicines(search, category);
            setMedicines(data);
            if (!search && !category && Array.isArray(data)) {
                const uniqueCats = Array.from(new Set(data.map(m => m.category).filter(Boolean))).sort();
                setCategories(['All', ...uniqueCats]);
            }
        } catch (err) {
            console.error('Failed to load medicines:', err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        const timeout = setTimeout(() => {
            loadMedicines();
        }, 250);
        return () => clearTimeout(timeout);
    }, [search, category]);

    const addToCart = (med) => {
        setCart(prev => {
            const existing = prev.find(item => item.medicine_id === med.medicine_id);
            if (existing) {
                if (existing.quantity >= med.available_stock) {
                    alert(`Cannot add more than available stock (${med.available_stock}).`);
                    return prev;
                }
                return prev.map(item => item.medicine_id === med.medicine_id ? { ...item, quantity: item.quantity + 1 } : item);
            }
            return [...prev, { ...med, quantity: 1 }];
        });
    };

    const inspectBatches = async (medId) => {
        try {
            const full = await api.getMedicineById(medId);
            setSelectedMedBatches(full);
        } catch (err) {
            alert('Failed to load batch breakdown.');
        }
    };

    return (
        <div className="container">
            {/* Header & Credit Balance Banner */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '1rem', marginBottom: '1.5rem' }}>
                <div>
                    <h1 style={{ fontSize: '1.5rem', fontWeight: 800 }}>Medicine Catalogue & Live Stock</h1>
                    <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>
                        Automated FEFO (First-Expired, First-Out) stock reservation
                    </p>
                </div>

                {creditInfo && (
                    <div className="card" style={{ padding: '0.75rem 1.25rem', background: '#f0fdf4', borderColor: '#bbf7d0', display: 'flex', alignItems: 'center', gap: '1rem' }}>
                        <div>
                            <div style={{ fontSize: '0.75rem', fontWeight: 600, color: '#166534', textTransform: 'uppercase' }}>Shop Credit Limit</div>
                            <div style={{ fontSize: '1.2rem', fontWeight: 800, color: '#14532d' }}>
                                ₹{(creditInfo.credit_limit - creditInfo.credit_used).toFixed(2)}
                                <span style={{ fontSize: '0.75rem', color: '#166534', fontWeight: 500 }}> available</span>
                            </div>
                        </div>
                        <div style={{ borderLeft: '1px solid #bbf7d0', paddingLeft: '1rem', fontSize: '0.8rem', color: '#166534' }}>
                            Score: <strong>{creditInfo.credit_score}</strong><br/>
                            Limit: ₹{creditInfo.credit_limit.toFixed(0)}
                        </div>
                    </div>
                )}
            </div>

            {/* Search and Filters Bar */}
            <div className="card" style={{ marginBottom: '1.5rem', display: 'flex', flexWrap: 'wrap', gap: '1rem', alignItems: 'center' }}>
                <div style={{ flex: '1 1 280px', position: 'relative' }}>
                    <Search size={18} style={{ position: 'absolute', left: 12, top: 12, color: 'var(--text-muted)' }} />
                    <input 
                        className="input" 
                        style={{ paddingLeft: '2.5rem' }} 
                        placeholder="Search by brand name, generic formulation, or use..."
                        value={search}
                        onChange={e => setSearch(e.target.value)}
                    />
                </div>

                <div style={{ display: 'flex', gap: '0.5rem', overflowX: 'auto', paddingBottom: '0.25rem' }}>
                    {categories.map(c => (
                        <button
                            key={c}
                            className={`btn btn-sm ${((c === 'All' && !category) || category === c) ? 'btn-primary' : 'btn-outline'}`}
                            onClick={() => setCategory(c === 'All' ? '' : c)}
                        >
                            {c}
                        </button>
                    ))}
                </div>
            </div>

            {/* Medicines Grid */}
            {loading ? (
                <div style={{ textAlign: 'center', padding: '3rem', color: 'var(--text-muted)' }}>Loading medicines catalogue...</div>
            ) : medicines.length === 0 ? (
                <div className="card" style={{ textAlign: 'center', padding: '3rem' }}>
                    <h3>No medicines found</h3>
                    <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>Try refining your search keyword or clearing the filter.</p>
                </div>
            ) : (
                <div className="grid-3">
                    {medicines.map(med => {
                        const inCart = cart.find(c => c.medicine_id === med.medicine_id);
                        const isOutOfStock = med.available_stock <= 0;

                        return (
                            <div key={med.medicine_id} className="card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                                <div>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '0.5rem' }}>
                                        <span className="badge badge-secondary">{med.category}</span>
                                        {med.prescription_required === 1 && (
                                            <span className="badge badge-warning" title="Doctor Prescription Required for Dispensing">
                                                <AlertTriangle size={12} /> Rx Required
                                            </span>
                                        )}
                                    </div>

                                    <h3 style={{ fontSize: '1.15rem', fontWeight: 700, marginBottom: '0.2rem' }}>{med.name}</h3>
                                    <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '0.75rem' }}>{med.generic_name}</div>
                                    <p style={{ fontSize: '0.8rem', color: '#475569', marginBottom: '1rem', minHeight: '38px' }}>{med.description}</p>
                                </div>

                                <div style={{ borderTop: '1px solid var(--border)', paddingTop: '0.85rem' }}>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                                        <div>
                                            <div style={{ fontSize: '1.25rem', fontWeight: 800, color: '#0f172a' }}>₹{med.unit_price.toFixed(2)}</div>
                                            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>per strip / pack</div>
                                        </div>

                                        <div style={{ textAlign: 'right' }}>
                                            {isOutOfStock ? (
                                                <span className="badge badge-danger">Out of Stock</span>
                                            ) : (
                                                <span className="badge badge-success">
                                                    {med.available_stock} Units in Stock
                                                </span>
                                            )}
                                            <div style={{ fontSize: '0.7rem', color: '#0284c7', marginTop: '0.2rem', cursor: 'pointer', textDecoration: 'underline' }} onClick={() => inspectBatches(med.medicine_id)}>
                                                {med.batch_count} Active Batches (FEFO)
                                            </div>
                                        </div>
                                    </div>

                                    <button 
                                        className="btn btn-primary" 
                                        style={{ width: '100%' }}
                                        disabled={isOutOfStock}
                                        onClick={() => addToCart(med)}
                                    >
                                        <ShoppingCart size={16} /> {inCart ? `Add More (${inCart.quantity} in Cart)` : 'Add to Order'}
                                    </button>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}

            {/* Inspect Batches Modal */}
            {selectedMedBatches && (
                <div className="modal-overlay" onClick={() => setSelectedMedBatches(null)}>
                    <div className="modal-content" onClick={e => e.stopPropagation()}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1rem' }}>
                            <div>
                                <h2 style={{ fontSize: '1.2rem', fontWeight: 700 }}>{selectedMedBatches.name} — FEFO Batches</h2>
                                <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Sorted by Earliest Expiry Date (Merge Sort)</p>
                            </div>
                            <button className="btn btn-outline btn-sm" onClick={() => setSelectedMedBatches(null)}>✕</button>
                        </div>

                        <div className="table-container" style={{ marginBottom: '1rem' }}>
                            <table>
                                <thead>
                                    <tr>
                                        <th>Batch No</th>
                                        <th>Expiry Date</th>
                                        <th>Total Qty</th>
                                        <th>Reserved</th>
                                        <th>Available</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {selectedMedBatches.batches && selectedMedBatches.batches.map((b, idx) => (
                                        <tr key={b.batch_id} style={{ background: idx === 0 ? '#f0fdf4' : 'inherit' }}>
                                            <td>
                                                <strong>{b.batch_no}</strong>
                                                {idx === 0 && <span className="badge badge-success" style={{ marginLeft: 6 }}>1st in FEFO</span>}
                                            </td>
                                            <td>{b.expiry_date}</td>
                                            <td>{b.qty_on_hand}</td>
                                            <td>{b.qty_reserved}</td>
                                            <td><strong>{b.available_qty}</strong></td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>

                        <div style={{ fontSize: '0.8rem', background: '#f8fafc', padding: '0.75rem', borderRadius: 8, color: '#475569' }}>
                            💡 <strong>Engine E2 Mechanism:</strong> When placing an order, our Merge Sort algorithm allocates units sequentially starting from the batch with the earliest expiry date to minimize inventory expiration waste.
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
