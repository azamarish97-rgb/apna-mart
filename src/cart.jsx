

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
    Package,
    ArrowRight,
    CheckCircle2,
    Loader2,
    ShoppingBasket,
} from "lucide-react";

import { useCart } from "./cartcontext";
import { supabase } from "./supabase";
import Footer from "./Footer";
import OrderSuccess from "./ConfirmOrdr.jsx";

function Cart() {
    const navigate = useNavigate();

    const {
        cart,
        clearCart,
        removeFromCart,
        increaseQuantity,
        decreaseQuantity,
    } = useCart();

    const [showCheckout, setShowCheckout] = useState(false);
    const [orderLoading, setOrderLoading] = useState(false);
    const [locationLoading, setLocationLoading] = useState(false);
    const [orderSuccess, setOrderSuccess] = useState(false);

    const [customer, setCustomer] = useState({
        name: "",
        mobile: "",
        address: "",
        location: "",
    });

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
            sum +
            (Number(item.price) || 0) *
            Number(item.quantity || 0),
        0
    );

    const offerTotal = cart.reduce(
        (sum, item) =>
            sum +
            getFinalPrice(item) *
            Number(item.quantity || 0),
        0
    );

    const totalSavings = Math.max(0, mrpTotal - offerTotal);

    const deliveryCharge =
        offerTotal > 0 && offerTotal < 100 ? 25 : 0;

    const handlingFee = cart.length > 0 ? 2 : 0;

    const total = offerTotal + deliveryCharge + handlingFee;

    const totalItems = cart.reduce(
        (sum, item) =>
            sum + Number(item.quantity || 0),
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
    }

    // ---------------- GET LOCATION ----------------

    function getLocation() {
        if (!navigator.geolocation) {
            alert("Location is not supported by your browser.");
            return;
        }

        setLocationLoading(true);

        navigator.geolocation.getCurrentPosition(
            (position) => {
                const coordinates =
                    `${position.coords.latitude}, ${position.coords.longitude}`;

                setCustomer((prev) => ({
                    ...prev,
                    location: coordinates,
                }));

                setLocationLoading(false);
            },
            (error) => {
                console.error("LOCATION ERROR:", error);
                alert("Location nahi mil payi. Permission allow karein.");
                setLocationLoading(false);
            },
            {
                enableHighAccuracy: true,
                timeout: 15000,
            }
        );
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

    async function placeOrder(e) {
        e.preventDefault();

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

        if (!customer.location.trim()) {
            alert("Please allow your location before placing the order.");
            return;
        }

        if (!cart.length) {
            alert("Your cart is empty.");
            return;
        }

        setOrderLoading(true);

        try {
            const {
                data: sessionData,
                error: sessionError,
            } = await supabase.auth.getSession();

            if (sessionError) throw sessionError;

            const currentUser = sessionData?.session?.user || null;

            const guestToken = currentUser
                ? null
                : generateGuestToken();

            const items = cart.map((item) => ({
                product_id: item.id,
                product_name: item.name,
                price: getFinalPrice(item),
                quantity: Number(item.quantity),
            }));

            const { data: orderId, error } = await supabase.rpc(
                "place_customer_order",
                {
                    p_customer_name: customer.name.trim(),
                    p_mobile: customer.mobile.trim(),
                    p_address: customer.address.trim(),
                    p_location: customer.location || "",
                    p_items: items,
                    p_guest_access_token: guestToken,
                }
            );

            if (error) throw error;

            if (!orderId) {
                throw new Error("Order ID was not returned.");
            }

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

            if (!currentUser && guestToken) {
                await saveGuestOrder(orderId, guestToken);
            }

            clearCart();

            // SUCCESS POPUP
            setOrderSuccess(true);

            // REDIRECT AFTER 2.5 SECONDS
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
                    <span className="text-slate-500">
                        MRP Total
                    </span>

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

                <div className="flex justify-between text-sm">
                    <span className="text-slate-500">
                        Delivery Charge
                    </span>

                    <span
                        className={`font-semibold ${deliveryCharge === 0
                                ? "text-emerald-600"
                                : "text-slate-800"
                            }`}
                    >
                        {deliveryCharge === 0
                            ? "FREE"
                            : `₹${deliveryCharge}`}
                    </span>
                </div>

                <div className="flex justify-between text-sm">
                    <span className="text-slate-500">
                        Handling Charge
                    </span>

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

                {/* ONLY SUCCESS POPUP */}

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

            <div className="mx-auto max-w-7xl px-3 py-5 sm:px-6 sm:py-8">

                {/* HEADER */}

                <div className="mb-5 flex flex-wrap items-center justify-between gap-3">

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

                <div className="mb-5 overflow-hidden rounded-2xl bg-gradient-to-r from-emerald-950 to-emerald-700 p-4 text-white shadow-lg sm:p-5">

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

                        <Truck
                            size={27}
                            className="shrink-0 text-emerald-200"
                        />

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

                {/* MAIN GRID */}

                <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">

                    {/* CHECKOUT FORM */}

                    {showCheckout && (
                        <section className="col-span-full overflow-hidden rounded-2xl border border-emerald-100 bg-white shadow-lg">

                            <div className="flex items-center justify-between gap-3 bg-gradient-to-r from-emerald-950 to-emerald-800 px-4 py-5 text-white sm:px-7">

                                <div>
                                    <p className="text-[10px] font-bold uppercase tracking-widest text-emerald-300">
                                        Almost There
                                    </p>

                                    <h2 className="mt-1 text-xl font-black sm:text-2xl">
                                        Delivery Details
                                    </h2>

                                    <p className="mt-1 text-xs text-emerald-100">
                                        Enter your delivery information.
                                    </p>
                                </div>

                                <MapPin size={27} />

                            </div>

                            <form
                                onSubmit={placeOrder}
                                className="grid gap-5 p-4 sm:p-7 lg:grid-cols-2"
                            >

                                <div className="space-y-4">

                                    <div>
                                        <label className="mb-1.5 block text-xs font-bold text-slate-700">
                                            Full Name
                                        </label>

                                        <input
                                            type="text"
                                            name="name"
                                            value={customer.name}
                                            onChange={handleChange}
                                            placeholder="Enter your full name"
                                            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none focus:border-emerald-500 focus:bg-white focus:ring-2 focus:ring-emerald-100"
                                            required
                                        />
                                    </div>

                                    <div>
                                        <label className="mb-1.5 block text-xs font-bold text-slate-700">
                                            Mobile Number
                                        </label>

                                        <input
                                            type="tel"
                                            name="mobile"
                                            value={customer.mobile}
                                            onChange={handleChange}
                                            placeholder="10 digit mobile number"
                                            maxLength={10}
                                            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none focus:border-emerald-500 focus:bg-white focus:ring-2 focus:ring-emerald-100"
                                            required
                                        />
                                    </div>

                                    <div>
                                        <label className="mb-1.5 block text-xs font-bold text-slate-700">
                                            Full Delivery Address
                                        </label>

                                        <textarea
                                            name="address"
                                            value={customer.address}
                                            onChange={handleChange}
                                            placeholder="House no, street, area, landmark..."
                                            rows={3}
                                            className="w-full resize-none rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none focus:border-emerald-500 focus:bg-white focus:ring-2 focus:ring-emerald-100"
                                            required
                                        />
                                    </div>

                                    {customer.location && (
                                        <p className="break-all text-xs text-emerald-700">
                                            {customer.location}
                                        </p>
                                    )}

                                </div>

                                <div className="flex flex-col justify-between rounded-2xl bg-[#f3f7f5] p-4 sm:p-5">

                                    <div>
                                        <div className="mb-4 flex items-center gap-2">
                                            <Package
                                                size={19}
                                                className="text-emerald-700"
                                            />

                                            <h3 className="font-black">
                                                Bill Summary
                                            </h3>
                                        </div>

                                        <BillDetails />

                                        <div className="mt-4 flex gap-2 rounded-xl bg-white p-3 text-xs text-slate-500">
                                            <ShieldCheck
                                                size={18}
                                                className="shrink-0 text-emerald-600"
                                            />

                                            Secure ApnaMart ordering.
                                        </div>
                                    </div>

                                    <div className="mt-6 space-y-2">

                                        <button
                                            type="button"
                                            onClick={getLocation}
                                            disabled={locationLoading}
                                            className="flex w-full items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-bold text-emerald-800 transition hover:bg-emerald-100 disabled:opacity-60"
                                        >
                                            {locationLoading ? (
                                                <Loader2
                                                    size={17}
                                                    className="animate-spin"
                                                />
                                            ) : (
                                                <MapPin size={17} />
                                            )}

                                            {locationLoading
                                                ? "Getting Location..."
                                                : customer.location
                                                    ? "Location Added"
                                                    : "Use My Current Location"}
                                        </button>

                                        <button
                                            type="submit"
                                            disabled={orderLoading || orderSuccess}
                                            className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3.5 text-sm font-black text-white shadow-lg transition hover:bg-emerald-700 disabled:opacity-60"
                                        >
                                            {orderLoading ? (
                                                <>
                                                    <Loader2
                                                        size={18}
                                                        className="animate-spin"
                                                    />
                                                    Placing Order...
                                                </>
                                            ) : (
                                                <>
                                                    Place Order
                                                    <ArrowRight size={18} />
                                                </>
                                            )}
                                        </button>

                                        <button
                                            type="button"
                                            onClick={() => setShowCheckout(false)}
                                            className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-bold text-slate-600 hover:bg-slate-100"
                                        >
                                            Cancel & Back to Cart
                                        </button>

                                    </div>
                                </div>

                            </form>
                        </section>
                    )}

                    {/* CART PRODUCTS */}

                    <section className="space-y-3 lg:col-span-2">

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

                            const discountAmount =
                                actualPrice - finalPrice;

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
                                    className="flex gap-3 rounded-xl border border-slate-200 bg-white p-2.5 shadow-sm transition hover:border-emerald-200 sm:gap-4 sm:p-3"
                                >

                                    <button
                                        type="button"
                                        onClick={() =>
                                            navigate(`/product/${item.id}`)
                                        }
                                        className="relative h-[78px] w-[78px] shrink-0 overflow-hidden rounded-lg bg-[#f3f7f5] sm:h-24 sm:w-24"
                                    >
                                        <img
                                            src={item.image_url}
                                            alt={item.name}
                                            className="h-full w-full object-contain p-1.5"
                                        />

                                        {hasDiscount && (
                                            <span className="absolute left-0 top-0 rounded-br-md bg-rose-600 px-1.5 py-1 text-[9px] font-black text-white">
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
                                                className="line-clamp-2 text-left text-xs font-extrabold leading-5 text-slate-900 hover:text-emerald-700 sm:text-sm"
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

                                        <div className="mt-2 flex items-center justify-between gap-2">

                                            <div className="flex h-8 items-center overflow-hidden rounded-lg border border-slate-200 bg-slate-50">

                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        decreaseQuantity(item.id)
                                                    }
                                                    aria-label="Decrease quantity"
                                                    className="flex h-full w-8 items-center justify-center text-slate-700 hover:bg-slate-200"
                                                >
                                                    <Minus size={14} />
                                                </button>

                                                <span className="min-w-7 text-center text-xs font-black">
                                                    {item.quantity}
                                                </span>

                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        increaseQuantity(item.id)
                                                    }
                                                    disabled={atStockLimit}
                                                    aria-label="Increase quantity"
                                                    className="flex h-full w-8 items-center justify-center bg-emerald-600 text-white hover:bg-emerald-700 disabled:bg-slate-300"
                                                >
                                                    <Plus size={14} />
                                                </button>

                                            </div>

                                            <button
                                                type="button"
                                                onClick={() =>
                                                    removeFromCart(item.id)
                                                }
                                                className="flex items-center gap-1 rounded-lg px-2 py-1.5 text-[10px] font-bold text-rose-500 hover:bg-rose-50"
                                            >
                                                <Trash2 size={13} />
                                                Remove
                                            </button>

                                        </div>

                                        {hasDiscount && (
                                            <p className="mt-1 text-[10px] font-semibold text-emerald-700">
                                                You save ₹
                                                {(discountAmount * item.quantity).toFixed(2)}
                                            </p>
                                        )}

                                        {atStockLimit && (
                                            <p className="mt-1 text-[10px] font-medium text-orange-600">
                                                Maximum stock reached
                                            </p>
                                        )}

                                    </div>
                                </article>
                            );
                        })}

                    </section>

                    {/* MAIN BILL DETAILS */}

                    <aside className="h-fit overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">

                        <div className="bg-slate-950 px-4 py-4 text-white">
                            <div className="flex items-center justify-between">

                                <div>
                                    <p className="text-[10px] font-bold uppercase tracking-widest text-emerald-400">
                                        ApnaMart
                                    </p>

                                    <h2 className="mt-1 text-lg font-black">
                                        Bill Details
                                    </h2>
                                </div>

                                <ShoppingCart size={22} />

                            </div>
                        </div>

                        <div className="space-y-4 p-4">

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

                            {!showCheckout && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        setShowCheckout(true);

                                        window.scrollTo({
                                            top: 0,
                                            behavior: "smooth",
                                        });
                                    }}
                                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3.5 text-sm font-black text-white shadow-lg transition hover:bg-emerald-700 active:scale-[0.98]"
                                >
                                    Proceed to Checkout
                                    <ArrowRight size={17} />
                                </button>
                            )}

                            {showCheckout && (
                                <button
                                    type="button"
                                    onClick={() => setShowCheckout(false)}
                                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs font-bold text-slate-700 hover:bg-slate-100"
                                >
                                    ← Back to Cart
                                </button>
                            )}

                            <div className="flex items-center justify-center gap-1.5 pt-1 text-[10px] font-medium text-slate-400">
                                <ShieldCheck size={14} />
                                Safe & Secure Ordering
                            </div>

                        </div>
                    </aside>

                </div>
            </div>

            <Footer />
        </div>
    );
}

export default Cart;
