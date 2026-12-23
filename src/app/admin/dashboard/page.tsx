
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

const menus: Record<Role, any[]> = {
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

function customerName(customer: any) {
  if (!customer) return "Guest";

  if (typeof customer === "string") {
    try {
      customer = JSON.parse(customer);
    } catch {
      return customer;
    }
  }

  return customer.name || customer.fullName ||
    customer.full_name || customer.customer_name ||
    customer.email || "Guest";
}

function getBestSelling(orders: Order[]) {
  const sales: Record<string, number> = {};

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
      const name = item.name || item.product_name ||
        item.title || item.product?.name;

      if (!name) return;

      sales[name] = (sales[name] || 0) +
        Number(item.quantity || item.qty || item.count || 1);
    });
  });

  return Object.entries(sales)
    .map(([name, quantity]) => ({ name, quantity }))
    .sort((a, b) => b.quantity - a.quantity)
    .slice(0, 5);
}

function getMonthlySales(orders: Order[]) {
  return Array.from({ length: 6 }, (_, index) => {
    const date = new Date();
    date.setDate(1);
    date.setMonth(date.getMonth() - (5 - index));

    const total = orders
      .filter((order) => {
        const d = new Date(order.created_at);
        return d.getFullYear() === date.getFullYear() &&
          d.getMonth() === date.getMonth();
      })
      .reduce((sum, order) => sum + Number(order.total || 0), 0);

    return {
      label: date.toLocaleDateString("en", { month: "short" }),
      total,
    };
  });
}

function getSales(orders: Order[]) {
  const now = new Date();

  const todayStart = new Date(now);
  todayStart.setHours(0, 0, 0, 0);

  const weekStart = new Date(now);
  const day = (weekStart.getDay() + 6) % 7;
  weekStart.setDate(weekStart.getDate() - day);
  weekStart.setHours(0, 0, 0, 0);

  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

  const sum = (start?: Date) =>
    orders
      .filter((order) => {
        const date = new Date(order.created_at);
        return !start || date >= start;
      })
      .reduce((total, order) => total + Number(order.total || 0), 0);

  return {
    today: sum(todayStart),
    week: sum(weekStart),
    month: sum(monthStart),
    all: sum(),
  };
}

function getStatusColor(status: string) {
  const s = status.toLowerCase();

  if (s.includes("pending")) return "bg-yellow-100 text-yellow-800";
  if (s.includes("processing")) return "bg-blue-100 text-blue-800";
  if (s.includes("shipped")) return "bg-purple-100 text-purple-800";
  if (s.includes("deliver")) return "bg-green-100 text-green-800";
  if (s.includes("cancel")) return "bg-red-100 text-red-800";

  return "bg-gray-100 text-gray-700";
}

