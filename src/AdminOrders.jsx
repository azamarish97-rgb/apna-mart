
import { useEffect, useState } from "react";
import { supabase } from "./supabase";
import { useNavigate } from "react-router-dom";
import { enablePushNotifications } from "./enablePushNotifications";

function AdminOrders() {
    const navigate = useNavigate();

    const [orders, setOrders] = useState([]);
    const [orderItems, setOrderItems] = useState({});
    const [loading, setLoading] = useState(true);
    const [updating, setUpdating] = useState(null);
    const [search, setSearch] = useState("");
    const [statusFilter, setStatusFilter] = useState("all");
    const [openOrder, setOpenOrder] = useState(null);

    const [pushLoading, setPushLoading] = useState(false);
    const [pushEnabled, setPushEnabled] = useState(false);

    useEffect(() => {
        fetchOrders();
    }, []);

    // ==========================================
    // FETCH ORDERS
    // ==========================================

    const fetchOrders = async () => {
        try {
            const { data, error } = await supabase
                .from("orders")
                .select("*")
                .order("created_at", {
                    ascending: false,
                });

            if (error) throw error;

            const fetchedOrders = data || [];
            setOrders(fetchedOrders);

            if (fetchedOrders.length === 0) {
                setOrderItems({});
                return;
            }

            const orderIds = fetchedOrders.map(
                (order) => order.id
            );

            const { data: items, error: itemsError } =
                await supabase
                    .from("order_items")
                    .select("*")
                    .in("order_id", orderIds)
                    .order("created_at", {
                        ascending: true,
                    });

            if (itemsError) throw itemsError;

            const productIds = [
                ...new Set(
                    (items || [])
                        .map((item) => item.product_id)
                        .filter(Boolean)
                ),
            ];

            let productImages = {};

            if (productIds.length > 0) {
                const { data: products, error: productsError } =
                    await supabase
                        .from("products")
                        .select("id, image_url")
                        .in("id", productIds);

                if (productsError) {
                    console.error(
                        "PRODUCT IMAGES ERROR:",
                        productsError
                    );
                } else {
                    productImages = Object.fromEntries(
                        (products || []).map((product) => [
                            product.id,
                            product.image_url,
                        ])
                    );
                }
            }

            const groupedItems = {};

            (items || []).forEach((item) => {
                const key = String(item.order_id);

                if (!groupedItems[key]) {
                    groupedItems[key] = [];
                }

                groupedItems[key].push({
                    ...item,
                    image_url:
                        productImages[item.product_id] || null,
                });
            });

            setOrderItems(groupedItems);

        } catch (error) {
            console.error("FETCH ORDERS ERROR:", error);
            alert(`Orders load failed ❌\n${error.message}`);

        } finally {
            setLoading(false);
        }
    };

    // ==========================================
    // PUSH NOTIFICATIONS
    // ==========================================

    const handleEnableNotifications = async () => {
        try {
            setPushLoading(true);

            await enablePushNotifications();
            setPushEnabled(true);

            alert("🔔 Notifications enabled successfully!");

        } catch (error) {
            console.error("NOTIFICATION ERROR:", error);

            alert(
                `Notification enable nahi hua ❌\n\n${error?.message || "Unknown error"}`
            );

        } finally {
            setPushLoading(false);
        }
    };

    // ==========================================
    // UPDATE ORDER STATUS
    // ==========================================

    const updateStatus = async (orderId, newStatus) => {
        const currentOrder = orders.find(
            (order) => order.id === orderId
        );

        if (!currentOrder) return;

        if (currentOrder.status === "cancelled") {
            alert("Cancelled order ka status change nahi kar sakte.");
            return;
        }

        if (
            currentOrder.status === "delivered" &&
            newStatus === "cancelled"
        ) {
            alert("Delivered order cancel nahi kar sakte.");
            return;
        }

        if (currentOrder.status === newStatus) return;

        setUpdating(orderId);

        try {
            // Cancellation uses secure database RPC.
            // Stock restoration happens inside SQL function.

            if (newStatus === "cancelled") {
                const confirmed = window.confirm(
                    `Order #${orderId} cancel karna hai?\n\nIs order ka stock automatically restore hoga.`
                );

                if (!confirmed) return;

                const { error } = await supabase.rpc(
                    "admin_cancel_order",
                    {
                        p_order_id: orderId,
                        p_reason: "Cancelled by admin",
                    }
                );

                if (error) throw error;

                await fetchOrders();

                alert(
                    "Order cancelled aur stock restored successfully ✅"
                );

                return;
            }

            // Other status updates
            const { error } = await supabase
                .from("orders")
                .update({
                    status: newStatus,
                })
                .eq("id", orderId)
                .neq("status", "cancelled");

            if (error) throw error;

            setOrders((currentOrders) =>
                currentOrders.map((order) =>
                    order.id === orderId
                        ? {
                            ...order,
                            status: newStatus,
                        }
                        : order
                )
            );

            alert("Order status updated ✅");

        } catch (error) {
            console.error("STATUS UPDATE ERROR:", error);

            alert(
                `Status update failed ❌\n\n${error.message}`
            );

            await fetchOrders();

        } finally {
            setUpdating(null);
        }
    };

    // ==========================================
    // DELETE ORDER
    // Only cancelled orders can be deleted
    // ==========================================

    const deleteOrder = async (orderId) => {
        const currentOrder = orders.find(
            (order) => order.id === orderId
        );

        if (!currentOrder) return;

        if (currentOrder.status !== "cancelled") {
            alert(
                "Pehle order ko Cancel karo. Uske baad hi delete kar sakte ho."
            );
            return;
        }

        const confirmed = window.confirm(
            `Order #${orderId} permanently delete karna hai?\n\nYe action undo nahi kiya ja sakta.`
        );

        if (!confirmed) return;

        setUpdating(orderId);

        try {
            // Delete order items first
            const { error: itemsError } = await supabase
                .from("order_items")
                .delete()
                .eq("order_id", orderId);

            if (itemsError) throw itemsError;

            // Delete order
            const { error } = await supabase
                .from("orders")
                .delete()
                .eq("id", orderId);

            if (error) throw error;

            setOrders((currentOrders) =>
                currentOrders.filter(
                    (order) => order.id !== orderId
                )
            );

            setOrderItems((currentItems) => {
                const updatedItems = { ...currentItems };

                delete updatedItems[String(orderId)];

                return updatedItems;
            });

            if (openOrder === orderId) {
                setOpenOrder(null);
            }

            alert("Order deleted successfully 🗑️");

        } catch (error) {
            console.error("DELETE ORDER ERROR:", error);

            alert(
                `Order delete failed ❌\n\n${error.message}`
            );

        } finally {
            setUpdating(null);
        }
    };

    // ==========================================
    // LOGOUT
    // ==========================================

    const handleLogout = async () => {
        const { error } = await supabase.auth.signOut();

        if (error) {
            console.error("ADMIN LOGOUT ERROR:", error);
            alert("Logout failed ❌");
            return;
        }

        navigate("/admin-login");
    };

    // ==========================================
    // STATUS STYLE
    // ==========================================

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

    // ==========================================
    // OPEN PRODUCT PAGE
    // ==========================================

    const openProduct = (productId) => {
        if (productId) {
            navigate(`/product/${productId}`);
        }
    };

    // ==========================================
    // BILLING COMPONENT
    // ==========================================

    const BillingDetails = ({ order, itemsSubtotal }) => {
        const mrp = Number(
            order.mrp_total ?? itemsSubtotal
        );

        const discount = Number(
            order.discount_amount ?? 0
        );

        const delivery = Number(
            order.delivery_charge ?? 0
        );

        const handling = Number(
            order.handling_fee ?? 0
        );

        const productTotal = mrp - discount;

        const hasSavedBill =
            order.mrp_total !== null &&
            order.mrp_total !== undefined;

        return (
            <div className="mt-3 bg-gray-50 rounded-lg p-3">
                <h3 className="font-bold text-sm mb-3">
                    🧾 Bill Details
                </h3>

                <div className="space-y-2 text-xs">

                    <div className="flex justify-between gap-3">
                        <span className="text-gray-500">
                            MRP Total
                        </span>

                        <span className="font-semibold">
                            ₹{mrp.toFixed(2)}
                        </span>
                    </div>

                    <div className="flex justify-between gap-3">
                        <span className="text-gray-500">
                            Product Discount
                        </span>

                        <span className="font-semibold text-green-600">
                            -₹{discount.toFixed(2)}
                        </span>
                    </div>

                    <div className="flex justify-between gap-3">
                        <span className="text-gray-500">
                            Products Subtotal
                        </span>

                        <span className="font-semibold">
                            ₹{(
                                hasSavedBill
                                    ? productTotal
                                    : itemsSubtotal
                            ).toFixed(2)}
                        </span>
                    </div>

                    <div className="flex justify-between gap-3">
                        <span className="text-gray-500">
                            Delivery Charge
                        </span>

                        <span className="font-semibold">
                            {delivery === 0 ? (
                                <span className="text-green-600">
                                    FREE
                                </span>
                            ) : (
                                `₹${delivery.toFixed(2)}`
                            )}
                        </span>
                    </div>

                    <div className="flex justify-between gap-3">
                        <span className="text-gray-500">
                            Handling Fee
                        </span>

                        <span className="font-semibold">
                            ₹{handling.toFixed(2)}
                        </span>
                    </div>

                    <div className="border-t border-gray-200 pt-2 mt-2 flex justify-between gap-3">
                        <span className="font-bold text-sm">
                            Final Amount
                        </span>

                        <span className="font-extrabold text-green-600 text-sm">
                            ₹{Number(
                                order.total_amount ?? 0
                            ).toFixed(2)}
                        </span>
                    </div>

                    {!hasSavedBill && (
                        <p className="text-[10px] text-orange-600 pt-1">
                            Previous order: complete bill breakdown was not saved.
                        </p>
                    )}

                </div>
            </div>
        );
    };

    // ==========================================
    // FILTER ORDERS
    // ==========================================

    const filteredOrders = orders.filter((order) => {
        const searchText = search.toLowerCase().trim();

        const matchesSearch =
            String(order.id)
                .toLowerCase()
                .includes(searchText) ||
            String(order.customer_name || "")
                .toLowerCase()
                .includes(searchText) ||
            String(order.mobile || "")
                .toLowerCase()
                .includes(searchText);

        const matchesStatus =
            statusFilter === "all" ||
            order.status === statusFilter;

        return matchesSearch && matchesStatus;
    });

    // ==========================================
    // LOADING
    // ==========================================

    if (loading) {
        return (
            <main className="min-h-screen bg-gray-50 flex items-center justify-center px-4">
                <div className="text-center">

                    <div className="w-10 h-10 border-4 border-blue-200 border-t-blue-600 rounded-full animate-spin mx-auto"></div>

                    <p className="mt-4 font-semibold text-gray-600">
                        Loading orders...
                    </p>

                </div>
            </main>
        );
    }

    // ==========================================
    // MAIN UI
    // ==========================================

    return (
        <main className="min-h-screen bg-gray-50 px-2 sm:px-4 lg:px-5 py-3 sm:py-5">

            <div className="max-w-[1600px] mx-auto">

                {/* HEADER */}

                <div className="bg-white rounded-xl shadow-sm p-3 sm:p-4 mb-4">

                    <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">

                        <div>
                            <p className="text-xs text-blue-600 font-semibold">
                                APNAMART ADMIN
                            </p>

                            <h1 className="text-xl sm:text-2xl font-bold text-gray-900 mt-0.5">
                                Orders Dashboard 📦
                            </h1>

                            <p className="text-gray-500 text-xs sm:text-sm mt-0.5">
                                Manage all customer orders
                            </p>
                        </div>

                        <div className="flex flex-col sm:flex-row gap-2">

                            <button
                                onClick={handleEnableNotifications}
                                disabled={pushLoading}
                                className={`px-4 py-2.5 rounded-lg font-semibold text-sm transition ${pushEnabled
                                        ? "bg-green-600 text-white"
                                        : "bg-orange-500 hover:bg-orange-600 text-white"
                                    }`}
                            >
                                {pushLoading
                                    ? "Enabling..."
                                    : pushEnabled
                                        ? "🔔 Notifications ON"
                                        : "🔔 Enable Notifications"}
                            </button>

                            <button
                                onClick={() =>
                                    navigate("/admin/dashboard")
                                }
                                className="bg-green-600 hover:bg-green-700 text-white px-4 py-2.5 rounded-lg font-semibold text-sm transition"
                            >
                                🛠️ Product Dashboard
                            </button>

                            <button
                                onClick={handleLogout}
                                className="bg-red-500 hover:bg-red-600 text-white font-semibold px-4 py-2.5 rounded-lg text-sm transition"
                            >
                                Logout 🚪
                            </button>

                        </div>
                    </div>
                </div>

                {/* STATS */}

                <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5 sm:gap-3 mb-4">

                    <div className="bg-white rounded-xl p-3 shadow-sm">
                        <p className="text-gray-500 text-xs">
                            Total Orders
                        </p>

                        <p className="text-xl sm:text-2xl font-bold mt-1">
                            {orders.length}
                        </p>
                    </div>

                    <div className="bg-white rounded-xl p-3 shadow-sm">
                        <p className="text-gray-500 text-xs">
                            Pending
                        </p>

                        <p className="text-xl sm:text-2xl font-bold text-yellow-600 mt-1">
                            {orders.filter(
                                (order) => order.status === "pending"
                            ).length}
                        </p>
                    </div>

                    <div className="bg-white rounded-xl p-3 shadow-sm">
                        <p className="text-gray-500 text-xs">
                            Shipped
                        </p>

                        <p className="text-xl sm:text-2xl font-bold text-purple-600 mt-1">
                            {orders.filter(
                                (order) => order.status === "shipped"
                            ).length}
                        </p>
                    </div>

                    <div className="bg-white rounded-xl p-3 shadow-sm">
                        <p className="text-gray-500 text-xs">
                            Delivered
                        </p>

                        <p className="text-xl sm:text-2xl font-bold text-green-600 mt-1">
                            {orders.filter(
                                (order) => order.status === "delivered"
                            ).length}
                        </p>
                    </div>

                </div>

                {/* SEARCH + FILTER */}

                <div className="bg-white rounded-xl shadow-sm p-3 mb-4">

                    <div className="flex flex-col sm:flex-row gap-2">

                        <div className="flex-1 relative">

                            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400">
                                🔎
                            </span>

                            <input
                                type="text"
                                value={search}
                                onChange={(e) =>
                                    setSearch(e.target.value)
                                }
                                placeholder="Search order ID, name or mobile..."
                                className="w-full border border-gray-200 rounded-lg pl-10 pr-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-blue-500"
                            />

                        </div>

                        <select
                            value={statusFilter}
                            onChange={(e) =>
                                setStatusFilter(e.target.value)
                            }
                            className="sm:w-48 border border-gray-200 rounded-lg px-3 py-2.5 text-sm bg-white outline-none focus:ring-2 focus:ring-blue-500"
                        >
                            <option value="all">All Status</option>
                            <option value="pending">Pending</option>
                            <option value="confirmed">Confirmed</option>
                            <option value="shipped">Shipped</option>
                            <option value="delivered">Delivered</option>
                            <option value="cancelled">Cancelled</option>
                        </select>

                    </div>

                    <p className="text-xs text-gray-500 mt-2">
                        Showing {filteredOrders.length} of {orders.length} orders
                    </p>

                </div>

                {/* ORDERS */}

                {filteredOrders.length === 0 ? (

                    <div className="bg-white rounded-xl p-8 text-center shadow-sm">

                        <div className="text-5xl">📦</div>

                        <h2 className="text-lg font-bold mt-3">
                            No Orders Found
                        </h2>

                        <p className="text-gray-500 text-sm mt-1">
                            Try changing your search or filter.
                        </p>

                    </div>

                ) : (

                    <div className="grid grid-cols-1 md:grid-cols-2 2xl:grid-cols-3 gap-3">

                        {filteredOrders.map((order) => {
                            const items =
                                orderItems[String(order.id)] || [];

                            const itemsSubtotal = items.reduce(
                                (sum, item) =>
                                    sum +
                                    Number(item.price || 0) *
                                    Number(item.quantity || 0),
                                0
                            );

                            return (

                                <div
                                    key={order.id}
                                    className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden"
                                >

                                    {/* ORDER HEADER */}

                                    <div className="p-3 border-b">

                                        <div className="flex items-start justify-between gap-2">

                                            <div className="min-w-0">

                                                <p className="text-[10px] text-gray-500 font-semibold">
                                                    ORDER ID
                                                </p>

                                                <h2 className="text-base font-bold truncate">
                                                    #{order.id}
                                                </h2>

                                                <p className="text-[11px] text-gray-500 mt-0.5">
                                                    {order.created_at
                                                        ? new Date(
                                                            order.created_at
                                                        ).toLocaleString("en-IN")
                                                        : "Date unavailable"}
                                                </p>

                                            </div>

                                            <span
                                                className={`shrink-0 px-2.5 py-1 rounded-full text-[11px] font-semibold capitalize ${getStatusStyle(order.status)}`}
                                            >
                                                {order.status || "pending"}
                                            </span>

                                        </div>
                                    </div>

                                    {/* CUSTOMER */}

                                    <div className="p-3">

                                        <h3 className="font-bold text-sm mb-2.5">
                                            👤 Customer
                                        </h3>

                                        <div className="grid grid-cols-2 gap-x-3 gap-y-2">

                                            <div className="min-w-0">
                                                <p className="text-[10px] text-gray-500">
                                                    Name
                                                </p>

                                                <p className="font-semibold text-sm truncate">
                                                    {order.customer_name || "N/A"}
                                                </p>
                                            </div>

                                            <div className="min-w-0">
                                                <p className="text-[10px] text-gray-500">
                                                    Mobile
                                                </p>

                                                <p className="font-semibold text-sm truncate">
                                                    {order.mobile || "N/A"}
                                                </p>
                                            </div>

                                            <div className="col-span-2">
                                                <p className="text-[10px] text-gray-500">
                                                    Address
                                                </p>

                                                <p className="font-semibold text-sm line-clamp-2">
                                                    {order.address || "N/A"}
                                                </p>
                                            </div>

                                        </div>

                                        {/* ORDERED PRODUCTS */}

                                        <div className="mt-3 bg-blue-50 border border-blue-100 rounded-lg p-3 min-w-0">

                                            <div className="flex items-center justify-between gap-2 mb-3">

                                                <h3 className="font-bold text-sm text-gray-800">
                                                    🛒 Ordered Products
                                                </h3>

                                                <span className="shrink-0 bg-blue-100 text-blue-700 text-xs font-bold px-2 py-1 rounded-full">
                                                    {items.length} {items.length === 1 ? "item" : "items"}
                                                </span>

                                            </div>

                                            {items.length === 0 ? (

                                                <p className="text-xs text-gray-500">
                                                    No products saved for this order.
                                                </p>

                                            ) : (

                                                <>

                                                    <div className="max-h-64 overflow-y-auto overscroll-contain pr-2">

                                                        <div className="space-y-3">

                                                            {items.map((item) => (

                                                                <div
                                                                    key={item.id}
                                                                    className="grid grid-cols-[minmax(0,1fr)_auto] gap-3 border-b border-blue-100 last:border-0 pb-3 last:pb-0"
                                                                >

                                                                    <div className="min-w-0 flex items-center gap-3">

                                                                        <button
                                                                            type="button"
                                                                            onClick={() =>
                                                                                openProduct(item.product_id)
                                                                            }
                                                                            disabled={!item.product_id}
                                                                            className="w-14 h-14 shrink-0 rounded-xl overflow-hidden bg-white border border-gray-200 flex items-center justify-center disabled:cursor-default"
                                                                        >
                                                                            {item.image_url ? (

                                                                                <img
                                                                                    src={item.image_url}
                                                                                    alt={item.product_name || "Product"}
                                                                                    loading="lazy"
                                                                                    className="w-full h-full object-cover"
                                                                                />

                                                                            ) : (

                                                                                <span className="text-2xl">
                                                                                    🛒
                                                                                </span>

                                                                            )}
                                                                        </button>

                                                                        <div className="min-w-0">

                                                                            <button
                                                                                type="button"
                                                                                onClick={() =>
                                                                                    openProduct(item.product_id)
                                                                                }
                                                                                disabled={!item.product_id}
                                                                                className="font-semibold text-sm text-gray-800 text-left whitespace-normal break-words hover:text-blue-600 transition disabled:cursor-default"
                                                                            >
                                                                                {item.product_name || "Unnamed Product"}
                                                                            </button>

                                                                            <p className="text-xs text-gray-500 mt-1">
                                                                                ₹{Number(item.price || 0).toFixed(2)}
                                                                                {" × "}
                                                                                {item.quantity}
                                                                            </p>

                                                                        </div>

                                                                    </div>

                                                                    <p className="font-bold text-sm text-gray-900 text-right whitespace-nowrap self-center">
                                                                        ₹{(
                                                                            Number(item.price || 0) *
                                                                            Number(item.quantity || 0)
                                                                        ).toFixed(2)}
                                                                    </p>

                                                                </div>

                                                            ))}

                                                        </div>

                                                    </div>

                                                    <div className="border-t border-blue-200 mt-3 pt-3 flex justify-between items-center gap-3">

                                                        <span className="font-bold text-sm">
                                                            Products Subtotal
                                                        </span>

                                                        <span className="font-extrabold text-green-700 text-sm whitespace-nowrap">
                                                            ₹{itemsSubtotal.toFixed(2)}
                                                        </span>

                                                    </div>

                                                </>

                                            )}

                                        </div>

                                        {/* BILL DETAILS */}

                                        <BillingDetails
                                            order={order}
                                            itemsSubtotal={itemsSubtotal}
                                        />

                                        {/* EXTRA INFO */}

                                        <div className="mt-3 bg-gray-50 rounded-lg p-2.5">

                                            <div className="space-y-2 text-xs">

                                                <div className="flex justify-between gap-3">
                                                    <span className="text-gray-500">
                                                        Payment
                                                    </span>

                                                    <span className="font-semibold text-right">
                                                        {order.payment_method || "Cash on Delivery"}
                                                    </span>
                                                </div>

                                                <div className="flex justify-between gap-3">
                                                    <span className="text-gray-500">
                                                        Status
                                                    </span>

                                                    <span className="font-semibold capitalize">
                                                        {order.status || "pending"}
                                                    </span>
                                                </div>

                                                {order.status === "cancelled" && (

                                                    <div className="bg-red-50 border border-red-200 rounded-lg p-2">

                                                        <p className="text-[10px] text-red-500 font-semibold">
                                                            Cancellation Reason
                                                        </p>

                                                        <p className="text-red-700 font-medium text-xs mt-0.5">
                                                            {order.cancellation_reason || "No reason provided"}
                                                        </p>

                                                        <p className="mt-1 text-[10px] font-bold text-green-700">
                                                            Stock restoration handled by database
                                                        </p>

                                                    </div>

                                                )}

                                                {order.location && (

                                                    <div className="border-t pt-2 mt-2">

                                                        <p className="text-[10px] text-gray-500 mb-1.5">
                                                            Delivery Location
                                                        </p>

                                                        <a
                                                            href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(order.location)}`}
                                                            target="_blank"
                                                            rel="noopener noreferrer"
                                                            className="inline-flex items-center gap-1.5 bg-blue-600 hover:bg-blue-700 text-white px-3 py-2 rounded-lg font-semibold text-xs transition"
                                                        >
                                                            📍 View Live Location
                                                        </a>

                                                    </div>

                                                )}

                                            </div>

                                        </div>

                                    </div>

                                    {/* DETAILS */}

                                    <div className="border-t px-3 py-2.5">

                                        <button
                                            onClick={() =>
                                                setOpenOrder(
                                                    openOrder === order.id
                                                        ? null
                                                        : order.id
                                                )
                                            }
                                            className="text-blue-600 font-semibold text-xs hover:underline"
                                        >
                                            {openOrder === order.id
                                                ? "Hide Details ↑"
                                                : "View Details ↓"}
                                        </button>

                                        {openOrder === order.id && (

                                            <div className="mt-2.5 bg-gray-50 rounded-lg p-2.5">

                                                <div className="space-y-2 text-xs">

                                                    <div className="flex justify-between gap-3">
                                                        <span className="text-gray-500">
                                                            Customer
                                                        </span>

                                                        <span className="font-semibold text-right">
                                                            {order.customer_name || "N/A"}
                                                        </span>
                                                    </div>

                                                    <div className="flex justify-between gap-3">
                                                        <span className="text-gray-500">
                                                            Mobile
                                                        </span>

                                                        <span className="font-semibold text-right">
                                                            {order.mobile || "N/A"}
                                                        </span>
                                                    </div>

                                                    <div className="flex justify-between gap-3">
                                                        <span className="text-gray-500">
                                                            Payment
                                                        </span>

                                                        <span className="font-semibold">
                                                            {order.payment_method || "Cash on Delivery"}
                                                        </span>
                                                    </div>

                                                    <div className="flex justify-between gap-3">
                                                        <span className="text-gray-500">
                                                            Status
                                                        </span>

                                                        <span className="font-semibold capitalize">
                                                            {order.status || "pending"}
                                                        </span>
                                                    </div>

                                                    {order.status === "cancelled" && (

                                                        <div className="mt-2 bg-red-50 border border-red-200 rounded-lg p-2">

                                                            <p className="text-[10px] text-red-500 font-semibold">
                                                                Cancellation Reason
                                                            </p>

                                                            <p className="text-red-700 font-medium text-xs">
                                                                {order.cancellation_reason || "No reason provided"}
                                                            </p>

                                                        </div>

                                                    )}

                                                    <BillingDetails
                                                        order={order}
                                                        itemsSubtotal={itemsSubtotal}
                                                    />

                                                    <div className="border-t pt-2">

                                                        <p className="text-gray-500 mb-1">
                                                            Address
                                                        </p>

                                                        <p className="font-semibold">
                                                            {order.address || "N/A"}
                                                        </p>

                                                    </div>

                                                </div>

                                            </div>

                                        )}

                                    </div>

                                    {/* STATUS + DELETE */}

                                    <div className="border-t bg-gray-50 p-3">

                                        <label className="block text-[11px] font-semibold text-gray-600 mb-1.5">
                                            Update Order Status
                                        </label>

                                        <select
                                            value={order.status || "pending"}
                                            disabled={
                                                updating === order.id ||
                                                order.status === "cancelled"
                                            }
                                            onChange={(e) =>
                                                updateStatus(
                                                    order.id,
                                                    e.target.value
                                                )
                                            }
                                            className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm bg-white outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-gray-100 disabled:cursor-not-allowed"
                                        >
                                            <option value="pending">
                                                Pending
                                            </option>

                                            <option value="confirmed">
                                                Confirmed
                                            </option>

                                            <option value="shipped">
                                                Shipped
                                            </option>

                                            <option value="delivered">
                                                Delivered
                                            </option>

                                            <option value="cancelled">
                                                Cancelled
                                            </option>

                                        </select>

                                        {updating === order.id && (

                                            <p className="text-xs text-blue-600 mt-1.5">
                                                Updating...
                                            </p>

                                        )}

                                        {order.status === "cancelled" && (

                                            <p className="mt-2 text-[11px] font-semibold text-red-600">
                                                This order is cancelled.
                                            </p>

                                        )}

                                        <button
                                            type="button"
                                            onClick={() =>
                                                deleteOrder(order.id)
                                            }
                                            disabled={
                                                updating === order.id ||
                                                order.status !== "cancelled"
                                            }
                                            className="w-full mt-2 bg-red-500 hover:bg-red-600 disabled:bg-gray-300 disabled:text-gray-500 text-white px-3 py-2.5 rounded-lg font-semibold text-sm transition"
                                        >
                                            🗑️ Delete Order
                                        </button>

                                        {order.status !== "cancelled" && (

                                            <p className="mt-1.5 text-[10px] text-gray-500 text-center">
                                                Cancel the order before deleting it.
                                            </p>

                                        )}

                                    </div>

                                </div>

                            );
                        })}

                    </div>

                )}

            </div>

        </main>
    );
}

export default AdminOrders;
