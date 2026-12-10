import React, { useState, useEffect } from 'react';
import { Layers, Package, AlertTriangle, ShieldCheck, Clock, Plus, BarChart3, ArrowRight, RefreshCw, AlertCircle, CheckCircle2 } from 'lucide-react';
import { api } from '../../services/api';

export default function DistributorDashboard({ initialSubTab = 'inventory' }) {
    const [subTab, setSubTab] = useState(initialSubTab); // 'inventory', 'orders', 'ledger'
    const [stats, setStats] = useState(null);
    const [orders, setOrders] = useState([]);
    const [inventory, setInventory] = useState([]);
    const [ledger, setLedger] = useState([]);
    const [loading, setLoading] = useState(true);

    // Modals
    const [showAddMedModal, setShowAddMedModal] = useState(false);
    const [showAddBatchModal, setShowAddBatchModal] = useState(false);
    const [showRestockModal, setShowRestockModal] = useState(false);
    const [selectedMedForBatch, setSelectedMedForBatch] = useState(null);
    const [selectedBatchForRestock, setSelectedBatchForRestock] = useState(null);

    // Forms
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
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadAllData();
    }, []);

    const switchTab = (tab) => {
        setSubTab(tab);
        const url = tab === 'inventory' ? '/distributor/inventory' : tab === 'orders' ? '/distributor/orders' : '/distributor/ledger';
        window.history.pushState(null, '', url);
    };

    const handleOrderStatus = async (orderId, action) => {
        setActionMsg('');
        try {
            await api.updateOrderStatus(orderId, action);
            setActionMsg(`✅ Order #${orderId} successfully transitioned: ${action}ed!`);
            loadAllData();
        } catch (err) {
            alert(err.message);
        }
    };

    // Create New Medicine (POST /api/medicines)
    const handleCreateMedicine = async (e) => {
        e.preventDefault();
        try {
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
            setActionMsg(`✅ New medicine "${medForm.name}" created successfully!`);
        } catch (err) {
            alert(err.message);
        }
    };

    // Add New Batch (POST /api/inventory/batches)
    const handleCreateBatch = async (e) => {
        e.preventDefault();
        try {
            await api.addBatch({
                medicine_id: selectedMedForBatch.medicine_id,
                batch_no: batchForm.batchNo,
                expiry_date: batchForm.expiryDate,
                quantity: Number(batchForm.quantity)
            });
            setShowAddBatchModal(false);
            setBatchForm({ batchNo: '', expiryDate: '', quantity: 100 });
            loadAllData();
            setActionMsg(`✅ New Batch ${batchForm.batchNo} logged in audit ledger!`);
        } catch (err) {
            alert(err.message);
        }
    };

    // Restock Existing Batch (PUT /api/inventory/batches/:id)
    const handleRestockBatch = async (e) => {
        e.preventDefault();
        try {
            await api.restockBatch(selectedBatchForRestock.batch_id, {
                quantity: Number(restockQty),
                notes: `Batch ${selectedBatchForRestock.batch_no} restocked (+${restockQty} units)`
            });
            setShowRestockModal(false);
            setRestockQty(50);
            loadAllData();
            setActionMsg(`✅ Batch #${selectedBatchForRestock.batch_no} restocked by +${restockQty} units!`);
        } catch (err) {
            alert(err.message);
        }
    };

    return (
        <div className="container" style={{ paddingTop: '1.5rem', paddingBottom: '3rem' }}>
            {/* Header with Title and Quick Actions */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem', flexWrap: 'wrap', gap: '0.75rem' }}>
                <div>
                    <h1 style={{ fontSize: '1.6rem', fontWeight: 800, margin: 0 }}>Distributor Operations & Warehouse Control</h1>
                    <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', margin: '0.2rem 0 0' }}>
                        Inventory Management (FEFO), Sequential Order Processing (FIFO) & Mutex-Protected Stock Ledger
                    </p>
                </div>
                <div style={{ display: 'flex', gap: '0.5rem' }}>
                    <button className="btn btn-outline btn-sm" onClick={loadAllData} title="Refresh Live Data">
                        <RefreshCw size={14} /> Refresh
                    </button>
                    <button className="btn btn-primary btn-sm" onClick={() => setShowAddMedModal(true)}>
                        <Plus size={14} /> Add Medicine
                    </button>
                </div>
            </div>

            {/* KPI Summary Cards */}
            {stats && (
                <div className="grid-4" style={{ marginBottom: '1.5rem' }}>
                    <div className="card" style={{ borderLeft: '4px solid #0284c7' }}>
                        <div style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>Active Medicines</div>
                        <div style={{ fontSize: '1.6rem', fontWeight: 800, marginTop: '0.25rem' }}>{stats.totalMedicines}</div>
                    </div>
                    <div className="card" style={{ borderLeft: '4px solid #16a34a' }}>
                        <div style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>Tracked Batches (FEFO)</div>
                        <div style={{ fontSize: '1.6rem', fontWeight: 800, marginTop: '0.25rem' }}>{stats.totalBatches}</div>
                    </div>
                    <div className="card" style={{ borderLeft: '4px solid #d97706' }}>
                        <div style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>Pending Orders (FIFO)</div>
                        <div style={{ fontSize: '1.6rem', fontWeight: 800, marginTop: '0.25rem' }}>{stats.pendingOrders}</div>
                    </div>
                    <div className="card" style={{ borderLeft: '4px solid #9333ea' }}>
                        <div style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>Total Revenue</div>
                        <div style={{ fontSize: '1.6rem', fontWeight: 800, marginTop: '0.25rem' }}>₹{Number(stats.totalRevenue).toFixed(2)}</div>
                    </div>
                </div>
            )}

            {/* Sub-navigation tabs matching requested URLs */}
            <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1.25rem', borderBottom: '1px solid var(--border)', paddingBottom: '0.75rem' }}>
                <button 
                    className={`btn btn-sm ${subTab === 'inventory' ? 'btn-primary' : 'btn-outline'}`} 
                    onClick={() => switchTab('inventory')}
                >
                    <Layers size={14} /> Inventory & Batches (/distributor/inventory)
                </button>
                <button 
                    className={`btn btn-sm ${subTab === 'orders' ? 'btn-primary' : 'btn-outline'}`} 
                    onClick={() => switchTab('orders')}
                >
                    <Package size={14} /> Orders Processing Queue (/distributor/orders)
                </button>
                <button 
                    className={`btn btn-sm ${subTab === 'ledger' ? 'btn-primary' : 'btn-outline'}`} 
                    onClick={() => switchTab('ledger')}
                >
                    <BarChart3 size={14} /> Stock Audit Ledger
                </button>
            </div>

            {actionMsg && (
                <div className="alert alert-success" style={{ marginBottom: '1.25rem', padding: '0.6rem 0.85rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <CheckCircle2 size={16} />
                    <span>{actionMsg}</span>
                </div>
            )}

            {/* TAB 1: Inventory & Batches (/distributor/inventory) */}
            {subTab === 'inventory' && (
                <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                        <h2 style={{ fontSize: '1.15rem', fontWeight: 700 }}>
                            Warehouse Medicine Catalogue ({inventory.length} items)
                        </h2>
                        <div style={{ display: 'flex', gap: '0.75rem', fontSize: '0.75rem' }}>
                            <span style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                                <span style={{ width: 10, height: 10, borderRadius: 2, background: '#ef4444' }}></span> Low Stock (&lt; Reorder)
                            </span>
                            <span style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                                <span style={{ width: 10, height: 10, borderRadius: 2, background: '#f59e0b' }}></span> Expiring Soon (&le; 30 Days)
                            </span>
                        </div>
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                        {inventory.map(med => (
                            <div key={med.medicine_id} className="card" style={{ borderLeft: med.is_low_stock ? '4px solid #ef4444' : '4px solid var(--border)' }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '0.75rem', flexWrap: 'wrap', gap: '0.5rem' }}>
                                    <div>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                                            <h3 style={{ fontSize: '1.05rem', fontWeight: 800, margin: 0 }}>{med.name}</h3>
                                            {med.prescription_required === 1 && (
                                                <span className="badge badge-warning" style={{ fontSize: '0.7rem' }}>Schedule H (Rx)</span>
                                            )}
                                            {med.is_low_stock && (
                                                <span className="badge badge-danger" style={{ fontSize: '0.7rem', display: 'flex', alignItems: 'center', gap: '0.2rem' }}>
                                                    <AlertTriangle size={12} /> Low Stock (Available: {med.available_stock} &lt; Reorder: {med.reorder_level})
                                                </span>
                                            )}
                                        </div>
                                        <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '0.2rem' }}>
                                            {med.generic_name || med.name} • Category: <strong>{med.category}</strong> • Price: <strong>₹{med.unit_price}</strong> • Reorder Threshold: <strong>{med.reorder_level} units</strong>
                                        </div>
                                    </div>

                                    <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                                        <div style={{ textAlign: 'right', marginRight: '0.5rem' }}>
                                            <div style={{ fontSize: '1.1rem', fontWeight: 800, color: med.is_low_stock ? '#dc2626' : '#16a34a' }}>
                                                {med.available_stock} <span style={{ fontSize: '0.75rem', fontWeight: 500, color: 'var(--text-muted)' }}>avail.</span>
                                            </div>
                                            <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                                                Total: {med.total_qty_on_hand} | Res: {med.total_qty_reserved}
                                            </div>
                                        </div>
                                        <button 
                                            className="btn btn-outline btn-sm"
                                            onClick={() => { setSelectedMedForBatch(med); setShowAddBatchModal(true); }}
                                        >
                                            <Plus size={14} /> Add Batch
                                        </button>
                                    </div>
                                </div>

                                {/* Batches Breakdown Table */}
                                <div className="table-container" style={{ margin: 0 }}>
                                    <table>
                                        <thead>
                                            <tr style={{ background: '#f8fafc' }}>
                                                <th>Batch No</th>
                                                <th>Expiry Date</th>
                                                <th>Expiry Status</th>
                                                <th>Total Stock</th>
                                                <th>Reserved</th>
                                                <th>Available Stock</th>
                                                <th>Quick Action</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {med.batches.length === 0 ? (
                                                <tr>
                                                    <td colSpan="7" style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '1rem' }}>
                                                        No active batches found. Please add a new batch to restock this medicine.
                                                    </td>
                                                </tr>
                                            ) : (
                                                med.batches.map(b => (
                                                    <tr key={b.batch_id} style={{ background: b.expiry_status === 'EXPIRING_SOON' ? '#fffbeb' : b.expiry_status === 'EXPIRED' ? '#fef2f2' : 'transparent' }}>
                                                        <td><strong>{b.batch_no}</strong></td>
                                                        <td>{b.expiry_date}</td>
                                                        <td>
                                                            {b.expiry_status === 'EXPIRING_SOON' ? (
                                                                <span className="badge badge-warning" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.2rem' }}>
                                                                    <Clock size={12} /> Expiring &le; 30 Days
                                                                </span>
                                                            ) : b.expiry_status === 'EXPIRED' ? (
                                                                <span className="badge badge-danger">EXPIRED</span>
                                                            ) : (
                                                                <span className="badge badge-success">HEALTHY</span>
                                                            )}
                                                        </td>
                                                        <td>{b.qty_on_hand}</td>
                                                        <td>{b.qty_reserved}</td>
                                                        <td><strong>{b.available_qty}</strong></td>
                                                        <td>
                                                            <button 
                                                                className="btn btn-outline btn-sm"
                                                                style={{ padding: '0.2rem 0.5rem', fontSize: '0.75rem' }}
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
                </div>
            )}

            {/* TAB 2: Incoming Orders Processing Queue (/distributor/orders) */}
            {subTab === 'orders' && (
                <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                        <div>
                            <h2 style={{ fontSize: '1.15rem', fontWeight: 700, margin: 0 }}>
                                Sequential FIFO Order Queue ({orders.length} orders)
                            </h2>
                            <p style={{ color: 'var(--text-muted)', fontSize: '0.8rem', margin: '0.1rem 0 0' }}>
                                Process incoming orders sequentially: PLACED &rarr; PACKED &rarr; DISPATCHED
                            </p>
                        </div>
                    </div>

                    <div className="table-container">
                        <table>
                            <thead>
                                <tr>
                                    <th>Queue / Order ID</th>
                                    <th>Retailer / Pharmacy</th>
                                    <th>Order Date</th>
                                    <th>Total Amount</th>
                                    <th>Order Status</th>
                                    <th>Doctor Rx</th>
                                    <th>State Transition Action</th>
                                </tr>
                            </thead>
                            <tbody>
                                {orders.length === 0 ? (
                                    <tr>
                                        <td colSpan="7" style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-muted)' }}>
                                            No active orders in the queue.
                                        </td>
                                    </tr>
                                ) : (
                                    orders.map((o, idx) => (
                                        <tr key={o.order_id}>
                                            <td>
                                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                                                    <span className="badge badge-secondary" style={{ fontSize: '0.7rem' }}>#{idx + 1} FIFO</span>
                                                    <strong>#{o.order_id}</strong>
                                                </div>
                                            </td>
                                            <td>
                                                <div><strong>{o.shop_name || o.customer_name}</strong></div>
                                                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{o.phone || 'N/A'}</div>
                                            </td>
                                            <td>{new Date(o.order_date).toLocaleString()}</td>
                                            <td>
                                                <strong>₹{Number(o.total_amount).toFixed(2)}</strong>
                                                <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>Mode: {o.payment_mode}</div>
                                            </td>
                                            <td>
                                                <span className={`badge ${
                                                    o.status === 'DELIVERED' ? 'badge-success' : 
                                                    o.status === 'CANCELLED' ? 'badge-danger' : 
                                                    o.status === 'DISPATCHED' ? 'badge-secondary' : 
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
                                                    <span style={{ color: 'var(--text-muted)', fontSize: '0.75rem' }}>N/A (OTC)</span>
                                                )}
                                            </td>
                                            <td>
                                                <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}>
                                                    {o.status === 'PLACED' && (
                                                        <button 
                                                            className="btn btn-sm btn-primary"
                                                            onClick={() => handleOrderStatus(o.order_id, 'PACK')}
                                                            disabled={['PENDING', 'REJECTED'].includes(o.prescription_status)}
                                                            title={
                                                                o.prescription_status === 'PENDING'
                                                                    ? 'Blocked: Waiting for Doctor Approval'
                                                                    : o.prescription_status === 'REJECTED'
                                                                        ? 'Blocked: Prescription was rejected by Doctor'
                                                                        : 'Pack this order'
                                                            }
                                                        >
                                                            Pack Order
                                                        </button>
                                                    )}
                                                    {o.status === 'PACKED' && (
                                                        <button 
                                                            className="btn btn-sm btn-success"
                                                            onClick={() => handleOrderStatus(o.order_id, 'DISPATCH')}
                                                            title="Dispatch order & assign to delivery fleet"
                                                        >
                                                            Dispatch &rarr;
                                                        </button>
                                                    )}
                                                    {['PLACED', 'PACKED'].includes(o.status) && (
                                                        <button 
                                                            className="btn btn-sm btn-danger"
                                                            onClick={() => handleOrderStatus(o.order_id, 'CANCEL')}
                                                            title="Cancel order and release reserved stock"
                                                        >
                                                            Cancel
                                                        </button>
                                                    )}
                                                    {['DISPATCHED', 'OUT_FOR_DELIVERY', 'DELIVERED'].includes(o.status) && (
                                                        <span style={{ fontSize: '0.75rem', color: '#16a34a', fontWeight: 600 }}>
                                                            Dispatched & Handed Over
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

            {/* TAB 3: Stock Audit Ledger */}
            {subTab === 'ledger' && (
                <div>
                    <h2 style={{ fontSize: '1.15rem', fontWeight: 700, marginBottom: '1rem' }}>
                        Append-Only Stock Ledger (Audit Trail)
                    </h2>
                    <div className="table-container">
                        <table>
                            <thead>
                                <tr>
                                    <th>Ledger ID</th>
                                    <th>Timestamp</th>
                                    <th>Medicine Name</th>
                                    <th>Batch No</th>
                                    <th>Transaction Type</th>
                                    <th>Stock Change</th>
                                    <th>Balance After</th>
                                    <th>Notes / Initiator</th>
                                </tr>
                            </thead>
                            <tbody>
                                {ledger.map(entry => (
                                    <tr key={entry.ledger_id}>
                                        <td>#{entry.ledger_id}</td>
                                        <td>{new Date(entry.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</td>
                                        <td><strong>{entry.medicine_name}</strong></td>
                                        <td><span className="badge badge-primary">{entry.batch_no}</span></td>
                                        <td>
                                            <span className={`badge ${
                                                entry.txn_type === 'RECEIVE' ? 'badge-success' : 
                                                entry.txn_type === 'RESERVE' ? 'badge-warning' : 
                                                entry.txn_type === 'DISPENSE' ? 'badge-secondary' : 'badge-primary'
                                            }`}>
                                                {entry.txn_type}
                                            </span>
                                        </td>
                                        <td style={{ fontWeight: 800, color: entry.qty_change > 0 ? '#16a34a' : '#dc2626' }}>
                                            {entry.qty_change > 0 ? `+${entry.qty_change}` : entry.qty_change}
                                        </td>
                                        <td><strong>{entry.qty_after}</strong></td>
                                        <td style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{entry.notes}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {/* Modal: Add New Medicine (POST /api/medicines) */}
            {showAddMedModal && (
                <div className="modal-overlay" onClick={() => setShowAddMedModal(false)}>
                    <div className="modal-content" onClick={e => e.stopPropagation()} style={{ maxWidth: 500 }}>
                        <h2 style={{ fontSize: '1.25rem', fontWeight: 800, marginBottom: '1rem' }}>
                            Add New Medicine (Master Catalogue)
                        </h2>
                        <form onSubmit={handleCreateMedicine} style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                            <div>
                                <label style={{ fontSize: '0.8rem', fontWeight: 600 }}>Medicine Brand Name *</label>
                                <input 
                                    className="input" 
                                    required 
                                    placeholder="e.g. Paracetamol 650mg (Dolo)" 
                                    value={medForm.name} 
                                    onChange={e => setMedForm({ ...medForm, name: e.target.value })} 
                                />
                            </div>
                            <div>
                                <label style={{ fontSize: '0.8rem', fontWeight: 600 }}>Generic Name</label>
                                <input 
                                    className="input" 
                                    placeholder="e.g. Paracetamol" 
                                    value={medForm.generic_name} 
                                    onChange={e => setMedForm({ ...medForm, generic_name: e.target.value })} 
                                />
                            </div>
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem' }}>
                                <div>
                                    <label style={{ fontSize: '0.8rem', fontWeight: 600 }}>Category</label>
                                    <input 
                                        className="input" 
                                        placeholder="e.g. Antibiotics, Analgesics" 
                                        value={medForm.category} 
                                        onChange={e => setMedForm({ ...medForm, category: e.target.value })} 
                                    />
                                </div>
                                <div>
                                    <label style={{ fontSize: '0.8rem', fontWeight: 600 }}>Unit Price (₹) *</label>
                                    <input 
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
                                <label style={{ fontSize: '0.8rem', fontWeight: 600 }}>Reorder Alert Threshold (Units)</label>
                                <input 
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
                                <label htmlFor="rxCheck" style={{ fontSize: '0.85rem', cursor: 'pointer' }}>
                                    Requires Doctor Prescription Verification (Schedule H)
                                </label>
                            </div>
                            <div>
                                <label style={{ fontSize: '0.8rem', fontWeight: 600 }}>Clinical Description / Indications</label>
                                <textarea 
                                    className="input" 
                                    rows="2" 
                                    placeholder="Indications, administration notes..." 
                                    value={medForm.description} 
                                    onChange={e => setMedForm({ ...medForm, description: e.target.value })} 
                                />
                            </div>
                            <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.5rem' }}>
                                <button type="submit" className="btn btn-primary" style={{ flex: 1 }}>Save Medicine</button>
                                <button type="button" className="btn btn-outline" onClick={() => setShowAddMedModal(false)}>Cancel</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Modal: Add New Batch (POST /api/inventory/batches) */}
            {showAddBatchModal && selectedMedForBatch && (
                <div className="modal-overlay" onClick={() => setShowAddBatchModal(false)}>
                    <div className="modal-content" onClick={e => e.stopPropagation()} style={{ maxWidth: 450 }}>
                        <h2 style={{ fontSize: '1.2rem', fontWeight: 800, marginBottom: '0.5rem' }}>
                            Add New Batch: {selectedMedForBatch.name}
                        </h2>
                        <form onSubmit={handleCreateBatch} style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                            <div>
                                <label style={{ fontSize: '0.8rem', fontWeight: 600 }}>Batch Number *</label>
                                <input 
                                    className="input" 
                                    required 
                                    value={batchForm.batchNo} 
                                    onChange={e => setBatchForm({ ...batchForm, batchNo: e.target.value })} 
                                    placeholder="e.g. BATCH-2027-X1" 
                                />
                            </div>
                            <div>
                                <label style={{ fontSize: '0.8rem', fontWeight: 600 }}>Expiry Date *</label>
                                <input 
                                    className="input" 
                                    type="date" 
                                    required 
                                    value={batchForm.expiryDate} 
                                    onChange={e => setBatchForm({ ...batchForm, expiryDate: e.target.value })} 
                                />
                            </div>
                            <div>
                                <label style={{ fontSize: '0.8rem', fontWeight: 600 }}>Intake Quantity (Units) *</label>
                                <input 
                                    className="input" 
                                    type="number" 
                                    min="1" 
                                    required 
                                    value={batchForm.quantity} 
                                    onChange={e => setBatchForm({ ...batchForm, quantity: e.target.value })} 
                                />
                            </div>
                            <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.5rem' }}>
                                <button type="submit" className="btn btn-primary" style={{ flex: 1 }}>Create Batch & Log</button>
                                <button type="button" className="btn btn-outline" onClick={() => setShowAddBatchModal(false)}>Cancel</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Modal: Restock Existing Batch (PUT /api/inventory/batches/:id) */}
            {showRestockModal && selectedBatchForRestock && (
                <div className="modal-overlay" onClick={() => setShowRestockModal(false)}>
                    <div className="modal-content" onClick={e => e.stopPropagation()} style={{ maxWidth: 400 }}>
                        <h2 style={{ fontSize: '1.2rem', fontWeight: 800, marginBottom: '0.5rem' }}>
                            Restock Batch: {selectedBatchForRestock.batch_no}
                        </h2>
                        <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', margin: '0 0 1rem' }}>
                            Current On-Hand: <strong>{selectedBatchForRestock.qty_on_hand}</strong> | Reserved: <strong>{selectedBatchForRestock.qty_reserved}</strong>
                        </p>
                        <form onSubmit={handleRestockBatch} style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                            <div>
                                <label style={{ fontSize: '0.8rem', fontWeight: 600 }}>Quantity to Add *</label>
                                <input 
                                    className="input" 
                                    type="number" 
                                    min="1" 
                                    required 
                                    value={restockQty} 
                                    onChange={e => setRestockQty(e.target.value)} 
                                />
                            </div>
                            <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.5rem' }}>
                                <button type="submit" className="btn btn-primary" style={{ flex: 1 }}>Restock Stock</button>
                                <button type="button" className="btn btn-outline" onClick={() => setShowRestockModal(false)}>Cancel</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
