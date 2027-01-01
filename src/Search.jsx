import { useEffect, useMemo, useState } from "react";
import {
    Search as SearchIcon, Mic, X, Clock3, Trash2, ArrowRight,
    PackageSearch, ShoppingCart, Plus, Minus, Sparkles, SlidersHorizontal,
} from "lucide-react";
import { supabase } from "./supabase";
import { useCart } from "./cartcontext";
import { useNavigate } from "react-router-dom";

function Search() {
    const navigate = useNavigate();
    const { cart, addToCart, increaseQuantity, decreaseQuantity } = useCart();
    const [search, setSearch] = useState("");
    const [products, setProducts] = useState([]);
    const [recentSearches, setRecentSearches] = useState([]);
    const [loading, setLoading] = useState(true);
    const [listening, setListening] = useState(false);

    useEffect(() => {
        let active = true;
        const fetchProducts = async () => {
            setLoading(true);
            const { data, error } = await supabase
                .from("products").select("*").eq("is_active", true);
            if (!active) return;
            if (error) console.error("SEARCH PRODUCTS ERROR:", error);
            else setProducts(data || []);
            setLoading(false);
        };
        fetchProducts();
        try {
            const saved = JSON.parse(localStorage.getItem("apnaMartRecentSearches") || "[]");
            setRecentSearches(Array.isArray(saved) ? saved : []);
        } catch {
            setRecentSearches([]);
        }
        return () => { active = false; };
    }, []);

    const saveRecentSearch = (value) => {
        const text = value.trim();
        if (!text) return;
        let oldSearches = [];
        try {
            oldSearches = JSON.parse(localStorage.getItem("apnaMartRecentSearches") || "[]");
        } catch {
            oldSearches = [];
        }
        const updated = [
            text,
            ...oldSearches.filter((item) => item.toLowerCase() !== text.toLowerCase()),
        ].slice(0, 5);
        localStorage.setItem("apnaMartRecentSearches", JSON.stringify(updated));
        setRecentSearches(updated);
    };

    const clearSearch = () => setSearch("");
    const selectRecentSearch = (item) => {
        setSearch(item);
        saveRecentSearch(item);
    };
    const clearRecentSearches = () => {
        localStorage.removeItem("apnaMartRecentSearches");
        setRecentSearches([]);
    };

    const startVoiceSearch = () => {
        const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
        if (!SpeechRecognition) {
            alert("Voice search is not supported in this browser.");
            return;
        }
        const recognition = new SpeechRecognition();
        recognition.lang = "en-IN";
        recognition.continuous = false;
        recognition.interimResults = false;
        recognition.onstart = () => setListening(true);
        recognition.onresult = (event) => {
            const voiceText = event.results[0][0].transcript.trim().replace(/[.,!?;:]+$/g, "");
            setSearch(voiceText);
            saveRecentSearch(voiceText);
        };
        recognition.onerror = (event) => {
            console.error("VOICE SEARCH ERROR:", event.error);
            setListening(false);
        };
        recognition.onend = () => setListening(false);
        recognition.start();
    };

    const getDiscount = (price, offerPrice) => {
        if (price == null || offerPrice == null || Number(price) <= 0 ||
            Number(offerPrice) >= Number(price)) return 0;
        return Math.round(((Number(price) - Number(offerPrice)) / Number(price)) * 100);
    };

    const filteredProducts = useMemo(() => {
        const text = search.toLowerCase().trim();
        return products.map((product) => {
            const name = product.name?.toLowerCase() || "";
            const category = product.category?.toLowerCase() || "";
            const description = product.description?.toLowerCase() || "";
            let score = 0;
            if (!text) return { ...product, searchScore: 0 };
            if (name === text) score += 100;
            if (name.startsWith(text)) score += 60;
            if (name.includes(text)) score += 40;
            if (category.includes(text)) score += 25;
            if (description.includes(text)) score += 15;
            text.split(/\s+/).forEach((word) => {
                if (name.includes(word)) score += 10;
                if (category.includes(word)) score += 5;
                if (description.includes(word)) score += 3;
            });
            return { ...product, searchScore: score };
        }).filter((product) => product.searchScore > 0)
            .sort((a, b) => b.searchScore - a.searchScore);
    }, [products, search]);

    const suggestions = useMemo(() => {
        const text = search.toLowerCase().trim();
        if (!text) return [];
        return products.filter((product) =>
            product.name?.toLowerCase().includes(text) ||
            product.category?.toLowerCase().includes(text)
        ).slice(0, 5);
    }, [products, search]);

    const getQuantity = (productId) =>
        cart.find((item) => item.id === productId)?.quantity || 0;

    const handleSubmit = (event) => {
        event.preventDefault();
        saveRecentSearch(search);
    };

    return (
        <main className="min-h-screen bg-[var(--page-bg,#f5f7f6)] text-[var(--text-main,#17211b)] px-3 sm:px-5 pt-5 pb-12">
            <div className="max-w-7xl mx-auto">
                <section className="mb-5 sm:mb-7">
                    <div className="flex items-center gap-2 text-[var(--primary,#16a34a)] text-xs sm:text-sm font-bold mb-2">
                        <Sparkles size={16} /> APNA MART SEARCH
                    </div>
                    <div className="flex items-end justify-between gap-3">
                        <div>
                            <h1 className="text-2xl sm:text-3xl font-black tracking-tight">Find your essentials</h1>
                            <p className="text-sm sm:text-base text-gray-500 mt-1">
                                Search groceries and everyday products.
                            </p>
                        </div>
                        <div className="hidden sm:flex items-center gap-2 rounded-full bg-white border border-gray-100 px-4 py-2 text-xs font-semibold text-gray-500 shadow-sm">
                            <PackageSearch size={16} className="text-[var(--primary,#16a34a)]" />
                            Easy shopping
                        </div>
                    </div>
                </section>

                <section className="bg-white border border-gray-100 rounded-2xl sm:rounded-3xl shadow-sm p-3 sm:p-5">
                    <form onSubmit={handleSubmit}>
                        <div className={`flex items-center gap-2 sm:gap-3 min-h-[54px] sm:min-h-[62px] rounded-2xl border-2 px-3 sm:px-4 transition-all duration-200 ${listening
                                ? "border-red-300 bg-red-50/40 shadow-[0_0_0_4px_rgba(239,68,68,0.07)]"
                                : "border-gray-100 bg-gray-50 focus-within:border-[var(--primary,#16a34a)] focus-within:bg-white focus-within:shadow-[0_0_0_4px_rgba(22,163,74,0.08)]"
                            }`}>
                            <SearchIcon size={21} className="shrink-0 text-[var(--primary,#16a34a)]" />
                            <input
                                type="search" value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                placeholder="Search rice, oil, biscuits, masala..."
                                autoFocus
                                className="min-w-0 flex-1 h-full bg-transparent outline-none text-sm sm:text-base text-gray-800 placeholder:text-gray-400"
                            />
                            {search && (
                                <button type="button" onClick={clearSearch} aria-label="Clear search"
                                    className="w-8 h-8 shrink-0 rounded-full flex items-center justify-center text-gray-400 hover:bg-gray-200 hover:text-gray-700">
                                    <X size={18} />
                                </button>
                            )}
                            <span className="h-7 w-px bg-gray-200" />
                            <button type="button" onClick={startVoiceSearch} title="Voice search" aria-label="Voice search"
                                className={`w-10 h-10 shrink-0 rounded-xl flex items-center justify-center transition ${listening ? "bg-red-500 text-white animate-pulse" :
                                        "bg-white text-gray-600 hover:text-[var(--primary,#16a34a)] hover:bg-green-50"
                                    }`}>
                                <Mic size={20} />
                            </button>
                        </div>
                    </form>

                    {listening && <p className="mt-3 text-center text-sm font-semibold text-red-500">Listening... Speak now</p>}

                    {search.trim() && suggestions.length > 0 && (
                        <div className="mt-3 overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-lg">
                            <p className="px-4 pt-3 pb-2 text-[10px] font-bold tracking-widest text-gray-400 uppercase">Suggested products</p>
                            {suggestions.map((product) => (
                                <button key={product.id} type="button"
                                    onClick={() => { setSearch(product.name); saveRecentSearch(product.name); }}
                                    className="w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-green-50/70 border-t border-gray-50 transition">
                                    <div className="w-10 h-10 rounded-xl bg-gray-50 overflow-hidden flex items-center justify-center shrink-0">
                                        {product.image_url ? <img src={product.image_url} alt="" className="w-full h-full object-contain" /> : <SearchIcon size={17} className="text-gray-400" />}
                                    </div>
                                    <div className="min-w-0 flex-1">
                                        <p className="text-sm font-bold text-gray-800 truncate">{product.name}</p>
                                        <p className="text-xs text-gray-500 mt-0.5">{product.category || "Product"}</p>
                                    </div>
                                    <ArrowRight size={16} className="text-gray-400" />
                                </button>
                            ))}
                        </div>
                    )}
                </section>

                {!search && recentSearches.length > 0 && (
                    <section className="mt-4 sm:mt-5 bg-white rounded-2xl border border-gray-100 shadow-sm p-4 sm:p-5">
                        <div className="flex items-center justify-between gap-3 mb-3">
                            <h2 className="flex items-center gap-2 font-bold text-gray-800">
                                <Clock3 size={17} className="text-[var(--primary,#16a34a)]" /> Recent searches
                            </h2>
                            <button type="button" onClick={clearRecentSearches}
                                className="flex items-center gap-1 text-xs font-semibold text-red-500 hover:text-red-600">
                                <Trash2 size={14} /> Clear all
                            </button>
                        </div>
                        <div className="flex flex-wrap gap-2">
                            {recentSearches.map((item, index) => (
                                <button key={`${item}-${index}`} type="button" onClick={() => selectRecentSearch(item)}
                                    className="flex items-center gap-2 rounded-full border border-gray-200 bg-gray-50 px-3.5 py-2 text-xs sm:text-sm font-medium text-gray-600 hover:border-[var(--primary,#16a34a)] hover:bg-green-50 hover:text-[var(--primary,#16a34a)] transition">
                                    <Clock3 size={13} /> {item}
                                </button>
                            ))}
                        </div>
                    </section>
                )}

                {loading && (
                    <div className="py-16 flex flex-col items-center justify-center">
                        <div className="w-9 h-9 border-[3px] border-gray-200 border-t-[var(--primary,#16a34a)] rounded-full animate-spin" />
                        <p className="text-sm text-gray-500 mt-4 font-medium">Finding your products...</p>
                    </div>
                )}

                {!loading && !search && (
                    <section className="py-12 sm:py-16 text-center">
                        <div className="mx-auto w-16 h-16 rounded-2xl bg-green-50 text-[var(--primary,#16a34a)] flex items-center justify-center">
                            <SearchIcon size={30} />
                        </div>
                        <h2 className="mt-4 text-lg sm:text-xl font-bold text-gray-800">What are you looking for?</h2>
                        <p className="mt-1 text-sm text-gray-500">Type a product name to explore our store.</p>
                    </section>
                )}

                {!loading && search && filteredProducts.length === 0 && (
                    <section className="mt-5 bg-white border border-gray-100 rounded-3xl px-5 py-10 sm:py-14 text-center shadow-sm">
                        <img src="https://th.bing.com/th/id/OIP.xD--Cxh0oSicdoQjFLckEQHaDt?w=308&h=174&c=7&r=0&o=7&pid=1.7&rm=3" alt="No products found"
                            className="w-full max-w-[220px] sm:max-w-[270px] h-auto object-contain mx-auto" />
                        <h2 className="mt-4 text-xl font-bold text-gray-800">No products found</h2>
                        <p className="mt-2 text-sm text-gray-500">Try another product name or keyword.</p>
                        <button type="button" onClick={clearSearch}
                            className="mt-5 rounded-xl bg-[var(--primary,#16a34a)] px-5 py-2.5 text-sm font-bold text-white hover:brightness-95 transition">
                            Clear search
                        </button>
                    </section>
                )}

                {!loading && search && filteredProducts.length > 0 && (
                    <div className="mt-6 mb-4 flex items-end justify-between gap-3">
                        <div>
                            <p className="text-xs font-bold tracking-widest text-[var(--primary,#16a34a)] uppercase">Search results</p>
                            <h2 className="mt-1 text-lg sm:text-xl font-extrabold text-gray-900">Results for “{search}”</h2>
                            <p className="text-xs sm:text-sm text-gray-500 mt-1">{filteredProducts.length} products found</p>
                        </div>
                        <div className="hidden sm:flex items-center gap-1.5 text-xs text-gray-400">
                            <SlidersHorizontal size={15} /> Best match
                        </div>
                    </div>
                )}

                {!loading && filteredProducts.length > 0 && (
                    <div className="grid grid-cols-3 gap-2 sm:gap-3 lg:gap-4">
                        {filteredProducts.map((product) => {
                            const quantity = getQuantity(product.id);
                            const discount = getDiscount(product.price, product.offer_price);
                            const hasOffer = product.offer_price != null &&
                                Number(product.offer_price) < Number(product.price);
                            const finalPrice = hasOffer ? product.offer_price : product.price;
                            const stock = Math.max(0, Number(product.stock) || 0);

                            return (
                                <article key={product.id}
                                    onClick={() => navigate(`/product/${product.id}`)}
                                    className="group flex min-w-0 flex-col overflow-hidden rounded-xl sm:rounded-2xl border border-gray-100 bg-white shadow-sm hover:shadow-xl hover:-translate-y-0.5 hover:border-green-200 transition-all duration-300 cursor-pointer">
                                    <div className="relative aspect-[4/3] w-full bg-white overflow-hidden flex items-center justify-center p-0">
                                        {product.image_url ? (
                                            <img src={product.image_url} alt={product.name || "Product"}
                                                loading="lazy" decoding="async"
                                                onError={(e) => { e.currentTarget.style.display = "none"; }}
                                                className={`absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition duration-300 ${stock === 0 ? "grayscale opacity-50" : ""}`} />
                                        ) : <PackageSearch size={42} className="text-green-300" />}

                                        {discount > 0 && (
                                            <span className="absolute top-2 left-2 rounded-lg bg-red-500 px-2 py-1 text-[9px] sm:text-[10px] font-extrabold text-white shadow-sm">{discount}% OFF</span>
                                        )}
                                        {stock === 0 && (
                                            <span className="absolute inset-0 flex items-center justify-center bg-white/35">
                                                <span className="rounded-full bg-gray-900/80 px-3 py-1.5 text-[10px] font-bold text-white">OUT OF STOCK</span>
                                            </span>
                                        )}
                                    </div>

                                    <div className="flex flex-1 flex-col p-1.5 sm:p-2.5">
                                        <p className="text-[9px] sm:text-[10px] font-bold uppercase tracking-wider text-[var(--primary,#16a34a)] truncate">{product.category || "Apna Mart"}</p>
                                        <h3 className="mt-0.5 min-h-[2.3em] text-[10px] sm:text-sm font-bold leading-tight text-gray-800 line-clamp-2">{product.name}</h3>
                                        {product.weight && <p className="mt-1 text-[10px] sm:text-xs text-gray-400 truncate">{product.weight}</p>}

                                        <div className="mt-1.5 flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
                                            <span className="text-base sm:text-lg font-black text-gray-900">₹{finalPrice}</span>
                                            {hasOffer && <span className="text-[10px] sm:text-xs text-gray-400 line-through">₹{product.price}</span>}
                                        </div>

                                        <p className={`mt-1 min-h-[15px] text-[10px] sm:text-xs font-semibold ${stock === 0 ? "text-red-500" : stock <= 5 ? "text-orange-600" : "text-green-600"}`}>
                                            {stock === 0 ? "Currently unavailable" : stock <= 5 ? `Only ${stock} left` : "In stock"}
                                        </p>

                                        <div className="mt-auto pt-1.5">
                                            {stock > 0 && quantity === 0 ? (
                                                <button type="button"
                                                    onClick={(e) => { e.stopPropagation(); addToCart(product); }}
                                                    className="flex h-8 sm:h-9 w-full items-center justify-center gap-1 rounded-lg border border-[var(--primary,#16a34a)] bg-white text-xs sm:text-sm font-extrabold text-[var(--primary,#16a34a)] hover:bg-[var(--primary,#16a34a)] hover:text-white active:scale-[0.98] transition">
                                                    <Plus size={16} /> Add
                                                </button>
                                            ) : stock > 0 ? (
                                                <div onClick={(e) => e.stopPropagation()}
                                                    className="flex h-8 sm:h-9 items-center justify-between overflow-hidden rounded-lg bg-[var(--primary,#16a34a)] text-white">
                                                    <button type="button" onClick={() => decreaseQuantity(product.id)}
                                                        aria-label="Decrease quantity"
                                                        className="flex h-full w-10 items-center justify-center hover:bg-black/10">
                                                        <Minus size={16} />
                                                    </button>
                                                    <span className="text-sm font-extrabold tabular-nums">{quantity}</span>
                                                    <button type="button"
                                                        onClick={() => { if (quantity < stock) increaseQuantity(product.id); }}
                                                        disabled={quantity >= stock} aria-label="Increase quantity"
                                                        className="flex h-full w-10 items-center justify-center hover:bg-black/10 disabled:opacity-40">
                                                        <Plus size={16} />
                                                    </button>
                                                </div>
                                            ) : (
                                                <button type="button" disabled
                                                    className="h-8 sm:h-9 w-full rounded-lg bg-gray-100 text-[10px] sm:text-xs font-bold text-gray-400 cursor-not-allowed">
                                                    Out of Stock
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                </article>
                            );
                        })}
                    </div>
                )}

                {!loading && search && filteredProducts.length > 0 && (
                    <div className="mt-7 flex items-center justify-center gap-2 text-xs text-gray-400">
                        <ShoppingCart size={14} /> Shop smart. Save more with Apna Mart.
                    </div>
                )}
            </div>
        </main>
    );
}

export default Search;
