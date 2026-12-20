
"use client";

import { useEffect, useState } from "react";
import { createClient } from "@supabase/supabase-js";

const OWNER_ID = "d6d7f71f-92e7-4caa-a3cb-b09c9590b70a";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

type Role = "owner" | "full_admin" | "manager" | "moderator";

type Order = {
  order_id: string;
  customer: any;
  items: any;
  total: number;
  status: string;
  created_at: string;
};

type Product = {
  id: number;
  name: string;
  price: number;
  category: string;
  stock: number;
  is_active: boolean;
};

type DashboardData = {
  orders: Order[];
  products: Product[];
};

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

function money(value: number) {
  return `SAR ${Number(value || 0).toLocaleString("en-SA", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function getCustomerName(customer: any) {
  if (!customer) return "Guest";
  if (typeof customer === "string") {
    try {
      customer = JSON.parse(customer);
    } catch {
      return customer;
    }
  }

  return (
    customer.name ||
    customer.fullName ||
    customer.full_name ||
    customer.customer_name ||
    customer.email ||
    "Guest"
  );
}

function getBestSellingProducts(orders: Order[]) {
  const sales: Record<string, { name: string; quantity: number }> = {};

  orders.forEach((order) => {
    let items = order.items;

    if (typeof items === "string") {
      try {
        items = JSON.parse(items);
      } catch {
        return;
      }
    }

    if (!Array.isArray(items)) return;

    items.forEach((item: any) => {
      const name =
        item.name ||
        item.product_name ||
        item.title ||
        item.product?.name;

      if (!name) return;

      const quantity = Number(
        item.quantity || item.qty || item.count || 1
      );

      if (!sales[name]) {
        sales[name] = { name, quantity: 0 };
      }

      sales[name].quantity += quantity;
    });
  });

  return Object.values(sales)
    .sort((a, b) => b.quantity - a.quantity)
    .slice(0, 5);
}

function getMonthlySales(orders: Order[]) {
  const months = [];

  for (let i = 5; i >= 0; i--) {
    const date = new Date();
    date.setDate(1);
    date.setMonth(date.getMonth() - i);

    const year = date.getFullYear();
    const month = date.getMonth();

    const total = orders
      .filter((order) => {
        const orderDate = new Date(order.created_at);
        return (
          orderDate.getFullYear() === year &&
          orderDate.getMonth() === month
        );
      })
      .reduce((sum, order) => sum + Number(order.total || 0), 0);

    months.push({
      label: date.toLocaleDateString("en", { month: "short" }),
      total,
    });
  }

  return months;
}

export default function AdminDashboard() {
  const [role, setRole] = useState<Role | "">("");
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(true);
  const [dataLoading, setDataLoading] = useState(false);
  const [error, setError] = useState("");
  const [dataError, setDataError] = useState("");
  const [dashboard, setDashboard] = useState<DashboardData>({
    orders: [],
    products: [],
  });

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

        if (active) {
          setRole(currentRole);
          setDataLoading(true);
        }

        const [ordersResult, productsResult] = await Promise.all([
          supabase
            .from("orders")
            .select("order_id, customer, items, total, status, created_at")
            .order("created_at", { ascending: false })
            .limit(500),

          supabase
            .from("products")
            .select("id, name, price, category, stock, is_active")
            .order("created_at", { ascending: false }),
        ]);

        if (ordersResult.error) throw ordersResult.error;
        if (productsResult.error) throw productsResult.error;

        if (active) {
          setDashboard({
            orders: (ordersResult.data || []) as Order[],
            products: (productsResult.data || []) as Product[],
          });
        }
      } catch (err) {
        if (active) {
          if (!role) {
            setError(
              err instanceof Error ? err.message : "Something went wrong."
            );
          } else {
            setDataError(
              err instanceof Error ? err.message : "Could not load store data."
            );
          }
        }
      } finally {
        if (active) {
          setLoading(false);
          setDataLoading(false);
        }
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
  const orders = dashboard.orders;
  const products = dashboard.products;

  const pendingOrders = orders.filter(
    (order) => order.status?.toLowerCase() === "pending"
  );

  const totalOrderValue = orders.reduce(
    (sum, order) => sum + Number(order.total || 0),
    0
  );

  const activeProducts = products.filter(
    (product) => product.is_active
  );

  const lowStockProducts = activeProducts.filter(
    (product) => Number(product.stock) <= 5
  );

  const recentOrders = orders.slice(0, 5);
  const bestSelling = getBestSellingProducts(orders);
  const monthlySales = getMonthlySales(orders);

  const maxSales = Math.max(
    ...monthlySales.map((month) => month.total),
    1
  );

  const stats = [
    {
      title: "Total Orders",
      value: orders.length.toString(),
      icon: "📦",
      description: "Orders recorded",
    },
    {
      title: "Pending Orders",
      value: pendingOrders.length.toString(),
      icon: "⏳",
      description: "Waiting for processing",
    },
    {
      title: "Total Order Value",
      value: money(totalOrderValue),
      icon: "💰",
      description: "Value of loaded orders",
    },
    {
      title: "Active Products",
      value: activeProducts.length.toString(),
      icon: "🐱",
      description: "Products currently active",
    },
    {
      title: "Low Stock",
      value: lowStockProducts.length.toString(),
      icon: "⚠️",
      description: "Products with 5 or fewer units",
    },
  ];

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

          <p className="text-gray-600 mt-2 break-all">{email}</p>

          <div className="mt-5 inline-flex items-center gap-2 bg-pink-100 text-[#781d35] px-4 py-2 rounded-full text-sm font-bold">
            <span>👑</span>
            {roleLabels[role]}
          </div>
        </div>

        <div className="flex flex-wrap justify-between items-center gap-3 mb-5">
          <div>
            <h2 className="text-2xl font-bold">Store Overview</h2>
            <p className="text-gray-500 text-sm mt-1">
              Live information from your store database.
            </p>
          </div>
          <span className="text-sm text-gray-500">
            {dataLoading ? "Updating..." : "Latest available data"}
          </span>
        </div>

        {dataError && (
          <div className="bg-red-50 border border-red-200 text-red-700 rounded-xl p-4 mb-5">
            Could not load dashboard data: {dataError}
            <button
              onClick={() => window.location.reload()}
              className="underline font-bold ml-2"
            >
              Try Again
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mb-8">
          {stats.map((stat) => (
            <div
              key={stat.title}
              className="bg-white border border-pink-100 rounded-2xl p-5 shadow-sm"
            >
              <div className="flex justify-between items-center">
                <p className="text-sm text-gray-500 font-medium">
                  {stat.title}
                </p>
                <span className="text-3xl">{stat.icon}</span>
              </div>
              <h3 className="text-2xl font-bold text-[#781d35] mt-4 break-words">
                {stat.value}
              </h3>
              <p className="text-xs text-gray-400 mt-2">
                {stat.description}
              </p>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 mb-8">
          <div className="bg-white border border-pink-100 rounded-2xl p-6 shadow-sm">
            <h3 className="text-lg font-bold">Monthly Sales</h3>
            <p className="text-sm text-gray-500 mt-1">
              Order value over the last 6 months
            </p>

            <div className="flex items-end gap-3 h-48 mt-8">
              {monthlySales.map((month) => (
                <div
                  key={month.label}
                  className="flex-1 flex flex-col items-center justify-end h-full"
                >
                  <span className="text-[10px] text-gray-500 mb-2 text-center">
                    {month.total > 0
                      ? Math.round(month.total).toLocaleString("en-SA")
                      : ""}
                  </span>
                  <div className="w-full flex-1 flex items-end">
                    <div
                      className="w-full bg-[#781d35] rounded-t-lg min-h-[3px] transition-all"
                      style={{
                        height: `${(month.total / maxSales) * 100}%`,
                      }}
                    />
                  </div>
                  <span className="text-xs text-gray-500 mt-2">
                    {month.label}
                  </span>
                </div>
              ))}
            </div>

            <p className="text-xs text-gray-400 mt-5">
              Based on all orders with recorded dates.
            </p>
          </div>

          <div className="bg-white border border-pink-100 rounded-2xl p-6 shadow-sm">
            <h3 className="text-lg font-bold">Best Selling Products</h3>
            <p className="text-sm text-gray-500 mt-1">
              Based on product quantities in recorded orders
            </p>

            {bestSelling.length === 0 ? (
              <div className="text-center py-12 text-gray-400">
                <div className="text-4xl mb-3">🐾</div>
                No product sales data available yet.
              </div>
            ) : (
              <div className="mt-5 space-y-4">
                {bestSelling.map((product, index) => (
                  <div
                    key={product.name}
                    className="flex items-center justify-between gap-3 border-b border-gray-100 pb-3 last:border-0"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="bg-pink-50 text-[#781d35] rounded-lg w-9 h-9 flex items-center justify-center font-bold shrink-0">
                        {index + 1}
                      </span>
                      <span className="font-semibold text-sm truncate">
                        {product.name}
                      </span>
                    </div>
                    <span className="text-sm font-bold text-[#781d35] shrink-0">
                      {product.quantity} sold
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="bg-white border border-pink-100 rounded-2xl p-6 shadow-sm mb-8">
          <div className="flex flex-wrap justify-between items-center gap-3 mb-5">
            <div>
              <h3 className="text-lg font-bold">Recent Orders</h3>
              <p className="text-sm text-gray-500 mt-1">
                Your latest customer orders
              </p>
            </div>
            <a
              href="/admin/orders"
              className="text-sm font-bold text-[#781d35] hover:underline"
            >
              View All →
            </a>
          </div>

          {recentOrders.length === 0 ? (
            <div className="text-center py-10 text-gray-400">
              <div className="text-4xl mb-3">📦</div>
              No orders found yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead>
                  <tr className="border-b border-pink-100 text-gray-500">
                    <th className="py-3 pr-4">Order ID</th>
                    <th className="py-3 pr-4">Customer</th>
                    <th className="py-3 pr-4">Total</th>
                    <th className="py-3 pr-4">Status</th>
                    <th className="py-3">Date</th>
                  </tr>
                </thead>
                <tbody>
                  {recentOrders.map((order, index) => (
                    <tr
                      key={`${order.order_id}-${index}`}
                      className="border-b border-gray-100 last:border-0"
                    >
                      <td className="py-4 pr-4 font-semibold">
                        {order.order_id || "—"}
                      </td>
                      <td className="py-4 pr-4">
                        {getCustomerName(order.customer)}
                      </td>
                      <td className="py-4 pr-4 font-semibold">
                        {money(Number(order.total || 0))}
                      </td>
                      <td className="py-4 pr-4">
                        <span className="inline-block bg-pink-50 text-[#781d35] px-3 py-1 rounded-full text-xs font-bold">
                          {order.status || "Unknown"}
                        </span>
                      </td>
                      <td className="py-4 whitespace-nowrap text-gray-500">
                        {order.created_at
                          ? new Date(order.created_at).toLocaleDateString("en-SA")
                          : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="flex flex-wrap justify-between items-center gap-3 mb-5">
          <div>
            <h2 className="text-2xl font-bold">Admin Sections</h2>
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

              <h3 className="font-bold text-lg mt-5">{item.name}</h3>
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
