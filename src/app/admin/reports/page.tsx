
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { createClient } from "@supabase/supabase-js";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

const OWNER_ID = "d6d7f71f-92e7-4caa-a3cb-b09c9590b70a";

type Order = {
  id?: number;
  order_id?: string;
  total: number | string;
  subtotal?: number | string;
  delivery?: number | string;
  status: string;
  created_at: string;
  customer?: any;
  items?: any;
};

type ProductSale = {
  name: string;
  quantity: number;
  revenue: number;
};

const money = (value: number) =>
  `${Number(value || 0).toFixed(2)} SAR`;

const statusName = (status: string) =>
  String(status || "Unknown").trim().toLowerCase();

const isCancelled = (status: string) =>
  ["cancelled", "canceled"].includes(statusName(status));

const isDelivered = (status: string) =>
  ["delivered", "completed"].includes(statusName(status));

const isPending = (status: string) =>
  statusName(status) === "pending";

function parseItems(value: any): any[] {
  if (!value) return [];

  let parsed = value;

  if (typeof parsed === "string") {
    try {
      parsed = JSON.parse(parsed);
    } catch {
      return [];
    }
  }

  if (Array.isArray(parsed)) return parsed;
  if (Array.isArray(parsed?.items)) return parsed.items;
  if (Array.isArray(parsed?.products)) return parsed.products;
  if (Array.isArray(parsed?.cartItems)) return parsed.cartItems;

  return [];
}

function itemName(item: any): string {
  return (
    item?.name ||
    item?.product_name ||
    item?.title ||
    item?.product?.name ||
    "Unknown Product"
  );
}

function itemQuantity(item: any): number {
  return Math.max(0, Number(item?.quantity ?? item?.qty ?? 1) || 0);
}

function itemRevenue(item: any): number {
  const quantity = itemQuantity(item);

  const directTotal =
    item?.line_total ??
    item?.subtotal ??
    item?.total;

  if (directTotal !== undefined && directTotal !== null) {
    return Number(directTotal) || 0;
  }

  const price = Number(
    item?.price ??
    item?.unit_price ??
    item?.product?.price ??
    0
  );

  return price * quantity;
}