export default function AdminDashboard() {
  const [role, setRole] = useState<Role | "">("");
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(true);
  const [dataLoading, setDataLoading] = useState(false);
  const [error, setError] = useState("");
  const [dataError, setDataError] = useState("");
  const [orders, setOrders] = useState<Order[]>([]);
  const [products, setProducts] = useState<Product[]>([]);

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

        const allOrders: Order[] = [];
        let offset = 0;
        const pageSize = 1000;

        while (true) {
          const { data, error: ordersError } = await supabase
            .from("orders")
            .select("order_id, customer, items, total, status, created_at")
            .order("created_at", { ascending: false })
            .range(offset, offset + pageSize - 1);

          if (ordersError) throw ordersError;

          const batch = (data || []) as Order[];
          allOrders.push(...batch);

          if (batch.length < pageSize) break;
          offset += pageSize;
        }

        const { data: productData, error: productsError } =
          await supabase
            .from("products")
            .select("id, name, price, category, stock, is_active")
            .order("created_at", { ascending: false });

        if (productsError) throw productsError;

        if (active) {
          setOrders(allOrders);
          setProducts((productData || []) as Product[]);
        }
      } catch (err) {
        if (active) {
          const message = err instanceof Error
            ? err.message
            : "Something went wrong.";

          if (!role) setError(message);
          else setDataError(message);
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

  const pendingOrders = orders.filter(
    (o) => o.status?.toLowerCase() === "pending"
  );

  const totalOrderValue = orders.reduce(
    (sum, order) => sum + Number(order.total || 0),
    0
  );

  const activeProducts = products.filter((p) => p.is_active);
  const lowStock = activeProducts.filter(
    (p) => Number(p.stock) > 0 && Number(p.stock) <= 5
  );
  const outOfStock = activeProducts.filter(
    (p) => Number(p.stock) <= 0
  );

  const sales = getSales(orders);
  const monthlySales = getMonthlySales(orders);
  const maxSales = Math.max(
    ...monthlySales.map((m) => m.total),
    1
  );

  const bestSelling = getBestSelling(orders);
  const recentOrders = orders.slice(0, 5);

  const statusNames = [
    "Pending",
    "Processing",
    "Shipped",
    "Delivered",
    "Cancelled",
  ];

  const statusCounts = statusNames.reduce((result, status) => {
    result[status] = orders.filter(
      (order) =>
        (order.status || "").toLowerCase() === status.toLowerCase()
    ).length;
    return result;
  }, {} as Record<string, number>);

  const stats = [
    {
      title: "Total Orders",
      value: orders.length.toString(),
      icon: "📦",
      note: "View all recorded orders",
      href: "/admin/orders",
    },
    {
      title: "Pending Orders",
      value: pendingOrders.length.toString(),
      icon: "⏳",
      note: "Waiting for processing",
      href: "/admin/orders?status=Pending",
    },
    {
      title: "Total Order Value",
      value: money(totalOrderValue),
      icon: "💰",
      note: "View order records",
      href: "/admin/orders",
    },
    {
      title: "Active Products",
      value: activeProducts.length.toString(),
      icon: "🐱",
      note: "Manage active products",
      href: "/admin/products",
    },
    {
      title: "Low Stock",
      value: lowStock.length.toString(),
      icon: "⚠️",
      note: "1–5 units remaining",
      href: "/admin/products",
    },
    {
      title: "Out of Stock",
      value: outOfStock.length.toString(),
      icon: "🚫",
      note: "No stock available",
      href: "/admin/products",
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
          <p className="text-sm text-gray-500 font-medium">WELCOME BACK</p>
          <h2 className="text-2xl md:text-3xl font-bold mt-2">
            Welcome, {roleLabels[role]}!
          </h2>
          <p className="text-gray-600 mt-2 break-all">{email}</p>
          <div className="mt-5 inline-flex items-center gap-2 bg-pink-100 text-[#781d35] px-4 py-2 rounded-full text-sm font-bold">
            👑 {roleLabels[role]}
          </div>
        </div>

        {dataError && (
          <div className="bg-red-50 border border-red-200 text-red-700 rounded-xl p-4 mb-5">
            Dashboard data error: {dataError}
            <button
              onClick={() => window.location.reload()}
              className="underline font-bold ml-2"
            >
              Try Again
            </button>
          </div>
        )}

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

        {/* Clickable Summary Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mb-8">
          {stats.map((stat) => (
            <a
              key={stat.title}
              href={stat.href}
              className="block text-left bg-white border border-pink-100 rounded-2xl p-5 shadow-sm hover:shadow-lg hover:border-[#781d35] hover:-translate-y-0.5 transition-all focus:outline-none focus:ring-2 focus:ring-[#781d35]"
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
              <p className="text-xs text-gray-400 mt-2">{stat.note}</p>
              <p className="text-xs font-bold text-[#781d35] mt-3">
                Open →
              </p>
            </a>
          ))}
        </div>

        {/* Sales Summary */}
        <div className="bg-white border border-pink-100 rounded-2xl p-6 shadow-sm mb-8">
          <h3 className="text-lg font-bold">Sales Summary</h3>
          <p className="text-sm text-gray-500 mt-1">
            Order value by date range
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mt-5">
            {[
              { label: "Today", value: sales.today, icon: "☀️" },
              { label: "This Week", value: sales.week, icon: "📅" },
              { label: "This Month", value: sales.month, icon: "📈" },
              { label: "All Time", value: sales.all, icon: "💎" },
            ].map((item) => (
              <div
                key={item.label}
                className="rounded-xl bg-[#fff8f3] border border-pink-100 p-5"
              >
                <div className="flex justify-between items-center">
                  <span className="text-sm text-gray-500">
                    {item.label}
                  </span>
                  <span className="text-2xl">{item.icon}</span>
                </div>
                <p className="text-xl font-bold text-[#781d35] mt-3">
                  {money(item.value)}
                </p>
              </div>
            ))}
          </div>

          <p className="text-xs text-gray-400 mt-4">
            Values include all order statuses, including pending and cancelled orders.
          </p>
        </div>

        {/* Clickable Order Status Overview */}
        <div className="bg-white border border-pink-100 rounded-2xl p-6 shadow-sm mb-8">
          <h3 className="text-lg font-bold">Order Status Overview</h3>
          <p className="text-sm text-gray-500 mt-1">
            Click a status to view matching orders.
          </p>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 mt-5">
            {Object.entries(statusCounts).map(([status, count]) => (
              <a
                key={status}
                href={`/admin/orders?status=${encodeURIComponent(status)}`}
                className="block rounded-xl border border-pink-100 p-4 hover:border-[#781d35] hover:shadow-md transition-all focus:outline-none focus:ring-2 focus:ring-[#781d35]"
              >
                <span
                  className={`inline-block rounded-full px-3 py-1 text-xs font-bold ${getStatusColor(status)}`}
                >
                  {status}
                </span>
                <p className="text-2xl font-bold text-[#781d35] mt-3">
                  {count}
                </p>
                <p className="text-xs text-gray-400">
                  Orders · Click to view
                </p>
              </a>
            ))}
          </div>
        </div>

        {/* Stock Alerts */}
        <div className="bg-white border border-pink-100 rounded-2xl p-6 shadow-sm mb-8">
          <div className="flex flex-wrap justify-between items-center gap-3">
            <div>
              <h3 className="text-lg font-bold">Stock Alerts</h3>
              <p className="text-sm text-gray-500 mt-1">
                Products that need restocking
              </p>
            </div>
            <a
              href="/admin/products"
              className="text-sm font-bold text-[#781d35] hover:underline"
            >
              Manage Products →
            </a>
          </div>

          {lowStock.length === 0 && outOfStock.length === 0 ? (
            <div className="text-center py-8 text-gray-400">
              <div className="text-4xl mb-2">✅</div>
              All active products have sufficient stock.
            </div>
          ) : (
            <div className="mt-5 space-y-3">
              {outOfStock.map((product) => (
                <div
                  key={product.id}
                  className="flex justify-between items-center gap-3 rounded-xl bg-red-50 border border-red-100 p-4"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-red-800 truncate">
                      {product.name}
                    </p>
                    <p className="text-xs text-red-600 mt-1">
                      Out of stock
                    </p>
                  </div>
                  <span className="text-sm font-bold text-red-700 shrink-0">
                    0 units
                  </span>
                </div>
              ))}

              {lowStock.map((product) => (
                <div
                  key={product.id}
                  className="flex justify-between items-center gap-3 rounded-xl bg-yellow-50 border border-yellow-100 p-4"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-yellow-900 truncate">
                      {product.name}
                    </p>
                    <p className="text-xs text-yellow-700 mt-1">
                      Low stock
                    </p>
                  </div>
                  <span className="text-sm font-bold text-yellow-800 shrink-0">
                    {product.stock} units
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Monthly Sales and Best Selling */}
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
                      className="w-full bg-[#781d35] rounded-t-lg min-h-[3px]"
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
          </div>

          <div className="bg-white border border-pink-100 rounded-2xl p-6 shadow-sm">
            <h3 className="text-lg font-bold">Best Selling Products</h3>
            <p className="text-sm text-gray-500 mt-1">
              Based on quantities in recorded orders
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

        {/* Recent Orders */}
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
                        {customerName(order.customer)}
                      </td>
                      <td className="py-4 pr-4 font-semibold">
                        {money(Number(order.total || 0))}
                      </td>
                      <td className="py-4 pr-4">
                        <span
                          className={`inline-block px-3 py-1 rounded-full text-xs font-bold ${getStatusColor(order.status || "")}`}
                        >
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

        {/* Admin Sections */}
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
