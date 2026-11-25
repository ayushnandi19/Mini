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
    const [activeTab, setActiveTab] = useState('catalog');
    const [cart, setCart] = useState([]);
    const [isCartOpen, setIsCartOpen] = useState(false);
    const [creditInfo, setCreditInfo] = useState(null);

    const loadCredit = async () => {
        if (user && user.role === 'SHOP_OWNER') {
            try {
                const res = await api.getMe();
                setCreditInfo(res.credit);
            } catch (e) {
                console.error(e);
            }
        }
    };

    useEffect(() => {
        if (user) {
            if (user.role === 'SHOP_OWNER') setActiveTab('catalog');
            else if (user.role === 'DISTRIBUTOR') setActiveTab('distributor');
            else if (user.role === 'DOCTOR') setActiveTab('doctor');
            else if (user.role === 'DELIVERY_AGENT') setActiveTab('delivery');

            loadCredit();
        }
    }, [user]);

    const handleLoginSuccess = (loggedInUser) => {
        setUser(loggedInUser);
    };

    const handleLogout = () => {
        clearStoredSession();
        setUser(null);
        setCart([]);
        setCreditInfo(null);
    };

    const handleOrderPlaced = (order) => {
        loadCredit();
        setActiveTab('orders');
        alert(`🎉 Order #${order.orderId} placed successfully with FEFO batch allocation!`);
    };

    const handleReorderLoaded = (items) => {
        // Map reorder items to cart
        setCart(items.map(it => ({
            medicine_id: it.medicineId,
            name: it.name,
            unit_price: it.unitPrice,
            quantity: it.quantity,
            available_stock: 999
        })));
        setIsCartOpen(true);
    };

    if (!user) {
        return <Login onLoginSuccess={handleLoginSuccess} />;
    }

    const cartCount = cart.reduce((sum, it) => sum + it.quantity, 0);

    return (
        <div>
            <Navbar 
                user={user}
                onLogout={handleLogout}
                activeTab={activeTab}
                setActiveTab={setActiveTab}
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
                        refreshCredit={loadCredit}
                    />
                )}

                {activeTab === 'orders' && (
                    <OrderHistory onReorderLoaded={handleReorderLoaded} />
                )}

                {activeTab === 'distributor' && (
                    <DistributorDashboard />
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
