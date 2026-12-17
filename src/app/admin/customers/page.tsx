
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { createClient } from "@supabase/supabase-js";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

const OWNER_ID = "d6d7f71f-92e7-4caa-a3cb-b09c9590b70a";

type Order = {
  id: number;
  order_id: string;
  customer: any;
  items: any;
  total_items: number;
  subtotal: number;
  delivery: number;
  total: number;
  status: string;
  created_at?: string;
  created?: string;
};

type Customer = {
  key: string;
  name: string;
  phone: string;
  email: string;
  city: string;
  address: string;
  orders: Order[];
  totalSpent: number;
};

const money = (value: number) =>
  `${Number(value || 0).toFixed(2)} SAR`;

const getCustomerInfo = (customer: any) => {
  if (typeof customer === "string") {
    try {
      const parsed = JSON.parse(customer);
      return parsed && typeof parsed === "object" ? parsed : {};
    } catch {
      return {};
    }
  }

  return customer && typeof customer === "object" ? customer : {};
};

const getDate = (order: Order) =>
  order.created_at || order.created || "";

const normalize = (value: unknown) =>
  String(value || "").trim();

const isCancelled = (status: string) =>
  status.toLowerCase() === "cancelled";

export default function CustomersPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [role, setRole] = useState("");
  const [selectedCustomer, setSelectedCustomer] =
    useState<Customer | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const loadCustomers = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const { data: authData, error: authError } =
        await supabase.auth.getUser();

      if (authError || !authData.user) {
        setOrders([]);
        setRole("");
        setError("Please log in to access Customers Management.");
        return;
      }

      const userId = authData.user.id;
      let userRole = "";

      if (userId === OWNER_ID) {
        userRole = "owner";
      } else {
        const { data: roleData, error: roleError } = await supabase
          .from("staff_roles")
          .select("role")
          .eq("user_id", userId)
          .maybeSingle();

        if (roleError) throw roleError;

        userRole = roleData?.role || "";
      }

      setRole(userRole);

      if (userRole !== "owner" && userRole !== "full_admin") {
        setOrders([]);
        setSelectedCustomer(null);
        setError(
          "Access Restricted: Only Owner and Full Admin can view Customers."
        );
        return;
      }

      const { data, error: orderError } = await supabase
        .from("orders")
        .select("*");

      if (orderError) throw orderError;

      const sortedOrders = ((data || []) as Order[]).sort(
        (a, b) =>
          new Date(getDate(b) || 0).getTime() -
          new Date(getDate(a) || 0).getTime()
      );

      setOrders(sortedOrders);
    } catch (err: any) {
      setOrders([]);
      setSelectedCustomer(null);
      setError(err?.message || "Unable to load customers.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadCustomers();
  }, [loadCustomers]);

  const customers = useMemo(() => {
    const grouped = new Map<string, Customer>();

    orders.forEach((order) => {
      const info = getCustomerInfo(order.customer);

      const name =
        normalize(info.name || info.fullName) || "Unknown Customer";
      const phone = normalize(info.phone);
      const email = normalize(info.email);
      const city = normalize(info.city);
      const address = normalize(info.address || info.district);

      const key = phone
        ? `phone:${phone}`
        : email
        ? `email:${email.toLowerCase()}`
        : `name:${name.toLowerCase()}-${city.toLowerCase()}`;

      if (!grouped.has(key)) {
        grouped.set(key, {
          key,
          name,
          phone,
          email,
          city,
          address,
          orders: [],
          totalSpent: 0,
        });
      }

      const customer = grouped.get(key)!;

      customer.orders.push(order);

      if (!isCancelled(order.status || "")) {
        customer.totalSpent += Number(order.total || 0);
      }

      if (!customer.email && email) customer.email = email;
      if (!customer.phone && phone) customer.phone = phone;
      if (!customer.city && city) customer.city = city;
      if (!customer.address && address) customer.address = address;
    });

    return Array.from(grouped.values()).sort(
      (a, b) => b.totalSpent - a.totalSpent
    );
  }, [orders]);

  const filteredCustomers = useMemo(() => {
    const term = search.toLowerCase().trim();

    if (!term) return customers;

    return customers.filter((customer) =>
      [
        customer.name,
        customer.phone,
        customer.email,
        customer.city,
        customer.address,
      ]
        .join(" ")
        .toLowerCase()
        .includes(term)
    );
  }, [customers, search]);

  const totalRevenue = customers.reduce(
    (sum, customer) => sum + customer.totalSpent,
    0
  );

  const refresh = () => {
    setRefreshing(true);
    loadCustomers();
  };

  return (
    <main className="min-h-screen bg-[#faf7f4] p-4 text-[#321923] sm:p-6 lg:p-8">
      <div className="mx-auto max-w-7xl space-y-6">

        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#9a5369]">
              Cat’s World • Store Control
            </p>

            <h1 className="mt-2 text-3xl font-bold text-[#751d35]">
              Customers Management
            </h1>

            <p className="mt-2 text-sm text-gray-500">
              Manage your customers and review their purchase history.
            </p>

            {!loading && !error && (
              <p className="mt-2 text-xs font-semibold text-[#9a5369]">
                Access Role: {role === "owner" ? "Owner" : "Full Admin"}
              </p>
            )}
          </div>

          <button
            onClick={refresh}
            disabled={loading || refreshing}
            className="rounded-xl bg-[#751d35] px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#5d162a] disabled:opacity-50"
          >
            {refreshing ? "Refreshing..." : "↻ Refresh Data"}
          </button>
        </div>

        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {error}
          </div>
        )}

        {!loading && !error && (
          <>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="rounded-2xl border border-[#eee3e4] bg-white p-5 shadow-sm">
                <p className="text-sm font-medium text-gray-500">
                  Total Customers
                </p>
                <p className="mt-3 text-3xl font-bold text-[#751d35]">
                  {customers.length}
                </p>
                <p className="mt-1 text-xs text-gray-400">
                  Unique customers from orders
                </p>
              </div>

              <div className="rounded-2xl border border-[#eee3e4] bg-white p-5 shadow-sm">
                <p className="text-sm font-medium text-gray-500">
                  Total Orders
                </p>
                <p className="mt-3 text-3xl font-bold text-[#751d35]">
                  {orders.length}
                </p>
                <p className="mt-1 text-xs text-gray-400">
                  Orders received by the store
                </p>
              </div>

              <div className="rounded-2xl border border-[#eee3e4] bg-white p-5 shadow-sm">
                <p className="text-sm font-medium text-gray-500">
                  Total Customer Spending
                </p>
                <p className="mt-3 text-3xl font-bold text-[#751d35]">
                  {money(totalRevenue)}
                </p>
                <p className="mt-1 text-xs text-gray-400">
                  Excluding cancelled orders
                </p>
              </div>
            </div>

            <section className="overflow-hidden rounded-2xl border border-[#eee3e4] bg-white shadow-sm">
              <div className="flex flex-col gap-4 border-b border-gray-100 p-5 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="text-lg font-bold text-[#751d35]">
                    Customer Directory
                  </h2>
                  <p className="mt-1 text-sm text-gray-500">
                    {filteredCustomers.length} customers found
                  </p>
                </div>

                <div className="w-full sm:max-w-sm">
                  <input
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search name, phone, email..."
                    className="w-full rounded-xl border border-gray-200 bg-[#fdfbfa] px-4 py-3 text-sm outline-none transition focus:border-[#751d35] focus:ring-2 focus:ring-[#751d35]/10"
                  />
                </div>
              </div>

              {filteredCustomers.length === 0 ? (
                <div className="p-12 text-center">
                  <div className="text-4xl">👥</div>
                  <h3 className="mt-4 font-bold text-[#751d35]">
                    No Customers Found
                  </h3>
                  <p className="mt-2 text-sm text-gray-500">
                    Customers will appear here when they place orders.
                  </p>
                </div>
              ) : (
                <>
                  <div className="hidden overflow-x-auto md:block">
                    <table className="w-full text-left text-sm">
                      <thead className="bg-[#faf7f4] text-xs uppercase tracking-wide text-gray-500">
                        <tr>
                          <th className="px-5 py-4">Customer</th>
                          <th className="px-5 py-4">Contact</th>
                          <th className="px-5 py-4">Location</th>
                          <th className="px-5 py-4">Orders</th>
                          <th className="px-5 py-4">Total Spent</th>
                          <th className="px-5 py-4 text-right">Action</th>
                        </tr>
                      </thead>

                      <tbody className="divide-y divide-gray-100">
                        {filteredCustomers.map((customer) => (
                          <tr
                            key={customer.key}
                            className="transition hover:bg-[#fdfbfa]"
                          >
                            <td className="px-5 py-4">
                              <p className="font-semibold text-[#321923]">
                                {customer.name}
                              </p>
                              <p className="mt-1 text-xs text-gray-400">
                                Customer
                              </p>
                            </td>

                            <td className="px-5 py-4">
                              <p>{customer.phone || "—"}</p>
                              <p className="mt-1 text-xs text-gray-400">
                                {customer.email || "—"}
                              </p>
                            </td>

                            <td className="px-5 py-4 text-gray-600">
                              {customer.city || customer.address || "—"}
                            </td>

                            <td className="px-5 py-4">
                              <span className="rounded-lg bg-[#f7e9ed] px-3 py-1.5 font-semibold text-[#751d35]">
                                {customer.orders.length}
                              </span>
                            </td>

                            <td className="px-5 py-4 font-semibold text-[#751d35]">
                              {money(customer.totalSpent)}
                            </td>

                            <td className="px-5 py-4 text-right">
                              <button
                                onClick={() => setSelectedCustomer(customer)}
                                className="rounded-lg border border-[#751d35] px-4 py-2 text-xs font-semibold text-[#751d35] transition hover:bg-[#751d35] hover:text-white"
                              >
                                View Details
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <div className="divide-y divide-gray-100 md:hidden">
                    {filteredCustomers.map((customer) => (
                      <div key={customer.key} className="space-y-3 p-5">
                        <div>
                          <h3 className="font-bold text-[#751d35]">
                            {customer.name}
                          </h3>
                          <p className="mt-1 text-sm text-gray-500">
                            {customer.phone || "No phone number"}
                          </p>
                          <p className="text-xs text-gray-400">
                            {customer.email || "No email"}
                          </p>
                        </div>

                        <div className="flex items-center justify-between text-sm">
                          <span className="text-gray-500">
                            {customer.orders.length} Orders
                          </span>
                          <span className="font-bold text-[#751d35]">
                            {money(customer.totalSpent)}
                          </span>
                        </div>

                        <button
                          onClick={() => setSelectedCustomer(customer)}
                          className="w-full rounded-xl border border-[#751d35] py-2.5 text-sm font-semibold text-[#751d35] hover:bg-[#751d35] hover:text-white"
                        >
                          View Customer Details
                        </button>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </section>
          </>
        )}

        {loading && (
          <div className="rounded-2xl bg-white p-12 text-center text-sm text-gray-500 shadow-sm">
            Checking permissions and loading customers...
          </div>
        )}

        {selectedCustomer && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 sm:p-5"
            onClick={() => setSelectedCustomer(null)}
          >
            <div
              className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="sticky top-0 flex items-center justify-between border-b bg-white p-5">
                <div>
                  <p className="text-xs font-bold uppercase tracking-widest text-[#9a5369]">
                    Customer Profile
                  </p>
                  <h2 className="mt-1 text-xl font-bold text-[#751d35]">
                    {selectedCustomer.name}
                  </h2>
                </div>

                <button
                  onClick={() => setSelectedCustomer(null)}
                  className="rounded-lg bg-gray-100 px-3 py-2 text-lg text-gray-600 hover:bg-gray-200"
                >
                  ✕
                </button>
              </div>

              <div className="space-y-6 p-5">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="rounded-xl bg-[#faf7f4] p-4">
                    <p className="text-xs text-gray-500">Phone</p>
                    <p className="mt-1 font-semibold">
                      {selectedCustomer.phone || "—"}
                    </p>
                  </div>

                  <div className="rounded-xl bg-[#faf7f4] p-4">
                    <p className="text-xs text-gray-500">Email</p>
                    <p className="mt-1 break-all font-semibold">
                      {selectedCustomer.email || "—"}
                    </p>
                  </div>

                  <div className="rounded-xl bg-[#faf7f4] p-4">
                    <p className="text-xs text-gray-500">City</p>
                    <p className="mt-1 font-semibold">
                      {selectedCustomer.city || "—"}
                    </p>
                  </div>

                  <div className="rounded-xl bg-[#faf7f4] p-4">
                    <p className="text-xs text-gray-500">Total Spending</p>
                    <p className="mt-1 font-bold text-[#751d35]">
                      {money(selectedCustomer.totalSpent)}
                    </p>
                  </div>

                  <div className="rounded-xl bg-[#faf7f4] p-4 sm:col-span-2">
                    <p className="text-xs text-gray-500">Address</p>
                    <p className="mt-1 font-semibold">
                      {selectedCustomer.address || "—"}
                    </p>
                  </div>
                </div>

                <div>
                  <h3 className="mb-3 font-bold text-[#751d35]">
                    Order History ({selectedCustomer.orders.length})
                  </h3>

                  <div className="space-y-3">
                    {selectedCustomer.orders.map((order) => {
                      const items = Array.isArray(order.items)
                        ? order.items
                        : [];

                      return (
                        <div
                          key={order.id}
                          className="rounded-xl border border-gray-100 p-4"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <p className="font-bold text-[#751d35]">
                              {order.order_id || `Order #${order.id}`}
                            </p>

                            <span className="rounded-full bg-[#f7e9ed] px-3 py-1 text-xs font-semibold text-[#751d35]">
                              {order.status || "Pending"}
                            </span>
                          </div>

                          <p className="mt-2 text-xs text-gray-400">
                            {getDate(order)
                              ? new Date(getDate(order)).toLocaleString()
                              : "Date unavailable"}
                          </p>

                          <div className="mt-3 space-y-1">
                            {items.map((item: any, index: number) => (
                              <div
                                key={index}
                                className="flex justify-between gap-3 text-sm text-gray-600"
                              >
                                <span>
                                  {item.name || "Product"} ×{" "}
                                  {item.quantity || 1}
                                </span>

                                <span>
                                  {money(
                                    Number(item.price || 0) *
                                      Number(item.quantity || 1)
                                  )}
                                </span>
                              </div>
                            ))}
                          </div>

                          <div className="mt-3 flex justify-between border-t pt-3 text-sm">
                            <span className="text-gray-500">Order Total</span>
                            <span className="font-bold text-[#751d35]">
                              {money(Number(order.total || 0))}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="border-t p-5">
                <button
                  onClick={() => setSelectedCustomer(null)}
                  className="w-full rounded-xl bg-[#751d35] py-3 text-sm font-semibold text-white hover:bg-[#5d162a]"
                >
                  Close Details
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
