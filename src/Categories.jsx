import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

import { Swiper, SwiperSlide } from "swiper/react";
import { FreeMode } from "swiper/modules";

import "swiper/css";
import "swiper/css/free-mode";

import { supabase } from "./supabase";
import { Link } from "react-router-dom";

// =====================================================
// CATEGORY IMAGES
// Direct online image URLs
// =====================================================

export const categoryImages = {
    Grocery:
        "arish.jpeg",

    "Cold Drink":
        "https://tse1.mm.bing.net/th/id/OIP.C6DJt9GIdmWo2gbJtrHK1QHaEW?r=0&rs=1&pid=ImgDetMain&o=7&rm=3",

    "Cold Drinks":
        "https://images.unsplash.com/photo-1544145945-f90425340c7e?w=300",

    Dairy:
        "https://tse1.mm.bing.net/th/id/OIP.ZYx1eEL9dHwsfll4U_iY0AHaJQ?r=0&rs=1&pid=ImgDetMain&o=7&rm=3",

    "Ice Cream":
        "https://images.unsplash.com/photo-1563805042-7684c019e1cb?w=300",

    "Ice Creams":
        "https://images.unsplash.com/photo-1563805042-7684c019e1cb?w=300",

    Icecream:
        "https://images.unsplash.com/photo-1563805042-7684c019e1cb?w=300",

    Icecreams:
        "https://images.unsplash.com/photo-1563805042-7684c019e1cb?w=300",

    Vegetable:
        "https://images.unsplash.com/photo-1540420773420-3366772f4999?w=300",

    Vegetables:
        "https://images.unsplash.com/photo-1540420773420-3366772f4999?w=300",

    Fruits:
        "https://images.unsplash.com/photo-1610832958506-aa56368176cf?w=300",

    Fruit:
        "https://images.unsplash.com/photo-1610832958506-aa56368176cf?w=300",

    Snacks:
        "https://miro.medium.com/v2/resize:fit:1200/1*BecYTiRbxvNRvPTKoSkBRA.png",

    Beverages:
        "https://tse1.mm.bing.net/th/id/OIP.C6DJt9GIdmWo2gbJtrHK1QHaEW?r=0&rs=1&pid=ImgDetMain&o=7&rm=3",

    "Rice & Grains":
        "https://images.unsplash.com/photo-1586201375761-83865001e31c?w=300",

    Rice:
        "https://images.unsplash.com/photo-1586201375761-83865001e31c?w=300",

    Grains:
        "grains.jpeg",

    "Atta & Flour":
        "https://images.unsplash.com/photo-1627485937980-221c88ac04f9?w=300",

    Atta:
        "https://images.unsplash.com/photo-1627485937980-221c88ac04f9?w=300",

    Flour:
        "https://images.unsplash.com/photo-1627485937980-221c88ac04f9?w=300",

    "Dal & Pulses":
        "https://images.unsplash.com/photo-1515543904379-3d757afe72e4?w=300",

    Dal:
        "https://images.unsplash.com/photo-1515543904379-3d757afe72e4?w=300",

    Pulses:
        "https://images.unsplash.com/photo-1515543904379-3d757afe72e4?w=300",

    "Oil & Ghee":
        "https://images.unsplash.com/photo-1474979266404-7eaacbcd87c5?w=300",

    Oil:
        "https://images.unsplash.com/photo-1474979266404-7eaacbcd87c5?w=300",

    Ghee:
        "https://images.unsplash.com/photo-1474979266404-7eaacbcd87c5?w=300",

    "Spices & Masala":
        "https://images.unsplash.com/photo-1532336414038-cf19250c5757?w=300",

    Spices:
        "https://images.unsplash.com/photo-1532336414038-cf19250c5757?w=300",

    Masala:
        "https://images.unsplash.com/photo-1532336414038-cf19250c5757?w=300",

    "Biscuits & Cookies":
        "https://images.unsplash.com/photo-1558961363-fa8fdf82db35?w=300",

    Biscuits:
        "https://tiermaker.com/images/templates/new-zealand-biscuits-835964/8359641613705997.jpeg",

    Cookies:
        "https://images.unsplash.com/photo-1558961363-fa8fdf82db35?w=300",

    "Tea & Coffee":
        "https://images.unsplash.com/photo-1544787219-7f47ccb76574?w=300",

    Tea:
        "https://images.unsplash.com/photo-1544787219-7f47ccb76574?w=300",

    Coffee:
        "https://images.unsplash.com/photo-1442512595331-e89e73853f31?w=300",

    "Sweets & Chocolates":
        "https://images.unsplash.com/photo-1511381939415-e44015466834?w=300",

    Sweets:
        "https://images.unsplash.com/photo-1511381939415-e44015466834?w=300",

    Chocolates:
        "https://images.unsplash.com/photo-1511381939415-e44015466834?w=300",

    "Packaged Food":
        "https://images.unsplash.com/photo-1606787366850-de6330128bfc?w=300",

    "Ready to Eat":
        "https://images.unsplash.com/photo-1547592180-85f173990554?w=300",

    Breakfast:
        "https://images.unsplash.com/photo-1533089860892-a7c6f0a88666?w=300",

    Cereals:
        "https://images.unsplash.com/photo-1517093157656-b9eccef91cb1?w=300",

    "Bread & Bakery":
        "https://images.unsplash.com/photo-1509440159596-0249088772ff?w=300",

    Bakery:
        "https://images.unsplash.com/photo-1509440159596-0249088772ff?w=300",

    Bread:
        "https://mir-s3-cdn-cf.behance.net/project_modules/fs/e42de5164320109.63f4ece03e39c.jpg",

    "Dry Fruits":
        "https://images.unsplash.com/photo-1508061253366-f7da158b6d46?w=300",

    "Dry Fruits & Nuts":
        "https://images.unsplash.com/photo-1508061253366-f7da158b6d46?w=300",

    Nuts:
        "https://images.unsplash.com/photo-1508061253366-f7da158b6d46?w=300",

    "personal care":
        "https://assets-global.website-files.com/6556a292d56eb873329f5c20/6556a292d56eb873329f5ca4_Santax-Personal-care.jpg",

    "Hair Care":
        "https://images.unsplash.com/photo-1522338242992-e1a54906a8da?w=300",

    "Skin Care":
        "https://images.unsplash.com/photo-1608248543803-ba4f8c70ae0b?w=300",

    "Bath & Body":
        "https://images.unsplash.com/photo-1600428853876-fb5a850b444f?w=300",

    "Baby Care":
        "https://images.unsplash.com/photo-1515488042361-ee00e0ddd4e4?w=300",

    "Cleaning & Household":
        "https://images.unsplash.com/photo-1563453392212-326f5e854473?w=300",

    Cleaning:
        "https://images.unsplash.com/photo-1563453392212-326f5e854473?w=300",

    Household:
        "https://images.unsplash.com/photo-1583847268964-b28dc8f51f92?w=300",

    "Home Care":
        "https://images.unsplash.com/photo-1583847268964-b28dc8f51f92?w=300",

    Stationery:
        "https://images.unsplash.com/photo-1455390582262-044cdead277a?w=300",

    "Pet Care":
        "https://images.unsplash.com/photo-1450778869180-41d0601e046e?w=300",

    "Pooja Items":
        "https://images.unsplash.com/photo-1604608672516-8d2d1e8e8e5e?w=300",

    "Frozen Food":
        "https://images.unsplash.com/photo- frozen-placeholder?w=300",

    "Instant Food":
        "https://images.unsplash.com/photo-1547592180-85f173990554?w=300",

    "Sauces & Spreads":
        "https://images.unsplash.com/photo-1472476443507-c7a5948772fc?w=300",

    "Pickles & Papad":
        "https://images.unsplash.com/photo-1596040033229-a9821ebd058d?w=300",

    "Dairy & Beverages":
        "https://cms.paramountglobal.com/wp-content/uploads/2024/11/7_55d8f6b053bcb81f1080ed83a40c2344.jpg",

    "Salt & Sugar":
        "https://images.unsplash.com/photo-1474979266404-7eaacbcd87c5?w=300",

    Sugar:
        "https://images.unsplash.com/photo-1474979266404-7eaacbcd87c5?w=300",

    Salt:
        "https://images.unsplash.com/photo-1474979266404-7eaacbcd87c5?w=300",
};

