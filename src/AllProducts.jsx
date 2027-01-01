import { useCallback, useEffect, useRef, useState } from "react";

import { supabase } from "./supabase";
import { useCart } from "./cartcontext";
import { useSearchParams, useNavigate } from "react-router-dom";

// Total kitne products dikhane hain
const MAX_PRODUCTS = 30;

// Is visit ke liye list yaad rakhta hai
const randomIdsCache = new Map();

// Aaj ka din (India time). Raat 12 baje badalta hai.
const TODAY = Math.floor((Date.now() + 5.5 * 60 * 60 * 1000) / 86400000);

// Din + product ID se ek random jaisa number banata hai
const dailyScore = (id) => {
    let hash = 2166136261;

    for (const char of `${TODAY}:${id}`) {
        hash = Math.imul(hash ^ char.charCodeAt(0), 16777619);
    }

    hash = Math.imul(hash ^ (hash >>> 16), 2246822507);
    hash = Math.imul(hash ^ (hash >>> 13), 3266489909);

    return (hash ^ (hash >>> 16)) >>> 0;
};

// Din bhar same order, agle din naya order
const dailyShuffle = (list) =>
    [...list].sort((a, b) => dailyScore(a) - dailyScore(b));

function AllProducts() {
    const [products, setProducts] = useState([]);
    const [loading, setLoading] = useState(true);
    const [loadingMore, setLoadingMore] = useState(false);
    const [hasMore, setHasMore] = useState(true);
    const [fetchError, setFetchError] = useState(false);

    const [searchParams] = useSearchParams();
    const navigate = useNavigate();

    const selectedCategory = searchParams.get("category");

    const {
        cart,
        addToCart,
        decreaseQuantity,
        increaseQuantity,
    } = useCart();

    // REFS
    const pageRef = useRef(0);
    const loadingRef = useRef(false);
    const hasMoreRef = useRef(true);
    const requestIdRef = useRef(0);
    const loadMoreRef = useRef(null);

    // Ek request mein sirf 5 products
    const BATCH_SIZE = 5;

    const PRODUCT_COLUMNS =
        "id, name, price, offer_price, stock, category, weight, description, image_url, created_at";

    // DISCOUNT
    const getDiscount = (price, offerPrice) => {
        if (
            price == null ||
            offerPrice == null ||
            Number(price) <= 0 ||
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

    // LOAD PRODUCTS
    const loadProducts = useCallback(
        async (reset = false) => {
            if (!reset && loadingRef.current) return;
            if (!reset && !hasMoreRef.current) return;

            if (reset) {
                requestIdRef.current += 1;
                loadingRef.current = false;

                pageRef.current = 0;
                hasMoreRef.current = true;

                setProducts([]);
                setHasMore(true);
                setFetchError(false);
                setLoading(true);
                setLoadingMore(false);
            }

            loadingRef.current = true;

            const requestId = requestIdRef.current;

            if (!reset) {
                setLoadingMore(true);
            }

            const from = pageRef.current * BATCH_SIZE;

            try {
                const cacheKey = selectedCategory || "all";

                // Step 1: sirf IDs lao aur unme se random 30 chuno
                if (!randomIdsCache.has(cacheKey)) {
                    let idQuery = supabase
                        .from("products")
                        .select("id")
                        .eq("is_active", true);

                    if (selectedCategory) {
                        idQuery = idQuery.eq("category", selectedCategory);
                    }

                    const { data: idRows, error: idError } = await idQuery;

                    if (idError) throw idError;

                    if (!randomIdsCache.has(cacheKey)) {
                        randomIdsCache.set(
                            cacheKey,
                            dailyShuffle((idRows || []).map((row) => row.id))
                                .slice(0, MAX_PRODUCTS)
                        );
                    }
                }

                if (requestId !== requestIdRef.current) {
                    return;
                }

                // Step 2: un IDs mein se agla batch lao
                const ids = randomIdsCache.get(cacheKey);
                const batchIds = ids.slice(from, from + BATCH_SIZE);

                let data = [];

                if (batchIds.length > 0) {
                    const result = await supabase
                        .from("products")
                        .select(PRODUCT_COLUMNS)
                        .eq("is_active", true)
                        .in("id", batchIds);

                    if (requestId !== requestIdRef.current) {
                        return;
                    }

                    if (result.error) throw result.error;

                    // Random order wapas lagao
                    data = batchIds
                        .map((id) => result.data.find((item) => item.id === id))
                        .filter(Boolean);
                }

                const newProducts = data || [];

                if (reset) {
                    setProducts(newProducts);
                } else {
                    setProducts((previous) => [
                        ...previous,
                        ...newProducts,
                    ]);
                }

                pageRef.current += 1;

                const moreAvailable =
                    from + BATCH_SIZE < ids.length;

                hasMoreRef.current = moreAvailable;
                setHasMore(moreAvailable);

            } catch (error) {
                if (requestId === requestIdRef.current) {
                    console.error("FETCH ERROR:", error);
                    setFetchError(true);
                }
            } finally {
                if (requestId === requestIdRef.current) {
                    loadingRef.current = false;
                    setLoading(false);
                    setLoadingMore(false);
                }
            }
        },
        [selectedCategory]
    );

    // FIRST LOAD / CATEGORY CHANGE
    useEffect(() => {
        loadProducts(true);

        return () => {
            requestIdRef.current += 1;
            loadingRef.current = false;
        };
    }, [loadProducts]);

    // SMART AUTO LOADING
    useEffect(() => {
        if (
            loading ||
            loadingMore ||
            !hasMore ||
            fetchError
        ) {
            return;
        }

        const element = loadMoreRef.current;

        if (!element) return;
        const observer = new IntersectionObserver(
            (entries) => {
                if (entries[0].isIntersecting) {
                    loadProducts(false);
                }
            },
            {
                root: null,
                rootMargin: "700px 0px",
                threshold: 0.1,
            }
        );

        observer.observe(element);

        return () => {
            observer.disconnect();
        };
    }, [
        loading,
        loadingMore,
        hasMore,
        fetchError,
        products.length,
        loadProducts,
    ]);

    // PRODUCT NAVIGATION
    const openProduct = (productId) => {
        navigate(`/product/${productId}`);
    };

    // INITIAL LOADING
    if (loading) {
        return (
            <main className="min-h-screen bg-[var(--page-bg)] px-5 py-10">
                <div className="max-w-7xl mx-auto">
                    <div className="flex justify-center items-center py-20">
                        <div className="text-center">
                            <div className="w-10 h-10 border-4 border-gray-300 border-t-[var(--primary)] rounded-full animate-spin mx-auto" />

                            <h2 className="text-lg font-semibold text-[var(--text-main)] mt-4">
                                Loading products...
                            </h2>
                        </div>
                    </div>
                </div>
            </main>
        );
    }

    return (
        <main className="bg-gradient-to-br from-violet-100 via-purple-100 to-fuchsia-100 min-h-screen px-0.5 sm:px-5 py-0 space-y-0">   <div className="max-w-7xl mx-auto">

                {/* HEADER */}
                <div className="mb-4 sm:mb-8">
                    <h1 className="text-xl sm:text-3xl font-bold tracking-tight text-[var(--text-main)]">
                        {selectedCategory
                            ? `${selectedCategory} 🛒`
                            : " Products 🛒"}
                    </h1>

                    <p className="text-sm sm:text-base text-gray-500 mt-0.5">
                        Fresh products at the best prices
                    </p>
                </div>

                {/* ERROR */}
                {fetchError ? (
                    <div className="bg-white rounded-2xl p-10 text-center shadow-sm">
                        <div className="text-5xl mb-4">⚠️</div>

                        <h2 className="text-xl font-bold text-[var(--text-main)]">
                            Unable to load products
                        </h2>

                        <p className="text-gray-500 mt-2">
                            Please check your connection and try again.
                        </p>

                        <button
                            onClick={() => loadProducts(true)}
                            className="mt-5 bg-[var(--primary)] text-white px-6 py-3 rounded-xl font-semibold"
                        >
                            Try Again
                        </button>
                    </div>
                ) : products.length === 0 ? (
                    <div className="bg-white rounded-2xl p-10 text-center shadow-sm">
                        <div className="text-6xl mb-4">📦</div>

                        <h2 className="text-xl font-bold text-[var(--text-main)]">
                            No products available
                        </h2>

                        <p className="text-gray-500 mt-2">
                            Please check again later.
                        </p>
                    </div>
                ) : (
                    <>
                        {/* PRODUCT GRID */}
                        <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-6 gap-0.5 sm:gap-3">
                            {products.map((product) => {
                                const discount = getDiscount(
                                    product.price,
                                    product.offer_price
                                );

                                const hasOffer =
                                    product.offer_price != null &&
                                    Number(product.offer_price) <
                                    Number(product.price);

                                const stock = Math.max(
                                    0,
                                    Number(product.stock) || 0
                                );

                                const cartItem = cart.find(
                                    (item) => item.id === product.id
                                );

                                return (
                                    <div
                                        key={product.id}
                                        className="group flex flex-col bg-white rounded-xl overflow-hidden border border-gray-200/70 shadow-sm hover:shadow-lg hover:border-[var(--primary)] transition duration-300"
                                    >
                                        {/* PRODUCT AREA */}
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
                                                        loading="lazy"
                                                        decoding="async"
                                                        className={`absolute inset-0 w-full h-full object-contain group-hover:scale-105 transition duration-300 ${stock === 0 ? "grayscale opacity-60" : ""}`}
                                                        onError={(e) => {
                                                            e.currentTarget.style.display =
                                                                "none";
                                                        }}
                                                    />
                                                ) : (
                                                    <span className="text-4xl">
                                                        🛒
                                                    </span>
                                                )}

                                                {hasOffer && discount > 0 && (
                                                    <span className="absolute top-0 left-0 bg-red-500 text-white text-[10px] sm:text-xs font-bold px-2 py-1 rounded-br-xl">
                                                        {discount}% OFF
                                                    </span>
                                                )}
                                            </div>

                                            {/* CONTENT */}
                                            <div className="px-1.5 pt-1.5 sm:px-2.5 sm:pt-2">
                                                <h2 className="text-[11px] sm:text-sm font-semibold leading-snug text-[var(--text-main)] line-clamp-2 min-h-[2.75em]">
                                                    {product.name}
                                                </h2>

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

                                                {/* STOCK */}
                                                <p className="text-[10px] sm:text-xs font-semibold text-orange-600 min-h-[1.5em]">
                                                    {stock > 0 && stock <= 5 ? `Only ${stock} left` : ""}
                                                </p>
                                            </div>
                                        </div>

                                        {/* CART CONTROLS */}
                                        <div className="p-1.5 pt-1 sm:p-2.5 sm:pt-1.5">
                                            {stock > 0 && cartItem ? (
                                                <div className="flex h-7 sm:h-9 items-center justify-between rounded-xl overflow-hidden bg-[var(--primary)] text-white">
                                                    <button
                                                        onClick={() =>
                                                            decreaseQuantity(product.id)
                                                        }
                                                        className="w-7 sm:w-9 h-full text-base font-bold hover:bg-[var(--primary-dark)] transition"
                                                    >
                                                        −
                                                    </button>

                                                    <span className="text-sm font-bold">
                                                        {cartItem.quantity}
                                                    </span>

                                                    <button
                                                        onClick={() =>
                                                            increaseQuantity(product.id)
                                                        }
                                                        disabled={
                                                            cartItem.quantity >= stock
                                                        }
                                                        className="w-7 sm:w-9 h-full text-base font-bold hover:bg-[var(--primary-dark)] disabled:opacity-40 disabled:cursor-not-allowed transition"
                                                    >
                                                        +
                                                    </button>
                                                </div>
                                            ) : stock > 0 ? (
                                                <button
                                                    onClick={() =>
                                                        addToCart(product)
                                                    }
                                                    className="w-full h-7 sm:h-9 rounded-xl border-2 border-[var(--primary)] text-[var(--primary)] text-xs font-bold hover:bg-[var(--primary)] hover:text-white active:scale-95 transition"
                                                >
                                                    Add
                                                </button>
                                            ) : (
                                                <button
                                                    disabled
                                                    className="w-full h-7 sm:h-9 rounded-xl bg-gray-100 text-gray-500 text-[11px] font-semibold cursor-not-allowed"
                                                >
                                                    Out of Stock
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>

                        {/* SMART LOADING AREA */}
                        <div
                            ref={loadMoreRef}
                            className="w-full min-h-10 flex items-center justify-center py-5"
                        >
                            {loadingMore && (
                                <div className="flex flex-col items-center">
                                    <div className="w-8 h-8 border-4 border-gray-300 border-t-[var(--primary)] rounded-full animate-spin" />

                                    <p className="text-sm text-gray-500 mt-3">
                                        Loading more products...
                                    </p>
                                </div>
                            )}

                            {!hasMore && !loadingMore && (
                                        <p className="text-xl sm:text-3xl font-extrabold tracking-tight bg-gradient-to-r from-green-700 via-amber-500 to-green-600 bg-clip-text text-transparent drop-shadow-sm">
                                            Apno Ki Pasand, Apno Ka Mart!
                                        </p>
                            )}
                        </div>
                    </>
                )}
            </div>
        </main>
    );
}

export default AllProducts;