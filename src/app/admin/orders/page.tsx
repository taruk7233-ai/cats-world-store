
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { createClient } from "@supabase/supabase-js";

const OWNER_ID = "d6d7f71f-92e7-4caa-a3cb-b09c9590b70a";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

const statuses = [
  "Pending",
  "Processing",
  "Shipped",
  "Delivered",
  "Cancelled",
];

type Order = {
  order_id: string;
  customer: Record<string, any> | string | null;
  items: any[] | null;
  total_items: number;
  subtotal: number;
  delivery: number;
  total: number;
  status: string;
  created_at: string;
};

function statusColor(status: string) {
  switch (status?.toLowerCase()) {
    case "pending":
      return "bg-yellow-100 text-yellow-800";
    case "processing":
      return "bg-blue-100 text-blue-800";
    case "shipped":
      return "bg-purple-100 text-purple-800";
    case "delivered":
      return "bg-green-100 text-green-800";
    case "cancelled":
      return "bg-red-100 text-red-800";
    default:
      return "bg-gray-100 text-gray-700";
  }
}

function customerObject(customer: Order["customer"]) {
  if (!customer) return {};
  if (typeof customer === "string") {
    try {
      return JSON.parse(customer);
    } catch {
      return {};
    }
  }
  return customer;
}

function customerValue(
  customer: Record<string, any>,
  keys: string[]
) {
  for (const key of keys) {
    if (customer?.[key] !== undefined && customer[key] !== null && customer[key] !== "") {
      return String(customer[key]);
    }
  }
  return "Not provided";
}

function money(value: number) {
  return `${Number(value || 0).toFixed(2)} SAR`;
}

