import { Link } from "react-router-dom";
import {

    Phone,
    Mail,
    MapPin,
    ArrowUpRight,
    ShoppingBasket,
    Heart,
    ArrowRight,
} from "lucide-react";

function Footer() {
    return (
        <footer className="relative overflow-hidden bg-[#071b14] text-gray-300 mt-12 pb-20 md:pb-0">

            {/* Background decoration */}
            <div className="absolute -top-32 -right-20 w-80 h-80 bg-green-500/10 blur-[100px] rounded-full pointer-events-none" />
            <div className="absolute bottom-0 -left-20 w-72 h-72 bg-emerald-500/10 blur-[100px] rounded-full pointer-events-none" />

            <div className="relative max-w-7xl mx-auto px-5 sm:px-8">

                {/* TOP CTA */}
                <div className="relative -top-1 pt-8">
                    <div className="bg-gradient-to-r from-green-600 to-emerald-500 rounded-2xl p-6 sm:p-8 flex flex-col sm:flex-row items-center justify-between gap-5 shadow-xl shadow-green-950/30">

                        <div className="text-center sm:text-left">
                            <h2 className="text-white text-xl sm:text-2xl font-extrabold">
                                Shopping made easier! 🛒
                            </h2>
                            <p className="text-green-50 text-sm mt-1">
                                Apna Mart – Your daily needs, just a click away.
                            </p>
                        </div>

                        <Link
                            to="/products"
                            className="flex items-center gap-2 bg-white text-green-700 px-6 py-3 rounded-xl font-bold text-sm hover:bg-green-50 hover:scale-105 transition-all shadow-lg"
                        >
                            Shop Now
                            <ArrowRight size={17} />
                        </Link>

                    </div>
                </div>

                {/* MAIN FOOTER */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-10 py-12">

                    {/* BRAND */}
                    <div>
                        <Link to="/" className="inline-flex items-center gap-3 group">
                            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-green-400 to-emerald-600 flex items-center justify-center shadow-lg shadow-green-900/40 group-hover:rotate-6 transition">
                                <ShoppingBasket size={27} className="text-white" />
                            </div>

                            <div>
                                <h2 className="text-2xl font-black text-white tracking-tight">
                                    Apna<span className="text-green-400">Mart</span>
                                </h2>
                                <p className="text-[10px] text-green-400 tracking-[3px] uppercase">
                                    Your Local Store
                                </p>
                            </div>
                        </Link>

                        <p className="text-sm text-gray-400 leading-6 mt-5 max-w-xs">
                            Your trusted local shopping destination. Get your daily groceries and essentials delivered to your doorstep.
                        </p>

                        {/* SOCIAL */}
                        <div className="flex gap-3 mt-6">

                            <a
                                href="https://www.instagram.com/apnamartjamui?knvt=NGswb2IyMHdtdHIw"
                                target="_blank"
                                rel="noopener noreferrer"
                                aria-label="Instagram"
                                className="w-10 h-10 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-gray-300 hover:bg-pink-600 hover:text-white hover:border-pink-600 hover:-translate-y-1 transition-all"
                            >
                                <svg
                                    xmlns="http://www.w3.org/2000/svg"
                                    width="19"
                                    height="19"
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth="2"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                >
                                    <rect x="2" y="2" width="20" height="20" rx="5" />
                                    <circle cx="12" cy="12" r="4" />
                                    <circle cx="17.5" cy="6.5" r="0.8" fill="currentColor" />
                                </svg>
                            </a>

                        </div>
                    </div>

                    {/* QUICK LINKS */}
                    <div>
                        <h3 className="text-white font-bold text-base mb-6">
                            Quick Links
                        </h3>

                        <div className="flex flex-col gap-4 text-sm">
                            {[
                                ["Home", "/"],
                                ["All Products", "/products"],
                                ["My Cart", "/cart"],
                                ["My Orders", "/my-orders"],
                            ].map(([name, path]) => (
                                <Link
                                    key={path}
                                    to={path}
                                    className="flex items-center gap-2 text-gray-400 hover:text-green-400 hover:translate-x-1 transition-all"
                                >
                                    <ArrowUpRight size={14} />
                                    {name}
                                </Link>
                            ))}
                        </div>
                    </div>

                    {/* ACCOUNT */}
                    <div>
                        <h3 className="text-white font-bold text-base mb-6">
                            My Account
                        </h3>

                        <div className="flex flex-col gap-4 text-sm">
                            <Link
                                to="/login"
                                className="text-gray-400 hover:text-green-400 transition"
                            >
                                Login
                            </Link>

                            <Link
                                to="/signup"
                                className="text-gray-400 hover:text-green-400 transition"
                            >
                                Create Account
                            </Link>

                            <Link
                                to="/my-orders"
                                className="text-gray-400 hover:text-green-400 transition"
                            >
                                Track My Orders
                            </Link>

                            <Link
                                to="/cart"
                                className="text-gray-400 hover:text-green-400 transition"
                            >
                                Shopping Cart
                            </Link>
                        </div>
                    </div>

                    {/* CONTACT */}
                    <div>
                        <h3 className="text-white font-bold text-base mb-6">
                            Get In Touch
                        </h3>

                        <div className="flex flex-col gap-4">

                            <a
                                href="tel:+918586059657"
                                className="flex items-center gap-3 group"
                            >
                                <div className="w-10 h-10 shrink-0 rounded-xl bg-green-500/10 border border-green-500/20 flex items-center justify-center text-green-400 group-hover:bg-green-500 group-hover:text-white transition">
                                    <Phone size={17} />
                                </div>

                                <div>
                                    <p className="text-[11px] text-gray-500">
                                        Call Us
                                    </p>
                                    <p className="text-sm text-gray-300 group-hover:text-green-400 transition">
                                        +91 85860 59657
                                    </p>
                                </div>
                            </a>

                            <a
                                href="mailto:apnamartjamui@gmail.com"
                                className="flex items-center gap-3 group min-w-0"
                            >
                                <div className="w-10 h-10 shrink-0 rounded-xl bg-green-500/10 border border-green-500/20 flex items-center justify-center text-green-400 group-hover:bg-green-500 group-hover:text-white transition">
                                    <Mail size={17} />
                                </div>

                                <div className="min-w-0">
                                    <p className="text-[11px] text-gray-500">
                                        Email Us
                                    </p>
                                    <p className="text-sm text-gray-300 group-hover:text-green-400 transition break-all">
                                        apnamartjamui@gmail.com
                                    </p>
                                </div>
                            </a>

                            <div className="flex items-center gap-3">
                                <div className="w-10 h-10 shrink-0 rounded-xl bg-green-500/10 border border-green-500/20 flex items-center justify-center text-green-400">
                                    <MapPin size={17} />
                                </div>

                                <div>
                                    <p className="text-[11px] text-gray-500">
                                        Our Location
                                    </p>
                                    <p className="text-sm text-gray-300">
                                        PNB Road, Razanagar, In Front of Dr. Radhe Hospital, Jamui, Bihar
                                    </p>
                                </div>
                            </div>

                        </div>
                    </div>

                </div>

                {/* BOTTOM BAR */}
                <div className="border-t border-white/10 py-6 flex flex-col sm:flex-row items-center justify-between gap-3">

                    <p className="text-xs text-gray-500 text-center">
                        © {new Date().getFullYear()} <span className="text-green-400 font-semibold">Apna Mart</span>. All rights reserved.
                    </p>

                    <p className="text-xs text-gray-500 flex items-center gap-1">
                        Made with <Heart size={13} className="text-red-500 fill-red-500" /> in Jamui, Bihar
                    </p>

                </div>

            </div>
        </footer>
    );
}

export default Footer;