
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { supabase } from "./supabase";
import Footer from "./Footer";

function MyOrders() {
    const [orders, setOrders] = useState([]);
    const [guestOrders, setGuestOrders] = useState([]);
    const [activeTab, setActiveTab] = useState("login");
    const [loading, setLoading] = useState(true);

    const [expandedOrderId, setExpandedOrderId] = useState(null);

    const [showCancelModal, setShowCancelModal] = useState(false);
    const [selectedOrder, setSelectedOrder] = useState(null);
    const [cancelReason, setCancelReason] = useState("");
    const [actionLoading, setActionLoading] = useState(false);

    const navigate = useNavigate();

    const visibleOrders =
        activeTab === "guest" ? guestOrders : orders;

    useEffect(() => {
        fetchOrders();
    }, []);

    // =========================================
    // FETCH LOGIN + GUEST ORDERS
    // =========================================

    const fetchOrders = async () => {
        try {
            setLoading(true);

            // CHECK LOGIN SESSION
            const {
                data: { session },
                error: sessionError
            } = await supabase.auth.getSession();

            if (sessionError) throw sessionError;

            const user = session?.user || null;

            // =====================================
            // LOGIN ORDERS
            // =====================================

            if (user) {
                const { data, error } = await supabase
                    .from("orders")
                    .select("*")
                    .eq("user_id", user.id)
                    .order("created_at", { ascending: false });

                if (error) throw error;

                const orderData = data || [];
                const orderIds = orderData.map(order => order.id);

                let allItems = [];

                if (orderIds.length > 0) {
                    const { data: itemData, error: itemError } =
                        await supabase
                            .from("order_items")
                            .select(
                                "order_id, product_id, product_name, price, quantity"
                            )
                            .in("order_id", orderIds);

                    if (itemError) throw itemError;

                    allItems = itemData || [];

                    // FETCH PRODUCT IMAGES
                    const productIds = [
                        ...new Set(
                            allItems
                                .map(item => item.product_id)
                                .filter(id => id !== null && id !== undefined)
                        )
                    ];

                    let products = [];

                    if (productIds.length > 0) {
                        const { data: productData, error: productError } =
                            await supabase
                                .from("products")
                                .select("id, image_url")
                                .in("id", productIds);

                        if (productError) throw productError;

                        products = productData || [];
                    }

                    const imageMap = new Map(
                        products.map(product => [
                            String(product.id),
                            product.image_url
                        ])
                    );

                    allItems = allItems.map(item => ({
                        ...item,
                        image_url:
                            imageMap.get(String(item.product_id)) || null
                    }));
                }

                const finalOrders = orderData.map(order => ({
                    ...order,
                    items: allItems.filter(
                        item => String(item.order_id) === String(order.id)
                    ),
                    isGuest: false
                }));

                setOrders(finalOrders);

            } else {
                setOrders([]);
            }

            // =====================================
            // GUEST ORDERS
            // =====================================

            const savedOrders = JSON.parse(
                localStorage.getItem("apnaMartGuestOrders") || "[]"
            );

            const validOrders = savedOrders.filter(
                item =>
                    item &&
                    item.order_id &&
                    typeof item.token === "string" &&
                    item.token.length >= 36
            );

            if (validOrders.length > 0) {
                const { data, error } = await supabase.rpc(
                    "get_my_guest_orders",
                    {
                        p_guest_tokens: validOrders
                    }
                );

                if (error) throw error;

                const guestData = Array.isArray(data) ? data : [];

                setGuestOrders(
                    guestData.map(order => ({
                        ...order,
                        isGuest: true,
                        items: Array.isArray(order.items)
                            ? order.items
                            : []
                    }))
                );

            } else {
                setGuestOrders([]);
            }

        } catch (error) {
            console.error("ORDERS ERROR:", error);

            alert(
                "Orders load nahi ho paaye: " +
                (error.message || "Please try again.")
            );

        } finally {
            setLoading(false);
        }
    };

    // =========================================
    // STATUS STYLE
    // =========================================

    const getStatusStyle = (status) => {
        switch (status) {
            case "pending":
                return "bg-yellow-100 text-yellow-700";

            case "confirmed":
                return "bg-blue-100 text-blue-700";

            case "shipped":
                return "bg-purple-100 text-purple-700";

            case "delivered":
                return "bg-green-100 text-green-700";

            case "cancelled":
                return "bg-red-100 text-red-700";

            default:
                return "bg-gray-100 text-gray-700";
        }
    };

    // =========================================
    // OPEN PRODUCT DETAILS
    // =========================================

    const openProduct = (productId) => {
        if (!productId) {
            alert("Product details are not available.");
            return;
        }

        navigate(`/product/${productId}`);
    };

    // =========================================
    // EXPAND ORDER DETAILS
    // =========================================

    const toggleOrderDetails = (orderId) => {
        setExpandedOrderId(current =>
            String(current) === String(orderId) ? null : orderId
        );
    };

    // =========================================
    // CANCEL MODAL
    // =========================================

    const openCancelModal = (order) => {
        if (order.isGuest) return;

        setSelectedOrder(order);
        setCancelReason("");
        setShowCancelModal(true);
    };

    const closeCancelModal = () => {
        if (actionLoading) return;

        setShowCancelModal(false);
        setSelectedOrder(null);
        setCancelReason("");
    };

    // =========================================
    // CANCEL ORDER
    // =========================================

    const cancelOrder = async () => {
        if (!selectedOrder) return;

        if (!cancelReason) {
            alert("Please select a cancellation reason.");
            return;
        }

        setActionLoading(true);

        try {
            const {
                data: { session },
                error: sessionError
            } = await supabase.auth.getSession();

            if (sessionError) throw sessionError;

            const user = session?.user;

            if (!user) {
                alert("Please login first.");
                navigate("/login");
                return;
            }

            const { error } = await supabase
                .from("orders")
                .update({
                    status: "cancelled",
                    cancellation_reason: cancelReason
                })
                .eq("id", selectedOrder.id)
                .eq("user_id", user.id)
                .in("status", ["pending", "confirmed", "shipped"])
                .select()
                .single();

            if (error) {
                console.error("CANCEL ORDER ERROR:", error);
                alert("Order cancel nahi hua: " + error.message);
                return;
            }

            setOrders(currentOrders =>
                currentOrders.map(order =>
                    String(order.id) === String(selectedOrder.id)
                        ? {
                            ...order,
                            status: "cancelled",
                            cancellation_reason: cancelReason
                        }
                        : order
                )
            );

            setShowCancelModal(false);
            setSelectedOrder(null);
            setCancelReason("");

            alert("Order cancelled successfully!");

        } catch (error) {
            console.error("CANCEL ERROR:", error);
            alert("Something went wrong: " + error.message);

        } finally {
            setActionLoading(false);
        }
    };

    // =========================================
    // DELETE ORDER
    // =========================================

    const deleteOrder = async (orderId) => {
        const confirmDelete = window.confirm(
            "Are you sure you want to delete this order?"
        );

        if (!confirmDelete) return;

        setActionLoading(true);

        try {
            const {
                data: { session },
                error: sessionError
            } = await supabase.auth.getSession();

            if (sessionError) throw sessionError;

            const user = session?.user;

            if (!user) {
                alert("Please login first.");
                navigate("/login");
                return;
            }

            const { error } = await supabase
                .from("orders")
                .delete()
                .eq("id", orderId)
                .eq("user_id", user.id)
                .in("status", ["delivered", "cancelled"]);

            if (error) {
                console.error("DELETE ORDER ERROR:", error);
                alert("Order delete nahi hua: " + error.message);
                return;
            }

            setOrders(currentOrders =>
                currentOrders.filter(
                    order => String(order.id) !== String(orderId)
                )
            );

            alert("Order deleted successfully!");

        } catch (error) {
            console.error("DELETE ERROR:", error);
            alert("Something went wrong: " + error.message);

        } finally {
            setActionLoading(false);
        }
    };

    // =========================================
    // LOADING
    // =========================================

    if (loading) {
        return (
            <main className="min-h-screen bg-gray-50 flex items-center justify-center">
                <div className="text-center">
                    <div className="w-10 h-10 border-4 border-green-200 border-t-green-600 rounded-full animate-spin mx-auto"></div>

                    <p className="mt-4 font-semibold text-gray-600">
                        Loading orders...
                    </p>
                </div>
            </main>
        );
    }

    // =========================================
    // MAIN UI
    // =========================================

    return (
        <main className="min-h-screen bg-gray-50 px-3 sm:px-5 py-6">

            <div className="max-w-[1500px] mx-auto">

                {/* HEADER */}

                <div className="mb-6">
                    <h1 className="text-2xl sm:text-3xl font-bold text-gray-900">
                        My Orders 📦
                    </h1>

                    <p className="text-gray-500 mt-1 text-sm">
                        Manage your orders here.
                    </p>
                </div>

                {/* TABS */}

                <div className="grid grid-cols-2 gap-3 mb-6">

                    <button
                        onClick={() => {
                            setActiveTab("login");
                            setExpandedOrderId(null);
                        }}
                        className={`py-3 px-2 rounded-xl font-bold text-sm sm:text-base transition ${activeTab === "login"
                                ? "bg-green-600 text-white shadow-md"
                                : "bg-white text-gray-700 border border-gray-200 hover:bg-green-50"
                            }`}
                    >
                        👤 Login Orders ({orders.length})
                    </button>

                    <button
                        onClick={() => {
                            setActiveTab("guest");
                            setExpandedOrderId(null);
                        }}
                        className={`py-3 px-2 rounded-xl font-bold text-sm sm:text-base transition ${activeTab === "guest"
                                ? "bg-orange-500 text-white shadow-md"
                                : "bg-white text-gray-700 border border-gray-200 hover:bg-orange-50"
                            }`}
                    >
                        🛒 Guest Orders ({guestOrders.length})
                    </button>

                </div>

                {/* TAB TITLE */}

                <div className="mb-4">
                    <h2 className="text-lg sm:text-xl font-bold text-gray-800">
                        {activeTab === "login"
                            ? "👤 Your Login Orders"
                            : "🛒 Your Guest Orders"}
                    </h2>

                    <p className="text-xs sm:text-sm text-gray-500 mt-1">
                        {activeTab === "login"
                            ? "Orders placed using your account."
                            : "Orders placed without login on this browser."}
                    </p>
                </div>

                {/* EMPTY ORDERS */}

                {visibleOrders.length === 0 ? (

                    <div className="bg-white rounded-2xl shadow-sm p-8 text-center">

                        <div className="text-6xl mb-4">
                            📦
                        </div>

                        <h2 className="text-2xl font-bold">
                            {activeTab === "guest"
                                ? "No Guest Orders Yet"
                                : "No Login Orders Yet"}
                        </h2>

                        <p className="text-gray-500 mt-2">
                            {activeTab === "guest"
                                ? "Guest checkout se order karne par yahan dikhega."
                                : "You haven't placed any login orders yet."}
                        </p>

                        <Link
                            to="/products"
                            className="inline-block mt-6 bg-green-600 text-white px-6 py-3 rounded-xl font-semibold hover:bg-green-700"
                        >
                            Start Shopping 🛒
                        </Link>

                    </div>

                ) : (

                    /* ORDER CARDS */

                    <div className="grid grid-cols-2 xl:grid-cols-3 gap-2 sm:gap-4">

                        {visibleOrders.map(order => (

                            <div
                                key={order.id}
                                className="h-[620px] sm:h-[680px] bg-gradient-to-br from-white via-blue-50 to-indigo-50 rounded-xl sm:rounded-2xl shadow-md border border-blue-100 overflow-hidden flex flex-col hover:shadow-lg transition duration-300"
                            >

                                {/* TOP */}

                                <div className="p-2.5 sm:p-4 flex justify-between items-start gap-1.5">

                                    <div className="min-w-0">

                                        <p className="text-[9px] sm:text-xs text-gray-500 font-semibold">
                                            ORDER ID
                                        </p>

                                        <h2 className="text-sm sm:text-lg font-extrabold text-gray-800 mt-0.5">
                                            #{order.id}
                                        </h2>

                                        <p className="text-[9px] sm:text-xs text-gray-500 mt-1">
                                            🕒 {new Date(order.created_at).toLocaleDateString("en-IN")}
                                        </p>

                                        <p className="text-[9px] sm:text-xs text-gray-500">
                                            {new Date(order.created_at).toLocaleTimeString("en-IN", {
                                                hour: "2-digit",
                                                minute: "2-digit"
                                            })}
                                        </p>

                                    </div>

                                    <span
                                        className={`px-1.5 sm:px-2.5 py-1 rounded-full text-[8px] sm:text-xs font-bold capitalize text-center break-words ${getStatusStyle(order.status)}`}
                                    >
                                        {order.status}
                                    </span>

                                </div>

                                {/* CUSTOMER INFO */}
                                <div className="border-t border-blue-100 px-2.5 sm:px-4 py-2.5 sm:py-3 flex-1">

                                    <div className="space-y-2">

                                        <div>
                                            <p className="text-[9px] sm:text-xs text-gray-500">
                                                Customer
                                            </p>

                                            <p className="font-bold text-[11px] sm:text-sm text-gray-800 mt-0.5 break-words line-clamp-2">
                                                {order.customer_name || "N/A"}
                                            </p>
                                        </div>

                                        <div>
                                            <p className="text-[9px] sm:text-xs text-gray-500">
                                                Mobile
                                            </p>

                                            <p className="font-semibold text-[10px] sm:text-sm text-gray-700 mt-0.5 break-all">
                                                {order.mobile || "N/A"}
                                            </p>
                                        </div>

                                    </div>

                                    {/* ADDRESS */}

                                    <div className="mt-2 sm:mt-3">
                                        <p className="text-[9px] sm:text-xs text-gray-500">
                                            Delivery Address
                                        </p>

                                        <p className="font-medium text-[10px] sm:text-sm mt-0.5 text-gray-700 line-clamp-2 break-words">
                                            {order.address || "N/A"}
                                        </p>
                                    </div>

                                    {/* ORDERED PRODUCTS */}

                                    {order.items?.length > 0 && (

                                        <div className="mt-3 bg-white border border-blue-100 rounded-xl p-2 sm:p-3">

                                            <p className="text-xs sm:text-sm font-bold text-gray-800 mb-2">
                                                Ordered Products
                                            </p>

                                            <div className="space-y-3 max-h-36 sm:max-h-52 overflow-y-auto pr-2">
                                                {order.items.map((item, index) => (
                                                    <div
                                                        key={`${item.product_id || "item"}-${index}`}
                                                        className="flex items-center gap-2 sm:gap-3"
                                                    >

                                                        {/* CLICKABLE IMAGE */}

                                                        <button
                                                            type="button"
                                                            onClick={() => openProduct(item.product_id)}
                                                            disabled={!item.product_id}
                                                            className="w-12 h-12 sm:w-16 sm:h-16 shrink-0 bg-gray-50 rounded-lg overflow-hidden border cursor-pointer disabled:cursor-not-allowed"
                                                        >

                                                            {item.image_url ? (
                                                                <img
                                                                    src={item.image_url}
                                                                    alt={item.product_name}
                                                                    className="w-full h-full object-contain hover:scale-105 transition"
                                                                    loading="lazy"
                                                                />
                                                            ) : (
                                                                <span className="flex w-full h-full items-center justify-center text-2xl">
                                                                    🛒
                                                                </span>
                                                            )}

                                                        </button>

                                                        {/* CLICKABLE NAME */}

                                                        <div className="flex-1 min-w-0">

                                                            <button
                                                                type="button"
                                                                onClick={() => openProduct(item.product_id)}
                                                                disabled={!item.product_id}
                                                                className="text-left text-xs sm:text-sm font-bold text-gray-800 hover:text-green-600 line-clamp-2 disabled:cursor-not-allowed"
                                                            >
                                                                {item.product_name}
                                                            </button>

                                                            <p className="text-[10px] sm:text-xs text-gray-500 mt-1">
                                                                ₹{Number(item.price).toLocaleString("en-IN")} × {item.quantity}
                                                            </p>

                                                        </div>

                                                        {/* ITEM TOTAL */}

                                                        <p className="font-bold text-xs sm:text-sm shrink-0">
                                                            ₹{(
                                                                Number(item.price) *
                                                                Number(item.quantity)
                                                            ).toLocaleString("en-IN")}
                                                        </p>

                                                    </div>

                                                ))}

                                            </div>

                                        </div>

                                    )}

                                    {/* NO ITEMS */}

                                    {(!order.items || order.items.length === 0) && (
                                        <p className="mt-3 text-[10px] sm:text-xs text-gray-500">
                                            Product details unavailable.
                                        </p>
                                    )}

                                    {/* CANCELLATION REASON */}

                                    {order.status === "cancelled" &&
                                        order.cancellation_reason && (

                                            <div className="mt-2 bg-red-50 border border-red-100 rounded-lg p-2">

                                                <p className="text-[9px] sm:text-xs text-red-500 font-bold">
                                                    Cancellation Reason
                                                </p>

                                                <p className="text-[10px] sm:text-xs font-medium text-red-700 mt-1 break-words">
                                                    {order.cancellation_reason}
                                                </p>

                                            </div>
                                        )}

                                    {/* GUEST LABEL */}

                                    {order.isGuest && (
                                        <div className="mt-3">
                                            <span className="inline-block bg-orange-100 text-orange-700 px-2 py-1 rounded-full text-[9px] sm:text-xs font-bold">
                                                Guest Order
                                            </span>
                                        </div>
                                    )}

                                </div>

                                {/* BOTTOM */}

                                <div className="border-t border-blue-100 bg-gradient-to-r from-blue-100/70 to-indigo-100/70 px-2.5 sm:px-4 py-2.5 sm:py-3 mt-auto">

                                    {/* TOTAL */}

                                    <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center mb-2 gap-0.5">

                                        <p className="text-[9px] sm:text-xs text-gray-600 font-medium">
                                            Total Amount
                                        </p>

                                        <p className="text-sm sm:text-lg font-extrabold text-green-700">
                                            ₹{Number(order.total_amount || 0).toLocaleString("en-IN")}
                                        </p>

                                    </div>

                                    {/* ORDER DETAILS BUTTON */}

                                    <button
                                        onClick={() => {
                                            if (order.isGuest) {
                                                const savedOrders = JSON.parse(
                                                    localStorage.getItem("apnaMartGuestOrders") || "[]"
                                                );

                                                const guestOrder = savedOrders.find(
                                                    item => String(item.order_id) === String(order.id)
                                                );

                                                if (!guestOrder?.token) {
                                                    alert("Guest order access token nahi mila.");
                                                    return;
                                                }

                                                navigate(`/order/${order.id}?guest=1`);
                                            } else {
                                                navigate(`/order/${order.id}`);
                                            }
                                        }}
                                        className="w-full bg-green-600 hover:bg-green-700 text-white px-2 py-2.5 rounded-lg text-xs sm:text-sm font-bold"
                                    >
                                        View Order Details →
                                    </button>

                                    {/* EXPANDED ORDER DETAILS */}

                                    {String(expandedOrderId) === String(order.id) && (

                                        <div className="mt-3 bg-white rounded-xl border border-blue-100 p-3 text-xs sm:text-sm space-y-2">

                                            <h3 className="font-bold text-gray-800 text-sm mb-2">
                                                Complete Order Details
                                            </h3>

                                            <p>
                                                <b>Order ID:</b> #{order.id}
                                            </p>

                                            <p>
                                                <b>Customer:</b> {order.customer_name || "N/A"}
                                            </p>

                                            <p>
                                                <b>Mobile:</b> {order.mobile || "N/A"}
                                            </p>

                                            <p>
                                                <b>Address:</b> {order.address || "N/A"}
                                            </p>

                                            <p>
                                                <b>Location:</b> {order.location || "N/A"}
                                            </p>

                                            <p>
                                                <b>Status:</b>{" "}
                                                <span className="capitalize">
                                                    {order.status}
                                                </span>
                                            </p>

                                            <p>
                                                <b>Order Date:</b>{" "}
                                                {new Date(order.created_at).toLocaleString("en-IN")}
                                            </p>

                                            <div className="border-t pt-2 mt-2">

                                                <p className="font-bold mb-2">
                                                    Products
                                                </p>

                                                {order.items?.map((item, index) => (
                                                    <div
                                                        key={index}
                                                        className="flex justify-between gap-2 py-1"
                                                    >
                                                        <span className="break-words">
                                                            {item.product_name} × {item.quantity}
                                                        </span>

                                                        <span className="font-semibold shrink-0">
                                                            ₹{(
                                                                Number(item.price) *
                                                                Number(item.quantity)
                                                            ).toLocaleString("en-IN")}
                                                        </span>
                                                    </div>
                                                ))}

                                            </div>

                                            <div className="border-t pt-2 flex justify-between font-extrabold text-green-700">
                                                <span>Total Amount</span>
                                                <span>
                                                    ₹{Number(order.total_amount || 0).toLocaleString("en-IN")}
                                                </span>
                                            </div>

                                        </div>

                                    )}

                                    {/* LOGIN ORDER ACTIONS */}

                                    {!order.isGuest && (

                                        <div className="flex flex-col gap-1.5 mt-2">

                                            {["pending", "confirmed", "shipped"].includes(order.status) && (

                                                <button
                                                    onClick={() => openCancelModal(order)}
                                                    disabled={actionLoading}
                                                    className="w-full bg-red-100 hover:bg-red-200 text-red-600 px-2 py-2 rounded-lg text-[10px] sm:text-sm font-bold transition disabled:opacity-50"
                                                >
                                                    ❌ Cancel Order
                                                </button>

                                            )}

                                            {["delivered", "cancelled"].includes(order.status) && (

                                                <button
                                                    onClick={() => deleteOrder(order.id)}
                                                    disabled={actionLoading}
                                                    className="w-full bg-gray-200 hover:bg-gray-300 text-gray-700 px-2 py-2 rounded-lg text-[10px] sm:text-sm font-bold transition disabled:opacity-50"
                                                >
                                                    🗑️ Delete Order
                                                </button>

                                            )}

                                        </div>

                                    )}

                                    {order.isGuest && (
                                        <p className="text-center text-[9px] sm:text-xs text-gray-600 font-medium py-2">
                                            Guest order saved on this browser ✓
                                        </p>
                                    )}

                                </div>

                            </div>

                        ))}

                    </div>

                )}

                {/* FOOTER */}

                <div className="mt-8">
                    <Footer />
                </div>

            </div>

            {/* =====================================
                CANCEL MODAL
            ===================================== */}

            {showCancelModal && selectedOrder && (

                <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center px-4">

                    <div className="bg-white w-full max-w-md rounded-2xl shadow-xl p-5 sm:p-6">

                        <div className="flex items-center justify-between mb-5">

                            <h2 className="text-xl font-bold text-gray-900">
                                Cancel Order
                            </h2>

                            <button
                                onClick={closeCancelModal}
                                disabled={actionLoading}
                                className="text-gray-400 hover:text-gray-700 text-2xl"
                            >
                                ×
                            </button>

                        </div>

                        <p className="text-sm text-gray-500 mb-4">
                            Please select a reason for cancellation.
                        </p>

                        <div className="space-y-2">

                            {[
                                "Changed my mind",
                                "Ordered by mistake",
                                "Found better price",
                                "Ordered wrong item",
                                "Delivery taking too long",
                                "Other"
                            ].map(reason => (

                                <label
                                    key={reason}
                                    className={`flex items-center gap-3 border rounded-xl px-4 py-3 cursor-pointer transition ${cancelReason === reason
                                            ? "border-red-500 bg-red-50"
                                            : "border-gray-200 hover:bg-gray-50"
                                        }`}
                                >

                                    <input
                                        type="radio"
                                        name="cancelReason"
                                        value={reason}
                                        checked={cancelReason === reason}
                                        onChange={e => setCancelReason(e.target.value)}
                                        className="w-4 h-4 accent-red-600"
                                    />

                                    <span className="font-medium text-gray-700">
                                        {reason}
                                    </span>

                                </label>

                            ))}

                        </div>

                        <div className="flex gap-3 mt-6">

                            <button
                                onClick={closeCancelModal}
                                disabled={actionLoading}
                                className="flex-1 border border-gray-300 py-3 rounded-xl font-semibold hover:bg-gray-50"
                            >
                                Keep Order
                            </button>

                            <button
                                onClick={cancelOrder}
                                disabled={!cancelReason || actionLoading}
                                className="flex-1 bg-red-600 hover:bg-red-700 text-white py-3 rounded-xl font-semibold disabled:opacity-50"
                            >
                                {actionLoading
                                    ? "Cancelling..."
                                    : "Confirm Cancel"}
                            </button>

                        </div>

                    </div>

                </div>

            )}

        </main>
    );
}

export default MyOrders;