// =====================================================
// COMPONENT
// =====================================================

function Categories() {
    const [categories, setCategories] = useState([]);
    const [loading, setLoading] = useState(true);

    const navigate = useNavigate();

    // GET CATEGORIES FROM SUPABASE
    useEffect(() => {
        const getCategories = async () => {
            setLoading(true);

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
            <div className="max-w-7xl mx-auto px-4 sm:px-5 mt-8 sm:mt-10">
                <div className="flex gap-3 overflow-hidden">
                    {[...Array(6)].map((_, i) => (
                        <div
                            key={i}
                            className="bg-gray-100 rounded-2xl h-32 w-28 flex-shrink-0 animate-pulse"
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

        <section className="max-w-7xl  px-4 sm:px-5 mt-1 mx-1 sm:mt-10
    bg-gradient-to-br from-violet-900 via-purple-800 to-fuchsia-700 pt-2
    rounded-3xl shadow-xl ">
       
            <div className="flex items-center justify-between gap-3 mb-4">
                <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-white drop-shadow-sm">
                    Shop by Category
                </h2>

                <Link
                    to="/categories"
                    className="text-sm font-semibold text-[var(--primary)] hover:underline"
                >
                    All Categories →
                </Link>
            </div>

            <Swiper
                modules={[FreeMode]}
                slidesPerView="auto"
                spaceBetween={12}
                freeMode={true}
                grabCursor={true}
                className="!py-1"
            >
                {categories.map((cat) => (
                    <SwiperSlide key={cat} className="!w-24 sm:!w-32">
                        <button
                            type="button"
                            onClick={() => handleClick(cat)}
                            className="group  w-full text-center cursor-pointer rounded-3xl focus-visible:outline-2 focus-visible:outline-green-600"
                        >
                            <div className="aspect-square w-full rounded-3xl overflow-hidden bg-green-50">
                                <img
                                    src={categoryImages[cat] || categoryImages.Grocery}
                                    alt=""
                                    loading="lazy"
                                    className="block w-full h-full object-cover transition-transform duration-200 group-hover:scale-110"
                                    onError={(e) => {
                                        e.currentTarget.onerror = null;
                                        e.currentTarget.src = categoryImages.Grocery;
                                    }}
                                />
                            </div>

                            <p className="mt-2 text-xs text-white sm:text-sm font-semibold leading-tight text-[var(--text-main)] line-clamp-2">
                                {cat}
                            </p>
                        </button>
                    </SwiperSlide>
                ))}
            </Swiper>
        </section>
    );
}

export default Categories;