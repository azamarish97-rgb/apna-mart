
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

    const openProduct = (productId) => {
        navigate(`/product/${productId}`);
    };

    // GET NEW ARRIVALS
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
                    .eq("is_new_arrival", true)
                    .order("created_at", { ascending: false });

                if (error) throw error;

                if (isMounted) {
                    setProducts(data || []);
                }
            } catch (error) {
                console.error("NEW ARRIVALS ERROR:", error);

                if (isMounted) {
                    setProducts([]);
                }
            } finally {
                if (isMounted) setLoading(false);
            }
        };

        getProducts();

        return () => {
            isMounted = false;
        };
    }, []);

    // DISCOUNT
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
            ((Number(price) - Number(offerPrice)) / Number(price)) * 100
        );
    };

    // LOADING
    if (loading) {
        return (
            <section className="max-w-7xl mx-auto px-3 sm:px-5 mt-5">
                <div className="bg-gradient-to-br from-[#241442] via-purple-900 to-fuchsia-800 rounded-2xl p-3">
                    <div className="h-6 w-40 rounded bg-white/20 animate-pulse mb-3" />
                    <div className="flex gap-2 overflow-hidden">
                        {[...Array(5)].map((_, i) => (
                            <div
                                key={i}
                                className="min-w-[31%] sm:min-w-[23%] lg:min-w-[15%] h-44 rounded-xl bg-white/20 animate-pulse"
                            />
                        ))}
                    </div>
                </div>
            </section>
        );
    }

    if (products.length === 0) return null;

    return (
        <section className="max-w-7xl mx-1 mt-1 mb-1">
            {/* MAIN CONTAINER */}
            <div className="bg-gradient-to-br from-[#241442] via-purple-900 to-fuchsia-800 rounded-2xl sm:rounded-3xl p-2.5 sm:p-4 shadow-xl">

                {/* HEADER */}
                <div className="flex items-center justify-between mb-3 px-1">

                    <div>
                        <h2 className="text-lg sm:text-2xl font-extrabold tracking-tight text-white">
                            🆕 New Arrivals
                        </h2>

                        <p className="text-[10px] sm:text-xs text-purple-200 mt-0.5">
                            Fresh picks just for you
                        </p>
                    </div>

                    <Link
                        to="/new-arrivals"
                        className="text-white text-xs sm:text-sm font-bold bg-white/15 hover:bg-white/25 border border-white/20 rounded-full px-3 py-1.5 transition"
                    >
                        View all →
                    </Link>
                </div>

                {/* HORIZONTAL SLIDER */}
                <div className="flex gap-2 sm:gap-3 overflow-x-auto overflow-y-hidden scroll-smooth snap-x snap-mandatory pb-1 scrollbar-hide">

                    {products.map((product) => {
                        const discount = getDiscount(
                            product.price,
                            product.offer_price
                        );

                        const hasOffer =
                            product.offer_price != null &&
                            Number(product.offer_price) > 0 &&
                            Number(product.offer_price) < Number(product.price);

                        const stock = Number(product.stock) || 0;

                        const cartItem = cart.find(
                            (item) => item.id === product.id
                        );

                        return (
                            <div
                                key={product.id}
                                className="group flex flex-col flex-shrink-0 snap-start w-[31%] min-w-[31%] sm:w-[23%] sm:min-w-[23%] lg:w-[15%] lg:min-w-[15%] bg-white rounded-xl overflow-hidden border border-white/30 shadow-md hover:shadow-xl transition duration-300"
                            >

                                {/* CLICKABLE PRODUCT */}
                                <div
                                    onClick={() => openProduct(product.id)}
                                    className="cursor-pointer flex-1"
                                >

                                    {/* IMAGE */}
                                    <div className="relative aspect-square overflow-hidden bg-purple-100">

                                        {product.image_url ? (
                                            <img
                                                src={product.image_url}
                                                alt={product.name || "Product"}
                                                className={`absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition duration-300 ${stock <= 0
                                                        ? "grayscale opacity-60"
                                                        : ""
                                                    }`}
                                                loading="lazy"
                                                decoding="async"
                                            />
                                        ) : (
                                            <div className="absolute inset-0 flex items-center justify-center text-4xl">
                                                🛒
                                            </div>
                                        )}

                                        {/* DISCOUNT BADGE */}
                                        {hasOffer && discount > 0 && (
                                            <span className="absolute top-0 left-0 bg-gradient-to-r from-red-500 to-orange-500 text-white text-[9px] sm:text-xs font-extrabold px-1.5 py-1 rounded-br-lg shadow">
                                                {discount}% OFF
                                            </span>
                                        )}

                                        {/* NEW BADGE */}
                                        <span className="absolute top-1 right-1 bg-amber-400 text-gray-900 text-[9px] sm:text-[10px] font-extrabold px-1.5 py-0.5 rounded-md shadow">
                                            NEW
                                        </span>

                                        {/* OUT OF STOCK */}
                                        {stock <= 0 && (
                                            <div className="absolute inset-0 bg-black/30 flex items-center justify-center">
                                                <span className="bg-white/95 text-gray-800 text-[9px] sm:text-xs font-bold px-2 py-1 rounded-md">
                                                    SOLD OUT
                                                </span>
                                            </div>
                                        )}
                                    </div>

                                    {/* PRODUCT DETAILS */}
                                    <div className="px-1.5 pt-1.5 sm:px-2.5 sm:pt-2">

                                        <h3 className="text-[11px] sm:text-sm font-bold leading-snug text-gray-800 line-clamp-2 min-h-[2.75em]">
                                            {product.name}
                                        </h3>

                                        <p className="text-[10px] sm:text-xs text-gray-500 truncate mt-0.5 min-h-[1.5em]">
                                            {product.weight}
                                        </p>

                                        {/* PRICE */}
                                        <div className="flex items-baseline gap-1.5 flex-wrap mt-1">

                                            <span className="text-sm sm:text-base font-extrabold text-purple-900">
                                                ₹{hasOffer
                                                    ? product.offer_price
                                                    : product.price}
                                            </span>

                                            {hasOffer && (
                                                <span className="text-[10px] sm:text-xs text-gray-400 line-through">
                                                    ₹{product.price}
                                                </span>
                                            )}
                                        </div>

                                        {/* SAVING */}
                                        {hasOffer && (
                                            <p className="text-[9px] sm:text-[10px] font-bold text-emerald-600 mt-0.5">
                                                Save ₹{(
                                                    Number(product.price) -
                                                    Number(product.offer_price)
                                                ).toFixed(0)}
                                            </p>
                                        )}
                                    </div>
                                </div>

                                {/* CART CONTROLS */}
                                <div className="p-1.5 sm:p-2.5 pt-2">

                                    {stock > 0 && cartItem ? (
                                        <div className="flex h-7 sm:h-9 items-center justify-between rounded-lg overflow-hidden bg-gradient-to-r from-violet-700 to-purple-600 text-white shadow-sm">

                                            <button
                                                type="button"
                                                onClick={() => decreaseQuantity(product.id)}
                                                className="w-7 sm:w-9 h-full font-bold hover:bg-black/10"
                                            >
                                                −
                                            </button>

                                            <span className="text-xs sm:text-sm font-extrabold">
                                                {cartItem.quantity}
                                            </span>

                                            <button
                                                type="button"
                                                onClick={() => increaseQuantity(product.id)}
                                                disabled={cartItem.quantity >= stock}
                                                className="w-7 sm:w-9 h-full font-bold hover:bg-black/10 disabled:opacity-40"
                                            >
                                                +
                                            </button>
                                        </div>
                                    ) : stock > 0 ? (
                                        <button
                                            type="button"
                                            onClick={() => addToCart(product)}
                                            className="w-full h-7 sm:h-9 rounded-lg bg-gradient-to-r from-violet-700 via-purple-600 to-fuchsia-600 text-white text-xs font-extrabold shadow-sm hover:shadow-md hover:brightness-110 active:scale-95 transition"
                                        >
                                            + Add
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
        </section>
    );
}

export default NewArrivals;
