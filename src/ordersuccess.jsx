
import { Link } from "react-router-dom";

function OrderSuccess({ popup = false }) {
    const content = (
        <div className="w-full max-w-md rounded-2xl border border-emerald-100 bg-white p-8 text-center shadow-2xl">

            <div className="mb-5 text-7xl">
                ✅
            </div>

            <h1 className="text-3xl font-bold text-gray-900">
                Order Placed!
            </h1>

            <p className="mt-3 text-gray-500">
                Thank you for shopping with Apna Mart.
            </p>

            <div className="mt-6 rounded-lg bg-green-50 p-4">
                <p className="font-semibold text-green-700">
                    Order Status
                </p>

                <p className="mt-1 text-gray-600">
                    Pending
                </p>
            </div>

            {popup ? (
                <p className="mt-5 text-sm font-semibold text-emerald-700">
                    Redirecting to your order details...arish
                </p>
            ) : (
                <>
                    <Link
                        to="/products"
                        className="mt-6 block rounded-lg bg-green-600 py-3 font-semibold text-white hover:bg-green-700"
                    >
                        Continue Shopping 🛒
                    </Link>

                    <Link
                        to="/"
                        className="mt-3 block text-gray-500 hover:text-green-600"
                    >
                        Go to Home arish
                    </Link>
                </>
            )}
        </div>
    );

    if (popup) {
        return content;
    }

    return (
        <main className="flex min-h-screen items-center justify-center bg-gray-50 px-5">
            {content}
        </main>
    );
}

export default OrderSuccess;
