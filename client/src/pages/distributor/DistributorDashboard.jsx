import React, { useState, useEffect, useMemo } from 'react';
import {
    Layers,
    Package,
    AlertTriangle,
    Clock,
    Plus,
    BarChart3,
    RefreshCw,
    CheckCircle2,
    Search,
    X,
    ChevronLeft,
    ChevronRight,
    IndianRupee
} from 'lucide-react';
import { api } from '../../services/api';
import { formatCurrency } from '../../utils/formatters';

const INV_PAGE_SIZE = 15;

export default function DistributorDashboard({ initialSubTab = 'inventory', notify }) {
    const [subTab, setSubTab] = useState(initialSubTab);
    const [stats, setStats] = useState(null);
    const [orders, setOrders] = useState([]);
    const [inventory, setInventory] = useState([]);
    const [ledger, setLedger] = useState([]);
    const [loading, setLoading] = useState(true);

    const [invSearch, setInvSearch] = useState('');
    const [invFilter, setInvFilter] = useState('ALL');
    const [invPage, setInvPage] = useState(1);

    const [showAddMedModal, setShowAddMedModal] = useState(false);
    const [showAddBatchModal, setShowAddBatchModal] = useState(false);
    const [showRestockModal, setShowRestockModal] = useState(false);
    const [selectedMedForBatch, setSelectedMedForBatch] = useState(null);
    const [selectedBatchForRestock, setSelectedBatchForRestock] = useState(null);

    const [medForm, setMedForm] = useState({
        name: '',
        generic_name: '',
        category: 'General Healthcare',
        unit_price: '',
        reorder_level: 50,
        prescription_required: false,
        description: ''
    });

    const [batchForm, setBatchForm] = useState({ batchNo: '', expiryDate: '', quantity: 100 });
    const [restockQty, setRestockQty] = useState(50);
    const [actionMsg, setActionMsg] = useState('');

    const loadAllData = async () => {
        try {
            setLoading(true);
            const [s, o, inv, led] = await Promise.all([
                api.getDistributorStats(),
                api.getOrders(),
                api.getDistributorInventory(),
                api.getStockLedger()
            ]);
            setStats(s);
            setOrders(o);
            setInventory(inv);
            setLedger(led);
        } catch (err) {
            console.error('Failed to load distributor data:', err);
            notify?.('Failed to synchronize warehouse data.', 'error');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        let active = true;
        Promise.all([
            api.getDistributorStats(),
            api.getOrders(),
            api.getDistributorInventory(),
            api.getStockLedger()
        ])
            .then(([s, o, inv, led]) => {
                if (!active) return;
                setStats(s);
                setOrders(o);
                setInventory(inv);
                setLedger(led);
            })
            .catch(err => console.error('Failed to load distributor data:', err))
            .finally(() => {
                if (active) setLoading(false);
            });
        return () => { active = false; };
    }, []);

    const switchTab = (tab) => {
        setSubTab(tab);
        const url = tab === 'inventory' ? '/distributor/inventory' : tab === 'orders' ? '/distributor/orders' : '/distributor/ledger';
        window.history.pushState(null, '', url);
    };

    const filteredInventory = useMemo(() => {
        const q = invSearch.trim().toLowerCase();
        return inventory.filter(med => {
            if (invFilter === 'LOW_STOCK' && !med.is_low_stock) return false;
            if (invFilter === 'EXPIRING') {
                const hasExpiring = med.batches?.some(b => b.expiry_status === 'EXPIRING_SOON' || b.expiry_status === 'EXPIRED');
                if (!hasExpiring) return false;
            }
            if (!q) return true;
            const matchMed =
                med.name?.toLowerCase().includes(q) ||
                med.generic_name?.toLowerCase().includes(q) ||
                med.category?.toLowerCase().includes(q);
            const matchBatch = med.batches?.some(b => b.batch_no?.toLowerCase().includes(q));
            return matchMed || matchBatch;
        });
    }, [inventory, invSearch, invFilter]);

    const totalInvPages = Math.max(1, Math.ceil(filteredInventory.length / INV_PAGE_SIZE));
    const currentInvPage = Math.min(invPage, totalInvPages);
    const pagedInventory = useMemo(() => {
        const start = (currentInvPage - 1) * INV_PAGE_SIZE;
        return filteredInventory.slice(start, start + INV_PAGE_SIZE);
    }, [filteredInventory, currentInvPage]);

    const handleOrderStatus = async (orderId, action) => {
        setActionMsg('');
        try {
            await api.updateOrderStatus(orderId, action);
            const msg = `Order #${orderId} transitioned (${action}).`;
            setActionMsg(msg);
            notify?.(msg, 'success');
            loadAllData();
        } catch (err) {
            notify?.(err.message, 'error');
        }
    };

    const handleCreateMedicine = async (e) => {
        e.preventDefault();
        try {
            const medName = medForm.name;
            await api.createMedicine({
                name: medForm.name,
                generic_name: medForm.generic_name,
                category: medForm.category,
                unit_price: Number(medForm.unit_price),
                reorder_level: Number(medForm.reorder_level),
                prescription_required: medForm.prescription_required ? 1 : 0,
                description: medForm.description
            });
            setShowAddMedModal(false);
            setMedForm({
                name: '',
                generic_name: '',
                category: 'General Healthcare',
                unit_price: '',
                reorder_level: 50,
                prescription_required: false,
                description: ''
            });
            loadAllData();
            const msg = `New medicine "${medName}" added to master catalogue.`;
            setActionMsg(msg);
            notify?.(msg, 'success');
        } catch (err) {
            notify?.(err.message, 'error');
        }
    };

    const handleCreateBatch = async (e) => {
        e.preventDefault();
        try {
            const batchCode = batchForm.batchNo;
            await api.addBatch({
                medicine_id: selectedMedForBatch.medicine_id,
                batch_no: batchForm.batchNo,
                expiry_date: batchForm.expiryDate,
                quantity: Number(batchForm.quantity)
            });
            setShowAddBatchModal(false);
            setBatchForm({ batchNo: '', expiryDate: '', quantity: 100 });
            loadAllData();
            const msg = `Batch ${batchCode} created and recorded in append-only stock ledger.`;
            setActionMsg(msg);
            notify?.(msg, 'success');
        } catch (err) {
            notify?.(err.message, 'error');
        }
    };

    const handleRestockBatch = async (e) => {
        e.preventDefault();
        try {
            await api.restockBatch(selectedBatchForRestock.batch_id, {
                quantity: Number(restockQty),
                notes: `Batch ${selectedBatchForRestock.batch_no} restocked (+${restockQty} units)`
            });
            const msg = `Batch ${selectedBatchForRestock.batch_no} restocked by +${restockQty} units.`;
            setShowRestockModal(false);
            setRestockQty(50);
            loadAllData();
            setActionMsg(msg);
            notify?.(msg, 'success');
        } catch (err) {
            notify?.(err.message, 'error');
        }
    };

    return (
        <div className="container">
            <div className="page-header">
                <div>
                    <span className="page-eyebrow">
                        <Layers size={13} /> Warehouse Operations Terminal
                    </span>
                    <h1 className="page-title">Distributor Control &amp; Batch Registry</h1>
                    <p className="page-subtitle">
                        FEFO lot inventory, FIFO dispatch queue, and tamper-evident append-only stock ledger.
                    </p>
                </div>
                <div style={{ display: 'flex', gap: '0.55rem', flexWrap: 'wrap' }}>
                    <button type="button" className="btn btn-outline btn-sm" onClick={loadAllData}>
                        <RefreshCw size={14} /> Refresh
                    </button>
                    <button type="button" className="btn btn-primary btn-sm" onClick={() => setShowAddMedModal(true)}>
                        <Plus size={14} /> Add Medicine
                    </button>
                </div>
            </div>

            {stats && (
                <div className="grid-4" style={{ marginBottom: '1.5rem' }}>
                    <div className="kpi-card" style={{ borderTop: '3px solid var(--accent)' }}>
                        <div className="kpi-label">
                            <span>Active Formulations</span>
                            <Layers size={14} color="var(--accent)" />
                        </div>
                        <div className="kpi-value">{stats.totalMedicines}</div>
                        <div className="kpi-meta">Master pharmacy catalogue</div>
                    </div>
                    <div className="kpi-card" style={{ borderTop: '3px solid var(--success)' }}>
                        <div className="kpi-label">
                            <span>Tracked Batches (FEFO)</span>
                            <Clock size={14} color="var(--success)" />
                        </div>
                        <div className="kpi-value">{stats.totalBatches}</div>
                        <div className="kpi-meta">Sorted by earliest expiry</div>
                    </div>
                    <div className="kpi-card" style={{ borderTop: '3px solid var(--warning)' }}>
                        <div className="kpi-label">
                            <span>Pending Orders (FIFO)</span>
                            <Package size={14} color="var(--warning)" />
                        </div>
                        <div className="kpi-value">{stats.pendingOrders}</div>
                        <div className="kpi-meta">Awaiting pack / dispatch</div>
                    </div>
                    <div className="kpi-card" style={{ borderTop: '3px solid var(--purple)' }}>
                        <div className="kpi-label">
                            <span>Total Order Volume</span>
                            <IndianRupee size={14} color="var(--purple)" />
                        </div>
                        <div className="kpi-value">{formatCurrency(stats.totalRevenue)}</div>
                        <div className="kpi-meta">Cumulative invoiced sales</div>
                    </div>
                </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem', marginBottom: '1.25rem' }}>
                <div className="nav-center">
                    <button
                        type="button"
                        className={`nav-tab ${subTab === 'inventory' ? 'active' : ''}`}
                        onClick={() => switchTab('inventory')}
                    >
                        <Layers size={14} /> Inventory &amp; Lots
                    </button>
                    <button
                        type="button"
                        className={`nav-tab ${subTab === 'orders' ? 'active' : ''}`}
                        onClick={() => switchTab('orders')}
                    >
                        <Package size={14} /> Dispatch Queue ({orders.length})
                    </button>
                    <button
                        type="button"
                        className={`nav-tab ${subTab === 'ledger' ? 'active' : ''}`}
                        onClick={() => switchTab('ledger')}
                    >
                        <BarChart3 size={14} /> Stock Audit Ledger
                    </button>
                </div>

                {subTab === 'inventory' && (
                    <div style={{ display: 'flex', gap: '0.85rem', fontSize: '0.76rem', color: 'var(--ink-muted)' }}>
                        <span style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                            <span style={{ width: 9, height: 9, borderRadius: 2, background: 'var(--danger)' }} /> Low Stock (&lt; Reorder)
                        </span>
                        <span style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                            <span style={{ width: 9, height: 9, borderRadius: 2, background: 'var(--warning)' }} /> Expiring &le; 30 Days
                        </span>
                    </div>
                )}
            </div>

            {actionMsg && (
                <div className="alert alert-success" style={{ marginBottom: '1.25rem' }}>
                    <CheckCircle2 size={16} />
                    <span>{actionMsg}</span>
                </div>
            )}

            {subTab === 'inventory' && (
                <div>
                    <div className="card" style={{ marginBottom: '1.15rem', padding: '0.9rem 1.1rem', display: 'flex', flexWrap: 'wrap', gap: '0.75rem', alignItems: 'center', justifyContent: 'space-between' }}>
                        <div style={{ flex: '1 1 280px', position: 'relative' }}>
                            <Search size={16} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--ink-faint)' }} />
                            <input
                                className="input"
                                style={{ paddingLeft: '2.35rem' }}
                                placeholder="Filter by medicine name, generic salt, or batch number..."
                                value={invSearch}
                                onChange={e => { setInvSearch(e.target.value); setInvPage(1); }}
                            />
                        </div>

                        <div className="pill-rail">
                            {[
                                { id: 'ALL', label: `All (${inventory.length})` },
                                { id: 'LOW_STOCK', label: 'Low Stock Alerts' },
                                { id: 'EXPIRING', label: 'Expiring / Expired' }
                            ].map(f => (
                                <button
                                    key={f.id}
                                    type="button"
                                    className={`filter-pill ${invFilter === f.id ? 'active' : ''}`}
                                    onClick={() => { setInvFilter(f.id); setInvPage(1); }}
                                >
                                    {f.label}
                                </button>
                            ))}
                        </div>
                    </div>

                    {loading && inventory.length === 0 ? (
                        <div className="card" style={{ textAlign: 'center', padding: '3rem', color: 'var(--ink-muted)' }}>
                            Loading warehouse inventory...
                        </div>
                    ) : pagedInventory.length === 0 ? (
                        <div className="card" style={{ textAlign: 'center', padding: '3rem' }}>
                            <h3 style={{ fontSize: '1.05rem', marginBottom: '0.3rem' }}>No matching inventory items</h3>
                            <p style={{ color: 'var(--ink-muted)', fontSize: '0.86rem' }}>
                                Clear search or filter toggles to view all warehouse formulations.
                            </p>
                        </div>
                    ) : (
                        <>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                                {pagedInventory.map(med => (
                                    <div
                                        key={med.medicine_id}
                                        className="card"
                                        style={{ borderLeft: `4px solid ${med.is_low_stock ? 'var(--danger)' : 'var(--accent)'}` }}
                                    >
                                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '0.85rem', flexWrap: 'wrap', gap: '0.65rem' }}>
                                            <div>
                                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                                                    <h3 style={{ fontSize: '1.05rem', fontWeight: 700 }}>{med.name}</h3>
                                                    <span className="badge badge-secondary">{med.category}</span>
                                                    {med.prescription_required === 1 && (
                                                        <span className="badge badge-warning">Schedule H Rx</span>
                                                    )}
                                                    {med.is_low_stock && (
                                                        <span className="badge badge-danger">
                                                            <AlertTriangle size={11} /> Low Stock (&lt; {med.reorder_level})
                                                        </span>
                                                    )}
                                                </div>
                                                <div style={{ fontSize: '0.8rem', color: 'var(--ink-muted)', marginTop: '0.22rem' }}>
                                                    {med.generic_name && med.generic_name.trim().toLowerCase() !== med.name.trim().toLowerCase() && (
                                                        <>{med.generic_name} • </>
                                                    )}
                                                    Rate: <strong className="mono">{formatCurrency(med.unit_price)}</strong> • Reorder Level: <strong className="mono">{med.reorder_level}</strong>
                                                </div>
                                            </div>

                                            <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
                                                <div style={{ textAlign: 'right' }}>
                                                    <div className="mono" style={{ fontSize: '1.1rem', fontWeight: 700, color: med.is_low_stock ? 'var(--danger)' : 'var(--success)' }}>
                                                        {med.available_stock} <span style={{ fontFamily: 'var(--font-body)', fontSize: '0.74rem', fontWeight: 500, color: 'var(--ink-muted)' }}>avail.</span>
                                                    </div>
                                                    <div className="mono" style={{ fontSize: '0.7rem', color: 'var(--ink-faint)' }}>
                                                        On-Hand {med.total_qty_on_hand} • Res {med.total_qty_reserved}
                                                    </div>
                                                </div>
                                                <button
                                                    type="button"
                                                    className="btn btn-outline btn-sm"
                                                    onClick={() => { setSelectedMedForBatch(med); setShowAddBatchModal(true); }}
                                                >
                                                    <Plus size={14} /> Add Batch
                                                </button>
                                            </div>
                                        </div>

                                        <div className="table-container">
                                            <table>
                                                <thead>
                                                    <tr>
                                                        <th>Lot / Batch No</th>
                                                        <th>Expiry Date</th>
                                                        <th>Shelf-Life Status</th>
                                                        <th>On Hand</th>
                                                        <th>Reserved</th>
                                                        <th>Available</th>
                                                        <th>Action</th>
                                                    </tr>
                                                </thead>
                                                <tbody>
                                                    {med.batches.length === 0 ? (
                                                        <tr>
                                                            <td colSpan="7" style={{ textAlign: 'center', color: 'var(--ink-muted)', padding: '1rem' }}>
                                                                No active batches found. Add a new batch to receive stock.
                                                            </td>
                                                        </tr>
                                                    ) : (
                                                        med.batches.map(b => (
                                                            <tr
                                                                key={b.batch_id}
                                                                style={{
                                                                    background:
                                                                        b.expiry_status === 'EXPIRING_SOON'
                                                                            ? '#fffbeb'
                                                                            : b.expiry_status === 'EXPIRED'
                                                                            ? '#fff1f2'
                                                                            : 'transparent'
                                                                }}
                                                            >
                                                                <td><strong className="mono">{b.batch_no}</strong></td>
                                                                <td className="mono">{b.expiry_date}</td>
                                                                <td>
                                                                    {b.expiry_status === 'EXPIRING_SOON' ? (
                                                                        <span className="badge badge-warning">
                                                                            <Clock size={11} /> Expiring &le; 30d
                                                                        </span>
                                                                    ) : b.expiry_status === 'EXPIRED' ? (
                                                                        <span className="badge badge-danger">EXPIRED</span>
                                                                    ) : (
                                                                        <span className="badge badge-success">HEALTHY</span>
                                                                    )}
                                                                </td>
                                                                <td className="mono">{b.qty_on_hand}</td>
                                                                <td className="mono">{b.qty_reserved}</td>
                                                                <td><strong className="mono">{b.available_qty}</strong></td>
                                                                <td>
                                                                    <button
                                                                        type="button"
                                                                        className="btn btn-outline btn-sm"
                                                                        onClick={() => {
                                                                            setSelectedBatchForRestock(b);
                                                                            setShowRestockModal(true);
                                                                        }}
                                                                    >
                                                                        + Restock
                                                                    </button>
                                                                </td>
                                                            </tr>
                                                        ))
                                                    )}
                                                </tbody>
                                            </table>
                                        </div>
                                    </div>
                                ))}
                            </div>

                            {totalInvPages > 1 && (
                                <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '0.65rem', marginTop: '1.5rem' }}>
                                    <button
                                        type="button"
                                        className="btn btn-outline btn-sm"
                                        disabled={currentInvPage <= 1}
                                        onClick={() => { setInvPage(p => Math.max(1, p - 1)); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
                                    >
                                        <ChevronLeft size={14} /> Previous
                                    </button>
                                    <span className="mono" style={{ fontSize: '0.78rem', color: 'var(--ink-secondary)' }}>
                                        Page {currentInvPage} of {totalInvPages} ({filteredInventory.length} items)
                                    </span>
                                    <button
                                        type="button"
                                        className="btn btn-outline btn-sm"
                                        disabled={currentInvPage >= totalInvPages}
                                        onClick={() => { setInvPage(p => Math.min(totalInvPages, p + 1)); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
                                    >
                                        Next <ChevronRight size={14} />
                                    </button>
                                </div>
                            )}
                        </>
                    )}
                </div>
            )}

            {subTab === 'orders' && (
                <div>
                    <div style={{ marginBottom: '0.9rem' }}>
                        <h2 style={{ fontSize: '1.15rem', fontWeight: 700 }}>Sequential FIFO Order Queue</h2>
                        <p style={{ color: 'var(--ink-muted)', fontSize: '0.82rem' }}>
                            Enforced state machine transitions: PLACED &rarr; PACKED &rarr; DISPATCHED
                        </p>
                    </div>

                    <div className="table-container">
                        <table>
                            <thead>
                                <tr>
                                    <th>Queue / Order</th>
                                    <th>Retail Pharmacy</th>
                                    <th>Timestamp</th>
                                    <th>Amount &amp; Mode</th>
                                    <th>Order Status</th>
                                    <th>Doctor Rx</th>
                                    <th>Transition</th>
                                </tr>
                            </thead>
                            <tbody>
                                {orders.length === 0 ? (
                                    <tr>
                                        <td colSpan="7" style={{ textAlign: 'center', padding: '2.5rem', color: 'var(--ink-muted)' }}>
                                            No orders currently in the dispatch queue.
                                        </td>
                                    </tr>
                                ) : (
                                    orders.map((o, idx) => (
                                        <tr key={o.order_id}>
                                            <td>
                                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                                                    <span className="badge badge-mono badge-secondary">#{idx + 1} FIFO</span>
                                                    <strong className="mono">#{o.order_id}</strong>
                                                </div>
                                            </td>
                                            <td>
                                                <div style={{ fontWeight: 600 }}>{o.shop_name || o.customer_name}</div>
                                                <div className="mono" style={{ fontSize: '0.73rem', color: 'var(--ink-muted)' }}>{o.phone || 'No contact'}</div>
                                            </td>
                                            <td className="mono" style={{ fontSize: '0.78rem' }}>{new Date(o.order_date).toLocaleString()}</td>
                                            <td>
                                                <strong className="mono">{formatCurrency(o.total_amount)}</strong>
                                                <div className="mono" style={{ fontSize: '0.7rem', color: 'var(--ink-muted)' }}>{o.payment_mode}</div>
                                            </td>
                                            <td>
                                                <span className={`badge ${
                                                    o.status === 'DELIVERED' ? 'badge-success' :
                                                    o.status === 'CANCELLED' ? 'badge-danger' :
                                                    o.status === 'DISPATCHED' ? 'badge-info' :
                                                    o.status === 'PACKED' ? 'badge-warning' : 'badge-primary'
                                                }`}>
                                                    {o.status}
                                                </span>
                                            </td>
                                            <td>
                                                {o.prescription_status !== 'NONE' ? (
                                                    <span className={`badge ${
                                                        o.prescription_status === 'VERIFIED' ? 'badge-success' :
                                                        o.prescription_status === 'REJECTED' ? 'badge-danger' : 'badge-warning'
                                                    }`}>
                                                        {o.prescription_status}
                                                    </span>
                                                ) : (
                                                    <span style={{ color: 'var(--ink-faint)', fontSize: '0.76rem' }}>OTC / None</span>
                                                )}
                                            </td>
                                            <td>
                                                <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}>
                                                    {o.status === 'PLACED' && (
                                                        <button
                                                            type="button"
                                                            className="btn btn-sm btn-primary"
                                                            onClick={() => handleOrderStatus(o.order_id, 'PACK')}
                                                            disabled={['PENDING', 'REJECTED'].includes(o.prescription_status)}
                                                            title={
                                                                o.prescription_status === 'PENDING'
                                                                    ? 'Awaiting physician clearance'
                                                                    : o.prescription_status === 'REJECTED'
                                                                        ? 'Blocked: Prescription rejected by doctor'
                                                                        : 'Pack order'
                                                            }
                                                        >
                                                            Pack Order
                                                        </button>
                                                    )}
                                                    {o.status === 'PACKED' && (
                                                        <button
                                                            type="button"
                                                            className="btn btn-sm btn-success"
                                                            onClick={() => handleOrderStatus(o.order_id, 'DISPATCH')}
                                                        >
                                                            Dispatch &rarr;
                                                        </button>
                                                    )}
                                                    {['PLACED', 'PACKED'].includes(o.status) && (
                                                        <button
                                                            type="button"
                                                            className="btn btn-sm btn-danger"
                                                            onClick={() => handleOrderStatus(o.order_id, 'CANCEL')}
                                                        >
                                                            Cancel
                                                        </button>
                                                    )}
                                                    {['DISPATCHED', 'OUT_FOR_DELIVERY', 'DELIVERED'].includes(o.status) && (
                                                        <span style={{ fontSize: '0.76rem', color: 'var(--success)', fontWeight: 600 }}>
                                                            Handed to Fleet
                                                        </span>
                                                    )}
                                                </div>
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {subTab === 'ledger' && (
                <div>
                    <div style={{ marginBottom: '0.9rem' }}>
                        <h2 style={{ fontSize: '1.15rem', fontWeight: 700 }}>Append-Only Stock Audit Ledger</h2>
                        <p style={{ color: 'var(--ink-muted)', fontSize: '0.82rem' }}>
                            Protected by SQLite append-only audit triggers.
                        </p>
                    </div>
                    <div className="table-container">
                        <table>
                            <thead>
                                <tr>
                                    <th>Ledger ID</th>
                                    <th>Timestamp</th>
                                    <th>Medicine</th>
                                    <th>Batch Lot</th>
                                    <th>Transaction</th>
                                    <th>Delta</th>
                                    <th>Balance After</th>
                                    <th>Audit Notes</th>
                                </tr>
                            </thead>
                            <tbody>
                                {ledger.map(entry => (
                                    <tr key={entry.ledger_id}>
                                        <td className="mono">#{entry.ledger_id}</td>
                                        <td className="mono" style={{ fontSize: '0.78rem' }}>
                                            {new Date(entry.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                                        </td>
                                        <td><strong>{entry.medicine_name}</strong></td>
                                        <td><span className="badge badge-mono badge-primary">{entry.batch_no}</span></td>
                                        <td>
                                            <span className={`badge badge-mono ${
                                                entry.txn_type === 'RECEIVE' ? 'badge-success' :
                                                entry.txn_type === 'RESERVE' ? 'badge-warning' :
                                                entry.txn_type === 'DISPENSE' ? 'badge-info' : 'badge-secondary'
                                            }`}>
                                                {entry.txn_type}
                                            </span>
                                        </td>
                                        <td className="mono" style={{ fontWeight: 700, color: entry.qty_change > 0 ? 'var(--success)' : 'var(--danger)' }}>
                                            {entry.qty_change > 0 ? `+${entry.qty_change}` : entry.qty_change}
                                        </td>
                                        <td><strong className="mono">{entry.qty_after}</strong></td>
                                        <td style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>{entry.notes}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {showAddMedModal && (
                <div className="modal-overlay" onClick={() => setShowAddMedModal(false)}>
                    <div className="modal-content" onClick={e => e.stopPropagation()} style={{ maxWidth: 510 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                            <h2 style={{ fontSize: '1.2rem', fontWeight: 800 }}>Add New Formulation</h2>
                            <button type="button" className="btn btn-outline btn-sm" onClick={() => setShowAddMedModal(false)} aria-label="Close">
                                <X size={15} />
                            </button>
                        </div>
                        <form onSubmit={handleCreateMedicine} style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                            <div>
                                <label className="field-label" htmlFor="med-name">Medicine Brand Name *</label>
                                <input
                                    id="med-name"
                                    className="input"
                                    required
                                    placeholder="e.g. Paracetamol 650mg (Dolo)"
                                    value={medForm.name}
                                    onChange={e => setMedForm({ ...medForm, name: e.target.value })}
                                />
                            </div>
                            <div>
                                <label className="field-label" htmlFor="med-generic">Generic Salt / Composition</label>
                                <input
                                    id="med-generic"
                                    className="input"
                                    placeholder="e.g. Paracetamol IP 650mg"
                                    value={medForm.generic_name}
                                    onChange={e => setMedForm({ ...medForm, generic_name: e.target.value })}
                                />
                            </div>
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.65rem' }}>
                                <div>
                                    <label className="field-label" htmlFor="med-cat">Category</label>
                                    <input
                                        id="med-cat"
                                        className="input"
                                        placeholder="e.g. Tablets, Antibiotics"
                                        value={medForm.category}
                                        onChange={e => setMedForm({ ...medForm, category: e.target.value })}
                                    />
                                </div>
                                <div>
                                    <label className="field-label" htmlFor="med-price">Unit Price (₹) *</label>
                                    <input
                                        id="med-price"
                                        className="input"
                                        type="number"
                                        step="0.01"
                                        min="0.1"
                                        required
                                        placeholder="30.50"
                                        value={medForm.unit_price}
                                        onChange={e => setMedForm({ ...medForm, unit_price: e.target.value })}
                                    />
                                </div>
                            </div>
                            <div>
                                <label className="field-label" htmlFor="med-reorder">Reorder Alert Threshold (Units)</label>
                                <input
                                    id="med-reorder"
                                    className="input"
                                    type="number"
                                    min="1"
                                    value={medForm.reorder_level}
                                    onChange={e => setMedForm({ ...medForm, reorder_level: e.target.value })}
                                />
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.25rem 0' }}>
                                <input
                                    type="checkbox"
                                    id="rxCheck"
                                    checked={medForm.prescription_required}
                                    onChange={e => setMedForm({ ...medForm, prescription_required: e.target.checked })}
                                />
                                <label htmlFor="rxCheck" style={{ fontSize: '0.84rem', cursor: 'pointer', color: 'var(--ink-secondary)' }}>
                                    Requires Doctor Prescription Verification (Schedule H)
                                </label>
                            </div>
                            <div>
                                <label className="field-label" htmlFor="med-desc">Clinical Indications / Notes</label>
                                <textarea
                                    id="med-desc"
                                    className="textarea"
                                    rows="2"
                                    placeholder="Indications, pack notes..."
                                    value={medForm.description}
                                    onChange={e => setMedForm({ ...medForm, description: e.target.value })}
                                />
                            </div>
                            <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.4rem' }}>
                                <button type="submit" className="btn btn-primary" style={{ flex: 1 }}>Save Formulation</button>
                                <button type="button" className="btn btn-outline" onClick={() => setShowAddMedModal(false)}>Cancel</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {showAddBatchModal && selectedMedForBatch && (
                <div className="modal-overlay" onClick={() => setShowAddBatchModal(false)}>
                    <div className="modal-content" onClick={e => e.stopPropagation()} style={{ maxWidth: 450 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.85rem' }}>
                            <h2 style={{ fontSize: '1.15rem', fontWeight: 800 }}>Receive Lot: {selectedMedForBatch.name}</h2>
                            <button type="button" className="btn btn-outline btn-sm" onClick={() => setShowAddBatchModal(false)} aria-label="Close">
                                <X size={15} />
                            </button>
                        </div>
                        <form onSubmit={handleCreateBatch} style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                            <div>
                                <label className="field-label" htmlFor="batch-no">Batch Number *</label>
                                <input
                                    id="batch-no"
                                    className="input mono"
                                    required
                                    value={batchForm.batchNo}
                                    onChange={e => setBatchForm({ ...batchForm, batchNo: e.target.value })}
                                    placeholder="e.g. BATCH-2027-X1"
                                />
                            </div>
                            <div>
                                <label className="field-label" htmlFor="batch-exp">Expiry Date *</label>
                                <input
                                    id="batch-exp"
                                    className="input mono"
                                    type="date"
                                    required
                                    value={batchForm.expiryDate}
                                    onChange={e => setBatchForm({ ...batchForm, expiryDate: e.target.value })}
                                />
                            </div>
                            <div>
                                <label className="field-label" htmlFor="batch-qty">Intake Quantity (Units) *</label>
                                <input
                                    id="batch-qty"
                                    className="input mono"
                                    type="number"
                                    min="1"
                                    required
                                    value={batchForm.quantity}
                                    onChange={e => setBatchForm({ ...batchForm, quantity: e.target.value })}
                                />
                            </div>
                            <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.4rem' }}>
                                <button type="submit" className="btn btn-primary" style={{ flex: 1 }}>Receive Lot &amp; Log</button>
                                <button type="button" className="btn btn-outline" onClick={() => setShowAddBatchModal(false)}>Cancel</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {showRestockModal && selectedBatchForRestock && (
                <div className="modal-overlay" onClick={() => setShowRestockModal(false)}>
                    <div className="modal-content" onClick={e => e.stopPropagation()} style={{ maxWidth: 410 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                            <h2 style={{ fontSize: '1.15rem', fontWeight: 800 }}>Restock <span className="mono">{selectedBatchForRestock.batch_no}</span></h2>
                            <button type="button" className="btn btn-outline btn-sm" onClick={() => setShowRestockModal(false)} aria-label="Close">
                                <X size={15} />
                            </button>
                        </div>
                        <p className="mono" style={{ fontSize: '0.78rem', color: 'var(--ink-muted)', marginBottom: '1rem' }}>
                            On-Hand: <strong>{selectedBatchForRestock.qty_on_hand}</strong> | Reserved: <strong>{selectedBatchForRestock.qty_reserved}</strong>
                        </p>
                        <form onSubmit={handleRestockBatch} style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                            <div>
                                <label className="field-label" htmlFor="restock-qty">Quantity to Add *</label>
                                <input
                                    id="restock-qty"
                                    className="input mono"
                                    type="number"
                                    min="1"
                                    required
                                    value={restockQty}
                                    onChange={e => setRestockQty(e.target.value)}
                                />
                            </div>
                            <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.4rem' }}>
                                <button type="submit" className="btn btn-primary" style={{ flex: 1 }}>Commit Restock</button>
                                <button type="button" className="btn btn-outline" onClick={() => setShowRestockModal(false)}>Cancel</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
