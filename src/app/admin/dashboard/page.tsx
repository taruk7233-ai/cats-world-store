
"use client";

import { useEffect, useState } from "react";
import { createClient } from "@supabase/supabase-js";

const OWNER_ID = "d6d7f71f-92e7-4caa-a3cb-b09c9590b70a";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

const menus: Record<string, { name: string; url: string; icon: string }[]> = {
  owner: [
    { name: "Dashboard", url: "/admin/dashboard", icon: "📊" },
    { name: "Orders", url: "/admin/orders", icon: "📦" },
    { name: "Products", url: "/admin/products", icon: "🐱" },
    { name: "Customers", url: "/admin/customers", icon: "👥" },
    { name: "Staff Management", url: "/admin/staff", icon: "🧑‍💼" },
    { name: "Reports", url: "/admin/reports", icon: "📈" },
    { name: "Settings", url: "/admin/settings", icon: "⚙️" },
  ],
  full_admin: [
    { name: "Dashboard", url: "/admin/dashboard", icon: "📊" },
    { name: "Orders", url: "/admin/orders", icon: "📦" },
    { name: "Products", url: "/admin/products", icon: "🐱" },
    { name: "Customers", url: "/admin/customers", icon: "👥" },
    { name: "Reports", url: "/admin/reports", icon: "📈" },
    { name: "Settings", url: "/admin/settings", icon: "⚙️" },
  ],
  manager: [
    { name: "Dashboard", url: "/admin/dashboard", icon: "📊" },
    { name: "Orders", url: "/admin/orders", icon: "📦" },
    { name: "Products", url: "/admin/products", icon: "🐱" },
    { name: "Customers", url: "/admin/customers", icon: "👥" },
  ],
  moderator: [
    { name: "Dashboard", url: "/admin/dashboard", icon: "📊" },
    { name: "Orders", url: "/admin/orders", icon: "📦" },
  ],
};

export default function AdminDashboard() {
  const [role, setRole] = useState("");
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadDashboard() {
      try {
        const { data: { session }, error: sessionError } =
          await supabase.auth.getSession();

        if (sessionError) throw sessionError;

        if (!session) {
          window.location.href = "/admin";
          return;
        }

        setEmail(session.user.email || "");

        if (session.user.id === OWNER_ID) {
          setRole("owner");
          setLoading(false);
          return;
        }

        const { data, error: roleError } = await supabase
          .from("staff_roles")
          .select("role")
          .eq("user_id", session.user.id)
          .maybeSingle();

        if (roleError) throw roleError;

        if (!data || !menus[data.role]) {
          await supabase.auth.signOut();
          window.location.href = "/admin";
          return;
        }

        setRole(data.role);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Something went wrong.");
      } finally {
        setLoading(false);
      }
    }

    loadDashboard();
  }, []);

  async function logout() {
    await supabase.auth.signOut();
    window.location.href = "/admin";
  }

  if (loading) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-[#fff8f3]">
        <p className="text-[#781d35] font-semibold">Loading Dashboard...</p>
      </main>
    );
  }

  if (error) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-[#fff8f3] p-6">
        <p className="text-red-700">Dashboard Error: {error}</p>
      </main>
    );
  }

  const roleName = role.replace("_", " ");

  return (
    <main className="min-h-screen bg-[#fff8f3] text-[#35151f]">
      <header className="bg-[#781d35] text-white px-5 py-5 flex flex-wrap justify-between items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold">Cat&apos;s World</h1>
          <p className="text-sm text-pink-100">Admin Control Panel</p>
        </div>

        <button
          onClick={logout}
          className="bg-white text-[#781d35] px-5 py-2 rounded-lg font-semibold"
        >
          Logout
        </button>
      </header>

      <section className="max-w-6xl mx-auto p-5 md:p-8">
        <div className="bg-white rounded-2xl p-6 shadow-sm border border-pink-100 mb-7">
          <h2 className="text-2xl font-bold mb-2">
            Welcome, {role === "owner" ? "Owner" : "Staff"}!
          </h2>

          <p className="text-gray-600 break-all">{email}</p>

          <div className="mt-4 inline-block bg-pink-100 text-[#781d35] px-4 py-2 rounded-full text-sm font-bold capitalize">
            Assigned Role: {roleName}
          </div>
        </div>

        <h2 className="text-xl font-bold mb-4">Admin Dashboard</h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {(menus[role] || []).map((item) => (
            <a
              key={item.name}
              href={item.url}
              className="bg-white border border-pink-100 rounded-xl p-6 shadow-sm hover:shadow-md hover:border-[#781d35] transition"
            >
              <div className="text-3xl mb-3">{item.icon}</div>
              <h3 className="font-bold text-lg">{item.name}</h3>
              <p className="text-sm text-gray-500 mt-1">
                Open {item.name}
              </p>
            </a>
          ))}
        </div>

        <p className="text-center text-gray-400 text-sm mt-12">
          © 2026 Cat&apos;s World. Admin Access Only.
        </p>
      </section>
    </main>
  );
}
