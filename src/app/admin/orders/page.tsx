
"use client";

import { useEffect, useState } from "react";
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
  customer: Record<string, any>;
  items: any[];
  total_items: number;
  subtotal: number;
  delivery: number;
  total: number;
  status: string;
  created_at: string;
};

export default function OrdersPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [draftStatuses, setDraftStatuses] = useState<Record<string, string>>({});
  const [role, setRole] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [updating, setUpdating] = useState("");

  async function loadOrders() {
    setLoading(true);
    setError("");
    setSuccess("");

    try {
      const { data: { user }, error: authError } =
        await supabase.auth.getUser();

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
        !["owner", "full_admin", "manager", "moderator"].includes(userRole)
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
        drafts[order.order_id] = order.status;
      });
      setDraftStatuses(drafts);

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

      setSuccess(`Order #${orderId} status updated successfully!`);
    }

    setUpdating("");
  }

  function customerValue(
    customer: Record<string, any>,
    keys: string[]
  ) {
    for (const key of keys) {
      if (customer?.[key]) return String(customer[key]);
    }
    return "Not provided";
  }

  if (loading) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-[#fff8f3]">
        <p className="text-[#781d35] font-semibold">
          Loading Orders...
        </p>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#fff8f3] text-[#35151f]">
      <header className="bg-[#781d35] text-white p-5 flex justify-between items-center gap-3">
        <div>
          <h1 className="text-2xl font-bold">Cat&apos;s World</h1>
          <p className="text-sm text-pink-100">Orders Management</p>
        </div>

        <a
          href="/admin/dashboard"
          className="bg-white text-[#781d35] px-4 py-2 rounded-lg font-semibold"
        >
          Dashboard
        </a>
      </header>

      <section className="max-w-6xl mx-auto p-5 md:p-8">
        <div className="flex flex-wrap justify-between items-center gap-3 mb-6">
          <div>
            <h2 className="text-2xl font-bold">Customer Orders</h2>
            <p className="text-gray-500 mt-1">
              Total Orders: {orders.length}
            </p>
            <p className="text-sm text-gray-500 capitalize">
              Your Role: {role.replace("_", " ")}
            </p>
          </div>

          <button
            onClick={loadOrders}
            className="bg-[#781d35] text-white px-5 py-3 rounded-xl font-semibold"
          >
            Refresh Orders
          </button>
        </div>

        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 p-4 rounded-xl mb-5 break-words">
            {error}
          </div>
        )}

        {success && (
          <div className="bg-green-50 border border-green-200 text-green-700 p-4 rounded-xl mb-5">
            {success}
          </div>
        )}

        {orders.length === 0 ? (
          <div className="bg-white rounded-2xl p-10 text-center shadow-sm">
            <div className="text-5xl mb-4">📦</div>
            <h3 className="text-xl font-bold">No Orders Yet</h3>
            <p className="text-gray-500 mt-2">
              Customer orders will appear here.
            </p>
          </div>
        ) : (
          <div className="space-y-5">
            {orders.map((order) => {
              const customer = order.customer || {};
              const selectedStatus =
                draftStatuses[order.order_id] ?? order.status;

              const hasChanges = selectedStatus !== order.status;

              return (
                <article
                  key={order.order_id}
                  className="bg-white rounded-2xl border border-pink-100 shadow-sm p-5"
                >
                  <div className="flex flex-wrap justify-between gap-3 border-b pb-4 mb-4">
                    <div>
                      <h3 className="font-bold text-lg">
                        Order #{order.order_id}
                      </h3>
                      <p className="text-sm text-gray-500">
                        {new Date(order.created_at).toLocaleString()}
                      </p>
                    </div>

                    <span className="bg-pink-100 text-[#781d35] rounded-full px-4 py-2 text-sm font-bold">
                      {order.status}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-5">
                    <div>
                      <p className="text-xs text-gray-500">CUSTOMER NAME</p>
                      <p className="font-semibold">
                        {customerValue(customer, ["name", "fullName", "full_name"])}
                      </p>
                    </div>

                    <div>
                      <p className="text-xs text-gray-500">PHONE</p>
                      <p className="font-semibold">
                        {customerValue(customer, ["phone", "mobile"])}
                      </p>
                    </div>

                    <div className="sm:col-span-2">
                      <p className="text-xs text-gray-500">ADDRESS</p>
                      <p className="font-semibold">
                        {customerValue(customer, ["address", "fullAddress", "full_address"])}
                      </p>
                    </div>
                  </div>

                  <div className="border-t border-b py-4 mb-4">
                    <h4 className="font-bold mb-3">Ordered Products</h4>

                    {(order.items || []).map((item, index) => (
                      <div
                        key={index}
                        className="flex justify-between gap-3 text-sm py-2"
                      >
                        <span>
                          {item.name || item.title || "Product"} ×{" "}
                          {item.quantity || 1}
                        </span>
                        <span>
                          SAR{" "}
                          {Number(item.price || 0) *
                            Number(item.quantity || 1)}
                        </span>
                      </div>
                    ))}
                  </div>

                  <div className="space-y-2 text-sm mb-5">
                    <div className="flex justify-between">
                      <span>Items</span>
                      <span>{order.total_items}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Subtotal</span>
                      <span>SAR {order.subtotal}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Delivery</span>
                      <span>SAR {order.delivery}</span>
                    </div>
                    <div className="flex justify-between font-bold text-lg text-[#781d35]">
                      <span>Total</span>
                      <span>SAR {order.total}</span>
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-semibold mb-2">
                      Update Order Status
                    </label>

                    <select
                      value={selectedStatus}
                      disabled={
                        role === "moderator" ||
                        updating === order.order_id
                      }
                      onChange={(e) =>
                        setDraftStatuses((current) => ({
                          ...current,
                          [order.order_id]: e.target.value,
                        }))
                      }
                      className="w-full border rounded-xl p-3 bg-white disabled:bg-gray-100"
                    >
                      {statuses.map((status) => (
                        <option key={status} value={status}>
                          {status}
                        </option>
                      ))}
                    </select>

                    {role !== "moderator" && (
                      <button
                        onClick={() => saveStatus(order.order_id)}
                        disabled={
                          !hasChanges ||
                          updating === order.order_id
                        }
                        className="mt-3 w-full rounded-xl bg-[#781d35] text-white py-3 font-semibold disabled:bg-gray-300 disabled:text-gray-500"
                      >
                        {updating === order.order_id
                          ? "Saving..."
                          : hasChanges
                          ? "Save Changes"
                          : "No Changes to Save"}
                      </button>
                    )}

                    {role === "moderator" && (
                      <p className="text-sm text-gray-500 mt-2">
                        Moderator has view-only access.
                      </p>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </main>
  );
}
