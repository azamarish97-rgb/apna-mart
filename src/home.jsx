
import Banner from "./Banner";
import Categories from "./Categories";
import OfferStrip from "./OfferStrip";
import DealsSection from "./DealsSection";
import NewArrivals from "./NewArrivals";
import AllProducts from "./AllProducts";
import WhyChooseUs from "./WhyChooseUs";
import Footer from "./Footer";
import Category2 from "./Category2";

// Common section spacing
const sectionStyle = "empty:hidden mt-3 sm:mt-5 py-2 sm:py-3 [&>div]:!mt-0";

function Home() {
    return (
        <main className="bg-[var(--page-bg)] min-h-screen overflow-x-clip text-[var(--text-main)]">

            {/* TOP BANNER */}
            <Banner />

            {/* OFFER STRIP */}
            <OfferStrip />

            {/* CATEGORIES */}
            <Categories />

            {/* DEALS + NEW ARRIVALS */}
           
                <DealsSection />
                <NewArrivals />
           

            {/* PROMOTIONAL BANNER */}
           
            <Category2/>

            {/* ALL PRODUCTS */}
            <AllProducts />

            {/* BOTTOM BANNER */}
            <Banner />

            {/* WHY CHOOSE US */}
            <WhyChooseUs />

            {/* FOOTER */}
            <Footer />

        </main>
    );
}

export default Home;