export default function ReportsPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [role, setRole] = useState("");
  const [currentDate, setCurrentDate] = useState<Date | null>(null);

  const loadReports = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) {
        throw new Error("Please log in to access Reports.");
      }

      let currentRole = "";

      if (user.id === OWNER_ID) {
        currentRole = "owner";
      } else {
        const { data: staff, error: roleError } = await supabase
          .from("staff_roles")
          .select("role")
          .eq("user_id", user.id)
          .maybeSingle();

        if (roleError) throw roleError;

        currentRole = staff?.role || "";
      }

      setRole(currentRole);

      if (!["owner", "full_admin", "manager"].includes(currentRole)) {
        throw new Error("You do not have permission to view Reports.");
      }

      const allOrders: Order[] = [];
      const batchSize = 1000;

      for (let from = 0; ; from += batchSize) {
        const { data, error: ordersError } = await supabase
          .from("orders")
          .select(
            "id,order_id,total,subtotal,delivery,status,created_at,customer,items"
          )
          .order("created_at", { ascending: false })
          .range(from, from + batchSize - 1);

        if (ordersError) throw ordersError;

        const batch = (data || []) as Order[];
        allOrders.push(...batch);

        if (batch.length < batchSize) break;
      }

      setOrders(allOrders);
      setCurrentDate(new Date());
    } catch (err) {
      setOrders([]);
      setError(
        err instanceof Error ? err.message : "Unable to load reports."
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  const stats = useMemo(() => {
    if (!currentDate) {
      return {
        revenue: 0,
        pending: 0,
        delivered: 0,
        cancelled: 0,
        processing: 0,
        validCount: 0,
        totalOrders: 0,
        monthly: [] as {
          name: string;
          revenue: number;
          count: number;
        }[],
        statusBreakdown: [] as {
          name: string;
          count: number;
        }[],
        bestProducts: [] as ProductSale[],
        todaySales: 0,
        weekSales: 0,
        monthSales: 0,
        todayCount: 0,
        monthCount: 0,
      };
    }

    const validOrders = orders.filter(
      (order) => !isCancelled(order.status)
    );

    const sumOrders = (list: Order[]) =>
      list.reduce(
        (sum, order) => sum + Number(order.total || 0),
        0
      );

    const revenue = sumOrders(validOrders);

    // Correctly pass each order's status to isPending.
    const pending = orders.filter(
      (order) => isPending(order.status)
    ).length;

    const delivered = orders.filter(
      (order) => isDelivered(order.status)
    ).length;

    const cancelled = orders.filter(
      (order) => isCancelled(order.status)
    ).length;

    const processing = orders.filter(
      (order) => statusName(order.status) === "processing"
    ).length;

    const monthly = Array.from({ length: 6 }, (_, index) => {
      const date = new Date(
        currentDate.getFullYear(),
        currentDate.getMonth() - (5 - index),
        1
      );

      const monthOrders = validOrders.filter((order) => {
        const orderDate = new Date(order.created_at);

        return (
          !Number.isNaN(orderDate.getTime()) &&
          orderDate.getMonth() === date.getMonth() &&
          orderDate.getFullYear() === date.getFullYear()
        );
      });

      return {
        name: date.toLocaleDateString("en-US", {
          month: "short",
          year: "2-digit",
        }),
        revenue: sumOrders(monthOrders),
        count: monthOrders.length,
      };
    });

    const statusMap: Record<string, number> = {};

    orders.forEach((order) => {
      const name = statusName(order.status);
      statusMap[name] = (statusMap[name] || 0) + 1;
    });

    const statusBreakdown = Object.entries(statusMap).map(
      ([name, count]) => ({ name, count })
    );

    const productMap: Record<string, ProductSale> = {};

    validOrders.forEach((order) => {
      parseItems(order.items).forEach((item) => {
        const name = itemName(item);
        const quantity = itemQuantity(item);
        const itemTotal = itemRevenue(item);

        if (!productMap[name]) {
          productMap[name] = {
            name,
            quantity: 0,
            revenue: 0,
          };
        }

        productMap[name].quantity += quantity;
        productMap[name].revenue += itemTotal;
      });
    });

    const bestProducts = Object.values(productMap)
      .sort((a, b) => b.quantity - a.quantity)
      .slice(0, 5);

    const todayOrders = validOrders.filter((order) => {
      const date = new Date(order.created_at);

      return (
        !Number.isNaN(date.getTime()) &&
        date.getFullYear() === currentDate.getFullYear() &&
        date.getMonth() === currentDate.getMonth() &&
        date.getDate() === currentDate.getDate()
      );
    });

    const weekStart = new Date(currentDate);
    weekStart.setDate(currentDate.getDate() - currentDate.getDay());
    weekStart.setHours(0, 0, 0, 0);

    const weekOrders = validOrders.filter((order) => {
      const date = new Date(order.created_at);
      return !Number.isNaN(date.getTime()) && date >= weekStart;
    });

    const monthOrders = validOrders.filter((order) => {
      const date = new Date(order.created_at);

      return (
        !Number.isNaN(date.getTime()) &&
        date.getFullYear() === currentDate.getFullYear() &&
        date.getMonth() === currentDate.getMonth()
      );
    });

    return {
      revenue,
      pending,
      delivered,
      cancelled,
      processing,
      validCount: validOrders.length,
      totalOrders: orders.length,
      monthly,
      statusBreakdown,
      bestProducts,
      todaySales: sumOrders(todayOrders),
      weekSales: sumOrders(weekOrders),
      monthSales: sumOrders(monthOrders),
      todayCount: todayOrders.length,
      monthCount: monthOrders.length,
    };
  }, [orders, currentDate]);

  const maxRevenue = Math.max(
    ...stats.monthly.map((month) => month.revenue),
    1
  );

  if (loading) {
    return (
      <main className="min-h-screen bg-[#faf7f2] p-6 text-[#651d32]">
        <p className="py-20 text-center font-semibold">
          Loading Reports...
        </p>
      </main>
    );
  }

  if (error) {
    return (
      <main className="min-h-screen bg-[#faf7f2] p-6">
        <div className="mx-auto mt-16 max-w-xl rounded-2xl border border-red-200 bg-white p-8 text-center shadow-sm">
          <h1 className="text-2xl font-bold text-[#651d32]">
            Reports Access
          </h1>

          <p className="mt-3 text-red-600">{error}</p>

          <button
            onClick={loadReports}
            className="mt-6 rounded-xl bg-[#651d32] px-6 py-3 font-semibold text-white"
          >
            Try Again
          </button>
        </div>
      </main>
    );
  }

  const cards = [
    { label: "Total Revenue", value: money(stats.revenue), icon: "﷼" },
    { label: "Total Orders", value: stats.totalOrders, icon: "▤" },
    { label: "Pending Orders", value: stats.pending, icon: "◷" },
    { label: "Delivered Orders", value: stats.delivered, icon: "✓" },
  ];

  const salesCards: {
    label: string;
    value: string | number;
  }[] = [
    { label: "Today’s Sales", value: money(stats.todaySales) },
    { label: "This Week", value: money(stats.weekSales) },
    { label: "This Month", value: money(stats.monthSales) },
    { label: "Non-cancelled Orders", value: stats.validCount },
  ];

  const performanceRows: {
    label: string;
    value: number;
  }[] = [
    { label: "Processing Orders", value: stats.processing },
    { label: "Pending Orders", value: stats.pending },
    { label: "Delivered Orders", value: stats.delivered },
    { label: "Cancelled Orders", value: stats.cancelled },
  ];

  return (
    <main className="min-h-screen bg-[#faf7f2] p-4 sm:p-6 lg:p-8">
      <div className="mx-auto max-w-7xl">
        <header className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.2em] text-[#a16b78]">
              Cat’s World • Business Insights
            </p>

            <h1 className="mt-2 text-3xl font-bold text-[#651d32]">
              Reports & Analytics
            </h1>

            <p className="mt-2 text-sm text-gray-500">
              Monitor your store performance, sales and products.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <span className="rounded-full bg-white px-4 py-2 text-sm font-semibold capitalize text-[#651d32] shadow-sm">
              {role.replace("_", " ")}
            </span>

            <button
              onClick={() => {
                setRefreshing(true);
                loadReports();
              }}
              disabled={refreshing}
              className="rounded-xl bg-[#651d32] px-5 py-3 text-sm font-semibold text-white hover:bg-[#4e1527] disabled:opacity-50"
            >
              {refreshing ? "Refreshing..." : "↻ Refresh Data"}
            </button>
          </div>
        </header>

        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {cards.map((item) => (
            <div
              key={item.label}
              className="rounded-2xl border border-[#eee5e1] bg-white p-6 shadow-sm"
            >
              <div className="flex items-center justify-between gap-3">
                <p className="text-sm font-medium text-gray-500">
                  {item.label}
                </p>

                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#f7edf0] text-lg font-bold text-[#8a304b]">
                  {item.icon}
                </span>
              </div>

              <p className="mt-5 break-words text-2xl font-bold text-[#651d32]">
                {item.value}
              </p>
            </div>
          ))}
        </section>

        <section className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {salesCards.map((item) => (
            <div
              key={item.label}
              className="rounded-2xl border border-[#eee5e1] bg-white p-5 shadow-sm"
            >
              <p className="text-sm text-gray-500">{item.label}</p>
              <p className="mt-2 text-xl font-bold text-[#651d32]">
                {item.value}
              </p>
            </div>
          ))}
        </section>

        <section className="mt-8 grid grid-cols-1 gap-5 xl:grid-cols-3">
          <div className="rounded-2xl border border-[#eee5e1] bg-white p-6 shadow-sm xl:col-span-2">
            <h2 className="text-xl font-bold text-[#651d32]">
              Monthly Sales Overview
            </h2>

            <p className="mt-1 text-sm text-gray-500">
              Last six months • Cancelled orders excluded
            </p>

            <div className="mt-8 flex h-64 items-end justify-around gap-3 border-b border-gray-100 pb-2">
              {stats.monthly.map((month, index) => (
                <div
                  key={`${month.name}-${index}`}
                  className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-2"
                >
                  <span className="text-center text-xs font-semibold text-[#651d32]">
                    {month.revenue.toFixed(0)}
                  </span>

                  <div
                    className="w-full max-w-16 rounded-t-lg bg-[#8a304b] transition-all"
                    style={{
                      height: `${
                        month.revenue > 0
                          ? Math.max(
                              (month.revenue / maxRevenue) * 75,
                              5
                            )
                          : 0
                      }%`,
                    }}
                  />

                  <span className="text-center text-xs font-medium text-gray-500">
                    {month.name}
                  </span>

                  <span className="text-[10px] text-gray-400">
                    {month.count} orders
                  </span>
                </div>
              ))}
            </div>

            <p className="mt-4 text-xs text-gray-400">
              Amounts are shown in SAR.
            </p>
          </div>

          <div className="rounded-2xl border border-[#eee5e1] bg-white p-6 shadow-sm">
            <h2 className="text-xl font-bold text-[#651d32]">
              Order Status
            </h2>

            <p className="mt-1 text-sm text-gray-500">
              All recorded orders
            </p>

            <div className="mt-5 space-y-4">
              {stats.statusBreakdown.length === 0 ? (
                <p className="py-8 text-center text-sm text-gray-400">
                  No order data yet.
                </p>
              ) : (
                stats.statusBreakdown.map((item) => {
                  const percentage = stats.totalOrders
                    ? (item.count / stats.totalOrders) * 100
                    : 0;

                  return (
                    <div key={item.name}>
                      <div className="mb-2 flex justify-between gap-2 text-sm">
                        <span className="font-medium capitalize text-gray-700">
                          {item.name}
                        </span>

                        <span className="font-bold text-[#651d32]">
                          {item.count}
                        </span>
                      </div>

                      <div className="h-2 overflow-hidden rounded-full bg-gray-100">
                        <div
                          className="h-full rounded-full bg-[#8a304b]"
                          style={{ width: `${percentage}%` }}
                        />
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </section>

        <section className="mt-8 grid grid-cols-1 gap-5 xl:grid-cols-2">
          <div className="rounded-2xl border border-[#eee5e1] bg-white p-6 shadow-sm">
            <h2 className="text-xl font-bold text-[#651d32]">
              Best Selling Products
            </h2>

            <p className="mt-1 text-sm text-gray-500">
              Ranked by units sold • Cancelled orders excluded
            </p>

            {stats.bestProducts.length === 0 ? (
              <p className="py-10 text-center text-sm text-gray-400">
                No product sales data available.
              </p>
            ) : (
              <div className="mt-5 space-y-4">
                {stats.bestProducts.map((product, index) => (
                  <div
                    key={product.name}
                    className="flex items-center justify-between gap-4 rounded-xl bg-[#faf7f2] p-4"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#f1e2e7] font-bold text-[#651d32]">
                        {index + 1}
                      </span>

                      <div className="min-w-0">
                        <p className="truncate font-semibold text-[#651d32]">
                          {product.name}
                        </p>

                        <p className="text-xs text-gray-500">
                          {product.quantity} units sold
                        </p>
                      </div>
                    </div>

                    <p className="shrink-0 text-sm font-bold text-[#651d32]">
                      {money(product.revenue)}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-[#eee5e1] bg-white p-6 shadow-sm">
            <h2 className="text-xl font-bold text-[#651d32]">
              Order Performance
            </h2>

            <p className="mt-1 text-sm text-gray-500">
              Current order summary
            </p>

            <div className="mt-5 space-y-3">
              {performanceRows.map((item) => (
                <div
                  key={item.label}
                  className="flex items-center justify-between rounded-xl bg-[#faf7f2] p-4"
                >
                  <span className="text-sm font-medium text-gray-600">
                    {item.label}
                  </span>

                  <span className="text-lg font-bold text-[#651d32]">
                    {item.value}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="mt-8 rounded-2xl border border-[#eee5e1] bg-white p-5 shadow-sm sm:p-7">
          <h2 className="text-xl font-bold text-[#651d32]">
            Recent Orders Summary
          </h2>

          <p className="mt-1 text-sm text-gray-500">
            Latest 10 orders
          </p>

          {orders.length === 0 ? (
            <div className="py-12 text-center text-gray-400">
              No orders available yet.
            </div>
          ) : (
            <div className="mt-5 overflow-x-auto">
              <table className="w-full min-w-[650px] text-left text-sm">
                <thead>
                  <tr className="border-b border-gray-100 text-gray-500">
                    <th className="px-4 py-3 font-semibold">Order ID</th>
                    <th className="px-4 py-3 font-semibold">Date</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                    <th className="px-4 py-3 text-right font-semibold">
                      Total
                    </th>
                  </tr>
                </thead>

                <tbody>
                  {orders.slice(0, 10).map((order, index) => (
                    <tr
                      key={order.id ?? `${order.created_at}-${index}`}
                      className="border-b border-gray-50 last:border-0"
                    >
                      <td className="px-4 py-4 font-semibold text-[#651d32]">
                        {order.order_id || "—"}
                      </td>

                      <td className="px-4 py-4 text-gray-700">
                        {order.created_at &&
                        !Number.isNaN(
                          new Date(order.created_at).getTime()
                        )
                          ? new Date(
                              order.created_at
                            ).toLocaleDateString()
                          : "Date unavailable"}
                      </td>

                      <td className="px-4 py-4">
                        <span
                          className={`rounded-full px-3 py-1 text-xs font-semibold capitalize ${
                            isCancelled(order.status)
                              ? "bg-red-50 text-red-700"
                              : isDelivered(order.status)
                              ? "bg-green-50 text-green-700"
                              : "bg-[#f7edf0] text-[#8a304b]"
                          }`}
                        >
                          {order.status || "Unknown"}
                        </span>
                      </td>

                      <td className="px-4 py-4 text-right font-semibold text-[#651d32]">
                        {money(Number(order.total || 0))}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <footer className="mt-8 text-center text-xs text-gray-400">
          © 2026 Cat’s World Admin • Reports & Analytics • Access:{" "}
          {role.replace("_", " ")}
        </footer>
      </div>
    </main>
  );
}
