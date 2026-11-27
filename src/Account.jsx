
import { useEffect, useState } from "react";
import { supabase } from "./supabase";
import { Users, User, Trash2, RefreshCw, Search } from "lucide-react";

export default function Account() {
    const [user, setUser] = useState(null);
    const [profile, setProfile] = useState(null);
    const [users, setUsers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [deletingId, setDeletingId] = useState(null);
    const [search, setSearch] = useState("");

    const isAdmin = profile?.role === "admin";

    // ================= LOAD ACCOUNT DATA =================

    const loadAccounts = async () => {
        setLoading(true);

        try {
            const {
                data: { user: currentUser },
                error: authError,
            } = await supabase.auth.getUser();

            if (authError) throw authError;

            if (!currentUser) {
                setUser(null);
                setProfile(null);
                setUsers([]);
                return;
            }

            setUser(currentUser);

            // Current user's profile
            const { data: myProfile, error: profileError } =
                await supabase
                    .from("profiles")
                    .select("id, full_name, mobile, email, role")
                    .eq("id", currentUser.id)
                    .maybeSingle();

            if (profileError) throw profileError;

            setProfile(myProfile);

            if (!myProfile) {
                setUsers([]);
                return;
            }

            // Admin sees all users, others see only themselves
            if (myProfile.role === "admin") {
                const { data, error } = await supabase
                    .from("profiles")
                    .select("id, full_name, mobile, email, role")
                    .order("full_name", { ascending: true });

                if (error) throw error;

                setUsers(data || []);
            } else {
                setUsers([myProfile]);
            }
        } catch (error) {
            console.error("Account loading error:", error);
            alert(error.message || "Accounts load nahi ho paaye.");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadAccounts();
    }, []);

    // ================= DELETE USER =================


    const handleDelete = async (targetUser) => {
        if (!isAdmin) return;

        if (targetUser.id === user?.id) {
            alert("Aap apna account yahan se delete nahi kar sakte.");
            return;
        }

        const confirmed = window.confirm(
            `Kya aap ${targetUser.full_name || targetUser.email || "is user"} ko permanently delete karna chahte hain?`
        );

        if (!confirmed) return;

        try {
            setDeletingId(targetUser.id);

            const { data, error } = await supabase.functions.invoke(
                "delete-user",
                {
                    body: {
                        userId: targetUser.id,
                    },
                }
            );

            // Show actual Edge Function error
            if (error) {
                console.error("EDGE FUNCTION ERROR:", error);

                let serverMessage = error.message;

                if (error.context) {
                    try {
                        const response = error.context.clone
                            ? error.context.clone()
                            : error.context;

                        const errorData = await response.json();

                        console.error("SERVER ERROR DETAILS:", errorData);

                        serverMessage =
                            errorData?.error ||
                            errorData?.message ||
                            serverMessage;
                    } catch (parseError) {
                        console.error("Error details:", parseError);
                    }
                }

                throw new Error(serverMessage);
            }

            if (data?.error || !data?.success) {
                throw new Error(
                    data?.error || "User delete nahi hua."
                );
            }

            alert("User successfully delete ho gaya.");

            await loadAccounts();

        } catch (error) {
            console.error("DELETE USER ERROR:", error);

            alert(
                "Delete Failed: " +
                (error.message || "Unknown error")
            );

        } finally {
            setDeletingId(null);
        }
    };

    // ================= SEARCH =================

    const filteredUsers = users.filter((item) => {
        const value = search.toLowerCase();

        return (
            (item.full_name || "").toLowerCase().includes(value) ||
            (item.email || "").toLowerCase().includes(value) ||
            (item.mobile || "").toLowerCase().includes(value) ||
            (item.role || "").toLowerCase().includes(value)
        );
    });

    // ================= LOADING =================

    if (loading) {
        return (
            <div className="min-h-[60vh] flex items-center justify-center">
                <div className="flex items-center gap-3 text-gray-600">
                    <RefreshCw className="animate-spin" size={22} />
                    Loading accounts...
                </div>
            </div>
        );
    }

    // ================= NOT LOGGED IN =================

    if (!user) {
        return (
            <div className="p-6 text-center text-gray-600">
                Please login to view your account.
            </div>
        );
    }

    return (
        <div className="p-4 md:p-6 max-w-7xl mx-auto">

            {/* HEADER */}

            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">

                <div>
                    <h1 className="text-2xl font-bold text-gray-800 flex items-center gap-2">
                        {isAdmin ? <Users size={26} /> : <User size={26} />}
                        {isAdmin ? "User Accounts" : "My Account"}
                    </h1>

                    <p className="text-sm text-gray-500 mt-1">
                        {isAdmin
                            ? `Total registered users: ${users.length}`
                            : "Your profile details"}
                    </p>
                </div>

                <button
                    onClick={loadAccounts}
                    className="flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-blue-600 text-white hover:bg-blue-700"
                >
                    <RefreshCw size={17} />
                    Refresh
                </button>
            </div>

            {/* SEARCH - ADMIN ONLY */}

            {isAdmin && (
                <div className="relative mb-5">
                    <Search
                        size={19}
                        className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
                    />

                    <input
                        type="text"
                        placeholder="Search by name, email, mobile or role..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        className="w-full border border-gray-300 rounded-xl py-3 pl-10 pr-4 outline-none focus:ring-2 focus:ring-blue-500"
                    />
                </div>
            )}

            {/* USERS */}

            {filteredUsers.length === 0 ? (
                <div className="bg-white border rounded-xl p-8 text-center text-gray-500">
                    No accounts found.
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">

                    {filteredUsers.map((item) => (
                        <div
                            key={item.id}
                            className="bg-white border border-gray-200 rounded-2xl p-5 shadow-sm"
                        >

                            <div className="flex items-start justify-between gap-3 mb-4">

                                <div className="flex items-center gap-3 min-w-0">

                                    <div className="w-12 h-12 flex-shrink-0 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center">
                                        <User size={24} />
                                    </div>

                                    <div className="min-w-0">
                                        <h2 className="font-bold text-gray-800 truncate">
                                            {item.full_name || "No Name"}
                                        </h2>

                                        <span
                                            className={`inline-block mt-1 text-xs font-semibold px-2.5 py-1 rounded-full ${item.role === "admin"
                                                    ? "bg-purple-100 text-purple-700"
                                                    : item.role === "staff"
                                                        ? "bg-blue-100 text-blue-700"
                                                        : "bg-green-100 text-green-700"
                                                }`}
                                        >
                                            {item.role || "user"}
                                        </span>
                                    </div>
                                </div>

                                {isAdmin && item.id !== user.id && (
                                    <button
                                        onClick={() => handleDelete(item)}
                                        disabled={deletingId === item.id}
                                        title="Delete user"
                                        className="p-2 rounded-lg text-red-600 hover:bg-red-50 disabled:opacity-50"
                                    >
                                        {deletingId === item.id ? (
                                            <RefreshCw
                                                size={19}
                                                className="animate-spin"
                                            />
                                        ) : (
                                            <Trash2 size={19} />
                                        )}
                                    </button>
                                )}

                            </div>

                            <div className="space-y-3 text-sm">

                                <div>
                                    <p className="text-gray-400 text-xs">
                                        Full Name
                                    </p>
                                    <p className="text-gray-700 font-medium break-words">
                                        {item.full_name || "Not provided"}
                                    </p>
                                </div>

                                <div>
                                    <p className="text-gray-400 text-xs">
                                        Email
                                    </p>
                                    <p className="text-gray-700 font-medium break-all">
                                        {item.email || "Not provided"}
                                    </p>
                                </div>

                                <div>
                                    <p className="text-gray-400 text-xs">
                                        Mobile
                                    </p>
                                    <p className="text-gray-700 font-medium">
                                        {item.mobile || "Not provided"}
                                    </p>
                                </div>

                            </div>

                            {item.id === user.id && (
                                <div className="mt-4 pt-3 border-t text-xs text-green-700 font-medium">
                                    This is your account
                                </div>
                            )}

                        </div>
                    ))}

                </div>
            )}
        </div>
    );
}
