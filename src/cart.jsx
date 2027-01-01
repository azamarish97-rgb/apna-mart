
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
    ArrowLeft,
    ShoppingBag,
    ShoppingCart,
    Plus,
    Minus,
    Trash2,
    Truck,
    ShieldCheck,
    MapPin,
    ArrowRight,
    CheckCircle2,
    Loader2,
    ShoppingBasket,
    TicketPercent,
    X,
    Tag,
} from "lucide-react";

import { useCart } from "./cartcontext";
import { supabase } from "./supabase";

import OrderSuccess from "./ConfirmOrdr.jsx";

// ---------------- CUSTOMER ID HELPERS ----------------

// Guest customer ka permanent ID
function getGuestCustomerId() {
    let customerId = localStorage.getItem("apnaMartCustomerId");

    if (!customerId) {
        customerId = crypto.randomUUID();

        localStorage.setItem(
            "apnaMartCustomerId",
            customerId
        );
    }

    return customerId;
}

// Login user = Supabase UUID
// Guest user = localStorage UUID
async function getCouponCustomerId() {
    const { data, error } = await supabase.auth.getSession();

    if (error) throw error;

    const userId = data?.session?.user?.id;

    if (userId) {
        return userId;
    }

    return getGuestCustomerId();
}

function Cart() {
    const navigate = useNavigate();

    const {
        cart,
        clearCart,
        removeFromCart,
        increaseQuantity,
        decreaseQuantity,
    } = useCart();

    const [orderLoading, setOrderLoading] = useState(false);
    const [orderSuccess, setOrderSuccess] = useState(false);

    const [customer, setCustomer] = useState({
        name: "",
        mobile: "",
        address: "",
    });

    // COUPON STATES
    const [couponCode, setCouponCode] = useState("");
    const [appliedCoupon, setAppliedCoupon] = useState(null);
    const [couponLoading, setCouponLoading] = useState(false);
    const [couponMessage, setCouponMessage] = useState("");
    const [couponError, setCouponError] = useState(false);

    // ---------------- PRICE CALCULATION ----------------

    const getFinalPrice = (item) => {
        const actualPrice = Number(item.price) || 0;
        const offerPrice = Number(item.offer_price);

        if (
            item.offer_price !== null &&
            item.offer_price !== undefined &&
            item.offer_price !== "" &&
            offerPrice > 0 &&
            offerPrice < actualPrice
        ) {
            return offerPrice;
        }

        return actualPrice;
    };

    const mrpTotal = cart.reduce(
        (sum, item) =>
            sum + (Number(item.price) || 0) * Number(item.quantity || 0),
        0
    );

    const offerTotal = cart.reduce(
        (sum, item) =>
            sum + getFinalPrice(item) * Number(item.quantity || 0),
        0
    );

    const totalSavings = Math.max(0, mrpTotal - offerTotal);

    const deliveryCharge =
        offerTotal > 0 && offerTotal < 100 ? 25 : 0;

    const handlingFee = cart.length > 0 ? 2 : 0;

    const couponDiscount = appliedCoupon
        ? Math.min(
            Number(appliedCoupon.discount_amount) || 0,
            offerTotal
        )
        : 0;

    const total =
        offerTotal - couponDiscount + deliveryCharge + handlingFee;

    const totalItems = cart.reduce(
        (sum, item) => sum + Number(item.quantity || 0),
        0
    );

    const remainingForFreeDelivery = Math.max(
        0,
        100 - offerTotal
    );

    // ---------------- LOAD USER ----------------

    useEffect(() => {
        loadUser();
    }, []);

    async function loadUser() {
        try {
            const { data, error } = await supabase.auth.getSession();

            if (error) throw error;

            const currentUser = data?.session?.user;

            if (currentUser) {
                const { data: profile } = await supabase
                    .from("profiles")
                    .select("full_name, mobile")
                    .eq("id", currentUser.id)
                    .maybeSingle();

                setCustomer((prev) => ({
                    ...prev,
                    name: profile?.full_name || prev.name,
                    mobile: profile?.mobile || prev.mobile,
                    address:
                        localStorage.getItem("apnaMartAddress") ||
                        prev.address,
                }));
            } else {
                setCustomer((prev) => ({
                    ...prev,
                    name:
                        localStorage.getItem("apnaMartGuestName") ||
                        prev.name,
                    mobile:
                        localStorage.getItem("apnaMartGuestMobile") ||
                        prev.mobile,
                    address:
                        localStorage.getItem("apnaMartAddress") ||
                        prev.address,
                }));
            }
        } catch (error) {
            console.error("USER LOAD ERROR:", error);
        }
    }

    // ---------------- INPUT HANDLER ----------------

    function handleChange(e) {
        const { name, value } = e.target;

        setCustomer((prev) => ({
            ...prev,
            [name]: value,
        }));

        if (name === "mobile" && appliedCoupon) {
            setAppliedCoupon(null);
            setCouponMessage(
                "Mobile number changed. Please apply the coupon again."
            );
            setCouponError(true);
        }
    }

    // ---------------- APPLY COUPON ----------------

    async function applyCoupon() {
        if (couponLoading || orderLoading) return;

        const code = couponCode.trim().toUpperCase();
        const mobile = customer.mobile.trim();

        if (!code) {
            setCouponMessage("Please enter a coupon code.");
            setCouponError(true);
            return;
        }

        if (!/^[6-9]\d{9}$/.test(mobile)) {
            setCouponMessage(
                "Please enter a valid 10 digit mobile number first."
            );
            setCouponError(true);
            return;
        }

        if (!cart.length) {
            setCouponMessage("Your cart is empty.");
            setCouponError(true);
            return;
        }

        setCouponLoading(true);
        setCouponMessage("");
        setCouponError(false);

        try {
            // Get permanent customer identity
            const customerId = await getCouponCustomerId();

            // Updated 3-argument RPC
            const { data, error } = await supabase.rpc(
                "validate_coupon",
                {
                    p_code: code,
                    p_mobile: mobile,
                    p_customer_id: customerId,
                }
            );

            if (error) throw error;

            const result = Array.isArray(data) ? data[0] : data;

            if (!result?.is_valid) {
                setAppliedCoupon(null);
                setCouponMessage(
                    result?.message || "Coupon could not be applied."
                );
                setCouponError(true);
                return;
            }

            const discount = Number(result.discount_amount);

            if (!Number.isFinite(discount) || discount <= 0) {
                setAppliedCoupon(null);
                setCouponMessage("This coupon has an invalid discount.");
                setCouponError(true);
                return;
            }

            setAppliedCoupon({
                code,
                discount_amount: discount,
                mobile,
                customerId,
            });

            setCouponCode(code);

            setCouponMessage(
                `Coupon applied! You saved ₹${Math.min(
                    discount,
                    offerTotal
                ).toFixed(2)}.`
            );

            setCouponError(false);

        } catch (error) {
            console.error("COUPON ERROR:", error);
            setAppliedCoupon(null);
            setCouponMessage(
                error.message || "Unable to validate coupon. Please try again."
            );
            setCouponError(true);
        } finally {
            setCouponLoading(false);
        }
    }

    function removeCoupon() {
        setAppliedCoupon(null);
        setCouponCode("");
        setCouponMessage("Coupon removed.");
        setCouponError(false);
    }

    // ---------------- OPTIONAL LOCATION ----------------

    function getLocationForOrder() {
        return new Promise((resolve) => {
            if (!navigator.geolocation) {
                resolve("");
                return;
            }

            navigator.geolocation.getCurrentPosition(
                (position) => {
                    const coordinates =
                        `${position.coords.latitude}, ${position.coords.longitude}`;

                    resolve(coordinates);
                },
                (error) => {
                    console.log("LOCATION NOT AVAILABLE:", error.message);
                    resolve("");
                },
                {
                    enableHighAccuracy: true,
                    timeout: 8000,
                    maximumAge: 60000,
                }
            );
        });
    }

    // ---------------- GUEST TOKEN ----------------

    function generateGuestToken() {
        return crypto.randomUUID();
    }

    async function saveGuestOrder(orderId, token) {
        const existing = JSON.parse(
            localStorage.getItem("apnaMartGuestOrders") || "[]"
        );

        existing.push({
            order_id: orderId,
            token,
        });

        localStorage.setItem(
            "apnaMartGuestOrders",
            JSON.stringify(existing)
        );
    }

    // ---------------- PLACE ORDER ----------------

    async function placeOrder() {
        if (orderLoading || orderSuccess) return;

        if (!customer.name.trim()) {
            alert("Please enter your name.");
            return;
        }

        if (!/^[6-9]\d{9}$/.test(customer.mobile.trim())) {
            alert("Please enter a valid 10 digit mobile number.");
            return;
        }

        if (!customer.address.trim()) {
            alert("Please enter your delivery address.");
            return;
        }

        if (!cart.length) {
            alert("Your cart is empty.");
            return;
        }

        setOrderLoading(true);

        try {
            const location = await getLocationForOrder();

            const {
                data: sessionData,
                error: sessionError,
            } = await supabase.auth.getSession();

            if (sessionError) throw sessionError;

            const currentUser = sessionData?.session?.user || null;

            // Customer ID must match the one used to apply coupon
            const customerId = currentUser?.id || getGuestCustomerId();

            if (
                appliedCoupon &&
                (
                    appliedCoupon.mobile !== customer.mobile.trim() ||
                    appliedCoupon.customerId !== customerId
                )
            ) {
                setAppliedCoupon(null);
                setCouponMessage(
                    "Customer details changed. Please apply the coupon again."
                );
                setCouponError(true);

                throw new Error(
                    "Coupon identity changed. Please apply the coupon again."
                );
            }

            const guestToken = currentUser
                ? null
                : generateGuestToken();

            const items = cart.map((item) => ({
                product_id: item.id,
                product_name: item.name,
                price: getFinalPrice(item),
                quantity: Number(item.quantity),
            }));

            // Updated 8-argument RPC
            const { data: orderId, error } = await supabase.rpc(
                "place_customer_order",
                {
                    p_customer_name: customer.name.trim(),
                    p_mobile: customer.mobile.trim(),
                    p_address: customer.address.trim(),
                    p_location: location || "",
                    p_items: items,
                    p_guest_access_token: guestToken,
                    p_coupon_code: appliedCoupon?.code || null,
                    p_customer_id: customerId,
                }
            );

            if (error) throw error;

            if (!orderId) {
                throw new Error("Order ID was not returned.");
            }

            // SAVE CUSTOMER DETAILS
            localStorage.setItem(
                "apnaMartGuestName",
                customer.name.trim()
            );

            localStorage.setItem(
                "apnaMartGuestMobile",
                customer.mobile.trim()
            );

            localStorage.setItem(
                "apnaMartAddress",
                customer.address.trim()
            );

            // SAVE GUEST ORDER TOKEN
            if (!currentUser && guestToken) {
                await saveGuestOrder(orderId, guestToken);
            }

            clearCart();

            setOrderSuccess(true);

            setTimeout(() => {
                navigate(
                    currentUser
                        ? `/order/${orderId}`
                        : `/order/${orderId}?guest=1`
                );
            }, 2500);

        } catch (error) {
            console.error("ORDER ERROR:", error);

            alert(
                error.message ||
                "Order place nahi ho paya. Please try again."
            );
        } finally {
            setOrderLoading(false);
        }
    }

    // ---------------- BILL COMPONENT ----------------

    function BillDetails() {
        return (
            <div className="space-y-3">

                <div className="flex justify-between text-sm">
                    <span className="text-slate-500">MRP Total</span>
                    <span className="font-semibold text-slate-800">
                        ₹{mrpTotal.toFixed(2)}
                    </span>
                </div>

                {totalSavings > 0 && (
                    <div className="flex justify-between text-sm">
                        <span className="text-emerald-600">
                            Product Discount
                        </span>
                        <span className="font-bold text-emerald-600">
                            - ₹{totalSavings.toFixed(2)}
                        </span>
                    </div>
                )}

                <div className="flex justify-between text-sm">
                    <span className="font-semibold text-slate-700">
                        Price after discount
                    </span>
                    <span className="font-bold text-slate-900">
                        ₹{offerTotal.toFixed(2)}
                    </span>
                </div>

                {appliedCoupon && (
                    <div className="flex justify-between gap-2 text-sm">
                        <span className="flex items-center gap-1 font-semibold text-emerald-700">
                            <Tag size={14} />
                            Coupon ({appliedCoupon.code})
                        </span>
                        <span className="font-bold text-emerald-700">
                            - ₹{couponDiscount.toFixed(2)}
                        </span>
                    </div>
                )}

                <div className="flex justify-between text-sm">
                    <span className="text-slate-500">Delivery Charge</span>
                    <span className={`font-semibold ${deliveryCharge === 0
                            ? "text-emerald-600"
                            : "text-slate-800"
                        }`}>
                        {deliveryCharge === 0 ? "FREE" : `₹${deliveryCharge}`}
                    </span>
                </div>

                <div className="flex justify-between text-sm">
                    <span className="text-slate-500">Handling Charge</span>
                    <span className="font-semibold text-slate-800">
                        ₹{handlingFee}
                    </span>
                </div>

                <div className="border-t border-dashed border-slate-300 pt-3">
                    <div className="flex items-center justify-between">
                        <span className="font-black text-base text-slate-900">
                            To Pay
                        </span>
                        <span className="text-xl font-black text-emerald-700">
                            ₹{total.toFixed(2)}
                        </span>
                    </div>
                </div>

                {totalSavings > 0 && (
                    <div className="rounded-xl border border-emerald-100 bg-emerald-50 p-3 text-center">
                        <p className="text-sm font-bold text-emerald-700">
                            🎉 You saved ₹{totalSavings.toFixed(2)}
                            {couponDiscount > 0 &&
                                ` + ₹${couponDiscount.toFixed(2)} coupon discount`}
                        </p>
                    </div>
                )}

                {couponDiscount > 0 && totalSavings === 0 && (
                    <div className="rounded-xl border border-emerald-100 bg-emerald-50 p-3 text-center">
                        <p className="text-sm font-bold text-emerald-700">
                            🎉 Coupon se ₹{couponDiscount.toFixed(2)} ki saving!
                        </p>
                    </div>
                )}

            </div>
        );
    }

    // ---------------- EMPTY CART ----------------

    if (cart.length === 0) {
        return (
            <div className="min-h-screen bg-[#f3f7f5]">

                {orderSuccess && (
                    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/60 px-4 backdrop-blur-sm">
                        <OrderSuccess popup />
                    </div>
                )}

                <div className="mx-auto flex min-h-[75vh] max-w-xl flex-col items-center justify-center px-5 text-center">

                    <div className="relative mb-7">
                        <div className="flex h-32 w-32 items-center justify-center rounded-[2rem] bg-emerald-100">
                            <ShoppingBasket
                                size={60}
                                className="text-emerald-600"
                                strokeWidth={1.5}
                            />
                        </div>

                        <span className="absolute -right-2 -top-2 flex h-10 w-10 items-center justify-center rounded-full bg-white shadow-lg">
                            <ShoppingCart
                                size={20}
                                className="text-emerald-600"
                            />
                        </span>
                    </div>

                    <h1 className="text-3xl font-black text-slate-900">
                        Your Cart is Empty
                    </h1>

                    <p className="mt-3 text-sm leading-6 text-slate-500">
                        Explore ApnaMart and find your daily essentials.
                    </p>

                    <button
                        onClick={() => navigate("/")}
                        className="mt-7 inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-7 py-3.5 font-bold text-white shadow-lg transition hover:bg-emerald-700"
                    >
                        Start Shopping
                        <ArrowRight size={18} />
                    </button>

                </div>

                <Footer />
            </div>
        );
    }

    // ---------------- MAIN UI ----------------

    return (
        <div className="min-h-screen bg-[#f3f7f5] text-slate-900">

            {orderSuccess && (
                <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/60 px-4 backdrop-blur-sm">
                    <OrderSuccess popup />
                </div>
            )}

            <div className="mx-auto max-w-7xl px-2 py-4 sm:px-6 sm:py-7">

                {/* HEADER */}

                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">

                    <div>
                        <div className="flex items-center gap-2 text-xs font-bold tracking-widest text-emerald-700">
                            <ShoppingBag size={16} />
                            APNA MART
                        </div>

                        <h1 className="mt-1 text-2xl font-black sm:text-3xl">
                            My Cart
                        </h1>

                        <p className="mt-1 text-xs text-slate-500">
                            {totalItems} items in your cart
                        </p>
                    </div>

                    <button
                        onClick={() => navigate("/")}
                        className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-bold text-slate-700 shadow-sm transition hover:text-emerald-700 sm:px-4 sm:text-sm"
                    >
                        <ArrowLeft size={16} />
                        Continue Shopping
                    </button>

                </div>

                {/* DELIVERY PROGRESS */}

                <div className="mb-4 overflow-hidden rounded-2xl bg-gradient-to-r from-emerald-950 to-emerald-700 p-3.5 text-white shadow-lg sm:p-5">

                    <div className="flex items-center justify-between gap-3">
                        <div>
                            <p className="text-[10px] font-bold uppercase tracking-widest text-emerald-200">
                                Free Delivery
                            </p>

                            <p className="mt-1 text-sm font-bold sm:text-base">
                                {offerTotal >= 100
                                    ? "Congratulations! Free delivery unlocked."
                                    : `Shop ₹${remainingForFreeDelivery.toFixed(2)} more for FREE delivery`}
                            </p>
                        </div>

                        <Truck size={25} className="shrink-0 text-emerald-200" />
                    </div>

                    <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/20">
                        <div
                            className="h-full rounded-full bg-emerald-300 transition-all duration-500"
                            style={{
                                width: `${Math.min(offerTotal, 100)}%`,
                            }}
                        />
                    </div>

                    <div className="mt-1.5 flex justify-between text-[10px] text-emerald-100">
                        <span>₹0</span>
                        <span>₹100</span>
                    </div>

                </div>

                {/* CUSTOMER DETAILS */}

                <section className="mb-4 overflow-hidden rounded-2xl border border-emerald-100 bg-white shadow-sm">

                    <div className="flex items-center gap-2 bg-gradient-to-r from-emerald-950 to-emerald-800 px-4 py-3 text-white">
                        <MapPin size={19} />

                        <div>
                            <h2 className="text-sm font-black">
                                Delivery Details
                            </h2>
                            <p className="text-[10px] text-emerald-100">
                                Enter your details to place your order
                            </p>
                        </div>
                    </div>

                    <div className="grid gap-3 p-3 sm:grid-cols-2 sm:p-4">

                        <div>
                            <label className="mb-1 block text-xs font-bold text-slate-700">
                                Full Name
                            </label>

                            <input
                                type="text"
                                name="name"
                                value={customer.name}
                                onChange={handleChange}
                                placeholder="Enter your full name"
                                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm outline-none focus:border-emerald-500 focus:bg-white focus:ring-2 focus:ring-emerald-100"
                            />
                        </div>

                        <div>
                            <label className="mb-1 block text-xs font-bold text-slate-700">
                                Mobile Number
                            </label>

                            <input
                                type="tel"
                                name="mobile"
                                value={customer.mobile}
                                onChange={handleChange}
                                placeholder="10 digit mobile number"
                                maxLength={10}
                                inputMode="numeric"
                                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm outline-none focus:border-emerald-500 focus:bg-white focus:ring-2 focus:ring-emerald-100"
                            />
                        </div>

                        <div className="sm:col-span-2">
                            <label className="mb-1 block text-xs font-bold text-slate-700">
                                Full Delivery Address
                            </label>

                            <textarea
                                name="address"
                                value={customer.address}
                                onChange={handleChange}
                                placeholder="House no, street, area, landmark..."
                                rows={2}
                                className="w-full resize-none rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm outline-none focus:border-emerald-500 focus:bg-white focus:ring-2 focus:ring-emerald-100"
                            />
                        </div>

                    </div>
                </section>

                {/* MAIN GRID */}

                <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">

                    {/* CART PRODUCTS */}

                    <section className="space-y-2.5 lg:col-span-2">

                        <div className="flex items-center justify-between">
                            <h2 className="text-base font-black text-slate-900">
                                Your Products
                            </h2>

                            <span className="rounded-full bg-emerald-100 px-3 py-1 text-[11px] font-bold text-emerald-800">
                                {totalItems} Items
                            </span>
                        </div>

                        {cart.map((item) => {
                            const actualPrice = Number(item.price) || 0;
                            const finalPrice = getFinalPrice(item);
                            const hasDiscount = finalPrice < actualPrice;
                            const discountAmount = actualPrice - finalPrice;

                            const discountPercent = hasDiscount
                                ? Math.round(
                                    (discountAmount / actualPrice) * 100
                                )
                                : 0;

                            const stock = Number(item.stock) || 0;

                            const atStockLimit =
                                stock > 0 && item.quantity >= stock;

                            return (
                                <article
                                    key={item.id}
                                    className="flex gap-2.5 rounded-xl border border-slate-200 bg-white p-2 shadow-sm transition hover:border-emerald-200 sm:gap-3 sm:p-2.5"
                                >

                                    <button
                                        type="button"
                                        onClick={() =>
                                            navigate(`/product/${item.id}`)
                                        }
                                        className="relative h-[68px] w-[68px] shrink-0 overflow-hidden rounded-lg bg-[#f3f7f5] sm:h-[82px] sm:w-[82px]"
                                    >
                                        <img
                                            src={item.image_url}
                                            alt={item.name}
                                            className="h-full w-full object-contain p-1"
                                        />

                                        {hasDiscount && (
                                            <span className="absolute left-0 top-0 rounded-br-md bg-rose-600 px-1 py-0.5 text-[8px] font-black text-white">
                                                {discountPercent}% OFF
                                            </span>
                                        )}
                                    </button>

                                    <div className="flex min-w-0 flex-1 flex-col justify-between">

                                        <div>
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    navigate(`/product/${item.id}`)
                                                }
                                                className="line-clamp-2 text-left text-xs font-extrabold leading-4 text-slate-900 hover:text-emerald-700 sm:text-sm"
                                            >
                                                {item.name}
                                            </button>

                                            {item.weight && (
                                                <p className="mt-0.5 text-[10px] text-slate-400">
                                                    {item.weight}
                                                </p>
                                            )}

                                            <div className="mt-1 flex flex-wrap items-center gap-1.5">
                                                <span className="text-sm font-black text-emerald-700">
                                                    ₹{finalPrice.toFixed(2)}
                                                </span>

                                                {hasDiscount && (
                                                    <span className="text-[10px] text-slate-400 line-through">
                                                        ₹{actualPrice.toFixed(2)}
                                                    </span>
                                                )}
                                            </div>
                                        </div>

                                        <div className="mt-1.5 flex items-center justify-between gap-2">

                                            <div className="flex h-7 items-center overflow-hidden rounded-lg border border-slate-200 bg-slate-50">

                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        decreaseQuantity(item.id)
                                                    }
                                                    aria-label="Decrease quantity"
                                                    className="flex h-full w-7 items-center justify-center text-slate-700 hover:bg-slate-200"
                                                >
                                                    <Minus size={12} />
                                                </button>

                                                <span className="min-w-6 text-center text-xs font-black">
                                                    {item.quantity}
                                                </span>

                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        increaseQuantity(item.id)
                                                    }
                                                    disabled={atStockLimit}
                                                    aria-label="Increase quantity"
                                                    className="flex h-full w-7 items-center justify-center bg-emerald-600 text-white hover:bg-emerald-700 disabled:bg-slate-300"
                                                >
                                                    <Plus size={12} />
                                                </button>

                                            </div>

                                            <button
                                                type="button"
                                                onClick={() =>
                                                    removeFromCart(item.id)
                                                }
                                                className="flex items-center gap-1 rounded-lg px-1.5 py-1 text-[10px] font-bold text-rose-500 hover:bg-rose-50"
                                            >
                                                <Trash2 size={12} />
                                                Remove
                                            </button>

                                        </div>

                                        {hasDiscount && (
                                            <p className="mt-1 text-[9px] font-semibold text-emerald-700">
                                                You save ₹
                                                {(discountAmount * item.quantity).toFixed(2)}
                                            </p>
                                        )}

                                        {atStockLimit && (
                                            <p className="mt-1 text-[9px] font-medium text-orange-600">
                                                Maximum stock reached
                                            </p>
                                        )}

                                    </div>
                                </article>
                            );
                        })}

                    </section>

                    {/* BILL DETAILS */}

                    <aside className="h-fit overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">

                        <div className="bg-slate-950 px-4 py-3 text-white">
                            <div className="flex items-center justify-between">
                                <div>
                                    <p className="text-[10px] font-bold uppercase tracking-widest text-emerald-400">
                                        ApnaMart
                                    </p>

                                    <h2 className="mt-0.5 text-lg font-black">
                                        Bill Details
                                    </h2>
                                </div>

                                <ShoppingCart size={22} />
                            </div>
                        </div>

                        <div className="space-y-4 p-3.5 sm:p-4">

                            {/* COUPON BOX */}

                            <div className="rounded-xl border border-emerald-100 bg-emerald-50/70 p-3">

                                <div className="mb-2 flex items-center gap-2">
                                    <TicketPercent
                                        size={18}
                                        className="text-emerald-700"
                                    />

                                    <h3 className="text-sm font-black text-slate-800">
                                        Apply Coupon
                                    </h3>
                                </div>

                                {appliedCoupon ? (
                                    <div className="flex items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-white p-2.5">

                                        <div className="flex min-w-0 items-center gap-2">
                                            <CheckCircle2
                                                size={18}
                                                className="shrink-0 text-emerald-600"
                                            />

                                            <div className="min-w-0">
                                                <p className="truncate text-sm font-black text-emerald-700">
                                                    {appliedCoupon.code}
                                                </p>

                                                <p className="text-[10px] text-slate-500">
                                                    ₹{couponDiscount.toFixed(2)} discount applied
                                                </p>
                                            </div>
                                        </div>

                                        <button
                                            type="button"
                                            onClick={removeCoupon}
                                            className="flex shrink-0 items-center gap-1 rounded-lg bg-rose-50 px-2 py-1.5 text-[10px] font-bold text-rose-600 hover:bg-rose-100"
                                        >
                                            <X size={13} />
                                            Remove
                                        </button>

                                    </div>
                                ) : (
                                    <div className="flex gap-2">

                                        <input
                                            type="text"
                                            value={couponCode}
                                            onChange={(e) => {
                                                setCouponCode(
                                                    e.target.value.toUpperCase()
                                                );
                                                setCouponMessage("");
                                                setCouponError(false);
                                            }}
                                            placeholder="Enter coupon code"
                                            maxLength={30}
                                            className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-xs font-bold uppercase outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
                                        />

                                        <button
                                            type="button"
                                            onClick={applyCoupon}
                                            disabled={couponLoading || orderLoading}
                                            className="flex min-w-[76px] items-center justify-center rounded-lg bg-emerald-600 px-3 py-2 text-xs font-black text-white transition hover:bg-emerald-700 disabled:opacity-60"
                                        >
                                            {couponLoading ? (
                                                <Loader2
                                                    size={16}
                                                    className="animate-spin"
                                                />
                                            ) : (
                                                "APPLY"
                                            )}
                                        </button>

                                    </div>
                                )}

                                {couponMessage && (
                                    <p className={`mt-2 text-[11px] font-semibold ${couponError
                                            ? "text-rose-600"
                                            : "text-emerald-700"
                                        }`}>
                                        {couponMessage}
                                    </p>
                                )}

                                {!appliedCoupon && !couponMessage && (
                                    <p className="mt-2 text-[10px] text-slate-500">
                                        Enter your coupon code to get extra savings.
                                    </p>
                                )}

                            </div>

                            <BillDetails />

                            {offerTotal >= 100 ? (
                                <div className="flex items-center gap-2 rounded-lg bg-emerald-50 p-2.5 text-[11px] font-bold text-emerald-700">
                                    <CheckCircle2 size={15} />
                                    Free delivery unlocked!
                                </div>
                            ) : (
                                <div className="flex items-center gap-2 rounded-lg bg-amber-50 p-2.5 text-[11px] font-semibold text-amber-800">
                                    <Truck size={15} />
                                    Add ₹{remainingForFreeDelivery.toFixed(2)} for free delivery
                                </div>
                            )}

                            {/* PLACE ORDER */}

                            <button
                                type="button"
                                onClick={placeOrder}
                                disabled={orderLoading || orderSuccess}
                                className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3.5 text-sm font-black text-white shadow-lg transition hover:bg-emerald-700 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
                            >
                                {orderLoading ? (
                                    <>
                                        <Loader2
                                            size={18}
                                            className="animate-spin"
                                        />
                                        Confirming Order...
                                    </>
                                ) : (
                                    <>
                                        Place Order
                                        <ArrowRight size={17} />
                                    </>
                                )}
                            </button>

                            <p className="text-center text-[10px] leading-4 text-slate-400">
                                Location permission is optional.
                                Your order can be placed without GPS location.
                            </p>

                            <div className="flex items-center justify-center gap-1.5 pt-1 text-[10px] font-medium text-slate-400">
                                <ShieldCheck size={14} />
                                Safe & Secure Ordering
                            </div>

                        </div>
                    </aside>

                </div>
            </div>

           
        </div>
    );
}

export default Cart;
