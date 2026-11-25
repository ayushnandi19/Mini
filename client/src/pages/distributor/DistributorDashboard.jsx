import React, { useState, useEffect } from 'react';
import { Layers, Package, AlertTriangle, ShieldCheck, Clock, Plus, BarChart3, ArrowRight } from 'lucide-react';
import { api } from '../../services/api';

export default function DistributorDashboard() {
    const [subTab, setSubTab] = useState('orders'); // 'orders', 'inventory', 'ledger'
    const [stats, setStats] = useState(null);
    const [orders, setOrders] = useState([]);
    const [inventory, setInventory] = useState([]);
    const [ledger, setLedger] = useState([]);
    const [loading, setLoading] = useState(true);
    const [showAddBatchModal, setShowAddBatchModal] = useState(false);
    const [selectedMedForBatch, setSelectedMedForBatch] = useState(null);
    const [batchForm, setBatchForm] = useState({ batchNo: '', expiryDate: '', quantity: 100 });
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

    const handleOrderStatus = async (orderId, action) => {
        setActionMsg('');
        try {
            const res = await api.updateOrderStatus(orderId, action);
            setActionMsg(`✅ Order #${orderId} successfully updated: ${action}`);
            loadAllData();
        } catch (err) {
            alert(err.message);
        }
    };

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
            alert('Batch successfully added and logged in audit ledger!');
        } catch (err) {
            alert(err.message);
        }
    };

    return (
        <div className="container">
            {/* KPI Summary Cards */}
            {stats && (
                <div className="grid-4" style={{ marginBottom: '1.5rem' }}>
                    <div className="card" style={{ borderLeft: '4px solid #0284c7' }}>
                        <div style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>Active Medicines</div>
                        <div style={{ fontSize: '1.5rem', fontWeight: 800 }}>{stats.totalMedicines}</div>
                    </div>
                    <div className="card" style={{ borderLeft: '4px solid #16a34a' }}>
                        <div style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>Tracked Batches (FEFO)</div>
                        <div style={{ fontSize: '1.5rem', fontWeight: 800 }}>{stats.totalBatches}</div>
                    </div>
                    <div className="card" style={{ borderLeft: '4px solid #d97706' }}>
                        <div style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>Pending Orders (FIFO)</div>
                        <div style={{ fontSize: '1.5rem', fontWeight: 800 }}>{stats.pendingOrders}</div>
                    </div>
                    <div className="card" style={{ borderLeft: '4px solid #9333ea' }}>
                        <div style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>Total Revenue</div>
                        <div style={{ fontSize: '1.5rem', fontWeight: 800 }}>₹{stats.totalRevenue.toFixed(2)}</div>
                    </div>
                </div>
            )}

            {/* Sub-navigation tabs */}
            <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1.25rem', borderBottom: '1px solid var(--border)', paddingBottom: '0.75rem' }}>
                <button className={`btn btn-sm ${subTab === 'orders' ? 'btn-primary' : 'btn-outline'}`} onClick={() => setSubTab('orders')}>
                    <Package size={14} /> Incoming Orders Queue (FIFO)
                </button>
                <button className={`btn btn-sm ${subTab === 'inventory' ? 'btn-primary' : 'btn-outline'}`} onClick={() => setSubTab('inventory')}>
                    <Layers size={14} /> Inventory & Batches (FEFO)
                </button>
                <button className={`btn btn-sm ${subTab === 'ledger' ? 'btn-primary' : 'btn-outline'}`} onClick={() => setSubTab('ledger')}>
                    <BarChart3 size={14} /> Stock Audit Ledger
                </button>
            </div>

            {actionMsg && (
                <div className="alert alert-success" style={{ marginBottom: '1rem', padding: '0.5rem 0.75rem' }}>
                    {actionMsg}
                </div>
            )}

            {/* SubTab 1: Incoming Orders Queue (FIFO) */}
            {subTab === 'orders' && (
                <div className="table-container">
                    <table>
                        <thead>
                            <tr>
                                <th>Order ID</th>
                                <th>Shop Name & Contact</th>
                                <th>Order Date</th>
                                <th>Amount</th>
                                <th>Status</th>
                                <th>Rx Status</th>
                                <th>Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {orders.map(o => (
                                <tr key={o.order_id}>
                                    <td><strong>#{o.order_id}</strong></td>
                                    <td>
                                        <div><strong>{o.shop_name || o.customer_name}</strong></div>
                                        <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{o.phone}</div>
                                    </td>
                                    <td>{new Date(o.order_date).toLocaleString()}</td>
                                    <td><strong>₹{o.total_amount.toFixed(2)}</strong> ({o.payment_mode})</td>
                                    <td>
                                        <span className={`badge ${o.status === 'DELIVERED' ? 'badge-success' : o.status === 'CANCELLED' ? 'badge-danger' : 'badge-primary'}`}>
                                            {o.status}
                                        </span>
                                    </td>
                                    <td>
                                        {o.prescription_status !== 'NONE' ? (
                                            <span className={`badge ${o.prescription_status === 'VERIFIED' ? 'badge-success' : 'badge-warning'}`}>
                                                {o.prescription_status}
                                            </span>
                                        ) : (
                                            <span style={{ color: 'var(--text-muted)', fontSize: '0.75rem' }}>N/A</span>
                                        )}
                                    </td>
                                    <td>
                                        <div style={{ display: 'flex', gap: '0.35rem' }}>
                                            {o.status === 'PLACED' && (
                                                <button 
                                                    className="btn btn-sm btn-primary"
                                                    onClick={() => handleOrderStatus(o.order_id, 'PACK')}
                                                    disabled={o.prescription_status === 'PENDING'}
                                                    title={o.prescription_status === 'PENDING' ? 'Waiting for doctor approval' : ''}
                                                >
                                                    Pack
                                                </button>
                                            )}
                                            {o.status === 'PACKED' && (
                                                <button 
                                                    className="btn btn-sm btn-success"
                                                    onClick={() => handleOrderStatus(o.order_id, 'DISPATCH')}
                                                >
                                                    Dispatch
                                                </button>
                                            )}
                                            {['PLACED', 'PACKED'].includes(o.status) && (
                                                <button 
                                                    className="btn btn-sm btn-danger"
                                                    onClick={() => handleOrderStatus(o.order_id, 'CANCEL')}
                                                >
                                                    Cancel
                                                </button>
                                            )}
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}

            {/* SubTab 2: Inventory & Batches */}
            {subTab === 'inventory' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                    {inventory.map(med => (
                        <div key={med.medicine_id} className="card">
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                                <div>
                                    <h3 style={{ fontSize: '1.1rem', fontWeight: 700 }}>
                                        {med.name}
                                        {med.is_low_stock && (
                                            <span className="badge badge-danger" style={{ marginLeft: 8 }}>
                                                ⚠️ Low Stock (&lt; {med.reorder_level})
                                            </span>
                                        )}
                                    </h3>
                                    <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                                        {med.generic_name} • Unit Price: ₹{med.unit_price} • Total Available: <strong>{med.available_stock} units</strong>
                                    </div>
                                </div>

                                <button 
                                    className="btn btn-outline btn-sm"
                                    onClick={() => { setSelectedMedForBatch(med); setShowAddBatchModal(true); }}
                                >
                                    <Plus size={14} /> Add New Batch
                                </button>
                            </div>

                            <div className="table-container">
                                <table>
                                    <thead>
                                        <tr>
                                            <th>Batch No</th>
                                            <th>Expiry Date</th>
                                            <th>Total Stock</th>
                                            <th>Reserved</th>
                                            <th>Available</th>
                                            <th>Status</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {med.batches.map(b => (
                                            <tr key={b.batch_id}>
                                                <td><strong>{b.batch_no}</strong></td>
                                                <td>{b.expiry_date}</td>
                                                <td>{b.qty_on_hand}</td>
                                                <td>{b.qty_reserved}</td>
                                                <td><strong>{b.available_qty}</strong></td>
                                                <td>
                                                    <span className={`badge ${b.expiry_status === 'HEALTHY' ? 'badge-success' : b.expiry_status === 'EXPIRING_SOON' ? 'badge-warning' : 'badge-danger'}`}>
                                                        {b.expiry_status}
                                                    </span>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {/* SubTab 3: Stock Audit Ledger */}
            {subTab === 'ledger' && (
                <div className="table-container">
                    <table>
                        <thead>
                            <tr>
                                <th>Ledger ID</th>
                                <th>Timestamp</th>
                                <th>Medicine</th>
                                <th>Batch No</th>
                                <th>Transaction Type</th>
                                <th>Change</th>
                                <th>Balance After</th>
                                <th>Notes / Actor</th>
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
                                        <span className={`badge ${entry.txn_type === 'RECEIVE' ? 'badge-success' : entry.txn_type === 'RESERVE' ? 'badge-warning' : 'badge-primary'}`}>
                                            {entry.txn_type}
                                        </span>
                                    </td>
                                    <td style={{ fontWeight: 800, color: entry.qty_change > 0 ? '#16a34a' : '#dc2626' }}>
                                        {entry.qty_change > 0 ? `+${entry.qty_change}` : entry.qty_change}
                                    </td>
                                    <td>{entry.qty_after}</td>
                                    <td style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{entry.notes}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}

            {/* Add Batch Modal */}
            {showAddBatchModal && selectedMedForBatch && (
                <div className="modal-overlay" onClick={() => setShowAddBatchModal(false)}>
                    <div className="modal-content" onClick={e => e.stopPropagation()}>
                        <h2 style={{ fontSize: '1.2rem', fontWeight: 800, marginBottom: '0.5rem' }}>
                            Restock: {selectedMedForBatch.name}
                        </h2>
                        <form onSubmit={handleCreateBatch} style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                            <div>
                                <label style={{ fontSize: '0.8rem', fontWeight: 600 }}>Batch Number</label>
                                <input className="input" required value={batchForm.batchNo} onChange={e => setBatchForm({ ...batchForm, batchNo: e.target.value })} placeholder="e.g. BATCH-2027-X9" />
                            </div>
                            <div>
                                <label style={{ fontSize: '0.8rem', fontWeight: 600 }}>Expiry Date</label>
                                <input className="input" type="date" required value={batchForm.expiryDate} onChange={e => setBatchForm({ ...batchForm, expiryDate: e.target.value })} />
                            </div>
                            <div>
                                <label style={{ fontSize: '0.8rem', fontWeight: 600 }}>Quantity to Add</label>
                                <input className="input" type="number" min="1" required value={batchForm.quantity} onChange={e => setBatchForm({ ...batchForm, quantity: e.target.value })} />
                            </div>
                            <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.5rem' }}>
                                <button type="submit" className="btn btn-primary" style={{ flex: 1 }}>Save Batch & Update Ledger</button>
                                <button type="button" className="btn btn-outline" onClick={() => setShowAddBatchModal(false)}>Cancel</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
