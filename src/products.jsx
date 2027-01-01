
import { useEffect, useState, useRef } from "react";
import { supabase } from "./supabase";
import { useCart } from "./cartcontext";
import { useSearchParams, useNavigate, Link } from "react-router-dom";
import { ShoppingCart } from "lucide-react";

const PAGE_SIZE = 15;

function Products() {
    const [products, setProducts] = useState([]);
    const [loading, setLoading] = useState(true);
    const [loadingMore, setLoadingMore] = useState(false);
    const [hasMore, setHasMore] = useState(true);
    const [fetchError, setFetchError] = useState(false);

    const [searchParams] = useSearchParams();
    const selectedCategory = searchParams.get("category");

    const navigate = useNavigate();

    const openProduct = (id) => {
        navigate(`/product/${id}`);
    };

    const sentinelRef = useRef(null);
    const requestLockRef = useRef(false);
    const nextPageRef = useRef(1);

    const {
        cart,
        addToCart,
        decreaseQuantity,
        increaseQuantity,
    } = useCart();

    const cartCount = cart.reduce(
        (total, item) => total + item.quantity,
        0
    );

    // FETCH PRODUCTS
    useEffect(() => {
        let cancelled = false;

        const getProducts = async () => {
            setLoading(true);
            setLoadingMore(false);
            setFetchError(false);
            setHasMore(true);
            setProducts([]);

            nextPageRef.current = 1;
            requestLockRef.current = false;

            let query = supabase
                .from("products")
                .select("*")
                .eq("is_active", true)
                .order("created_at", { ascending: false })
                .order("id", { ascending: false })
                .range(0, PAGE_SIZE - 1);

            if (selectedCategory) {
                query = query.eq("category", selectedCategory);
            }

            const { data, error } = await query;

            if (cancelled) return;

            if (error) {
                console.error("SUPABASE ERROR:", error);
                setFetchError(true);
                setHasMore(false);
                setProducts([]);
            } else {
                const fetchedProducts = data || [];
                setProducts(fetchedProducts);
                nextPageRef.current = 1;
                setHasMore(fetchedProducts.length === PAGE_SIZE);
            }

            setLoading(false);
        };

        getProducts();

        return () => {
            cancelled = true;
        };
    }, [selectedCategory]);

    // LOAD MORE PRODUCTS
    const loadMoreProducts = async () => {
        if (
            requestLockRef.current ||
            loading ||
            loadingMore ||
            !hasMore ||
            fetchError
        ) return;

        requestLockRef.current = true;
        setLoadingMore(true);

        const page = nextPageRef.current;
        const from = page * PAGE_SIZE;
        const to = from + PAGE_SIZE - 1;

        try {
            let query = supabase
                .from("products")
                .select("*")
                .eq("is_active", true)
                .order("created_at", { ascending: false })
                .order("id", { ascending: false })
                .range(from, to);

            if (selectedCategory) {
                query = query.eq("category", selectedCategory);
            }

            const { data, error } = await query;

            if (error) {
                console.error("LOAD MORE ERROR:", error);
                setFetchError(true);
                return;
            }

            const fetchedProducts = data || [];

            setProducts((previous) => [
                ...previous,
                ...fetchedProducts,
            ]);

            nextPageRef.current = page + 1;
            setHasMore(fetchedProducts.length === PAGE_SIZE);
        } finally {
            requestLockRef.current = false;
            setLoadingMore(false);
        }
    };

    // INFINITE SCROLL
    useEffect(() => {
        const sentinel = sentinelRef.current;

        if (!sentinel || loading || !hasMore || fetchError) return;

        const observer = new IntersectionObserver(
            (entries) => {
                if (entries[0].isIntersecting) {
                    loadMoreProducts();
                }
            },
            { rootMargin: "300px" }
        );

        observer.observe(sentinel);

        return () => observer.disconnect();
    }, [loading, hasMore, fetchError, products.length, selectedCategory]);

    // DISCOUNT
    const getDiscount = (price, offerPrice) => {
        if (
            price == null ||
            offerPrice == null ||
            Number(price) <= 0 ||
            Number(offerPrice) >= Number(price)
        ) return 0;

        return Math.round(
            ((Number(price) - Number(offerPrice)) / Number(price)) * 100
        );
    };

    // LOADING
    if (loading) {
        return (
            <main className="min-h-screen bg-[#F4F7F2] px-3 py-10">
                <div className="flex justify-center items-center py-20">
                    <div className="text-center">
                        <div className="w-10 h-10 border-4 border-gray-300 border-t-green-600 rounded-full animate-spin mx-auto" />
                        <h2 className="text-lg font-semibold text-gray-700 mt-4">
                            Loading products...
                        </h2>
                    </div>
                </div>
            </main>
        );
    }

    return (
        <main className="bg-[#F4F7F2] min-h-screen px-0.5 sm:px-4 py-5 sm:py-8">
            <div className="max-w-7xl mx-auto">

                {/* HEADING */}

                {/* HEADING */}
               

                {/* HEADING */}
                <div className="mb-5 px-1 flex items-center justify-between gap-3">
                    <div className="min-w-0 flex-1">
                        <h1 className="text-2xl sm:text-3xl font-extrabold text-[#183B2A]">
                            {selectedCategory
                                ? `${selectedCategory} 🛒`
                                : "All Products 🛒"}
                        </h1>

                        <p className="text-gray-500 text-sm mt-1">
                            Fresh products at the best prices
                        </p>
                    </div>

                    {/* CART BUTTON */}

                    <Link
                        to="/cart"
                        className="fixed top-5 right-8 sm:top-24 sm:right-6 z-[9999] w-12 h-12 flex items-center justify-center rounded-xl bg-[#16834A] text-white shadow-xl hover:bg-[#126B3C] transition"
                        aria-label={`Shopping cart, ${cartCount} items`}
                    >
                        <ShoppingCart size={23} />

                        {cartCount > 0 && (
                            <span className="absolute -top-1.5 -right-1.5 z-10 bg-yellow-300 text-gray-900 min-w-[21px] h-[21px] px-1 rounded-full text-[10px] flex items-center justify-center font-extrabold border-2 border-white leading-none">
                                {cartCount}
                            </span>
                        )}
                    </Link>

                </div>


                {/* ERROR */}
                {fetchError && products.length === 0 ? (
                    <div className="bg-white p-8 text-center shadow-sm">
                        <div className="text-5xl mb-4">⚠️</div>
                        <h2 className="text-xl font-bold text-gray-700">
                            Unable to load products
                        </h2>
                        <p className="text-gray-500 mt-2">
                            Please check your connection and try again.
                        </p>
                        <button
                            onClick={() => window.location.reload()}
                            className="mt-5 bg-green-600 text-white px-6 py-3 font-semibold"
                        >
                            Try Again
                        </button>
                    </div>
                ) : products.length === 0 ? (
                    <div className="bg-white p-10 text-center shadow-sm">
                        <div className="text-6xl mb-4">📦</div>
                        <h2 className="text-xl font-bold text-gray-700">
                            No products available
                        </h2>
                        <p className="text-gray-500 mt-2">
                            Please check again later.
                        </p>
                    </div>
                ) : (
                    <>
                        {/* PRODUCT GRID */}
                        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-0">
                            {products.map((product) => {
                                const discount = getDiscount(
                                    product.price,
                                    product.offer_price
                                );

                                const hasOffer =
                                    product.offer_price != null &&
                                    Number(product.offer_price) < Number(product.price);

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
                                        onClick={() => openProduct(product.id)}
                                        role="link"
                                        tabIndex={0}
                                        onKeyDown={(e) => {
                                            if (e.key === "Enter" || e.key === " ") {
                                                e.preventDefault();
                                                openProduct(product.id);
                                            }
                                        }}
                                        className="bg-white overflow-hidden border-r border-b border-[#E5EDE5] shadow-sm cursor-pointer hover:shadow-md transition-shadow"
                                    >
                                        {/* IMAGE */}
                                        <div className="relative h-44 sm:h-56 bg-[#EDF3EA] overflow-hidden">
                                            {product.image_url ? (
                                                <img
                                                    src={product.image_url}
                                                    alt={product.name || "Product"}
                                                    loading="lazy"
                                                    decoding="async"
                                                    className="w-full h-full object-cover"
                                                    onError={(e) => {
                                                        e.currentTarget.style.display = "none";
                                                    }}
                                                />
                                            ) : (
                                                <div className="w-full h-full flex items-center justify-center text-5xl">
                                                    🛒
                                                </div>
                                            )}

                                            {hasOffer && discount > 0 && (
                                                <span className="absolute top-2 left-2 bg-[#E34D38] text-white text-[11px] sm:text-xs font-bold px-2.5 py-1">
                                                    {discount}% OFF
                                                </span>
                                            )}
                                        </div>

                                        {/* CONTENT */}
                                        <div className="p-3 sm:p-4">
                                            <p className="text-[10px] sm:text-xs text-[#16834A] font-semibold uppercase truncate">
                                                {product.category || "Grocery"}
                                            </p>

                                            <h2 className="font-bold text-sm sm:text-lg text-[#183B2A] mt-1 line-clamp-2 min-h-[40px]">
                                                {product.name}
                                            </h2>

                                            {product.weight && (
                                                <p className="text-xs sm:text-sm text-gray-500 mt-1">
                                                    {product.weight}
                                                </p>
                                            )}

                                            {/* PRICE */}
                                            <div className="mt-3">
                                                {hasOffer ? (
                                                    <div className="flex items-center gap-2 flex-wrap">
                                                        <span className="text-lg sm:text-xl font-extrabold text-[#16834A]">
                                                            ₹{product.offer_price}
                                                        </span>
                                                        <span className="text-xs sm:text-sm text-gray-400 line-through">
                                                            ₹{product.price}
                                                        </span>
                                                    </div>
                                                ) : (
                                                    <span className="text-lg sm:text-xl font-extrabold text-[#16834A]">
                                                        ₹{product.price}
                                                    </span>
                                                )}
                                            </div>

                                            {/* STOCK */}
                                            <div className="mt-2">
                                                {stock > 0 ? (
                                                    <p className="text-[11px] sm:text-xs text-gray-500">
                                                        {stock} available
                                                    </p>
                                                ) : (
                                                    <p className="text-xs font-bold text-red-600">
                                                        Out of Stock
                                                    </p>
                                                )}
                                            </div>

                                            {/* CART CONTROLS */}
                                            {stock > 0 && cartItem ? (
                                                <div
                                                    onClick={(e) => e.stopPropagation()}
                                                    className="flex items-center justify-between mt-2 border border-[#16834A] rounded-lg overflow-hidden h-9"
                                                >
                                                    <button
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            decreaseQuantity(product.id);
                                                        }}
                                                        className="w-9 h-full bg-[#EDF3EA] text-lg font-bold text-[#16834A] active:bg-green-100"
                                                    >
                                                        −
                                                    </button>

                                                    <span className="font-bold text-sm text-[#183B2A]">
                                                        {cartItem.quantity}
                                                    </span>

                                                    <button
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            increaseQuantity(product.id);
                                                        }}
                                                        disabled={cartItem.quantity >= stock}
                                                        className="w-9 h-full bg-[#16834A] text-white text-lg font-bold disabled:bg-gray-300"
                                                    >
                                                        +
                                                    </button>
                                                </div>
                                            ) : stock > 0 ? (
                                                <button
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        addToCart(product);
                                                    }}
                                                    className="w-full mt-2 bg-[#16834A] text-white py-2 rounded-lg font-bold text-xs sm:text-sm hover:bg-[#126B3C] active:scale-95 transition"
                                                >
                                                    + Add to Cart
                                                </button>
                                            ) : (
                                                <button
                                                    disabled
                                                    onClick={(e) => e.stopPropagation()}
                                                    className="w-full mt-2 bg-gray-200 text-gray-500 py-2 rounded-lg font-semibold text-xs sm:text-sm"
                                                >
                                                    Out of Stock
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>

                        {/* INFINITE SCROLL */}
                        {hasMore && (
                            <div
                                ref={sentinelRef}
                                className="h-10"
                                aria-hidden="true"
                            />
                        )}

                        {loadingMore && (
                            <div className="flex justify-center items-center gap-3 py-6">
                                <div className="w-6 h-6 border-4 border-gray-300 border-t-green-600 rounded-full animate-spin" />
                                <p className="text-gray-500 text-sm">
                                    Loading more products...
                                </p>
                            </div>
                        )}

                        {!loadingMore && hasMore && (
                            <div className="text-center py-4">
                                <button
                                    onClick={loadMoreProducts}
                                    className="text-green-700 font-semibold hover:underline"
                                >
                                    Load more products
                                </button>
                            </div>
                        )}

                        {!hasMore && products.length > 0 && (
                            <p className="text-center text-gray-400 text-sm py-8">
                                🎉 You have seen all products!
                            </p>
                        )}
                    </>
                )}
            </div>
        </main>
    );
}

export default Products;
