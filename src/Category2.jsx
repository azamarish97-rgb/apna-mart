import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

import { supabase } from "./supabase";
// Images wali list Categories.jsx se hi aa rahi hai
import { categoryImages } from "./Categories";
import Crackers from "./Crackers";

function Category2() {
    const [categories, setCategories] = useState([]);
    const [loading, setLoading] = useState(true);

    const navigate = useNavigate();

    // GET CATEGORIES FROM SUPABASE
    useEffect(() => {
        const getCategories = async () => {
            const { data, error } = await supabase
                .from("products")
                .select("category")
                .eq("is_active", true);

            if (error) {
                console.error("SUPABASE ERROR:", error);
                setLoading(false);
                return;
            }

            const unique = [
                ...new Set(
                    (data || [])
                        .map((item) => item.category?.trim())
                        .filter(Boolean)
                ),
            ];

            setCategories(unique);
            setLoading(false);
        };

        getCategories();
    }, []);

    // CATEGORY CLICK
    const handleClick = (name) => {
        navigate(`/products?category=${encodeURIComponent(name)}`);
    };

    // LOADING
    if (loading) {
        return (
            <div className="max-w-7xl mx-auto px-3 sm:px-5 mt-6 sm:mt-10">
                <div className="grid grid-cols-4 sm:grid-cols-6 lg:grid-cols-10 gap-x-2 gap-y-3">
                    {[...Array(6)].map((_, i) => (
                        <div
                            key={i}
                            className="mx-auto w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-[var(--primary-light)] animate-pulse"
                        />
                    ))}
                </div>
            </div>
        );
    }

    // EMPTY
    if (categories.length === 0) {
        return null;
    }

    // UI
    return (
        <section className="max-w-7xl mx-auto px-1 sm:px-5 mt-1 mb-1 sm:mt-10">
         
            <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-indigo-950 via-purple-900 to-rose-900 p-4 sm:p-6 shadow-lg">
               
               
                {/* Rang-birangi roshni */}
                <div aria-hidden="true" className="absolute -top-16 -left-10 w-48 h-48 rounded-full bg-amber-400/30 blur-3xl" />
                <div aria-hidden="true" className="absolute -bottom-16 -right-10 w-56 h-56 rounded-full bg-pink-500/30 blur-3xl" />

                <div className="relative">
                    <h2 className="text-lg sm:text-2xl font-bold tracking-tight text-white mb-4">
                        Shop by Category
                    </h2>

                    

                    <div className="grid grid-cols-4 sm:grid-cols-6 lg:grid-cols-10 gap-x-2 gap-y-3">
                        {categories.map((cat) => (
                            <button
                                key={cat}
                                type="button"
                                onClick={() => handleClick(cat)}
                                className="group flex flex-col items-center cursor-pointer rounded-xl focus-visible:outline-2 focus-visible:outline-green-600"
                            >

                                

                               
                                {/* Gol circle */}
                              
                              <span className="block w-16 h-16 sm:w-20 sm:h-20 overflow-hidden rounded-full bg-green-50 ring-2 ring-amber-300/80 ring-offset-2 ring-offset-purple-950 group-hover:ring-amber-200 group-active:scale-95 transition">
                            
                                    <img
                                        src={categoryImages[cat] || categoryImages.Grocery}
                                        alt=""
                                        loading="lazy"
                                        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-110"
                                        onError={(e) => {
                                            e.currentTarget.onerror = null;
                                            e.currentTarget.src = categoryImages.Grocery;
                                        }}
                                    />
                                </span>

                                <span className="mt-2 text-[11px] sm:text-xs font-semibold leading-tight text-center text-white line-clamp-2">
                                    {cat}
                                </span>
                            </button>
                        ))}
                    </div>
                </div>
            </div>
        </section>
    );
}

export default Category2;