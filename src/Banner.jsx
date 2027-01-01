import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Swiper, SwiperSlide } from "swiper/react";
import { Autoplay, Pagination } from "swiper/modules";

import "swiper/css";
import "swiper/css/pagination";

import { supabase } from "./supabase";

function Banner() {
    const [banners, setBanners] = useState([]);
    const [loading, setLoading] = useState(true);

    const navigate = useNavigate();

    useEffect(() => {
        const getBanners = async () => {
            setLoading(true);

            const { data, error } = await supabase
                .from("banners")
                .select("*")
                .eq("is_active", true)
                .order("sort_order", { ascending: true });

            if (error) {
                console.error("SUPABASE ERROR:", error);
                setLoading(false);
                return;
            }

            setBanners(data || []);
            setLoading(false);
        };

        getBanners();
    }, []);

    // =====================================================
    // BANNER CLICK
    // =====================================================

    const handleClick = (link) => {
        if (!link) return;

        // External URL
        if (
            link.startsWith("http://") ||
            link.startsWith("https://")
        ) {
            window.open(
                link,
                "_blank",
                "noopener,noreferrer"
            );

            return;
        }

        // Internal React route
        navigate(link);
    };

    // =====================================================
    // LOADING
    // =====================================================

    if (loading) {
        return (
            <div className="max-w-7xl mx-auto px-3 sm:px-5 pt-3 sm:pt-6">
                <div className="w-full aspect-[5/2] sm:aspect-[4/1] rounded-2xl animate-pulse bg-[var(--primary-light)]" />
            </div>
        );
    }

    // =====================================================
    // NO BANNERS
    // =====================================================

    if (banners.length === 0) {
        return null;
    }

    // =====================================================
    // BANNER
    // =====================================================

    return (
        <div className="max-w-7xl  px-0.5 mt-5 sm:px-5 mx-1 sm:pt-6">

            <Swiper
                modules={[Autoplay, Pagination]}
                slidesPerView={1}
                loop={banners.length > 1}
                autoplay={{
                    delay: 3000,
                    disableOnInteraction: false,
                }}
                pagination={{
                    clickable: true,
                    dynamicBullets: true,
                    dynamicMainBullets: 2,
                }}
                speed={700}
                style={{
                    "--swiper-pagination-color": "#ffffff",
                    "--swiper-pagination-bullet-inactive-color": "#ffffff",
                    "--swiper-pagination-bullet-inactive-opacity": "0.5",
                    "--swiper-pagination-bottom": "6px",
                }}
                className="rounded-2xl overflow-hidden shadow-sm"
            >
                {banners.map((banner, index) => (
                    <SwiperSlide key={banner.id}>

                        <div
                            onClick={() =>
                                handleClick(
                                    banner.link_url
                                )
                            }
                            className={`relative w-full h-45 aspect-[5/2] sm:aspect-[4/1] overflow-hidden bg-[var(--primary-light)] ${banner.link_url ? "cursor-pointer" : ""}`}
                        >

                            {/* Image poore banner mein bharegi */}
                            <img
                                src={banner.image_url}
                                alt="Apna Mart Banner"
                                className="w-full h-full object-cover block"
                                loading={index === 0 ? "eager" : "lazy"}
                            />

                        </div>

                    </SwiperSlide>
                ))}
            </Swiper>

        </div>
    );
}

export default Banner;