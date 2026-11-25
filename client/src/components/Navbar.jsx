import React from 'react';
import { Pill, ShoppingCart, User, LogOut, Package, Truck, Stethoscope, Layers, ClipboardList } from 'lucide-react';

export default function Navbar({ user, onLogout, activeTab, setActiveTab, cartCount, openCart }) {
    if (!user) return null;

    const roleBadges = {
        SHOP_OWNER: { label: 'Shop Owner (Retailer)', color: 'badge-primary' },
        DISTRIBUTOR: { label: 'Distributor (Warehouse Admin)', color: 'badge-warning' },
        DOCTOR: { label: 'Registered Doctor', color: 'badge-success' },
        DELIVERY_AGENT: { label: 'Delivery Executive', color: 'badge-secondary' }
    };

    const currentBadge = roleBadges[user.role] || { label: user.role, color: 'badge-secondary' };

    return (
        <header className="navbar">
            <div className="nav-container">
                <div className="brand" onClick={() => setActiveTab(user.role === 'DISTRIBUTOR' ? 'distributor-inventory' : user.role === 'DOCTOR' ? 'doctor' : 'catalog')} style={{ cursor: 'pointer' }}>
                    <Pill size={26} />
                    <span>PharmaOrder <span style={{ fontSize: '0.8rem', fontWeight: 500, color: '#64748b' }}>Team 16</span></span>
                </div>

                <div className="nav-links">
                    {/* Navigation items based on role */}
                    {user.role === 'SHOP_OWNER' && (
                        <>
                            <button 
                                className={`btn ${activeTab === 'catalog' ? 'btn-primary' : 'btn-outline'} btn-sm`}
                                onClick={() => setActiveTab('catalog')}
                            >
                                <Pill size={16} /> Catalog
                            </button>
                            <button 
                                className={`btn ${activeTab === 'orders' ? 'btn-primary' : 'btn-outline'} btn-sm`}
                                onClick={() => setActiveTab('orders')}
                            >
                                <Package size={16} /> My Orders
                            </button>
                            <button className="btn btn-outline btn-sm" onClick={openCart} style={{ position: 'relative' }}>
                                <ShoppingCart size={16} /> Cart
                                {cartCount > 0 && (
                                    <span style={{
                                        position: 'absolute',
                                        top: -6,
                                        right: -6,
                                        background: '#dc2626',
                                        color: 'white',
                                        borderRadius: '9999px',
                                        padding: '0.1rem 0.45rem',
                                        fontSize: '0.7rem',
                                        fontWeight: 700
                                    }}>
                                        {cartCount}
                                    </span>
                                )}
                            </button>
                        </>
                    )}

                    {user.role === 'DISTRIBUTOR' && (
                        <>
                            <button 
                                className={`btn ${activeTab === 'distributor-inventory' || activeTab === 'distributor' ? 'btn-primary' : 'btn-outline'} btn-sm`}
                                onClick={() => setActiveTab('distributor-inventory')}
                            >
                                <Layers size={16} /> Inventory (/distributor/inventory)
                            </button>
                            <button 
                                className={`btn ${activeTab === 'distributor-orders' ? 'btn-primary' : 'btn-outline'} btn-sm`}
                                onClick={() => setActiveTab('distributor-orders')}
                            >
                                <Package size={16} /> Orders Queue (/distributor/orders)
                            </button>
                        </>
                    )}

                    {user.role === 'DOCTOR' && (
                        <>
                            <button 
                                className={`btn ${activeTab === 'doctor' ? 'btn-primary' : 'btn-outline'} btn-sm`}
                                onClick={() => setActiveTab('doctor')}
                            >
                                <Stethoscope size={16} /> Prescriptions (/doctor/prescriptions)
                            </button>
                        </>
                    )}

                    {user.role === 'DELIVERY_AGENT' && (
                        <>
                            <button 
                                className={`btn ${activeTab === 'delivery' ? 'btn-primary' : 'btn-outline'} btn-sm`}
                                onClick={() => setActiveTab('delivery')}
                            >
                                <Truck size={16} /> Deliveries & OTP
                            </button>
                        </>
                    )}

                    {/* Role & Profile Info */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginLeft: '0.5rem' }}>
                        <span className={`badge ${currentBadge.color}`}>{currentBadge.label}</span>
                        <span style={{ fontSize: '0.85rem', fontWeight: 600 }}>{user.name.split(' ')[0]}</span>
                        <button className="btn btn-outline btn-sm" onClick={onLogout} title="Log Out">
                            <LogOut size={16} />
                        </button>
                    </div>
                </div>
            </div>
        </header>
    );
}