export default function OrdersPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [draftStatuses, setDraftStatuses] = useState<Record<string, string>>({});
  const [role, setRole] = useState("");
  const [filter, setFilter] = useState("All");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [updating, setUpdating] = useState("");
  const [search, setSearch] = useState("");

  async function loadOrders() {
    setLoading(true);
    setError("");
    setSuccess("");

    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) {
        window.location.href = "/admin";
        return;
      }

      let userRole = "";

      if (user.id === OWNER_ID) {
        userRole = "owner";
      } else {
        const { data: staff, error: roleError } = await supabase
          .from("staff_roles")
          .select("role")
          .eq("user_id", user.id)
          .maybeSingle();

        if (roleError) throw roleError;

        if (!staff) {
          window.location.href = "/admin";
          return;
        }

        userRole = staff.role;
      }

      if (
        !["owner", "full_admin", "manager", "moderator"].includes(
          userRole
        )
      ) {
        window.location.href = "/admin";
        return;
      }

      setRole(userRole);

      const { data, error: ordersError } = await supabase
        .from("orders")
        .select("*")
        .order("created_at", { ascending: false });

      if (ordersError) throw ordersError;

      const loadedOrders = (data || []) as Order[];

      setOrders(loadedOrders);

      const drafts: Record<string, string> = {};

      loadedOrders.forEach((order) => {
        drafts[order.order_id] = order.status || "Pending";
      });

      setDraftStatuses(drafts);

      // Read the dashboard status filter without useSearchParams().
      const requestedStatus = new URLSearchParams(
        window.location.search
      ).get("status");

      if (
        requestedStatus &&
        ["All", ...statuses].some(
          (status) =>
            status.toLowerCase() === requestedStatus.toLowerCase()
        )
      ) {
        const matched = ["All", ...statuses].find(
          (status) =>
            status.toLowerCase() === requestedStatus.toLowerCase()
        );

        if (matched) setFilter(matched);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not load orders."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadOrders();
  }, []);

  async function saveStatus(orderId: string) {
    if (role === "moderator") return;

    const newStatus = draftStatuses[orderId];

    const currentOrder = orders.find(
      (order) => order.order_id === orderId
    );

    if (!currentOrder || !newStatus) return;

    if (newStatus === currentOrder.status) {
      setSuccess("No status changes to save.");
      return;
    }

    setUpdating(orderId);
    setError("");
    setSuccess("");

    const { error: updateError } = await supabase
      .from("orders")
      .update({ status: newStatus })
      .eq("order_id", orderId);

    if (updateError) {
      setError(updateError.message);
    } else {
      setOrders((current) =>
        current.map((order) =>
          order.order_id === orderId
            ? { ...order, status: newStatus }
            : order
        )
      );

      setSuccess(
        `Order #${orderId} status updated to ${newStatus}!`
      );
    }

    setUpdating("");
  }

  const counts: Record<string, number> = {
    All: orders.length,
  };

  statuses.forEach((status) => {
    counts[status] = orders.filter(
      (order) =>
        order.status?.toLowerCase() === status.toLowerCase()
    ).length;
  });

  const filteredOrders = orders.filter((order) => {
    const matchesStatus =
      filter === "All" ||
      order.status?.toLowerCase() === filter.toLowerCase();

    const customer = customerObject(order.customer);

    const searchText = [
      order.order_id,
      customerValue(customer, ["name", "fullName", "customer_name"]),
      customerValue(customer, ["phone", "mobile", "phone_number"]),
    ]
      .join(" ")
      .toLowerCase();

    const matchesSearch = searchText.includes(search.toLowerCase());

    return matchesStatus && matchesSearch;
  });

  if (loading) {
    return (
      <main className="min-h-screen bg-gray-50 p-6">
        <div className="mx-auto max-w-6xl rounded-2xl bg-white p-8 text-center shadow-sm">
          Loading orders...
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-gray-50 p-4 md:p-8">
      <div className="mx-auto max-w-6xl">

        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">
              Orders Management
            </h1>
            <p className="mt-1 text-sm text-gray-500">
              View orders and manage delivery status.
            </p>
          </div>

          <div className="flex gap-2">
            <Link
              href="/admin/dashboard"
              className="rounded-xl border border-gray-300 bg-white px-4 py-2 font-medium text-gray-700 hover:bg-gray-100"
            >
              Dashboard
            </Link>

            <button
              onClick={loadOrders}
              className="rounded-xl bg-gray-900 px-4 py-2 font-medium text-white hover:bg-gray-700"
            >
              Refresh Orders
            </button>
          </div>
        </div>

        {error && (
          <div className="mb-5 rounded-xl border border-red-200 bg-red-50 p-4 text-red-700">
            {error}
          </div>
        )}

        {success && (
          <div className="mb-5 rounded-xl border border-green-200 bg-green-50 p-4 text-green-700">
            {success}
          </div>
        )}

        <section className="mb-6">
          <h2 className="mb-3 text-lg font-bold text-gray-800">
            Order Status Overview
          </h2>

          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6">
            {["All", ...statuses].map((status) => {
              const active = filter === status;

              return (
                <button
                  key={status}
                  onClick={() => setFilter(status)}
                  className={`rounded-2xl border p-4 text-left shadow-sm transition hover:-translate-y-1 hover:shadow-md ${
                    active
                      ? "border-gray-900 bg-gray-900 text-white"
                      : "border-gray-200 bg-white text-gray-800"
                  }`}
                >
                  <p className="text-sm font-medium">{status}</p>
                  <p className="mt-2 text-3xl font-bold">
                    {counts[status]}
                  </p>
                  <p className={`mt-1 text-xs ${active ? "text-gray-300" : "text-gray-400"}`}>
                    View orders
                  </p>
                </button>
              );
            })}
          </div>
        </section>

        <div className="mb-5 rounded-2xl border border-gray-200 bg-white p-4">
          <label className="mb-2 block text-sm font-semibold text-gray-700">
            Search Orders
          </label>

          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by order ID, customer name or phone..."
            className="w-full rounded-xl border border-gray-300 px-4 py-3 text-gray-800 outline-none focus:border-gray-900"
          />

          <p className="mt-2 text-sm text-gray-500">
            Showing {filteredOrders.length} of {orders.length} orders
          </p>
        </div>

        <div className="space-y-5">
          {filteredOrders.length === 0 ? (
            <div className="rounded-2xl border border-gray-200 bg-white p-10 text-center">
              <h3 className="text-xl font-bold text-gray-800">
                No Orders Found
              </h3>
              <p className="mt-2 text-gray-500">
                There are no orders in this category.
              </p>
            </div>
          ) : (
            filteredOrders.map((order) => {
              const customer = customerObject(order.customer);
              const canUpdate = role !== "moderator";

              return (
                <article
                  key={order.order_id}
                  className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 p-5">
                    <div>
                      <p className="text-xs font-medium uppercase text-gray-400">
                        Order ID
                      </p>
                      <h3 className="mt-1 text-lg font-bold text-gray-900">
                        #{order.order_id}
                      </h3>
                      <p className="mt-1 text-sm text-gray-500">
                        {order.created_at
                          ? new Date(order.created_at).toLocaleString()
                          : "Date unavailable"}
                      </p>
                    </div>

                    <span
                      className={`rounded-full px-4 py-2 text-sm font-bold ${statusColor(
                        order.status
                      )}`}
                    >
                      {order.status || "Pending"}
                    </span>
                  </div>

                  <div className="grid gap-5 p-5 md:grid-cols-2">
                    <div>
                      <h4 className="mb-3 font-bold text-gray-800">
                        Customer Information
                      </h4>

                      <div className="space-y-2 text-sm text-gray-600">
                        <p>
                          <strong className="text-gray-900">Name:</strong>{" "}
                          {customerValue(customer, [
                            "name",
                            "fullName",
                            "customer_name",
                          ])}
                        </p>

                        <p>
                          <strong className="text-gray-900">Phone:</strong>{" "}
                          {customerValue(customer, [
                            "phone",
                            "mobile",
                            "phone_number",
                          ])}
                        </p>

                        <p>
                          <strong className="text-gray-900">City:</strong>{" "}
                          {customerValue(customer, [
                            "city",
                            "town",
                          ])}
                        </p>

                        <p>
                          <strong className="text-gray-900">Address:</strong>{" "}
                          {customerValue(customer, [
                            "address",
                            "full_address",
                            "delivery_address",
                          ])}
                        </p>

                        <p>
                          <strong className="text-gray-900">District:</strong>{" "}
                          {customerValue(customer, [
                            "district",
                            "area",
                          ])}
                        </p>
                      </div>
                    </div>

                    <div>
                      <h4 className="mb-3 font-bold text-gray-800">
                        Order Summary
                      </h4>

                      <div className="space-y-2 text-sm text-gray-600">
                        <p>
                          <strong className="text-gray-900">Items:</strong>{" "}
                          {order.total_items || 0}
                        </p>

                        <p>
                          <strong className="text-gray-900">Subtotal:</strong>{" "}
                          {money(order.subtotal)}
                        </p>

                        <p>
                          <strong className="text-gray-900">Delivery:</strong>{" "}
                          {money(order.delivery)}
                        </p>

                        <p className="border-t border-gray-100 pt-2 text-lg font-bold text-gray-900">
                          Total: {money(order.total)}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="border-t border-gray-100 px-5 py-4">
                    <h4 className="mb-3 font-bold text-gray-800">
                      Ordered Products
                    </h4>

                    {order.items && order.items.length > 0 ? (
                      <div className="space-y-2">
                        {order.items.map((item: any, index: number) => (
                          <div
                            key={index}
                            className="flex flex-wrap justify-between gap-2 rounded-lg bg-gray-50 p-3 text-sm"
                          >
                            <span className="font-medium text-gray-800">
                              {item.name ||
                                item.product_name ||
                                item.title ||
                                "Product"}
                            </span>

                            <span className="text-gray-600">
                              Qty: {item.quantity || item.qty || 1}
                            </span>

                            <span className="font-semibold text-gray-800">
                              {money(
                                Number(item.price || 0) *
                                  Number(item.quantity || item.qty || 1)
                              )}
                            </span>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-sm text-gray-500">
                        Product details unavailable.
                      </p>
                    )}
                  </div>

                  <div className="border-t border-gray-100 bg-gray-50 p-5">
                    {canUpdate ? (
                      <div className="flex flex-wrap items-end gap-3">
                        <div className="min-w-[200px] flex-1">
                          <label className="mb-2 block text-sm font-semibold text-gray-700">
                            Update Order Status
                          </label>

                          <select
                            value={
                              draftStatuses[order.order_id] ||
                              order.status ||
                              "Pending"
                            }
                            onChange={(e) =>
                              setDraftStatuses((current) => ({
                                ...current,
                                [order.order_id]: e.target.value,
                              }))
                            }
                            className="w-full rounded-xl border border-gray-300 bg-white px-4 py-3 text-gray-800 outline-none focus:border-gray-900"
                          >
                            {statuses.map((status) => (
                              <option key={status} value={status}>
                                {status}
                              </option>
                            ))}
                          </select>
                        </div>

                        <button
                          onClick={() => saveStatus(order.order_id)}
                          disabled={updating === order.order_id}
                          className="rounded-xl bg-gray-900 px-6 py-3 font-semibold text-white hover:bg-gray-700 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          {updating === order.order_id
                            ? "Saving..."
                            : "Save Changes"}
                        </button>
                      </div>
                    ) : (
                      <p className="text-sm font-medium text-gray-500">
                        Moderator access: You can view orders but cannot change their status.
                      </p>
                    )}
                  </div>
                </article>
              );
            })
          )}
        </div>
      </div>
    </main>
  );
}
