import React, { useState, useEffect, useCallback } from 'react';
import { CheckCircle2, AlertCircle, X } from 'lucide-react';
import Navbar from './components/Navbar';
import Login from './pages/auth/Login';
import ShopHome from './pages/shop/ShopHome';
import ShopCatalog from './pages/shop/ShopCatalog';
import OrderHistory from './pages/shop/OrderHistory';
import CartModal from './pages/shop/CartModal';
import DistributorDashboard from './pages/distributor/DistributorDashboard';
import DoctorPortal from './pages/doctor/DoctorPortal';
import DeliveryDashboard from './pages/delivery/DeliveryDashboard';
import { getStoredUser, clearStoredSession, api } from './services/api';

export default function App() {
    const [user, setUser] = useState(getStoredUser());
    const [sessionMessage, setSessionMessage] = useState('');
    const [activeTab, setActiveTab] = useState(() => {
        const path = window.location.pathname;
        if (path.includes('/distributor/orders')) return 'distributor-orders';
        if (path.includes('/distributor/ledger')) return 'distributor-ledger';
        if (path.includes('/distributor')) return 'distributor-inventory';
        if (path.includes('/doctor')) return 'doctor';
        if (path.includes('/delivery')) return 'delivery';
        if (path.includes('/orders')) return 'orders';
        if (path.includes('/catalog')) return 'catalog';
        return 'home';
    });

    const [cart, setCart] = useState([]);
    const [isCartOpen, setIsCartOpen] = useState(false);
    const [creditInfo, setCreditInfo] = useState(null);
    const [toast, setToast] = useState(null);
    const [catalogFilter, setCatalogFilter] = useState({ search: '', category: '', nonce: 0 });

    const notify = useCallback((message, type = 'success') => {
        setToast({ message, type });
    }, []);

    useEffect(() => {
        if (!toast) return;
        const t = setTimeout(() => setToast(null), 4200);
        return () => clearTimeout(t);
    }, [toast]);

    const loadCredit = useCallback(async () => {
        if (user && user.role === 'SHOP_OWNER') {
            try {
                const res = await api.getMe();
                setCreditInfo(res.credit);
            } catch (e) {
                const msg = e?.message || '';
                if (msg.includes('token') || msg.includes('401') || msg.includes('403')) {
                    clearStoredSession();
                    setUser(null);
                    setCreditInfo(null);
                }
            }
        }
    }, [user]);

    useEffect(() => {
        const onAuthExpired = (e) => {
            clearStoredSession();
            setUser(null);
            setCart([]);
            setIsCartOpen(false);
            setCreditInfo(null);
            setSessionMessage(e.detail || 'Session expired. Please log in again.');
            window.history.pushState(null, '', '/');
        };
        window.addEventListener('pharma:auth-expired', onAuthExpired);
        return () => window.removeEventListener('pharma:auth-expired', onAuthExpired);
    }, []);

    useEffect(() => {
        if (user) {
            const path = window.location.pathname;
            if (user.role === 'SHOP_OWNER') {
                if (!['home', 'catalog', 'orders'].includes(activeTab)) setActiveTab('home');
            } else if (user.role === 'DISTRIBUTOR') {
                if (path.includes('/distributor/orders')) setActiveTab('distributor-orders');
                else if (path.includes('/distributor/ledger')) setActiveTab('distributor-ledger');
                else setActiveTab('distributor-inventory');
            } else if (user.role === 'DOCTOR') {
                setActiveTab('doctor');
            } else if (user.role === 'DELIVERY_AGENT') {
                setActiveTab('delivery');
            }

            loadCredit();
        }
    }, [user]);

    useEffect(() => {
        const onAuthExpired = (e) => {
            clearStoredSession();
            setUser(null);
            setCart([]);
            setIsCartOpen(false);
            setCreditInfo(null);
            setSessionMessage(e.detail || 'Session expired. Please log in again.');
            window.history.pushState(null, '', '/');
        };
        window.addEventListener('pharma:auth-expired', onAuthExpired);
        return () => window.removeEventListener('pharma:auth-expired', onAuthExpired);
    }, []);

    useEffect(() => {
        const handlePopState = () => {
            const path = window.location.pathname;
            if (path.includes('/distributor/orders')) setActiveTab('distributor-orders');
            else if (path.includes('/distributor/ledger')) setActiveTab('distributor-ledger');
            else if (path.includes('/distributor')) setActiveTab('distributor-inventory');
            else if (path.includes('/doctor')) setActiveTab('doctor');
            else if (path.includes('/delivery')) setActiveTab('delivery');
            else if (path.includes('/orders')) setActiveTab('orders');
            else if (path.includes('/catalog')) setActiveTab('catalog');
            else setActiveTab('home');
        };

        window.addEventListener('popstate', handlePopState);
        return () => window.removeEventListener('popstate', handlePopState);
    }, []);

    const handleTabChange = (newTab) => {
        setActiveTab(newTab);
        let path = '/';
        if (newTab === 'distributor-inventory') path = '/distributor/inventory';
        else if (newTab === 'distributor-orders') path = '/distributor/orders';
        else if (newTab === 'distributor-ledger') path = '/distributor/ledger';
        else if (newTab === 'doctor') path = '/doctor/prescriptions';
        else if (newTab === 'orders') path = '/orders';
        else if (newTab === 'catalog') path = '/catalog';
        else if (newTab === 'delivery') path = '/delivery';

        window.history.pushState(null, '', path);
    };

    const handleOpenCatalogFromHome = ({ search = '', category = '' } = {}) => {
        setCatalogFilter({ search, category, nonce: Date.now() });
        handleTabChange('catalog');
    };

    const handleLoginSuccess = (loggedInUser) => {
        setSessionMessage('');
        setUser(loggedInUser);
        notify(`Signed in as ${loggedInUser.name}`, 'success');
    };

    const handleLogout = () => {
        clearStoredSession();
        setUser(null);
        setCart([]);
        setIsCartOpen(false);
        setCreditInfo(null);
        setSessionMessage('');
        window.history.pushState(null, '', '/');
    };

    const handleOrderPlaced = (order) => {
        loadCredit();
        handleTabChange('orders');
        notify(`Order #${order.orderId} placed with FEFO batch allocation.`, 'success');
    };

    const handleReorderLoaded = (items) => {
        setCart(items.map(it => ({
            medicine_id: it.medicineId,
            name: it.name,
            unit_price: it.unitPrice,
            quantity: it.quantity,
            available_stock: it.availableStock ?? 999,
            prescription_required: it.prescriptionRequired ?? 0
        })));
        setIsCartOpen(true);
    };

    if (!user) {
        return <Login onLoginSuccess={handleLoginSuccess} sessionMessage={sessionMessage} />;
    }

    const cartCount = cart.reduce((sum, it) => sum + it.quantity, 0);

    return (
        <div>
            <Navbar
                user={user}
                onLogout={handleLogout}
                activeTab={activeTab}
                setActiveTab={handleTabChange}
                cartCount={cartCount}
                openCart={() => setIsCartOpen(true)}
            />

            <main>
                {activeTab === 'home' && (
                    <ShopHome
                        user={user}
                        creditInfo={creditInfo}
                        cart={cart}
                        setCart={setCart}
                        onOpenCatalog={handleOpenCatalogFromHome}
                        onOpenOrders={() => handleTabChange('orders')}
                        onOpenCart={() => setIsCartOpen(true)}
                        notify={notify}
                    />
                )}

                {activeTab === 'catalog' && (
                    <ShopCatalog
                        cart={cart}
                        setCart={setCart}
                        openCart={() => setIsCartOpen(true)}
                        creditInfo={creditInfo}
                        initialFilter={catalogFilter}
                        notify={notify}
                    />
                )}

                {activeTab === 'orders' && (
                    <OrderHistory onReorderLoaded={handleReorderLoaded} notify={notify} />
                )}

                {(activeTab === 'distributor-inventory' || activeTab === 'distributor') && (
                    <DistributorDashboard key="dist-inv" initialSubTab="inventory" notify={notify} />
                )}

                {activeTab === 'distributor-orders' && (
                    <DistributorDashboard key="dist-ord" initialSubTab="orders" notify={notify} />
                )}

                {activeTab === 'distributor-ledger' && (
                    <DistributorDashboard key="dist-led" initialSubTab="ledger" notify={notify} />
                )}

                {activeTab === 'doctor' && (
                    <DoctorPortal notify={notify} />
                )}

                {activeTab === 'delivery' && (
                    <DeliveryDashboard notify={notify} />
                )}
            </main>

            <CartModal
                isOpen={isCartOpen}
                onClose={() => setIsCartOpen(false)}
                cart={cart}
                setCart={setCart}
                onOrderPlaced={handleOrderPlaced}
                creditInfo={creditInfo}
                notify={notify}
            />

            {toast && (
                <div className={`toast-banner ${toast.type === 'error' ? 'error' : ''}`} role="status" aria-live="polite">
                    {toast.type === 'error' ? <AlertCircle size={18} /> : <CheckCircle2 size={18} color="#34d399" />}
                    <span style={{ flex: 1 }}>{toast.message}</span>
                    <button
                        type="button"
                        onClick={() => setToast(null)}
                        aria-label="Dismiss notification"
                        style={{ background: 'none', border: 'none', color: 'inherit', cursor: 'pointer', opacity: 0.75, display: 'flex' }}
                    >
                        <X size={15} />
                    </button>
                </div>
            )}
        </div>
    );
}
