import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Swiper, SwiperSlide } from "swiper/react";
import { FreeMode } from "swiper/modules";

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

    // =====================================================
    // OPEN PRODUCT DETAILS
    // =====================================================

    const openProduct = (productId) => {
        navigate(`/product/${productId}`);
    };

    // =====================================================
    // GET DISCOUNTED PRODUCTS
    // =====================================================

    useEffect(() => {
        const getDeals = async () => {
            setLoading(true);

            const { data, error } = await supabase
                .from("products")
                .select("*")
                .eq("is_active", true)
                .not("offer_price", "is", null)
                .order("created_at", {
                    ascending: false,
                })
                .limit(10);

            if (error) {
                console.error("SUPABASE ERROR:", error);
                setLoading(false);
                return;
            }

            setDeals(data || []);
            setLoading(false);
        };

        getDeals();
    }, []);

    // =====================================================
    // DISCOUNT
    // =====================================================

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
                Number(price)) *
            100
        );
    };

    // =====================================================
    // LOADING
    // =====================================================

    if (loading) {
        return (
            <div className="max-w-7xl mx-auto px-3 sm:px-5 mt-6 sm:mt-10">
                <div className="flex gap-2 sm:gap-3 overflow-hidden">
                    {[...Array(6)].map((_, i) => (
                        <div
                            key={i}
                            className="h-44 sm:h-56 w-[31%] sm:w-[23%] lg:w-[15%] flex-shrink-0 rounded-xl bg-[var(--primary-light)] animate-pulse"
                        />
                    ))}
                </div>
            </div>
        );
    }

    // =====================================================
    // EMPTY
    // =====================================================

    if (deals.length === 0) {
        return null;
    }

    // =====================================================
    // UI
    // =====================================================

    return (
        <div className="max-w-7xl mx-auto px-3 sm:px-5 mt-6 sm:mt-10">

            {/* SECTION HEADER */}

            <div className="flex items-center justify-between mb-3">
                <h2 className="text-lg sm:text-2xl font-bold tracking-tight text-[var(--text-main)]">
                    🔥 Deals of the Day
                </h2>

                <Link
                    to="/products"
                    className="text-[var(--primary)] font-semibold text-sm hover:underline"
                >
                    View all →
                </Link>
            </div>

            {/* PRODUCTS */}

            <Swiper
                modules={[FreeMode]}
                slidesPerView="auto"
                spaceBetween={8}
                freeMode={true}
                grabCursor={true}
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
                            <div className="group flex h-full flex-col bg-white rounded-xl overflow-hidden border border-gray-200/70 shadow-sm hover:border-[var(--primary)] transition duration-300">

                                {/* CLICKABLE PRODUCT AREA */}

                                <div
                                    onClick={() =>
                                        openProduct(product.id)
                                    }
                                    className="cursor-pointer flex-1"
                                >
                                    {/* IMAGE */}

                                    <div className="relative aspect-square bg-[var(--primary-light)] flex items-center justify-center overflow-hidden">
                                        {product.image_url ? (
                                            <img
                                                src={product.image_url}
                                                alt={product.name}
                                                className={`absolute inset-0 w-full h-full object-contain group-hover:scale-105 transition duration-300 ${stock > 0 ? "" : "grayscale opacity-60"}`}
                                                loading="lazy"
                                            />
                                        ) : (
                                            <span className="text-3xl">
                                                🛒
                                            </span>
                                        )}

                                        {/* DISCOUNT */}

                                        {discount > 0 && (
                                            <span className="absolute top-0 left-0 bg-red-500 text-white text-[10px] sm:text-xs font-bold px-1.5 py-0.5 rounded-br-lg">
                                                {discount}% OFF
                                            </span>
                                        )}
                                    </div>

                                    {/* DETAILS */}

                                    <div className="px-1.5 pt-1.5 sm:px-2.5 sm:pt-2">

                                        {/* NAME */}

                                        <h3 className="text-[11px] sm:text-sm font-semibold leading-snug text-[var(--text-main)] line-clamp-2 min-h-[2.75em]">
                                            {product.name}
                                        </h3>

                                        {/* WEIGHT */}

                                        <p className="text-[10px] sm:text-xs text-gray-500 truncate mt-0.5 min-h-[1.5em]">
                                            {product.weight}
                                        </p>

                                        {/* PRICE */}

                                        <div className="flex items-baseline gap-1.5 mt-1 flex-wrap">
                                            <span className="text-sm sm:text-base font-extrabold text-[var(--text-main)]">
                                                ₹{product.offer_price}
                                            </span>

                                            <span className="text-[10px] sm:text-xs text-gray-400 line-through">
                                                ₹{product.price}
                                            </span>
                                        </div>
                                    </div>
                                </div>

                                {/* CART CONTROLS */}

                                <div className="p-1.5 sm:p-2.5">
                                    {stock > 0 && cartItem ? (
                                        <div className="flex h-7 sm:h-9 items-center justify-between rounded-lg overflow-hidden bg-[var(--primary)] text-white">
                                            <button
                                                onClick={() =>
                                                    decreaseQuantity(
                                                        product.id
                                                    )
                                                }
                                                className="w-7 sm:w-9 h-full font-bold"
                                            >
                                                −
                                            </button>

                                            <span className="text-xs sm:text-sm font-bold">
                                                {cartItem.quantity}
                                            </span>

                                            <button
                                                onClick={() =>
                                                    increaseQuantity(
                                                        product.id
                                                    )
                                                }
                                                disabled={
                                                    cartItem.quantity >=
                                                    stock
                                                }
                                                className="w-7 sm:w-9 h-full font-bold disabled:opacity-40"
                                            >
                                                +
                                            </button>
                                        </div>
                                    ) : stock > 0 ? (
                                        <button
                                            onClick={() =>
                                                addToCart(product)
                                            }
                                            className="w-full h-7 sm:h-9 rounded-lg border-2 border-[var(--primary)] text-[var(--primary)] text-xs font-bold hover:bg-[var(--primary)] hover:text-white active:scale-95 transition"
                                        >
                                            Add
                                        </button>
                                    ) : (
                                        <button
                                            disabled
                                            className="w-full h-7 sm:h-9 rounded-lg bg-gray-100 text-gray-500 text-[10px] sm:text-xs font-semibold"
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
        </div>
    );
}

export default DealsSection;