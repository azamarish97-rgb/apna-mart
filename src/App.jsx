
import {
  BrowserRouter,
  Routes,
  Route,
  useLocation,
} from "react-router-dom";

import { useEffect, useState } from "react";

import Home from "./home";
import Products from "./products";
import ProductDetails from "./ProductDetails";
import Cart from "./cart";
import Login from "./login";
import Signup from "./signup";
import Navbar from "./navbar";
import ConfirmOrdr from "./ConfirmOrdr.jsx";
import { CartProvider } from "./cartcontext";
import MyOrders from "./myorders";
import OrderDetails from "./OrderDetails";
import AdminOrders from "./AdminOrders";
import AdminLogin from "./AdminLogin";
import ResetPassword from "./ResetPassword";
import AdminDashboard from "./AdminDashboard";
import Search from "./Search";
import BottomNav from "./BottomNav";
import WelcomeScreen from "./WelcomeScreen";
import Account from "./Account";
import DealsSection from "./DealsSection";
import NewArrivals from "./NewArrivals";
import Category2 from "./Category2";

import { supabase } from "./supabase";
import { InstallContext } from "./InstallContext";


/* LIVE USER TRACKER */

function PresenceTracker() {
  useEffect(() => {
    let sessionId = sessionStorage.getItem("apna_presence_id");

    if (!sessionId) {
      sessionId = crypto.randomUUID();
      sessionStorage.setItem("apna_presence_id", sessionId);
    }

    const heartbeat = () => {
      if (document.visibilityState === "visible") {
        supabase.rpc("heartbeat_app_presence", {
          p_session_id: sessionId,
        }).then(({ error }) => {
          if (error) {
            console.error("PRESENCE ERROR:", error);
          }
        });
      }
    };

    heartbeat();

    const interval = setInterval(heartbeat, 20000);

    document.addEventListener("visibilitychange", heartbeat);

    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", heartbeat);
    };
  }, []);

  return null;
}


/* APP LAYOUT */

function AppLayout() {
  const location = useLocation();

  /* PWA INSTALL STATE */

  const [installPrompt, setInstallPrompt] = useState(null);

  const [isInstalled, setIsInstalled] = useState(() => {
    return (
      window.matchMedia("(display-mode: standalone)").matches ||
      window.navigator.standalone === true
    );
  });

  /* GLOBAL PWA EVENT LISTENER */

  useEffect(() => {
    const handleBeforeInstall = (event) => {
      event.preventDefault();

      console.log("PWA INSTALL EVENT CAPTURED");

      setInstallPrompt(event);
    };

    const handleInstalled = () => {
      console.log("APNA MART INSTALLED");

      setIsInstalled(true);
      setInstallPrompt(null);
    };

    window.addEventListener(
      "beforeinstallprompt",
      handleBeforeInstall
    );

    window.addEventListener(
      "appinstalled",
      handleInstalled
    );

    return () => {
      window.removeEventListener(
        "beforeinstallprompt",
        handleBeforeInstall
      );

      window.removeEventListener(
        "appinstalled",
        handleInstalled
      );
    };
  }, []);

  /* NAVBAR VISIBILITY */

  const hideNavRoutes = [
    "/search",
    "/products",
    "/cart",
    "/my-orders",
    "/dashboard",
  ];

  const hideNav =
    hideNavRoutes.includes(location.pathname) ||
    location.pathname.startsWith("/product/");

  return (
    <InstallContext.Provider
      value={{
        installPrompt,
        setInstallPrompt,
        isInstalled,
        setIsInstalled,
      }}
    >
      <PresenceTracker />

      {!hideNav && <Navbar />}

      <main className={!hideNav ? "pt-[250px] md:pt-[390px]" : ""}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/products" element={<Products />} />
          <Route path="/product/:id" element={<ProductDetails />} />
          <Route path="/cart" element={<Cart />} />
          <Route path="/login" element={<Login />} />
          <Route path="/signup" element={<Signup />} />
          <Route path="/order-success" element={<ConfirmOrdr />} />
          <Route path="/my-orders" element={<MyOrders />} />
          <Route path="/order/:id" element={<OrderDetails />} />
          <Route path="/admin-login" element={<AdminLogin />} />
          <Route path="/admin/orders" element={<AdminOrders />} />
          <Route path="/reset-password" element={<ResetPassword />} />
          <Route path="/admin/dashboard" element={<AdminDashboard />} />
          <Route path="/search" element={<Search />} />
          <Route path="/account" element={<Account />} />
          <Route path="/deals" element={<DealsSection />} />
          <Route path="/new-arrivals" element={<NewArrivals />} />
          <Route path="/categories" element={<Category2 />} />
        </Routes>
      </main>

      <BottomNav />
    </InstallContext.Provider>
  );
}


/* MAIN APP */

function App() {
  return (
    <CartProvider>
      <BrowserRouter>
        <AppLayout />
        <WelcomeScreen />
      </BrowserRouter>
    </CartProvider>
  );
}

export default App;
