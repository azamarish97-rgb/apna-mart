

import { useEffect, useState } from "react";
import * as XLSX from "xlsx";
import { supabase } from "./supabase";
import { useNavigate } from "react-router-dom";
import { enablePushNotifications } from "./enablePushNotifications";

function AdminOrders() {
    const navigate = useNavigate();

    const [orders, setOrders] = useState([]);
    const [orderItems, setOrderItems] = useState({});
    const [couponUsages, setCouponUsages] = useState({});
    const [loading, setLoading] = useState(true);
    const [updating, setUpdating] = useState(null);
    const [bulkDeleting, setBulkDeleting] = useState(false);
    const [search, setSearch] = useState("");
    const [statusFilter, setStatusFilter] = useState("all");
    const [openOrder, setOpenOrder] = useState(null);

    const [pushLoading, setPushLoading] = useState(false);
    const [pushEnabled, setPushEnabled] = useState(false);

    useEffect(() => {
        fetchOrders();
    }, []);

    // ==========================================
    // ELIGIBLE ORDERS FOR DELETION
    // ==========================================

    const deletableOrders = orders.filter((order) =>
        ["delivered", "cancelled"].includes(order.status)
    );

    // ==========================================
    // FETCH ORDERS
    // ==========================================

    const fetchOrders = async () => {
        try {
            setLoading(true);

            const { data, error } = await supabase
                .from("orders")
                .select("*")
                .order("created_at", { ascending: false });

            if (error) throw error;

            const fetchedOrders = data || [];
            setOrders(fetchedOrders);

            if (!fetchedOrders.length) {
                setOrderItems({});
                setCouponUsages({});
                return;
            }

            const orderIds = fetchedOrders.map((order) => order.id);

            const { data: items, error: itemsError } = await supabase
                .from("order_items")
                .select("*")
                .in("order_id", orderIds)
                .order("created_at", { ascending: true });

            if (itemsError) throw itemsError;

            const { data: usages, error: usageError } = await supabase
                .from("coupon_usages")
                .select("order_id, coupon_id, mobile_normalized")
                .in("order_id", orderIds);

            if (usageError) {
                console.error("COUPON USAGE ERROR:", usageError);
            }

            const groupedUsages = {};

            (usages || []).forEach((usage) => {
                groupedUsages[String(usage.order_id)] = usage;
            });

            setCouponUsages(groupedUsages);

            const productIds = [
                ...new Set(
                    (items || [])
                        .map((item) => item.product_id)
                        .filter(Boolean)
                ),
            ];

            let productImages = {};

            if (productIds.length) {
                const { data: products, error: productsError } =
                    await supabase
                        .from("products")
                        .select("id, image_url")
                        .in("id", productIds);

                if (productsError) {
                    console.error("PRODUCT IMAGE ERROR:", productsError);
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
                    image_url: productImages[item.product_id] || null,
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
    // EXCEL EXPORT
    // ==========================================

    const exportOrdersExcel = () => {
        try {
            if (!orders.length) {
                alert("Export karne ke liye koi order nahi hai.");
                return;
            }

            const orderRows = orders.map((order) => {
                const items = orderItems[String(order.id)] || [];
                const usage = couponUsages[String(order.id)] || {};

                const itemsSubtotal = items.reduce(
                    (sum, item) =>
                        sum +
                        Number(item.price || 0) *
                        Number(item.quantity || 0),
                    0
                );

                const couponDiscount = Number(
                    order.coupon_discount_amount ??
                    order.coupon_discount ??
                    0
                );

                const row = {};

                Object.entries(order).forEach(([key, value]) => {
                    row[key] =
                        value !== null && typeof value === "object"
                            ? JSON.stringify(value)
                            : value ?? "";
                });

                row["Coupon Database ID"] = usage.coupon_id ?? "";
                row["Coupon Mobile"] = usage.mobile_normalized || "";
                row["Coupon Discount"] = couponDiscount;
                row["Items Count"] = items.length;
                row["Products Subtotal"] = Number(itemsSubtotal.toFixed(2));

                return row;
            });

            const itemRows = [];

            orders.forEach((order) => {
                const items = orderItems[String(order.id)] || [];
                const usage = couponUsages[String(order.id)] || {};

                items.forEach((item) => {
                    const price = Number(item.price || 0);
                    const quantity = Number(item.quantity || 0);

                    itemRows.push({
                        "Order ID": order.id,
                        "Order Date": order.created_at || "",
                        "Customer Name": order.customer_name || "",
                        "Customer Mobile": order.mobile || "",
                        "Product ID": item.product_id || "",
                        "Product Name": item.product_name || "",
                        "Price": price,
                        "Quantity": quantity,
                        "Product Total": Number((price * quantity).toFixed(2)),
                        "Coupon Code": order.coupon_code || "",
                        "Coupon ID": usage.coupon_id ?? "",
                        "Coupon Discount": Number(
                            order.coupon_discount_amount ??
                            order.coupon_discount ??
                            0
                        ),
                        "Order Status": order.status || "",
                    });
                });
            });

            const workbook = XLSX.utils.book_new();

            const ordersSheet = XLSX.utils.json_to_sheet(orderRows);
            const productsSheet = XLSX.utils.json_to_sheet(itemRows);

            const setColumnWidths = (sheet) => {
                if (!sheet["!ref"]) return;

                const range = XLSX.utils.decode_range(sheet["!ref"]);
                const widths = [];

                for (let col = range.s.c; col <= range.e.c; col++) {
                    let maxLength = 12;

                    for (let row = range.s.r; row <= range.e.r; row++) {
                        const cellAddress = XLSX.utils.encode_cell({
                            r: row,
                            c: col,
                        });

                        const cell = sheet[cellAddress];

                        if (cell && cell.v !== undefined) {
                            maxLength = Math.max(
                                maxLength,
                                Math.min(String(cell.v).length, 35)
                            );
                        }
                    }

                    widths.push({ wch: Math.min(maxLength + 2, 38) });
                }

                sheet["!cols"] = widths;
            };

            setColumnWidths(ordersSheet);
            setColumnWidths(productsSheet);

            ordersSheet["!freeze"] = {
                xSplit: 0,
                ySplit: 1,
                topLeftCell: "A2",
                activePane: "bottomLeft",
                state: "frozen",
            };

            productsSheet["!freeze"] = {
                xSplit: 0,
                ySplit: 1,
                topLeftCell: "A2",
                activePane: "bottomLeft",
                state: "frozen",
            };

            if (ordersSheet["!ref"]) {
                ordersSheet["!autofilter"] = {
                    ref: ordersSheet["!ref"],
                };
            }

            if (productsSheet["!ref"]) {
                productsSheet["!autofilter"] = {
                    ref: productsSheet["!ref"],
                };
            }

            XLSX.utils.book_append_sheet(workbook, ordersSheet, "All Orders");
            XLSX.utils.book_append_sheet(workbook, productsSheet, "Order Products");

            const date = new Date().toISOString().slice(0, 10);

            XLSX.writeFile(
                workbook,
                `ApnaMart_All_Orders_${date}.xlsx`
            );

            alert(
                `✅ Excel file ready!\n\n${orders.length} orders exported.\n${itemRows.length} product entries exported.\n\nExcel file mein 2 sheets hain.`
            );

        } catch (error) {
            console.error("EXCEL EXPORT ERROR:", error);
            alert(`Excel export failed ❌\n${error.message}`);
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
                `Notification enable nahi hua ❌\n${error?.message || "Unknown error"}`
            );

        } finally {
            setPushLoading(false);
        }
    };

    // ==========================================
    // UPDATE STATUS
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

        if (newStatus === "cancelled") {
            const confirmed = window.confirm(
                `Order #${orderId} cancel karna hai?\n\nStock automatically restore hoga.`
            );

            if (!confirmed) return;
        }

        setUpdating(orderId);

        try {
            if (newStatus === "cancelled") {
                const { error } = await supabase.rpc(
                    "admin_cancel_order",
                    {
                        p_order_id: orderId,
                        p_reason: "Cancelled by admin",
                    }
                );

                if (error) throw error;

                await fetchOrders();

                alert("Order cancelled and stock restored ✅");
                return;
            }

            const { error } = await supabase
                .from("orders")
                .update({ status: newStatus })
                .eq("id", orderId)
                .neq("status", "cancelled");

            if (error) throw error;

            setOrders((current) =>
                current.map((order) =>
                    order.id === orderId
                        ? { ...order, status: newStatus }
                        : order
                )
            );

            alert("Order status updated ✅");

        } catch (error) {
            console.error("STATUS ERROR:", error);
            alert(`Status update failed ❌\n${error.message}`);
            await fetchOrders();

        } finally {
            setUpdating(null);
        }
    };

    // ==========================================
    // INDIVIDUAL DELETE
    // ==========================================

    const deleteOrder = async (orderId) => {
        const currentOrder = orders.find(
            (order) => order.id === orderId
        );

        if (!currentOrder) return;

        if (!["delivered", "cancelled"].includes(currentOrder.status)) {
            alert("Sirf Delivered ya Cancelled order delete kar sakte ho.");
            return;
        }

        const confirmed = window.confirm(
            `Order #${orderId} permanently delete karna hai?\n\nYe action undo nahi hoga.`
        );

        if (!confirmed) return;

        setUpdating(orderId);

        try {
            // Delete related coupon usage records first
            const { error: couponError } = await supabase
                .from("coupon_usages")
                .delete()
                .eq("order_id", orderId);

            if (couponError) throw couponError;

            // Delete order items
            const { error: itemsError } = await supabase
                .from("order_items")
                .delete()
                .eq("order_id", orderId);

            if (itemsError) throw itemsError;

            // Delete main order
            const { error } = await supabase
                .from("orders")
                .delete()
                .eq("id", orderId)
                .in("status", ["delivered", "cancelled"]);

            if (error) throw error;

            setOrders((current) =>
                current.filter((order) => order.id !== orderId)
            );

            setOrderItems((current) => {
                const updated = { ...current };
                delete updated[String(orderId)];
                return updated;
            });

            setCouponUsages((current) => {
                const updated = { ...current };
                delete updated[String(orderId)];
                return updated;
            });

            if (openOrder === orderId) setOpenOrder(null);

            alert("Order deleted successfully 🗑️");

        } catch (error) {
            console.error("DELETE ERROR:", error);
            alert(
                `Order delete failed ❌\n\n${error.message}\n\nSupabase DELETE permission ya foreign key restriction check karein.`
            );

            await fetchOrders();

        } finally {
            setUpdating(null);
        }
    };

    // ==========================================
    // BULK DELETE DELIVERED + CANCELLED
    // ==========================================

    const deleteAllCompletedOrders = async () => {
        const eligibleOrders = orders.filter((order) =>
            ["delivered", "cancelled"].includes(order.status)
        );

        if (!eligibleOrders.length) {
            alert("Koi Delivered ya Cancelled order available nahi hai.");
            return;
        }

        const confirmed = window.confirm(
            `⚠️ PERMANENT BULK DELETE\n\n` +
            `${eligibleOrders.length} orders delete honge:\n\n` +
            `Delivered: ${eligibleOrders.filter((o) => o.status === "delivered").length}\n` +
            `Cancelled: ${eligibleOrders.filter((o) => o.status === "cancelled").length}\n\n` +
            `In orders ke products aur coupon usage records bhi delete honge.\n\n` +
            `Kya aap sure ho? Ye action undo nahi hoga.`
        );

        if (!confirmed) return;

        setBulkDeleting(true);

        try {
            const ids = eligibleOrders.map((order) => order.id);

            // Delete coupon usage records
            const { error: couponError } = await supabase
                .from("coupon_usages")
                .delete()
                .in("order_id", ids);

            if (couponError) throw couponError;

            // Delete order items
            const { error: itemsError } = await supabase
                .from("order_items")
                .delete()
                .in("order_id", ids);

            if (itemsError) throw itemsError;

            // Delete only delivered and cancelled orders
            const { data: deletedOrders, error } = await supabase
                .from("orders")
                .delete()
                .in("id", ids)
                .in("status", ["delivered", "cancelled"])
                .select("id");

            if (error) throw error;

            const deletedIds = (deletedOrders || []).map(
                (order) => order.id
            );

            const deletedIdSet = new Set(deletedIds);

            setOrders((current) =>
                current.filter((order) => !deletedIdSet.has(order.id))
            );

            setOrderItems((current) => {
                const updated = { ...current };

                deletedIds.forEach((id) => {
                    delete updated[String(id)];
                });

                return updated;
            });

            setCouponUsages((current) => {
                const updated = { ...current };

                deletedIds.forEach((id) => {
                    delete updated[String(id)];
                });

                return updated;
            });

            if (deletedIdSet.has(openOrder)) {
                setOpenOrder(null);
            }

            alert(
                `✅ Bulk delete completed!\n\n${deletedIds.length} orders deleted successfully.`
            );

            await fetchOrders();

        } catch (error) {
            console.error("BULK DELETE ERROR:", error);

            alert(
                `Bulk delete failed ❌\n\n${error.message}\n\nSupabase DELETE permissions aur foreign key restrictions check karein.`
            );

            await fetchOrders();

        } finally {
            setBulkDeleting(false);
        }
    };

    // ==========================================
    // LOGOUT
    // ==========================================

    const handleLogout = async () => {
        const { error } = await supabase.auth.signOut();

        if (error) {
            alert("Logout failed ❌");
            return;
        }

        navigate("/admin-login");
    };

    // ==========================================
    // STATUS COLORS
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

    const openProduct = (productId) => {
        if (productId) navigate(`/product/${productId}`);
    };

    // ==========================================
    // BILL DETAILS
    // ==========================================

    const BillingDetails = ({ order, itemsSubtotal }) => {
        const mrp = Number(order.mrp_total ?? itemsSubtotal);
        const productDiscount = Number(order.discount_amount ?? 0);

        const couponDiscount = Number(
            order.coupon_discount_amount ??
            order.coupon_discount ??
            0
        );

        const delivery = Number(order.delivery_charge ?? 0);
        const handling = Number(order.handling_fee ?? 0);

        const hasSavedBill =
            order.mrp_total !== null &&
            order.mrp_total !== undefined;

        return (
            <div className="bg-gray-50 rounded-lg p-3">
                <h3 className="font-bold text-xs mb-3">
                    🧾 Bill Details
                </h3>

                <div className="space-y-2 text-[11px]">
                    <div className="flex justify-between gap-2">
                        <span className="text-gray-500">MRP Total</span>
                        <span className="font-semibold">₹{mrp.toFixed(2)}</span>
                    </div>

                    <div className="flex justify-between gap-2">
                        <span className="text-gray-500">Product Discount</span>
                        <span className="font-semibold text-green-600">
                            -₹{productDiscount.toFixed(2)}
                        </span>
                    </div>

                    <div className="flex justify-between gap-2">
                        <span className="text-gray-500">Products Subtotal</span>
                        <span className="font-semibold">
                            ₹{(
                                hasSavedBill
                                    ? mrp - productDiscount
                                    : itemsSubtotal
                            ).toFixed(2)}
                        </span>
                    </div>

                    <div className="rounded-lg bg-green-50 border border-green-200 p-2">
                        <div className="flex justify-between gap-2">
                            <span className="font-bold text-green-800">
                                🎟️ Coupon Discount
                            </span>
                            <span className="font-black text-green-700">
                                -₹{couponDiscount.toFixed(2)}
                            </span>
                        </div>

                        <p className="text-[10px] text-green-800 mt-1">
                            Coupon: {order.coupon_code || "Not used"}
                        </p>
                    </div>

                    <div className="flex justify-between gap-2">
                        <span className="text-gray-500">Delivery Charge</span>
                        <span className="font-semibold">
                            {delivery === 0 ? "FREE" : `₹${delivery.toFixed(2)}`}
                        </span>
                    </div>

                    <div className="flex justify-between gap-2">
                        <span className="text-gray-500">Handling Fee</span>
                        <span className="font-semibold">
                            ₹{handling.toFixed(2)}
                        </span>
                    </div>

                    <div className="border-t pt-2 flex justify-between gap-2">
                        <span className="font-bold text-sm">Final Amount</span>
                        <span className="font-black text-green-700 text-sm">
                            ₹{Number(order.total_amount || 0).toFixed(2)}
                        </span>
                    </div>

                    {!hasSavedBill && (
                        <p className="text-[10px] text-orange-600">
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
        const usage = couponUsages[String(order.id)];

        const matchesSearch =
            String(order.id).toLowerCase().includes(searchText) ||
            String(order.customer_name || "").toLowerCase().includes(searchText) ||
            String(order.mobile || "").toLowerCase().includes(searchText) ||
            String(order.coupon_code || "").toLowerCase().includes(searchText) ||
            String(usage?.coupon_id || "").includes(searchText);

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
            <main className="min-h-screen bg-gray-50 flex items-center justify-center">
                <div className="text-center">
                    <div className="w-10 h-10 border-4 border-blue-200 border-t-blue-600 rounded-full animate-spin mx-auto" />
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
        <main className="min-h-screen bg-gray-50 px-2 sm:px-4 py-3 sm:py-5">
            <div className="max-w-[2200px] mx-auto">

                {/* HEADER */}

                <div className="bg-white rounded-xl shadow-sm p-3 sm:p-4 mb-4">
                    <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-3">

                        <div>
                            <p className="text-xs text-blue-600 font-semibold">
                                APNAMART ADMIN
                            </p>

                            <h1 className="text-xl sm:text-2xl font-bold mt-0.5">
                                Orders Dashboard 📦
                            </h1>

                            <p className="text-gray-500 text-xs mt-1">
                                Manage all customer orders
                            </p>
                        </div>

                        <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2">

                            <button
                                onClick={exportOrdersExcel}
                                disabled={!orders.length}
                                className="col-span-2 sm:col-span-1 bg-emerald-600 hover:bg-emerald-700 disabled:bg-gray-300 text-white px-4 py-2.5 rounded-lg font-bold text-sm"
                            >
                                📊 Export Excel (.xlsx)
                            </button>

                            <button
                                onClick={handleEnableNotifications}
                                disabled={pushLoading}
                                className={`px-3 py-2.5 rounded-lg font-semibold text-xs ${pushEnabled
                                        ? "bg-green-600 text-white"
                                        : "bg-orange-500 text-white"
                                    }`}
                            >
                                {pushLoading
                                    ? "Enabling..."
                                    : pushEnabled
                                        ? "🔔 Notifications ON"
                                        : "🔔 Enable Notifications"}
                            </button>

                            <button
                                onClick={() => navigate("/admin/dashboard")}
                                className="bg-green-600 hover:bg-green-700 text-white px-3 py-2.5 rounded-lg font-semibold text-xs"
                            >
                                🛠️ Product Dashboard
                            </button>

                            <button
                                onClick={handleLogout}
                                className="bg-red-500 hover:bg-red-600 text-white px-3 py-2.5 rounded-lg font-semibold text-xs"
                            >
                                Logout 🚪
                            </button>

                        </div>
                    </div>

                    <p className="text-[10px] text-gray-500 mt-3">
                        Excel workbook contains All Orders and Order Products sheets.
                    </p>
                </div>

                {/* STATS */}

                <div className="grid grid-cols-2 md:grid-cols-4 gap-2 mb-4">

                    <div className="bg-white rounded-xl p-3 shadow-sm">
                        <p className="text-gray-500 text-xs">Total Orders</p>
                        <p className="text-2xl font-bold">{orders.length}</p>
                    </div>

                    <div className="bg-white rounded-xl p-3 shadow-sm">
                        <p className="text-gray-500 text-xs">Pending</p>
                        <p className="text-2xl font-bold text-yellow-600">
                            {orders.filter((o) => o.status === "pending").length}
                        </p>
                    </div>

                    <div className="bg-white rounded-xl p-3 shadow-sm">
                        <p className="text-gray-500 text-xs">Shipped</p>
                        <p className="text-2xl font-bold text-purple-600">
                            {orders.filter((o) => o.status === "shipped").length}
                        </p>
                    </div>

                    <div className="bg-white rounded-xl p-3 shadow-sm">
                        <p className="text-gray-500 text-xs">Delivered</p>
                        <p className="text-2xl font-bold text-green-600">
                            {orders.filter((o) => o.status === "delivered").length}
                        </p>
                    </div>

                </div>

                {/* BULK DELETE PANEL */}

                <div className="bg-white rounded-xl shadow-sm border border-red-100 p-3 mb-4">
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">

                        <div>
                            <h2 className="font-bold text-sm text-gray-800">
                                🗑️ Completed Orders Cleanup
                            </h2>

                            <p className="text-xs text-gray-500 mt-1">
                                Delivered: {orders.filter((o) => o.status === "delivered").length}
                                {" · "}
                                Cancelled: {orders.filter((o) => o.status === "cancelled").length}
                            </p>

                            <p className="text-[10px] text-gray-400 mt-1">
                                Pending, Confirmed aur Shipped orders delete nahi honge.
                            </p>
                        </div>

                        <button
                            type="button"
                            onClick={deleteAllCompletedOrders}
                            disabled={bulkDeleting || deletableOrders.length === 0}
                            className="bg-red-600 hover:bg-red-700 disabled:bg-gray-300 disabled:cursor-not-allowed text-white px-4 py-3 rounded-lg font-bold text-xs"
                        >
                            {bulkDeleting
                                ? "Deleting Orders..."
                                : `🗑️ Delete All (${deletableOrders.length}) Delivered + Cancelled`}
                        </button>

                    </div>
                </div>

                {/* SEARCH */}

                <div className="bg-white rounded-xl shadow-sm p-3 mb-4">
                    <div className="flex flex-col sm:flex-row gap-2">

                        <input
                            type="text"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder="Search order, name, mobile, coupon or coupon ID..."
                            className="flex-1 border border-gray-200 rounded-lg px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-blue-500"
                        />

                        <select
                            value={statusFilter}
                            onChange={(e) => setStatusFilter(e.target.value)}
                            className="sm:w-44 border border-gray-200 rounded-lg px-3 py-2.5 text-sm bg-white"
                        >
                            <option value="all">All Status</option>
                            <option value="pending">Pending</option>
                            <option value="confirmed">Confirmed</option>
                            <option value="shipped">Shipped</option>
                            <option value="delivered">Delivered</option>
                            <option value="cancelled">Cancelled</option>
                        </select>

                    </div>

                    <div className="flex justify-between items-center mt-2">
                        <p className="text-xs text-gray-500">
                            Showing {filteredOrders.length} of {orders.length} orders
                        </p>

                        <button
                            onClick={fetchOrders}
                            disabled={bulkDeleting}
                            className="text-xs text-blue-600 font-semibold disabled:text-gray-400"
                        >
                            ↻ Refresh
                        </button>
                    </div>
                </div>

                {/* ORDER CARDS */}

                {filteredOrders.length === 0 ? (

                    <div className="bg-white rounded-xl p-8 text-center">
                        <div className="text-5xl">📦</div>
                        <h2 className="font-bold mt-3">No Orders Found</h2>
                        <p className="text-gray-500 text-sm mt-1">
                            Try changing your search or filter.
                        </p>
                    </div>

                ) : (

                    <div className="
                        grid
                        grid-cols-1
                        sm:grid-cols-2
                        lg:grid-cols-3
                        xl:grid-cols-4
                        2xl:grid-cols-6
                        min-[1900px]:grid-cols-8
                        gap-2
                        items-start
                    ">

                        {filteredOrders.map((order) => {
                            const items = orderItems[String(order.id)] || [];
                            const usage = couponUsages[String(order.id)] || null;

                            const itemsSubtotal = items.reduce(
                                (sum, item) =>
                                    sum +
                                    Number(item.price || 0) *
                                    Number(item.quantity || 0),
                                0
                            );

                            const couponDiscount = Number(
                                order.coupon_discount_amount ??
                                order.coupon_discount ??
                                0
                            );

                            const hasCoupon =
                                couponDiscount > 0 ||
                                Boolean(order.coupon_code) ||
                                Boolean(usage);

                            const isExpanded = openOrder === order.id;

                            return (
                                <div
                                    key={order.id}
                                    className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden min-w-0"
                                >

                                    {/* COMPACT HEADER */}

                                    <div className="p-2.5 border-b">
                                        <div className="flex justify-between items-start gap-2">
                                            <div className="min-w-0">
                                                <p className="text-[9px] text-gray-500 font-bold">
                                                    ORDER ID
                                                </p>
                                                <h2 className="text-sm font-extrabold">
                                                    #{order.id}
                                                </h2>
                                            </div>

                                            <span className={`px-2 py-1 rounded-full text-[9px] font-bold capitalize ${getStatusStyle(order.status)}`}>
                                                {order.status || "pending"}
                                            </span>
                                        </div>

                                        <p className="text-[9px] text-gray-500 mt-1">
                                            {order.created_at
                                                ? new Date(order.created_at).toLocaleString("en-IN")
                                                : "Date unavailable"}
                                        </p>
                                    </div>

                                    {/* COMPACT CUSTOMER */}

                                    <div className="p-2.5 space-y-2">

                                        <div>
                                            <p className="text-[9px] text-gray-500">Customer</p>
                                            <p className="font-bold text-xs truncate">
                                                {order.customer_name || "N/A"}
                                            </p>
                                        </div>

                                        <div>
                                            <p className="text-[9px] text-gray-500">Mobile</p>
                                            <p className="font-semibold text-xs truncate">
                                                {order.mobile || "N/A"}
                                            </p>
                                        </div>

                                        <div>
                                            <p className="text-[9px] text-gray-500">Address</p>
                                            <p className="text-[10px] text-gray-700 line-clamp-2">
                                                {order.address || "N/A"}
                                            </p>
                                        </div>

                                        {/* COUPON SUMMARY */}

                                        <div className={`rounded-lg p-2 border ${hasCoupon
                                                ? "bg-green-50 border-green-200"
                                                : "bg-gray-50 border-gray-200"
                                            }`}>
                                            <div className="flex justify-between items-center">
                                                <span className="text-[10px] font-bold">
                                                    🎟️ Coupon
                                                </span>
                                                <span className="text-[9px] font-bold">
                                                    {hasCoupon ? "APPLIED" : "NOT USED"}
                                                </span>
                                            </div>

                                            {hasCoupon && (
                                                <>
                                                    <p className="text-[10px] font-black text-green-800 mt-1 truncate">
                                                        {order.coupon_code || "Code unavailable"}
                                                    </p>

                                                    <div className="flex justify-between gap-1 mt-1">
                                                        <span className="text-[9px] text-gray-600">
                                                            ID: {usage?.coupon_id ?? "N/A"}
                                                        </span>
                                                        <span className="text-[10px] font-extrabold text-green-700">
                                                            -₹{couponDiscount.toFixed(2)}
                                                        </span>
                                                    </div>
                                                </>
                                            )}
                                        </div>

                                        {/* TOTAL */}

                                        <div className="rounded-lg bg-blue-50 border border-blue-100 p-2">
                                            <div className="flex justify-between text-[10px]">
                                                <span className="text-gray-600">Products</span>
                                                <span className="font-bold">{items.length} items</span>
                                            </div>

                                            <div className="flex justify-between text-[10px] mt-1">
                                                <span className="text-gray-600">Payment</span>
                                                <span className="font-bold">
                                                    {order.payment_method || "COD"}
                                                </span>
                                            </div>

                                            <div className="border-t border-blue-200 mt-2 pt-2 flex justify-between items-center">
                                                <span className="text-[11px] font-bold">Final Amount</span>
                                                <span className="text-sm font-black text-green-700">
                                                    ₹{Number(order.total_amount || 0).toFixed(2)}
                                                </span>
                                            </div>
                                        </div>

                                    </div>

                                    {/* SEE MORE */}

                                    <div className="border-t px-2.5 py-2">
                                        <button
                                            type="button"
                                            onClick={() =>
                                                setOpenOrder(isExpanded ? null : order.id)
                                            }
                                            className={`w-full rounded-lg py-2 text-xs font-bold ${isExpanded
                                                    ? "bg-gray-100 text-gray-700"
                                                    : "bg-blue-600 text-white hover:bg-blue-700"
                                                }`}
                                        >
                                            {isExpanded ? "▲ See Less" : "▼ See More"}
                                        </button>
                                    </div>

                                    {/* DETAILS */}

                                    {isExpanded && (
                                        <div className="max-h-[380px] overflow-y-auto overscroll-contain border-t p-2.5 space-y-3 scrollbar-thin">

                                            {/* CUSTOMER DETAILS */}

                                            <div className="bg-gray-50 rounded-lg p-2.5">
                                                <h3 className="font-bold text-xs mb-2">
                                                    👤 Customer Details
                                                </h3>

                                                <div className="space-y-2 text-[11px]">
                                                    <div>
                                                        <p className="text-gray-500 text-[9px]">Name</p>
                                                        <p className="font-semibold break-words">
                                                            {order.customer_name || "N/A"}
                                                        </p>
                                                    </div>

                                                    <div>
                                                        <p className="text-gray-500 text-[9px]">Mobile</p>
                                                        <p className="font-semibold break-all">
                                                            {order.mobile || "N/A"}
                                                        </p>
                                                    </div>

                                                    <div>
                                                        <p className="text-gray-500 text-[9px]">Full Address</p>
                                                        <p className="font-semibold break-words">
                                                            {order.address || "N/A"}
                                                        </p>
                                                    </div>

                                                    <div>
                                                        <p className="text-gray-500 text-[9px]">Payment</p>
                                                        <p className="font-semibold">
                                                            {order.payment_method || "Cash on Delivery"}
                                                        </p>
                                                    </div>
                                                </div>
                                            </div>

                                            {/* COUPON DETAILS */}

                                            <div className="rounded-lg border border-green-200 bg-green-50 p-2.5">
                                                <h3 className="font-bold text-xs text-green-900 mb-2">
                                                    🎟️ Coupon Information
                                                </h3>

                                                {hasCoupon ? (
                                                    <div className="space-y-2 text-[11px]">
                                                        <div className="flex justify-between gap-2">
                                                            <span>Coupon Code</span>
                                                            <span className="font-black text-green-800">
                                                                {order.coupon_code || "Unavailable"}
                                                            </span>
                                                        </div>

                                                        <div className="flex justify-between gap-2">
                                                            <span>Coupon Database ID</span>
                                                            <span className="font-bold">
                                                                {usage?.coupon_id ?? "Not recorded"}
                                                            </span>
                                                        </div>

                                                        <div className="flex justify-between gap-2">
                                                            <span>Customer Mobile</span>
                                                            <span className="font-semibold break-all text-right">
                                                                {usage?.mobile_normalized || order.mobile || "N/A"}
                                                            </span>
                                                        </div>

                                                        <div className="border-t border-green-200 pt-2 flex justify-between">
                                                            <span className="font-bold">Coupon Discount</span>
                                                            <span className="font-black text-green-700">
                                                                -₹{couponDiscount.toFixed(2)}
                                                            </span>
                                                        </div>
                                                    </div>
                                                ) : (
                                                    <p className="text-[10px] text-gray-500">
                                                        No coupon applied.
                                                    </p>
                                                )}
                                            </div>

                                            {/* PRODUCTS */}

                                            <div className="bg-blue-50 border border-blue-100 rounded-lg p-2.5">
                                                <div className="flex justify-between items-center mb-3">
                                                    <h3 className="font-bold text-xs">
                                                        🛒 Ordered Products
                                                    </h3>
                                                    <span className="text-[10px] font-bold bg-blue-100 text-blue-700 px-2 py-1 rounded-full">
                                                        {items.length} items
                                                    </span>
                                                </div>

                                                {items.length === 0 ? (
                                                    <p className="text-[10px] text-gray-500">
                                                        No products saved.
                                                    </p>
                                                ) : (
                                                    <>
                                                        <div className="max-h-[240px] overflow-y-auto overscroll-contain pr-1 space-y-3 scrollbar-thin">
                                                            {items.map((item) => (
                                                                <div
                                                                    key={item.id}
                                                                    className="flex items-center gap-2 border-b border-blue-100 last:border-0 pb-2 last:pb-0"
                                                                >
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => openProduct(item.product_id)}
                                                                        disabled={!item.product_id}
                                                                        className="w-11 h-11 shrink-0 rounded-lg overflow-hidden bg-white border flex items-center justify-center"
                                                                    >
                                                                        {item.image_url ? (
                                                                            <img
                                                                                src={item.image_url}
                                                                                alt={item.product_name || "Product"}
                                                                                loading="lazy"
                                                                                className="w-full h-full object-cover"
                                                                            />
                                                                        ) : (
                                                                            <span>🛒</span>
                                                                        )}
                                                                    </button>

                                                                    <div className="min-w-0 flex-1">
                                                                        <button
                                                                            type="button"
                                                                            onClick={() => openProduct(item.product_id)}
                                                                            disabled={!item.product_id}
                                                                            className="font-semibold text-[10px] text-left break-words"
                                                                        >
                                                                            {item.product_name || "Unnamed Product"}
                                                                        </button>

                                                                        <p className="text-[9px] text-gray-500 mt-1">
                                                                            ₹{Number(item.price || 0).toFixed(2)}
                                                                            {" × "}
                                                                            {item.quantity}
                                                                        </p>
                                                                    </div>

                                                                    <p className="font-bold text-[10px] whitespace-nowrap">
                                                                        ₹{(
                                                                            Number(item.price || 0) *
                                                                            Number(item.quantity || 0)
                                                                        ).toFixed(2)}
                                                                    </p>
                                                                </div>
                                                            ))}
                                                        </div>

                                                        <div className="border-t border-blue-200 mt-3 pt-2 flex justify-between">
                                                            <span className="font-bold text-xs">
                                                                Products Subtotal
                                                            </span>
                                                            <span className="font-extrabold text-green-700 text-xs">
                                                                ₹{itemsSubtotal.toFixed(2)}
                                                            </span>
                                                        </div>
                                                    </>
                                                )}
                                            </div>

                                            {/* BILL */}

                                            <BillingDetails
                                                order={order}
                                                itemsSubtotal={itemsSubtotal}
                                            />

                                            {/* LOCATION */}

                                            {order.location && (
                                                <div className="bg-gray-50 rounded-lg p-2.5">
                                                    <p className="text-[10px] font-bold mb-2">
                                                        📍 Delivery Location
                                                    </p>

                                                    <a
                                                        href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(order.location)}`}
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                        className="inline-flex bg-blue-600 text-white px-3 py-2 rounded-lg text-[10px] font-semibold"
                                                    >
                                                        View Location
                                                    </a>
                                                </div>
                                            )}

                                            {/* CANCELLATION */}

                                            {order.status === "cancelled" && (
                                                <div className="bg-red-50 border border-red-200 rounded-lg p-2.5">
                                                    <p className="text-[9px] text-red-500 font-semibold">
                                                        Cancellation Reason
                                                    </p>
                                                    <p className="text-red-700 text-xs mt-1">
                                                        {order.cancellation_reason || "No reason provided"}
                                                    </p>
                                                </div>
                                            )}

                                        </div>
                                    )}

                                    {/* STATUS AND DELETE */}

                                    <div className="border-t bg-gray-50 p-2.5">
                                        <label className="block text-[10px] font-semibold text-gray-600 mb-1.5">
                                            Update Order Status
                                        </label>

                                        <select
                                            value={order.status || "pending"}
                                            disabled={
                                                updating === order.id ||
                                                bulkDeleting ||
                                                order.status === "cancelled"
                                            }
                                            onChange={(e) =>
                                                updateStatus(order.id, e.target.value)
                                            }
                                            className="w-full border border-gray-300 rounded-lg px-2 py-2 text-xs bg-white disabled:bg-gray-100"
                                        >
                                            <option value="pending">Pending</option>
                                            <option value="confirmed">Confirmed</option>
                                            <option value="shipped">Shipped</option>
                                            <option value="delivered">Delivered</option>
                                            <option value="cancelled">Cancelled</option>
                                        </select>

                                        {updating === order.id && (
                                            <p className="text-[10px] text-blue-600 mt-1">
                                                Updating...
                                            </p>
                                        )}

                                        {["delivered", "cancelled"].includes(order.status) && (
                                            <button
                                                type="button"
                                                onClick={() => deleteOrder(order.id)}
                                                disabled={updating === order.id || bulkDeleting}
                                                className="w-full mt-2 bg-red-500 hover:bg-red-600 disabled:bg-gray-300 disabled:text-gray-500 text-white px-2 py-2 rounded-lg font-semibold text-xs"
                                            >
                                                🗑️ Delete Order
                                            </button>
                                        )}

                                        {!["delivered", "cancelled"].includes(order.status) && (
                                            <p className="mt-1 text-[9px] text-gray-500 text-center">
                                                Delete option available after Delivered or Cancelled.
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
