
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
  status: string;
  created_at: string;
};

const money = (value: number) =>
  `${Number(value || 0).toFixed(2)} SAR`;

const isCancelled = (status: string) =>
  String(status || "").toLowerCase() === "cancelled";

const isDelivered = (status: string) =>
  String(status || "").toLowerCase() === "delivered";

const isPending = (status: string) =>
  String(status || "").toLowerCase() === "pending";

export default function ReportsPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [role, setRole] = useState("");
  const [refreshing, setRefreshing] = useState(false);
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
        setOrders([]);
        setRole("");
        setError("Please log in to access Reports.");
        return;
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
        setOrders([]);
        setError("You do not have permission to view Reports.");
        return;
      }

      const { data, error: ordersError } = await supabase
        .from("orders")
        .select("id,order_id,total,status,created_at")
        .order("created_at", { ascending: false });

      if (ordersError) throw ordersError;

      setOrders((data || []) as Order[]);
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
    const validOrders = orders.filter(
      (order) => !isCancelled(order.status)
    );

    const revenue = validOrders.reduce(
      (sum, order) => sum + Number(order.total || 0),
      0
    );

    const pending = orders.filter((order) =>
      isPending(order.status)
    ).length;

    const delivered = orders.filter((order) =>
      isDelivered(order.status)
    ).length;

    const cancelled = orders.filter((order) =>
      isCancelled(order.status)
    ).length;

    const monthly = Array.from({ length: 6 }, (_, index) => {
      if (!currentDate) {
        return { name: "", revenue: 0, count: 0 };
      }

      const date = new Date(
        currentDate.getFullYear(),
        currentDate.getMonth() - (5 - index),
        1
      );

      const monthOrders = validOrders.filter((order) => {
        if (!order.created_at) return false;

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
        revenue: monthOrders.reduce(
          (sum, order) => sum + Number(order.total || 0),
          0
        ),
        count: monthOrders.length,
      };
    });

    return {
      revenue,
      pending,
      delivered,
      cancelled,
      monthly,
      validOrderCount: validOrders.length,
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
            disabled={refreshing}
            className="mt-6 rounded-xl bg-[#651d32] px-6 py-3 font-semibold text-white disabled:opacity-50"
          >
            Try Again
          </button>
        </div>
      </main>
    );
  }

  const cards = [
    {
      label: "Total Revenue",
      value: money(stats.revenue),
      icon: "﷼",
    },
    {
      label: "Total Orders",
      value: orders.length,
      icon: "▤",
    },
    {
      label: "Pending Orders",
      value: stats.pending,
      icon: "◷",
    },
    {
      label: "Delivered Orders",
      value: stats.delivered,
      icon: "✓",
    },
  ];

  return (
    <main className="min-h-screen bg-[#faf7f2] p-4 sm:p-6 lg:p-8">
      <div className="mx-auto max-w-7xl">
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.2em] text-[#a16b78]">
              Cat’s World • Business Insights
            </p>

            <h1 className="mt-2 text-3xl font-bold text-[#651d32]">
              Reports & Analytics
            </h1>

            <p className="mt-2 text-sm text-gray-500">
              Monitor your store performance and sales.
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
              {refreshing ? "Refreshing..." : "↻ Refresh"}
            </button>
          </div>
        </div>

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

        <section className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="rounded-2xl border border-[#eee5e1] bg-white p-5 shadow-sm">
            <p className="text-sm text-gray-500">
              Non-cancelled Orders
            </p>
            <p className="mt-2 text-2xl font-bold text-[#651d32]">
              {stats.validOrderCount}
            </p>
          </div>

          <div className="rounded-2xl border border-[#eee5e1] bg-white p-5 shadow-sm">
            <p className="text-sm text-gray-500">
              Cancelled Orders
            </p>
            <p className="mt-2 text-2xl font-bold text-red-600">
              {stats.cancelled}
            </p>
          </div>
        </section>

        <section className="mt-8 rounded-2xl border border-[#eee5e1] bg-white p-5 shadow-sm sm:p-7">
          <h2 className="text-xl font-bold text-[#651d32]">
            Monthly Sales Overview
          </h2>

          <p className="mt-1 text-sm text-gray-500">
            Revenue from the last six months, excluding cancelled orders.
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
              <table className="w-full min-w-[560px] text-left text-sm">
                <thead>
                  <tr className="border-b border-gray-100 text-gray-500">
                    <th className="px-4 py-3 font-semibold">Date</th>
                    <th className="px-4 py-3 font-semibold">
                      Order Status
                    </th>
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

        <p className="mt-8 text-center text-xs text-gray-400">
          Cat’s World Admin • Reports & Analytics
        </p>
      </div>
    </main>
  );
}
