import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { supabase } from "./supabase";
import { useCart } from "./cartcontext";

function NewArrivals() {
    const [products, setProducts] = useState([]);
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
    // GET NEW PRODUCTS - BANDWIDTH OPTIMIZED
    // =====================================================

    useEffect(() => {
        let isMounted = true;

        const getProducts = async () => {
            try {
                const { data, error } = await supabase
                    .from("products")
                    .select(
                        "id, name, price, offer_price, stock, weight, image_url, created_at"
                    )
                    .eq("is_active", true)
                    .order("created_at", {
                        ascending: false,
                    })
                    .limit(8);

                if (error) throw error;

                if (isMounted) {
                    setProducts(data || []);
                }
            } catch (error) {
                console.error("SUPABASE ERROR:", error);

                if (isMounted) {
                    setProducts([]);
                }
            } finally {
                if (isMounted) {
                    setLoading(false);
                }
            }
        };

        getProducts();

        return () => {
            isMounted = false;
        };
    }, []);

    // =====================================================
    // DISCOUNT
    // =====================================================

    const getDiscount = (price, offerPrice) => {
        if (
            price == null ||
            Number(price) <= 0 ||
            offerPrice == null ||
            Number(offerPrice) <= 0 ||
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
                            className="h-44 sm:h-56 min-w-[31%] sm:min-w-[23%] lg:min-w-[15%] rounded-xl bg-[var(--primary-light)] animate-pulse"
                        />
                    ))}
                </div>
            </div>
        );
    }

    // =====================================================
    // EMPTY
    // =====================================================

    if (products.length === 0) {
        return null;
    }

    // =====================================================
    // UI
    // =====================================================

    return (
        <div className="max-w-7xl mx-auto px-3 sm:px-5 mt-6 sm:mt-10">

            {/* HEADER */}

            <div className="flex items-center justify-between mb-3">
                <h2 className="text-lg sm:text-2xl font-bold tracking-tight text-[var(--text-main)]">
                    🆕 New Arrivals
                </h2>

                <Link
                    to="/products"
                    className="text-[var(--primary)] font-semibold text-sm hover:underline"
                >
                    View all →
                </Link>
            </div>

            {/* HORIZONTAL SIDE SLIDER */}

            <div className="flex gap-2 sm:gap-3 overflow-x-auto overflow-y-hidden scroll-smooth snap-x snap-mandatory pb-3 scrollbar-hide">
                {products.map((product) => {
                    const discount = getDiscount(
                        product.price,
                        product.offer_price
                    );

                    const hasOffer =
                        product.offer_price != null &&
                        Number(product.offer_price) > 0 &&
                        Number(product.offer_price) <
                        Number(product.price);

                    const stock = Number(product.stock) || 0;

                    const cartItem = cart.find(
                        (item) => item.id === product.id
                    );

                    return (
                        <div
                            key={product.id}
                            className="group flex flex-col flex-shrink-0 snap-start w-[31%] min-w-[31%] sm:w-[23%] sm:min-w-[23%] lg:w-[15%] lg:min-w-[15%] bg-white rounded-xl overflow-hidden border border-gray-200/70 shadow-sm hover:shadow-lg hover:border-[var(--primary)] transition duration-300"
                        >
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
                                            alt={product.name || "Product"}
                                            className={`absolute inset-0 w-full h-full object-contain group-hover:scale-105 transition duration-300 ${stock <= 0 ? "grayscale opacity-60" : ""}`}
                                            loading="lazy"
                                            decoding="async"
                                        />
                                    ) : (
                                        <span className="text-4xl">
                                            🛒
                                        </span>
                                    )}

                                    {/* DISCOUNT */}

                                    {hasOffer && discount > 0 && (
                                        <span className="absolute top-0 left-0 bg-[var(--primary)] text-white text-[10px] sm:text-xs font-bold px-1.5 py-0.5 rounded-br-lg">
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

                                    <div className="flex items-baseline gap-1.5 flex-wrap mt-1">
                                        <span className="text-sm sm:text-base font-extrabold text-[var(--text-main)]">
                                            ₹{hasOffer ? product.offer_price : product.price}
                                        </span>

                                        {hasOffer && (
                                            <span className="text-[10px] sm:text-xs text-gray-400 line-through">
                                                ₹{product.price}
                                            </span>
                                        )}
                                    </div>
                                </div>
                            </div>

                            {/* CART CONTROLS */}

                            <div className="p-1.5 sm:p-2.5">
                                {stock > 0 && cartItem ? (
                                    <div className="flex h-7 sm:h-9 items-center justify-between rounded-lg overflow-hidden bg-[var(--primary)] text-white">
                                        <button
                                            type="button"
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
                                            type="button"
                                            onClick={() =>
                                                increaseQuantity(
                                                    product.id
                                                )
                                            }
                                            disabled={
                                                cartItem.quantity >= stock
                                            }
                                            className="w-7 sm:w-9 h-full font-bold disabled:opacity-40"
                                        >
                                            +
                                        </button>
                                    </div>
                                ) : stock > 0 ? (
                                    <button
                                        type="button"
                                        onClick={() =>
                                            addToCart(product)
                                        }
                                        className="w-full h-7 sm:h-9 rounded-lg border-2 border-[var(--primary)] text-[var(--primary)] text-xs font-bold hover:bg-[var(--primary)] hover:text-white active:scale-95 transition"
                                    >
                                        Add
                                    </button>
                                ) : (
                                    <button
                                        type="button"
                                        disabled
                                        className="w-full h-7 sm:h-9 rounded-lg bg-gray-100 text-gray-500 text-[10px] sm:text-xs font-semibold"
                                    >
                                        Out of Stock
                                    </button>
                                )}
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
}

export default NewArrivals;