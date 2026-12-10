import React, { useState, useEffect } from 'react';
import Navbar from './components/Navbar';
import Login from './pages/auth/Login';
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
        if (path.includes('/distributor')) return 'distributor-inventory';
        if (path.includes('/doctor')) return 'doctor';
        if (path.includes('/delivery')) return 'delivery';
        if (path.includes('/orders')) return 'orders';
        return 'catalog';
    });

    const [cart, setCart] = useState([]);
    const [isCartOpen, setIsCartOpen] = useState(false);
    const [creditInfo, setCreditInfo] = useState(null);

    const handleLogout = (reason = '') => {
        clearStoredSession();
        setUser(null);
        setCart([]);
        setIsCartOpen(false);
        setCreditInfo(null);
        setSessionMessage(typeof reason === 'string' ? reason : '');
        window.history.pushState(null, '', '/');
    };

    const loadSessionAndCredit = async () => {
        if (!user) return;
        try {
            const res = await api.getMe();
            if (user.role === 'SHOP_OWNER') {
                setCreditInfo(res.credit);
            }
        } catch (e) {
            console.error(e);
        }
    };

    useEffect(() => {
        const onAuthExpired = (e) => {
            handleLogout(e.detail || 'Session expired. Please log in again.');
        };
        window.addEventListener('pharma:auth-expired', onAuthExpired);
        return () => window.removeEventListener('pharma:auth-expired', onAuthExpired);
    }, []);

    useEffect(() => {
        if (user) {
            const path = window.location.pathname;
            if (user.role === 'SHOP_OWNER') {
                if (!['catalog', 'orders'].includes(activeTab)) setActiveTab('catalog');
            } else if (user.role === 'DISTRIBUTOR') {
                if (path.includes('/distributor/orders')) setActiveTab('distributor-orders');
                else setActiveTab('distributor-inventory');
            } else if (user.role === 'DOCTOR') {
                setActiveTab('doctor');
            } else if (user.role === 'DELIVERY_AGENT') {
                setActiveTab('delivery');
            }

            loadSessionAndCredit();
        }
    }, [user]);

    // Handle browser back/forward buttons
    useEffect(() => {
        const handlePopState = () => {
            const path = window.location.pathname;
            if (path.includes('/distributor/orders')) setActiveTab('distributor-orders');
            else if (path.includes('/distributor')) setActiveTab('distributor-inventory');
            else if (path.includes('/doctor')) setActiveTab('doctor');
            else if (path.includes('/delivery')) setActiveTab('delivery');
            else if (path.includes('/orders')) setActiveTab('orders');
            else setActiveTab('catalog');
        };

        window.addEventListener('popstate', handlePopState);
        return () => window.removeEventListener('popstate', handlePopState);
    }, []);

    const handleTabChange = (newTab) => {
        setActiveTab(newTab);
        let path = '/';
        if (newTab === 'distributor-inventory') path = '/distributor/inventory';
        else if (newTab === 'distributor-orders') path = '/distributor/orders';
        else if (newTab === 'doctor') path = '/doctor/prescriptions';
        else if (newTab === 'orders') path = '/orders';
        else if (newTab === 'delivery') path = '/delivery';
        else path = '/';

        window.history.pushState(null, '', path);
    };

    const handleLoginSuccess = (loggedInUser) => {
        setSessionMessage('');
        setUser(loggedInUser);
    };

    const handleOrderPlaced = (order) => {
        loadSessionAndCredit();
        handleTabChange('orders');
        alert(`🎉 Order #${order.orderId} placed successfully with FEFO batch allocation!`);
    };

    const handleReorderLoaded = (items) => {
        setCart(items.map(it => ({
            medicine_id: it.medicineId,
            name: it.name,
            unit_price: it.unitPrice,
            quantity: it.quantity,
            available_stock: it.availableStock ?? it.quantity,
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
                onLogout={() => handleLogout('')}
                activeTab={activeTab}
                setActiveTab={handleTabChange}
                cartCount={cartCount}
                openCart={() => setIsCartOpen(true)}
            />

            <main>
                {activeTab === 'catalog' && (
                    <ShopCatalog 
                        cart={cart}
                        setCart={setCart}
                        openCart={() => setIsCartOpen(true)}
                        creditInfo={creditInfo}
                        refreshCredit={loadSessionAndCredit}
                    />
                )}

                {activeTab === 'orders' && (
                    <OrderHistory onReorderLoaded={handleReorderLoaded} />
                )}

                {(activeTab === 'distributor-inventory' || activeTab === 'distributor') && (
                    <DistributorDashboard key="dist-inv" initialSubTab="inventory" />
                )}

                {activeTab === 'distributor-orders' && (
                    <DistributorDashboard key="dist-ord" initialSubTab="orders" />
                )}

                {activeTab === 'doctor' && (
                    <DoctorPortal />
                )}

                {activeTab === 'delivery' && (
                    <DeliveryDashboard />
                )}
            </main>

            <CartModal 
                isOpen={isCartOpen}
                onClose={() => setIsCartOpen(false)}
                cart={cart}
                setCart={setCart}
                onOrderPlaced={handleOrderPlaced}
                creditInfo={creditInfo}
            />
        </div>
    );
}
