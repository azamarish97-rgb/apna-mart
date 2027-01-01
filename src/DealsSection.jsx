
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Swiper, SwiperSlide } from "swiper/react";
import { FreeMode } from "swiper/modules";

import {
    Flame,
    ArrowRight,
    ShoppingBag,
    Zap,
} from "lucide-react";

import "swiper/css";
import "swiper/css/free-mode";

import { supabase } from "./supabase";
import { useCart } from "./cartcontext";

function DealsSection() {
    const [deals, setDeals] = useState([]);
    const [loading, setLoading] = useState(true);

    const navigate = useNavigate();

    const {
        cart,
        addToCart,
        decreaseQuantity,
        increaseQuantity,
    } = useCart();

    const openProduct = (productId) => {
        navigate(`/product/${productId}`);
    };

    // FETCH ADMIN SELECTED DEALS
    useEffect(() => {
        const getDeals = async () => {
            setLoading(true);

            const { data, error } = await supabase
                .from("products")
                .select("*")
                .eq("is_active", true)
                .eq("is_deal", true)
                .not("offer_price", "is", null)
                .order("created_at", { ascending: false });

            if (error) {
                console.error("DEALS ERROR:", error);
                setDeals([]);
            } else {
                setDeals(data || []);
            }

            setLoading(false);
        };

        getDeals();
    }, []);

    // DISCOUNT
    const getDiscount = (price, offerPrice) => {
        if (
            !price ||
            !offerPrice ||
            Number(offerPrice) >= Number(price)
        ) {
            return 0;
        }

        return Math.round(
            ((Number(price) - Number(offerPrice)) /
                Number(price)) * 100
        );
    };

    // LOADING
    if (loading) {
        return (
            <div className="max-w-7xl mx-auto px-3 sm:px-5 mt-6 sm:mt-10">
                <div className="flex gap-2 overflow-hidden">
                    {[...Array(6)].map((_, i) => (
                        <div
                            key={i}
                            className="h-48 sm:h-56 w-[31%] sm:w-[23%] lg:w-[15%] flex-shrink-0 rounded-xl bg-purple-100 animate-pulse"
                        />
                    ))}
                </div>
            </div>
        );
    }

    if (deals.length === 0) {
        return null;
    }

    return (
        <section className="max-w-7xl mx-1 sm:mx-auto  mt-1 overflow-hidden rounded-2xl bg-gradient-to-br from-[#241442] to-[#54206d] px-2.5 py-4 sm:px-5 sm:py-6">

            {/* HEADER */}
            <div className="flex items-center justify-between gap-2 mb-4">

                <div className="flex items-center gap-2.5">

                    <div className="flex h-9 w-9 sm:h-11 sm:w-11 items-center justify-center rounded-xl bg-orange-500">
                        <Flame size={22} className="text-white" />
                    </div>

                    <div>
                        <h2 className="text-lg sm:text-2xl font-extrabold text-white">
                            Deals of the Day
                        </h2>

                        <p className="text-[10px] sm:text-xs text-purple-200">
                            Amazing offers, limited time!
                        </p>
                    </div>

                </div>

                <Link
                    to="/deals"
                    className="flex items-center gap-1 rounded-full bg-white/15 px-3 py-2 text-[11px] sm:text-sm font-bold text-white hover:bg-white/25"
                >
                    View all
                    <ArrowRight size={14} />
                </Link>

            </div>

            {/* SWIPER */}
            <Swiper
                modules={[FreeMode]}
                slidesPerView="auto"
                spaceBetween={8}
                freeMode={{
                    enabled: true,
                    momentum: true,
                    momentumRatio: 0.7,
                }}
                grabCursor={false}
                className="!pb-2"
            >

                {deals.map((product) => {
                    const discount = getDiscount(
                        product.price,
                        product.offer_price
                    );

                    const stock = Number(product.stock);

                    const cartItem = cart.find(
                        (item) => item.id === product.id
                    );

                    return (
                        <SwiperSlide
                            key={product.id}
                            className="!h-auto !w-[31%] sm:!w-[23%] lg:!w-[15%]"
                        >

                            {/* PRODUCT CARD */}
                            <div className="flex h-full flex-col overflow-hidden rounded-xl border border-purple-100 bg-white shadow-sm">

                                {/* PRODUCT IMAGE */}
                                <div
                                    onClick={() => openProduct(product.id)}
                                    className="relative cursor-pointer"
                                >

                                    <div className="relative aspect-square overflow-hidden bg-purple-50">

                                        {product.image_url ? (
                                            <img
                                                src={product.image_url}
                                                alt={product.name}
                                                loading="lazy"
                                                decoding="async"
                                                className={`absolute inset-0 h-full w-full object-cover ${stock > 0
                                                        ? ""
                                                        : "grayscale opacity-50"
                                                    }`}
                                            />
                                        ) : (
                                            <div className="absolute inset-0 flex items-center justify-center text-4xl">
                                                🛒
                                            </div>
                                        )}

                                    </div>

                                    {/* DISCOUNT */}
                                    {discount > 0 && (
                                        <span className="absolute top-0 left-0 flex items-center gap-0.5 rounded-br-lg bg-red-600 px-2 py-1 text-[9px] sm:text-xs font-extrabold text-white">
                                            <Zap size={11} fill="white" />
                                            {discount}% OFF
                                        </span>
                                    )}

                                    {stock <= 0 && (
                                        <div className="absolute inset-0 flex items-center justify-center bg-black/35">
                                            <span className="rounded-full bg-white px-3 py-1.5 text-[10px] font-bold text-red-600">
                                                SOLD OUT
                                            </span>
                                        </div>
                                    )}

                                </div>

                                {/* DETAILS */}
                                <div
                                    onClick={() => openProduct(product.id)}
                                    className="flex-1 cursor-pointer px-1.5 pt-2 sm:px-2.5 sm:pt-2"
                                >

                                    <h3 className="line-clamp-2 min-h-[2.7em] text-[11px] sm:text-sm font-bold leading-snug text-slate-800">
                                        {product.name}
                                    </h3>

                                    <p className="mt-0.5 min-h-[1.5em] truncate text-[10px] sm:text-xs text-slate-500">
                                        {product.weight}
                                    </p>

                                    {/* PRICE */}
                                    <div className="mt-1 flex flex-wrap items-baseline gap-x-1.5">

                                        <span className="text-sm sm:text-base font-extrabold text-purple-800">
                                            ₹{product.offer_price}
                                        </span>

                                        <span className="text-[10px] sm:text-xs text-gray-400 line-through">
                                            ₹{product.price}
                                        </span>

                                    </div>

                                    {discount > 0 && (
                                        <p className="mt-0.5 text-[9px] sm:text-[10px] font-bold text-emerald-600">
                                            Save ₹{(
                                                Number(product.price) -
                                                Number(product.offer_price)
                                            ).toFixed(2)}
                                        </p>
                                    )}

                                </div>

                                {/* CART CONTROLS */}
                                <div
                                    className="p-1.5 sm:p-2"
                                    onClick={(e) => e.stopPropagation()}
                                >

                                    {stock > 0 && cartItem ? (

                                        <div className="flex h-7 sm:h-9 items-center justify-between overflow-hidden rounded-lg bg-purple-700 text-white">

                                            <button
                                                onClick={() => decreaseQuantity(product.id)}
                                                className="h-full w-7 sm:w-9 font-bold"
                                            >
                                                −
                                            </button>

                                            <span className="text-xs sm:text-sm font-bold">
                                                {cartItem.quantity}
                                            </span>

                                            <button
                                                onClick={() => increaseQuantity(product.id)}
                                                disabled={cartItem.quantity >= stock}
                                                className="h-full w-7 sm:w-9 font-bold disabled:opacity-40"
                                            >
                                                +
                                            </button>

                                        </div>

                                    ) : stock > 0 ? (

                                        <button
                                            onClick={() => addToCart(product)}
                                            className="flex h-7 sm:h-9 w-full items-center justify-center gap-1 rounded-lg bg-gradient-to-r from-purple-700 to-fuchsia-600 text-[10px] sm:text-xs font-bold text-white active:scale-95"
                                        >
                                            <ShoppingBag size={13} />
                                            Add
                                        </button>

                                    ) : (

                                        <button
                                            disabled
                                            className="h-7 sm:h-9 w-full rounded-lg bg-gray-100 text-[9px] sm:text-xs font-semibold text-gray-500"
                                        >
                                            Out of Stock
                                        </button>

                                    )}

                                </div>

                            </div>

                        </SwiperSlide>
                    );
                })}

            </Swiper>

            {/* FOOTER */}
            <div className="mt-2 flex items-center justify-center gap-2 border-t border-white/15 pt-3">
                <Zap size={12} className="text-yellow-300" />
                <p className="text-[10px] sm:text-xs font-semibold text-purple-100">
                    Grab your favourites before the deals end!
                </p>
                <Zap size={12} className="text-yellow-300" />
            </div>

        </section>
    );
}

export default DealsSection;
