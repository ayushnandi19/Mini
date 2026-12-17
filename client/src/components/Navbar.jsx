import React from 'react';
import { Pill, ShoppingCart, LogOut, Package, Truck, Stethoscope, Layers, BarChart3, Home } from 'lucide-react';

export default function Navbar({ user, onLogout, activeTab, setActiveTab, cartCount, openCart }) {
    if (!user) return null;

    const roleMeta = {
        SHOP_OWNER: { label: 'Shop Owner', badgeClass: 'badge-primary' },
        DISTRIBUTOR: { label: 'Distributor', badgeClass: 'badge-warning' },
        DOCTOR: { label: 'Physician', badgeClass: 'badge-success' },
        DELIVERY_AGENT: { label: 'Fleet Agent', badgeClass: 'badge-info' }
    };

    const currentRole = roleMeta[user.role] || { label: user.role, badgeClass: 'badge-secondary' };
    const cleanWords = (user.name || 'User')
        .replace(/^(M\/S|Dr\.?)\s+/i, '')
        .replace(/[^a-zA-Z\s]/g, ' ')
        .trim()
        .split(/\s+/)
        .filter(Boolean);
    const initials = (cleanWords.length >= 2
        ? cleanWords[0][0] + cleanWords[1][0]
        : (cleanWords[0] || 'U').slice(0, 2)
    ).toUpperCase();
    const displayName = user.name?.startsWith('M/S')
        ? 'Shivasagar'
        : (user.name || 'User').split('(')[0].trim().split(/\s+/)[0];

    const goHome = () => {
        if (user.role === 'DISTRIBUTOR') setActiveTab('distributor-inventory');
        else if (user.role === 'DOCTOR') setActiveTab('doctor');
        else if (user.role === 'DELIVERY_AGENT') setActiveTab('delivery');
        else setActiveTab('home');
    };

    return (
        <header className="navbar">
            <div className="nav-container">
                <button type="button" className="brand" onClick={goHome}>
                    <div className="brand-mark">
                        <Pill size={19} />
                    </div>
                    <div>
                        <div className="brand-title">PharmaFlow</div>
                        <div className="brand-sub">Shivasagar ERP • Team 16</div>
                    </div>
                </button>

                <nav className="nav-center" aria-label="Workspace navigation">
                    {user.role === 'SHOP_OWNER' && (
                        <>
                            <button
                                type="button"
                                className={`nav-tab ${activeTab === 'home' ? 'active' : ''}`}
                                aria-current={activeTab === 'home' ? 'page' : undefined}
                                onClick={() => setActiveTab('home')}
                            >
                                <Home size={15} /> Home
                            </button>
                            <button
                                type="button"
                                className={`nav-tab ${activeTab === 'catalog' ? 'active' : ''}`}
                                aria-current={activeTab === 'catalog' ? 'page' : undefined}
                                onClick={() => setActiveTab('catalog')}
                            >
                                <Pill size={15} /> Catalog
                            </button>
                            <button
                                type="button"
                                className={`nav-tab ${activeTab === 'orders' ? 'active' : ''}`}
                                aria-current={activeTab === 'orders' ? 'page' : undefined}
                                onClick={() => setActiveTab('orders')}
                            >
                                <Package size={15} /> Orders
                            </button>
                        </>
                    )}

                    {user.role === 'DISTRIBUTOR' && (
                        <>
                            <button
                                type="button"
                                className={`nav-tab ${activeTab === 'distributor-inventory' || activeTab === 'distributor' ? 'active' : ''}`}
                                aria-current={activeTab === 'distributor-inventory' || activeTab === 'distributor' ? 'page' : undefined}
                                onClick={() => setActiveTab('distributor-inventory')}
                            >
                                <Layers size={15} /> Inventory & Lots
                            </button>
                            <button
                                type="button"
                                className={`nav-tab ${activeTab === 'distributor-orders' ? 'active' : ''}`}
                                aria-current={activeTab === 'distributor-orders' ? 'page' : undefined}
                                onClick={() => setActiveTab('distributor-orders')}
                            >
                                <Package size={15} /> Dispatch Queue
                            </button>
                            <button
                                type="button"
                                className={`nav-tab ${activeTab === 'distributor-ledger' ? 'active' : ''}`}
                                aria-current={activeTab === 'distributor-ledger' ? 'page' : undefined}
                                onClick={() => setActiveTab('distributor-ledger')}
                            >
                                <BarChart3 size={15} /> Audit Ledger
                            </button>
                        </>
                    )}

                    {user.role === 'DOCTOR' && (
                        <button
                            type="button"
                            className={`nav-tab ${activeTab === 'doctor' ? 'active' : ''}`}
                            aria-current={activeTab === 'doctor' ? 'page' : undefined}
                            onClick={() => setActiveTab('doctor')}
                        >
                            <Stethoscope size={15} /> Rx Clearance Desk
                        </button>
                    )}

                    {user.role === 'DELIVERY_AGENT' && (
                        <button
                            type="button"
                            className={`nav-tab ${activeTab === 'delivery' ? 'active' : ''}`}
                            aria-current={activeTab === 'delivery' ? 'page' : undefined}
                            onClick={() => setActiveTab('delivery')}
                        >
                            <Truck size={15} /> Deliveries & OTP Proof
                        </button>
                    )}
                </nav>

                <div className="nav-actions">
                    {user.role === 'SHOP_OWNER' && (
                        <button type="button" className="btn btn-primary btn-sm" onClick={openCart}>
                            <ShoppingCart size={15} />
                            <span>Cart</span>
                            {cartCount > 0 && (
                                <span
                                    className="mono"
                                    style={{
                                        background: 'rgba(255,255,255,0.22)',
                                        padding: '0.05rem 0.42rem',
                                        borderRadius: '9999px',
                                        fontSize: '0.72rem',
                                        fontWeight: 700
                                    }}
                                >
                                    {cartCount}
                                </span>
                            )}
                        </button>
                    )}

                    <div className="user-pill">
                        <div className="user-avatar" aria-hidden="true">{initials}</div>
                        <span style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--ink-primary)' }}>
                            {displayName}
                        </span>
                        <span className={`badge ${currentRole.badgeClass}`}>{currentRole.label}</span>
                    </div>

                    <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        onClick={onLogout}
                        title="Sign out"
                        aria-label="Sign out"
                    >
                        <LogOut size={15} />
                    </button>
                </div>
            </div>
        </header>
    );
}
