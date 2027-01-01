
import { Link } from "react-router-dom";

function OrderSuccess({ popup = false }) {
    const content = (
        <div className="w-full max-w-md rounded-3xl border border-emerald-100 bg-white p-7 text-center shadow-xl sm:p-9">

            {/* Success Icon */}
            <div className="mx-auto mb-6 flex h-24 w-24 items-center justify-center rounded-full bg-emerald-50 text-6xl">
                ✅
            </div>

            {/* Heading */}
            <h1 className="text-3xl font-extrabold tracking-tight text-gray-900">
                Order Placed!
            </h1>

            <p className="mt-3 text-sm leading-6 text-gray-500">
                Thank you for choosing Apna Mart. Your order has been placed successfully!
            </p>

            {/* Order Status */}
            <div className="mt-7 rounded-2xl border border-emerald-100 bg-emerald-50 p-5">
                <p className="text-sm font-semibold text-emerald-800">
                    Order Status
                </p>

                <div className="mt-2 flex items-center justify-center gap-2">
                    <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-orange-500"></span>
                    <p className="font-bold text-gray-800">
                        Pending
                    </p>
                </div>
            </div>

            {/* Popup Message */}
            {popup ? (
                <p className="mt-6 text-sm font-semibold text-emerald-700">
                    Redirecting to your order details...
                </p>
            ) : (
                <>
                    <Link
                        to="/products"
                        className="mt-7 flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 py-3.5 font-bold text-white shadow-md transition hover:bg-emerald-700 active:scale-[0.98]"
                    >
                        Continue Shopping 🛒
                    </Link>

                    <Link
                        to="/"
                        className="mt-4 inline-block text-sm font-semibold text-gray-500 transition hover:text-emerald-600"
                    >
                        Go to Home
                    </Link>
                </>
            )}
        </div>
    );

    if (popup) {
        return content;
    }

    return (
        <main className="flex min-h-screen items-center justify-center bg-gradient-to-br from-emerald-50 via-white to-green-50 px-4 py-10">
            {content}
        </main>
    );
}

export default OrderSuccess;
