import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { supabase } from "./supabase";
import Footer from "./Footer";

const CANCEL_REASONS = [
    "Changed my mind",
    "Ordered by mistake",
    "Found better price",
    "Ordered wrong item",
    "Delivery taking too long",
    "Other",
];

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

function MyOrders() {
    const [orders, setOrders] = useState([]);
    const [guestOrders, setGuestOrders] = useState([]);
    const [activeTab, setActiveTab] = useState("login");
    const [loading, setLoading] = useState(true);

    const [showCancelModal, setShowCancelModal] = useState(false);
    const [selectedOrder, setSelectedOrder] = useState(null);
    const [cancelReason, setCancelReason] = useState("");
    const [actionLoading, setActionLoading] = useState(false);

    const navigate = useNavigate();

    const visibleOrders = activeTab === "guest" ? guestOrders : orders;

    useEffect(() => {
        fetchOrders();
    }, []);

    // FETCH LOGIN + GUEST ORDERS
    const fetchOrders = async () => {
        try {
            setLoading(true);

            const {
                data: { session },
                error: sessionError,
            } = await supabase.auth.getSession();

            if (sessionError) throw sessionError;

            const user = session?.user || null;

            // LOGIN ORDERS
            if (user) {
                const { data, error } = await supabase
                    .from("orders")
                    .select("*")
                    .eq("user_id", user.id)
                    .order("created_at", { ascending: false });

                if (error) throw error;

                const orderData = data || [];
                const orderIds = orderData.map((order) => order.id);

                let allItems = [];

                if (orderIds.length > 0) {
                    const { data: itemData, error: itemError } = await supabase
                        .from("order_items")
                        .select("order_id, product_id, product_name, price, quantity")
                        .in("order_id", orderIds);

                    if (itemError) throw itemError;

                    allItems = itemData || [];

                    const productIds = [
                        ...new Set(
                            allItems
                                .map((item) => item.product_id)
                                .filter(
                                    (id) => id !== null && id !== undefined
                                )
                        ),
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
                        products.map((product) => [
                            String(product.id),
                            product.image_url,
                        ])
                    );

                    allItems = allItems.map((item) => ({
                        ...item,
                        image_url:
                            imageMap.get(String(item.product_id)) || null,
                    }));
                }

                setOrders(
                    orderData.map((order) => ({
                        ...order,
                        items: allItems.filter(
                            (item) =>
                                String(item.order_id) === String(order.id)
                        ),
                        isGuest: false,
                    }))
                );
            } else {
                setOrders([]);
            }

            // GUEST ORDERS
            const savedOrders = JSON.parse(
                localStorage.getItem("apnaMartGuestOrders") || "[]"
            );

            const validOrders = savedOrders.filter(
                (item) =>
                    item &&
                    item.order_id &&
                    typeof item.token === "string" &&
                    item.token.length >= 36
            );

            if (validOrders.length > 0) {
                const { data, error } = await supabase.rpc(
                    "get_my_guest_orders",
                    {
                        p_guest_tokens: validOrders,
                    }
                );

                if (error) throw error;

                const guestData = Array.isArray(data) ? data : [];

                setGuestOrders(
                    guestData.map((order) => ({
                        ...order,
                        isGuest: true,
                        items: Array.isArray(order.items) ? order.items : [],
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

    const openProduct = (productId) => {
        if (!productId) {
            alert("Product details are not available.");
            return;
        }

        navigate(`/product/${productId}`);
    };

    // CANCEL MODAL
    const openCancelModal = (order) => {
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

    // CANCEL ORDER
    const cancelOrder = async () => {
        if (!selectedOrder) return;

        if (!cancelReason) {
            alert("Please select a cancellation reason.");
            return;
        }

        setActionLoading(true);

        try {
            // GUEST ORDER
            if (selectedOrder.isGuest) {
                const savedOrders = JSON.parse(
                    localStorage.getItem("apnaMartGuestOrders") || "[]"
                );

                const saved = savedOrders.find(
                    (item) =>
                        String(item?.order_id) ===
                        String(selectedOrder.id)
                );

                if (!saved?.token) {
                    alert("Guest order access token nahi mila.");
                    return;
                }

                const { data: cancelled, error: guestError } =
                    await supabase.rpc("cancel_guest_order", {
                        p_order_id: selectedOrder.id,
                        p_token: saved.token,
                        p_reason: cancelReason,
                    });

                if (guestError) throw guestError;

                if (!cancelled) {
                    alert("Ye order ab cancel nahi ho sakta.");
                    return;
                }

                setGuestOrders((currentOrders) =>
                    currentOrders.map((order) =>
                        String(order.id) === String(selectedOrder.id)
                            ? {
                                ...order,
                                status: "cancelled",
                                cancellation_reason: cancelReason,
                            }
                            : order
                    )
                );

                setShowCancelModal(false);
                setSelectedOrder(null);
                setCancelReason("");

                alert("Order cancelled successfully!");
                return;
            }

            const {
                data: { session },
                error: sessionError,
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
                    cancellation_reason: cancelReason,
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

            setOrders((currentOrders) =>
                currentOrders.map((order) =>
                    String(order.id) === String(selectedOrder.id)
                        ? {
                            ...order,
                            status: "cancelled",
                            cancellation_reason: cancelReason,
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

    if (loading) {
        return (
            <main className="min-h-screen bg-gray-50 flex items-center justify-center">
                <div className="text-center">
                    <div className="w-10 h-10 border-4 border-green-200 border-t-green-600 rounded-full animate-spin mx-auto" />
                    <p className="mt-4 font-semibold text-gray-600">
                        Loading orders...
                    </p>
                </div>
            </main>
        );
    }

    const tabClass = (tab, active, hover) =>
        `py-3 px-2 rounded-xl font-bold text-sm sm:text-base transition ${activeTab === tab
            ? `${active} text-white shadow-md`
            : `bg-white text-gray-700 border border-gray-200 ${hover}`
        }`;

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
                        onClick={() => setActiveTab("login")}
                        className={tabClass(
                            "login",
                            "bg-green-600",
                            "hover:bg-green-50"
                        )}
                    >
                        👤 Login Orders ({orders.length})
                    </button>

                    <button
                        onClick={() => setActiveTab("guest")}
                        className={tabClass(
                            "guest",
                            "bg-orange-500",
                            "hover:bg-orange-50"
                        )}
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

                {visibleOrders.length === 0 ? (
                    <div className="bg-white rounded-2xl shadow-sm p-8 text-center">
                        <div className="text-6xl mb-4">📦</div>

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
                    <div className="grid grid-cols-2 xl:grid-cols-3 gap-2 sm:gap-4">
                        {visibleOrders.map((order) => (
                            <OrderCard
                                key={order.id}
                                order={order}
                                statusClass={getStatusStyle(order.status)}
                                onOpenProduct={openProduct}
                                onCancel={openCancelModal}
                                actionLoading={actionLoading}
                            />
                        ))}
                    </div>
                )}

                <div className="mt-8">
                    <Footer />
                </div>
            </div>

            {/* CANCEL MODAL */}
            {showCancelModal && selectedOrder && (
                <div className="fixed inset-0 z-[60] bg-black/50 flex items-center justify-center px-4">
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
                            {CANCEL_REASONS.map((reason) => (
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
                                        onChange={(e) =>
                                            setCancelReason(e.target.value)
                                        }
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

const money = (value) =>
    `₹${Number(value || 0).toLocaleString("en-IN")}`;

function OrderCard({
    order,
    statusClass,
    onOpenProduct,
    onCancel,
    actionLoading,
}) {
    const navigate = useNavigate();

    const openDetails = () => {
        if (!order.isGuest) {
            navigate(`/order/${order.id}`);
            return;
        }

        const savedOrders = JSON.parse(
            localStorage.getItem("apnaMartGuestOrders") || "[]"
        );

        const guestOrder = savedOrders.find(
            (item) => String(item.order_id) === String(order.id)
        );

        if (!guestOrder?.token) {
            alert("Guest order access token nahi mila.");
            return;
        }

        navigate(`/order/${order.id}?guest=1`);
    };

    const canCancel = [
        "pending",
        "confirmed",
        "shipped",
    ].includes(order.status);

    return (
        <div className="flex flex-col min-w-0 rounded-xl border border-blue-100 bg-gradient-to-br from-white via-blue-50 to-indigo-50 shadow-sm hover:shadow-md transition p-2 sm:p-3 text-[10px] sm:text-xs text-gray-600">

            {/* ID + STATUS */}
            <div className="flex items-center justify-between gap-1">
                <h2 className="text-xs sm:text-base font-extrabold text-gray-800 truncate">
                    #{order.id}
                </h2>

                <span
                    className={`shrink-0 px-1.5 py-0.5 rounded-full text-[9px] sm:text-xs font-bold capitalize ${statusClass}`}
                >
                    {order.status}
                </span>
            </div>

            <p className="truncate">
                {new Date(order.created_at).toLocaleString("en-IN", {
                    dateStyle: "short",
                    timeStyle: "short",
                })}

                {order.isGuest && (
                    <span className="ml-1 font-bold text-orange-600">
                        • Guest
                    </span>
                )}
            </p>

            {/* CUSTOMER */}
            <div className="mt-1 border-t border-blue-100 pt-1 leading-snug">
                <p className="font-bold text-gray-800 truncate">
                    {order.customer_name || "N/A"}
                </p>

                <p className="truncate">
                    📞 {order.mobile || "N/A"}
                </p>

                <p className="truncate" title={order.address}>
                    📍 {order.address || "N/A"}
                </p>
            </div>

            {/* PRODUCTS */}
            {order.items?.length > 0 ? (
                <div className="mt-1.5 max-h-[5.5rem] overflow-y-auto space-y-1 rounded-lg border border-blue-100 bg-white p-1">
                    {order.items.map((item, index) => (
                        <button
                            key={`${item.product_id || "item"}-${index}`}
                            type="button"
                            onClick={() =>
                                onOpenProduct(item.product_id)
                            }
                            disabled={!item.product_id}
                            className="flex w-full items-center gap-1.5 text-left disabled:cursor-not-allowed"
                        >
                            {item.image_url ? (
                                <img
                                    src={item.image_url}
                                    alt=""
                                    loading="lazy"
                                    className="w-9 h-9 shrink-0 rounded-md border object-contain"
                                />
                            ) : (
                                <span className="w-9 h-9 shrink-0 flex items-center justify-center rounded-md border">
                                    🛒
                                </span>
                            )}

                            <span className="min-w-0">
                                <span className="block truncate font-bold text-gray-800">
                                    {item.product_name}
                                </span>

                                <span className="block truncate">
                                    {money(item.price)} × {item.quantity} ={" "}
                                    {money(
                                        Number(item.price) *
                                        Number(item.quantity)
                                    )}
                                </span>
                            </span>
                        </button>
                    ))}
                </div>
            ) : (
                <p className="mt-1.5">
                    Product details unavailable.
                </p>
            )}

            {order.status === "cancelled" &&
                order.cancellation_reason && (
                    <p
                        className="mt-1 truncate text-red-600"
                        title={order.cancellation_reason}
                    >
                        Reason: {order.cancellation_reason}
                    </p>
                )}

            {/* TOTAL + BUTTONS */}
            <div className="mt-auto pt-1.5">
                <div className="flex items-center justify-between">
                    <span>Total</span>

                    <span className="text-sm sm:text-base font-extrabold text-green-700">
                        {money(order.total_amount)}
                    </span>
                </div>

                <button
                    type="button"
                    onClick={openDetails}
                    className="mt-1 w-full rounded-lg bg-green-600 hover:bg-green-700 py-1.5 font-bold text-white"
                >
                    View Details →
                </button>

                {canCancel && (
                    <button
                        type="button"
                        onClick={() => onCancel(order)}
                        disabled={actionLoading}
                        className="mt-1 w-full rounded-lg bg-red-100 hover:bg-red-200 py-1.5 font-bold text-red-600 disabled:opacity-50"
                    >
                        ❌ Cancel Order 🙅
                    </button>
                )}
            </div>
        </div>
    );
}

export default MyOrders;