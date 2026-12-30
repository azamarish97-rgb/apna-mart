

import { useEffect, useState } from "react";
import {
    Link,
    useParams,
    useNavigate,
    useSearchParams
} from "react-router-dom";

import { supabase } from "./supabase";
import Footer from "./Footer";

function OrderDetails() {

    const { id } = useParams();
    const [searchParams] = useSearchParams();
    const navigate = useNavigate();

    const isGuest = searchParams.get("guest") === "1";

    const [order, setOrder] = useState(null);
    const [items, setItems] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    // =====================================
    // FETCH ORDER DETAILS
    // =====================================

    useEffect(() => {
        fetchOrderDetails();
    }, [id, isGuest]);

    const fetchOrderDetails = async () => {

        setLoading(true);
        setError("");
        setOrder(null);
        setItems([]);

        try {

            // =================================
            // GUEST ORDER
            // =================================

            if (isGuest) {

                const savedOrders = JSON.parse(
                    localStorage.getItem("apnaMartGuestOrders") || "[]"
                );

                const guestOrder = savedOrders.find(
                    item => String(item.order_id) === String(id)
                );

                if (!guestOrder?.token) {
                    throw new Error(
                        "Guest order access nahi mila. Isi browser se order open karein."
                    );
                }

                const { data, error } = await supabase.rpc(
                    "get_my_guest_orders",
                    {
                        p_guest_tokens: [
                            {
                                order_id: Number(id),
                                token: guestOrder.token
                            }
                        ]
                    }
                );

                if (error) throw error;

                const guestData = Array.isArray(data) ? data[0] : null;

                if (!guestData) {
                    throw new Error("Guest order nahi mila.");
                }

                setOrder(guestData);
                setItems(guestData.items || []);

            }

            // =================================
            // LOGIN ORDER
            // =================================

            else {

                const {
                    data: sessionData,
                    error: sessionError
                } = await supabase.auth.getSession();

                if (sessionError) throw sessionError;

                const user = sessionData?.session?.user;

                if (!user) {
                    throw new Error("Please login to view this order.");
                }

                const { data: orderData, error: orderError } =
                    await supabase
                        .from("orders")
                        .select("*")
                        .eq("id", id)
                        .eq("user_id", user.id)
                        .maybeSingle();

                if (orderError) throw orderError;

                if (!orderData) {
                    throw new Error("Order not found.");
                }

                const { data: itemData, error: itemError } =
                    await supabase
                        .from("order_items")
                        .select("*")
                        .eq("order_id", id);

                if (itemError) throw itemError;

                const productIds = [
                    ...new Set(
                        (itemData || [])
                            .map(item => item.product_id)
                            .filter(Boolean)
                    )
                ];

                let products = [];

                if (productIds.length > 0) {

                    const {
                        data: productData,
                        error: productError
                    } = await supabase
                        .from("products")
                        .select("id, image_url")
                        .in("id", productIds);

                    if (productError) throw productError;

                    products = productData || [];
                }

                const finalItems = (itemData || []).map(item => ({

                    ...item,

                    image_url:
                        products.find(
                            product =>
                                String(product.id) ===
                                String(item.product_id)
                        )?.image_url || ""

                }));

                setOrder(orderData);
                setItems(finalItems);

            }

        } catch (err) {

            console.error("ORDER DETAILS ERROR:", err);

            setError(
                err.message || "Something went wrong."
            );

        } finally {

            setLoading(false);

        }
    };

    // =====================================
    // STATUS
    // =====================================

    const statusSteps = [
        "Placed",
        "Confirmed",
        "Out for delivery",
        "Delivered"
    ];

    const getStatusIndex = (status) => {

        const value = (status || "").toLowerCase();

        if (value === "delivered") return 3;

        if (
            value === "out for delivery" ||
            value === "shipped"
        ) return 2;

        if (
            value === "confirmed" ||
            value === "processing"
        ) return 1;

        if (value === "cancelled") return -1;

        return 0;
    };

    const formatDate = (date) => {

        if (!date) return "";

        return new Date(date).toLocaleString("en-IN", {
            dateStyle: "medium",
            timeStyle: "short"
        });

    };

    // =====================================
    // LOADING
    // =====================================

    if (loading) {

        return (
            <div className="min-h-screen bg-gray-50 flex items-center justify-center">

                <div className="text-center">

                    <div className="w-12 h-12 border-4 border-green-200 border-t-green-600 rounded-full animate-spin mx-auto"></div>

                    <p className="text-gray-600 font-semibold mt-4">
                        Loading order details...
                    </p>

                </div>

            </div>
        );

    }

    // =====================================
    // ERROR
    // =====================================

    if (error || !order) {

        return (
            <div className="min-h-screen bg-gray-50 flex flex-col items-center justify-center px-4 text-center">

                <div className="text-6xl mb-4">
                    📦
                </div>

                <h2 className="text-xl font-bold text-gray-800">
                    Order not found
                </h2>

                <p className="text-gray-500 mt-2 max-w-md">
                    {error || "Order details could not be loaded."}
                </p>

                <button
                    onClick={() => navigate("/myorders")}
                    className="mt-5 bg-green-600 hover:bg-green-700 text-white px-5 py-3 rounded-xl font-bold"
                >
                    ← Back to My Orders
                </button>

            </div>
        );

    }

    // =====================================
    // CALCULATIONS
    // =====================================

    const statusIndex = getStatusIndex(order.status);

    const isCancelled =
        (order.status || "").toLowerCase() === "cancelled";

    const itemTotal = items.reduce(
        (sum, item) =>
            sum +
            Number(item.price || 0) *
            Number(item.quantity || 0),
        0
    );

    // =====================================
    // MAIN UI
    // =====================================

    return (

        <main className="min-h-screen bg-gray-50">

            <div className="max-w-4xl mx-auto px-3 sm:px-5 py-6">

                {/* BACK BUTTON */}

                <button
                    onClick={() => navigate(-1)}
                    className="mb-5 flex items-center gap-2 bg-white hover:bg-green-50 border border-gray-200 text-gray-700 px-4 py-2.5 rounded-xl font-semibold shadow-sm transition"
                >
                    <span>←</span>
                    Back to My Orders
                </button>

                {/* =================================
                    ORDER HEADER
                ================================= */}

                <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-4 sm:p-6 mb-5">

                    <div className="flex flex-wrap justify-between items-start gap-3">

                        <div>

                            <h1 className="text-xl sm:text-2xl font-extrabold text-gray-900">
                                Order Details 📦
                            </h1>

                            <p className="text-sm text-gray-500 mt-2">
                                Order ID: #{order.id}
                            </p>

                            <p className="text-xs sm:text-sm text-gray-500 mt-1">
                                {formatDate(order.created_at)}
                            </p>

                        </div>

                        <span
                            className={`px-3 py-1.5 rounded-full text-xs sm:text-sm font-bold capitalize ${isCancelled
                                    ? "bg-red-100 text-red-700"
                                    : "bg-green-100 text-green-700"
                                }`}
                        >
                            {order.status || "Placed"}
                        </span>

                    </div>

                    {isGuest && (

                        <div className="mt-4 inline-flex bg-orange-50 text-orange-700 border border-orange-100 px-3 py-2 rounded-lg text-xs font-semibold">
                            🛒 Guest Order · This Browser
                        </div>

                    )}

                </div>

                {/* =================================
                    ORDER PROGRESS
                ================================= */}

                <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-4 sm:p-6 mb-5">

                    <h2 className="font-bold text-gray-800 mb-6">
                        Order Status
                    </h2>

                    {isCancelled ? (

                        <div className="bg-red-50 text-red-700 p-3 rounded-xl text-sm font-semibold">
                            ❌ This order has been cancelled.
                        </div>

                    ) : (

                        <div className="grid grid-cols-4 gap-2">

                            {statusSteps.map((step, index) => (

                                <div
                                    key={step}
                                    className="text-center"
                                >

                                    <div
                                        className={`w-8 h-8 sm:w-10 sm:h-10 mx-auto rounded-full flex items-center justify-center text-xs sm:text-sm font-bold ${index <= statusIndex
                                                ? "bg-green-600 text-white"
                                                : "bg-gray-200 text-gray-500"
                                            }`}
                                    >
                                        {index < statusIndex
                                            ? "✓"
                                            : index + 1}
                                    </div>

                                    <p className="text-[9px] sm:text-xs mt-2 text-gray-600 font-medium">
                                        {step}
                                    </p>

                                </div>

                            ))}

                        </div>

                    )}

                </div>

                {/* =================================
                    PRODUCTS WITH SCROLLBAR
                ================================= */}

                <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-4 sm:p-6 mb-5">

                    {/* PRODUCTS HEADER */}

                    <div className="flex justify-between items-center gap-2 mb-4">

                        <h2 className="font-bold text-gray-800 text-base sm:text-lg">
                            Ordered Products
                        </h2>

                        <span className="bg-green-100 text-green-700 px-3 py-1 rounded-full text-xs font-bold">
                            {items.length} Items
                        </span>

                    </div>

                    {/* SCROLL AREA */}

                    {items.length > 0 ? (

                        <div
                            className="
                                max-h-[350px]
                                sm:max-h-[450px]
                                overflow-y-auto
                                pr-2
                                space-y-3
                                overscroll-contain
                                [&::-webkit-scrollbar]:w-2
                                [&::-webkit-scrollbar-track]:bg-gray-100
                                [&::-webkit-scrollbar-track]:rounded-full
                                [&::-webkit-scrollbar-thumb]:bg-green-500
                                [&::-webkit-scrollbar-thumb]:rounded-full
                                hover:[&::-webkit-scrollbar-thumb]:bg-green-600
                            "
                        >

                            {items.map((item, index) => (

                                <div
                                    key={item.id || index}
                                    className="flex gap-3 items-center border border-gray-100 rounded-xl p-3 hover:bg-green-50 transition"
                                >

                                    {/* PRODUCT IMAGE */}

                                    <Link
                                        to={
                                            item.product_id
                                                ? `/product/${item.product_id}`
                                                : "#"
                                        }
                                        onClick={e => {
                                            if (!item.product_id) {
                                                e.preventDefault();
                                            }
                                        }}
                                        className="w-16 h-16 sm:w-20 sm:h-20 bg-gray-100 rounded-xl overflow-hidden shrink-0"
                                    >

                                        {item.image_url ? (

                                            <img
                                                src={item.image_url}
                                                alt={item.product_name}
                                                className="w-full h-full object-contain"
                                                loading="lazy"
                                            />

                                        ) : (

                                            <div className="w-full h-full flex items-center justify-center text-xs text-gray-400">
                                                No Image
                                            </div>

                                        )}

                                    </Link>

                                    {/* PRODUCT DETAILS */}

                                    <div className="flex-1 min-w-0">

                                        {item.product_id ? (

                                            <Link
                                                to={`/product/${item.product_id}`}
                                                className="font-bold text-sm sm:text-base text-gray-800 hover:text-green-700 line-clamp-2"
                                            >
                                                {item.product_name}
                                            </Link>

                                        ) : (

                                            <p className="font-bold text-sm sm:text-base text-gray-800 line-clamp-2">
                                                {item.product_name}
                                            </p>

                                        )}

                                        <p className="text-xs sm:text-sm text-gray-500 mt-1">
                                            ₹{Number(item.price || 0).toFixed(2)} × {item.quantity}
                                        </p>

                                    </div>

                                    {/* ITEM TOTAL */}

                                    <p className="font-extrabold text-sm sm:text-base text-gray-800 shrink-0">
                                        ₹{(
                                            Number(item.price || 0) *
                                            Number(item.quantity || 0)
                                        ).toFixed(2)}
                                    </p>

                                </div>

                            ))}

                        </div>

                    ) : (

                        <p className="text-sm text-gray-500 py-5 text-center">
                            No product details available.
                        </p>

                    )}

                    {/* SCROLL HINT */}

                    {items.length > 4 && (

                        <p className="text-center text-xs text-gray-400 mt-3">
                            ↓ Scroll to view all products
                        </p>

                    )}

                </div>

                {/* =================================
                    DELIVERY DETAILS
                ================================= */}

                <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-4 sm:p-6 mb-5">

                    <h2 className="font-bold text-gray-800 text-base sm:text-lg mb-4">
                        Delivery Details 🚚
                    </h2>

                    <div className="space-y-3">

                        <div>
                            <p className="text-xs text-gray-500">
                                Customer Name
                            </p>

                            <p className="text-sm font-semibold text-gray-800 mt-1">
                                {order.customer_name || "N/A"}
                            </p>
                        </div>

                        <div>
                            <p className="text-xs text-gray-500">
                                Mobile Number
                            </p>

                            <p className="text-sm font-semibold text-gray-800 mt-1">
                                {order.mobile || "N/A"}
                            </p>
                        </div>

                        <div>
                            <p className="text-xs text-gray-500">
                                Delivery Address
                            </p>

                            <p className="text-sm font-semibold text-gray-800 mt-1 break-words">
                                {order.address || "N/A"}
                            </p>
                        </div>

                        {order.location && (

                            <div>
                                <p className="text-xs text-gray-500">
                                    Location
                                </p>

                                <p className="text-sm font-semibold text-gray-800 mt-1">
                                    {order.location}
                                </p>
                            </div>

                        )}

                    </div>

                </div>

                {/* =================================
                    PAYMENT SUMMARY
                ================================= */}

                <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-4 sm:p-6 mb-5">

                    <h2 className="font-bold text-gray-800 text-base sm:text-lg mb-4">
                        Payment Summary 💳
                    </h2>

                    <div className="flex justify-between text-sm text-gray-600 mb-3">
                        <span>Items Total</span>

                        <span>
                            ₹{itemTotal.toFixed(2)}
                        </span>
                    </div>

                    <div className="border-t border-gray-100 pt-4 flex justify-between items-center">

                        <span className="font-extrabold text-gray-900">
                            Order Total
                        </span>

                        <span className="text-xl font-extrabold text-green-700">
                            ₹{Number(order.total_amount || 0).toFixed(2)}
                        </span>

                    </div>

                    <div className="mt-4 bg-green-50 border border-green-100 rounded-xl p-3">

                        <p className="text-sm text-green-800 font-semibold">
                            💵 Payment Method: Cash on Delivery
                        </p>

                    </div>

                </div>

                {/* BACK BUTTON BOTTOM */}

                <button
                    type="button"
                    onClick={() => navigate(-1)}
                    className="w-full bg-green-600 hover:bg-green-700 text-white py-3 rounded-xl font-bold transition shadow-sm"
                >
                    ← Back to My Orders
                </button>
            </div>

            <Footer />

        </main>

    );

}

export default OrderDetails;
