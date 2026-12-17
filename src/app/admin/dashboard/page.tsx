
"use client";

import { useEffect, useState } from "react";
import { createClient } from "@supabase/supabase-js";

const OWNER_ID = "d6d7f71f-92e7-4caa-a3cb-b09c9590b70a";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

type Role = "owner" | "full_admin" | "manager" | "moderator";

const menus: Record<
  Role,
  { name: string; url: string; icon: string; description: string }[]
> = {
  owner: [
    { name: "Dashboard", url: "/admin/dashboard", icon: "📊", description: "Store overview" },
    { name: "Orders", url: "/admin/orders", icon: "📦", description: "Manage customer orders" },
    { name: "Products", url: "/admin/products", icon: "🐱", description: "Manage products and categories" },
    { name: "Customers", url: "/admin/customers", icon: "👥", description: "View customer information" },
    { name: "Staff Management", url: "/admin/staff", icon: "🧑‍💼", description: "Manage staff and invitations" },
    { name: "Reports", url: "/admin/reports", icon: "📈", description: "View store reports" },
    { name: "Settings", url: "/admin/settings", icon: "⚙️", description: "Manage store settings" },
  ],
  full_admin: [
    { name: "Dashboard", url: "/admin/dashboard", icon: "📊", description: "Store overview" },
    { name: "Orders", url: "/admin/orders", icon: "📦", description: "Manage customer orders" },
    { name: "Products", url: "/admin/products", icon: "🐱", description: "Manage products and categories" },
    { name: "Customers", url: "/admin/customers", icon: "👥", description: "View customer information" },
    { name: "Staff Management", url: "/admin/staff", icon: "🧑‍💼", description: "Manage staff and invitations" },
    { name: "Reports", url: "/admin/reports", icon: "📈", description: "View store reports" },
    { name: "Settings", url: "/admin/settings", icon: "⚙️", description: "Manage store settings" },
  ],
  manager: [
    { name: "Dashboard", url: "/admin/dashboard", icon: "📊", description: "Store overview" },
    { name: "Orders", url: "/admin/orders", icon: "📦", description: "Manage customer orders" },
    { name: "Products", url: "/admin/products", icon: "🐱", description: "View store products" },
    { name: "Customers", url: "/admin/customers", icon: "👥", description: "View customer information" },
  ],
  moderator: [
    { name: "Dashboard", url: "/admin/dashboard", icon: "📊", description: "Store overview" },
    { name: "Orders", url: "/admin/orders", icon: "📦", description: "View customer orders" },
  ],
};

const roleLabels: Record<Role, string> = {
  owner: "Owner",
  full_admin: "Full Admin",
  manager: "Manager",
  moderator: "Moderator",
};

export default function AdminDashboard() {
  const [role, setRole] = useState<Role | "">("");
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    async function loadDashboard() {
      try {
        const {
          data: { session },
          error: sessionError,
        } = await supabase.auth.getSession();

        if (sessionError) throw sessionError;

        if (!session) {
          window.location.replace("/admin");
          return;
        }

        if (active) setEmail(session.user.email || "");

        let currentRole: Role | null = null;

        if (session.user.id === OWNER_ID) {
          currentRole = "owner";
        } else {
          const { data, error: roleError } = await supabase
            .from("staff_roles")
            .select("role")
            .eq("user_id", session.user.id)
            .maybeSingle();

          if (roleError) throw roleError;

          if (
            data &&
            ["full_admin", "manager", "moderator"].includes(data.role)
          ) {
            currentRole = data.role as Role;
          }
        }

        if (!currentRole) {
          await supabase.auth.signOut();
          window.location.replace("/admin");
          return;
        }

        if (active) setRole(currentRole);
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : "Something went wrong."
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    loadDashboard();

    return () => {
      active = false;
    };
  }, []);

  async function logout() {
    await supabase.auth.signOut();
    window.location.replace("/admin");
  }

  if (loading) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-[#fff8f3]">
        <div className="text-center">
          <div className="text-4xl mb-4">🐱</div>
          <p className="text-[#781d35] font-semibold">
            Loading Dashboard...
          </p>
        </div>
      </main>
    );
  }

  if (error) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-[#fff8f3] p-6">
        <div className="bg-white rounded-2xl p-7 shadow-sm border border-red-100 max-w-md w-full text-center">
          <div className="text-3xl mb-3">⚠️</div>
          <h2 className="font-bold text-xl text-red-700">
            Dashboard Error
          </h2>
          <p className="text-gray-600 mt-3 break-words">{error}</p>
          <button
            onClick={() => window.location.reload()}
            className="mt-5 bg-[#781d35] text-white px-6 py-3 rounded-lg font-semibold"
          >
            Try Again
          </button>
        </div>
      </main>
    );
  }

  if (!role) return null;

  const roleMenus = menus[role];

  return (
    <main className="min-h-screen bg-[#fff8f3] text-[#35151f]">
      <header className="bg-[#781d35] text-white px-5 py-5 shadow-md">
        <div className="max-w-7xl mx-auto flex flex-wrap justify-between items-center gap-4">
          <div>
            <h1 className="text-2xl font-bold">Cat&apos;s World</h1>
            <p className="text-sm text-pink-100 mt-1">
              Premium Store Admin Panel
            </p>
          </div>

          <button
            onClick={logout}
            className="bg-white text-[#781d35] px-5 py-2.5 rounded-lg font-bold hover:bg-pink-50 transition"
          >
            Logout
          </button>
        </div>
      </header>

      <section className="max-w-7xl mx-auto p-5 md:p-8">
        <div className="bg-white rounded-2xl p-6 md:p-8 shadow-sm border border-pink-100 mb-8">
          <p className="text-sm text-gray-500 font-medium">
            WELCOME BACK
          </p>

          <h2 className="text-2xl md:text-3xl font-bold mt-2">
            Welcome, {roleLabels[role]}!
          </h2>

          <p className="text-gray-600 mt-2 break-all">
            {email}
          </p>

          <div className="mt-5 inline-flex items-center gap-2 bg-pink-100 text-[#781d35] px-4 py-2 rounded-full text-sm font-bold">
            <span>👑</span>
            {roleLabels[role]}
          </div>
        </div>

        <div className="flex flex-wrap justify-between items-center gap-3 mb-5">
          <div>
            <h2 className="text-2xl font-bold">
              Admin Dashboard
            </h2>
            <p className="text-gray-500 text-sm mt-1">
              Select a section to manage your store.
            </p>
          </div>

          <span className="text-sm text-gray-500">
            {roleMenus.length} Available Sections
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {roleMenus.map((item) => (
            <a
              key={item.name}
              href={item.url}
              className="group bg-white border border-pink-100 rounded-2xl p-6 shadow-sm hover:shadow-lg hover:border-[#781d35] transition-all duration-200"
            >
              <div className="flex items-center justify-between">
                <div className="text-4xl">{item.icon}</div>
                <span className="text-[#781d35] text-xl group-hover:translate-x-1 transition-transform">
                  →
                </span>
              </div>

              <h3 className="font-bold text-lg mt-5">
                {item.name}
              </h3>

              <p className="text-sm text-gray-500 mt-2">
                {item.description}
              </p>
            </a>
          ))}
        </div>

        <footer className="text-center text-gray-400 text-sm mt-12 pb-5">
          © 2026 Cat&apos;s World. Admin Access Only.
        </footer>
      </section>
    </main>
  );
}
