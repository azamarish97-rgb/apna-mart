import Banner from "./Banner";
import Categories from "./Categories";
import OfferStrip from "./OfferStrip";
import DealsSection from "./DealsSection";
import NewArrivals from "./NewArrivals";
import AllProducts from "./AllProducts";
import WhyChooseUs from "./WhyChooseUs";
import Footer from "./Footer";

// Section ke andar ka upar wala margin kam karta hai
const band = "empty:hidden mt-2 sm:mt-4 py-3 sm:py-4 [&>div]:!mt-0";

function Home() {
    return (
        <main className="bg-[var(--page-bg)] min-h-screen overflow-x-clip text-[var(--text-main)]">
            <Banner />
            <Categories />
            <OfferStrip />

            <section className={`${band} bg-[var(--primary-light)]`}>
                <DealsSection />
            </section>

            <Banner />

            <section className={`${band} bg-white`}>
                <NewArrivals />
            </section>

            <Banner />

            {/* ALL PRODUCTS */}
            <AllProducts />

            <Banner />
            <WhyChooseUs />
            <Footer />
        </main>
    );
}

export default Home;