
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
  completedOrders: number;
  cancelledOrders: number;
  lastOrderDate: string;
};

type OrderItem = {
  name?: string;
  product_name?: string;
  title?: string;
  quantity?: number | string;
  qty?: number | string;
  price?: number | string;
  unit_price?: number | string;
  total?: number | string;
  line_total?: number | string;
  subtotal?: number | string;
  product?: {
    name?: string;
    price?: number | string;
  };
};

const money = (value: number) =>
  `${Number(value || 0).toFixed(2)} SAR`;

const normalize = (value: unknown) =>
  String(value ?? "").trim();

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

const getTimestamp = (order: Order) => {
  const date = getDate(order);
  const timestamp = date ? new Date(date).getTime() : 0;
  return Number.isFinite(timestamp) ? timestamp : 0;
};

const isCancelled = (status: string) =>
  ["cancelled", "canceled"].includes(status.toLowerCase());

const isCompleted = (status: string) =>
  ["delivered", "completed"].includes(status.toLowerCase());

const getStatusStyle = (status: string) => {
  const value = status.toLowerCase();

  if (isCompleted(value))
    return "bg-green-100 text-green-700";

  if (isCancelled(value))
    return "bg-red-100 text-red-700";

  if (value === "processing")
    return "bg-blue-100 text-blue-700";

  if (value === "shipped")
    return "bg-purple-100 text-purple-700";

  return "bg-amber-100 text-amber-700";
};

const formatDate = (date: string) => {
  if (!date) return "Date unavailable";

  const parsed = new Date(date);

  if (Number.isNaN(parsed.getTime())) return "Date unavailable";

  return parsed.toLocaleString();
};

const parseItems = (value: any): OrderItem[] => {
  let parsed = value;

  if (typeof parsed === "string") {
    try {
      parsed = JSON.parse(parsed);
    } catch {
      return [];
    }
  }

  if (Array.isArray(parsed)) return parsed;

  if (parsed && typeof parsed === "object") {
    if (Array.isArray(parsed.items)) return parsed.items;
    if (Array.isArray(parsed.products)) return parsed.products;
    if (Array.isArray(parsed.cartItems)) return parsed.cartItems;
    return [parsed];
  }

  return [];
};

const getItemName = (item: OrderItem) =>
  normalize(
    item.name ||
    item.product_name ||
    item.title ||
    item.product?.name
  ) || "Product";

const getItemQuantity = (item: OrderItem) => {
  const quantity = Number(item.quantity ?? item.qty ?? 1);
  return Number.isFinite(quantity) && quantity > 0 ? quantity : 1;
};

const getItemTotal = (item: OrderItem) => {
  const directTotal = Number(
    item.line_total ?? item.subtotal ?? item.total
  );

  if (
    (item.line_total != null ||
      item.subtotal != null ||
      item.total != null) &&
    Number.isFinite(directTotal)
  ) {
    return directTotal;
  }

  const price = Number(item.price ?? item.unit_price ?? item.product?.price ?? 0);
  return (Number.isFinite(price) ? price : 0) * getItemQuantity(item);
};

export default function CustomersPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [role, setRole] = useState("");
  const [selectedCustomer, setSelectedCustomer] =
    useState<Customer | null>(null);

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
        (a, b) => getTimestamp(b) - getTimestamp(a)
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
        normalize(info.name || info.fullName || info.full_name) ||
        "Unknown Customer";

      const phone = normalize(info.phone || info.mobile);
      const email = normalize(info.email);
      const city = normalize(info.city);
      const address = normalize(
        info.address || info.district || info.fullAddress
      );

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
          completedOrders: 0,
          cancelledOrders: 0,
          lastOrderDate: "",
        });
      }

      const customer = grouped.get(key)!;

      customer.orders.push(order);

      if (!isCancelled(order.status || "")) {
        customer.totalSpent += Number(order.total || 0);
      }

      if (isCompleted(order.status || "")) {
        customer.completedOrders += 1;
      }

      if (isCancelled(order.status || "")) {
        customer.cancelledOrders += 1;
      }

      if (!customer.email && email) customer.email = email;
      if (!customer.phone && phone) customer.phone = phone;
      if (!customer.city && city) customer.city = city;
      if (!customer.address && address) customer.address = address;

      const currentDate = getDate(order);

      if (
        currentDate &&
        (!customer.lastOrderDate ||
          new Date(currentDate).getTime() >
            new Date(customer.lastOrderDate).getTime())
      ) {
        customer.lastOrderDate = currentDate;
      }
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

  const completedOrders = orders.filter((order) =>
    isCompleted(order.status || "")
  ).length;

  const cancelledOrders = orders.filter((order) =>
    isCancelled(order.status || "")
  ).length;

  const averageOrderValue =
    orders.length > 0
      ? totalRevenue /
        Math.max(
          1,
          orders.filter((order) => !isCancelled(order.status || "")).length
        )
      : 0;

  const refresh = () => {
    setRefreshing(true);
    loadCustomers();
  };

  return (
    <main className="min-h-screen bg-[#faf7f4] p-4 text-[#321923] sm:p-6 lg:p-8">
      <div className="mx-auto max-w-7xl space-y-6">

        {/* Header */}
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#9a5369]">
              Cat’s World • Store Control
            </p>

            <h1 className="mt-2 text-3xl font-bold text-[#751d35]">
              Customers Management
            </h1>

            <p className="mt-2 text-sm text-gray-500">
              Manage customers, understand spending and review purchase history.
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

        {loading && (
          <div className="rounded-2xl bg-white p-12 text-center text-sm text-gray-500 shadow-sm">
            Checking permissions and loading customers...
          </div>
        )}

        {!loading && !error && (
          <>
            {/* Main Statistics */}
            <section>
              <div className="mb-4">
                <h2 className="text-lg font-bold text-[#751d35]">
                  Customer Overview
                </h2>
                <p className="mt-1 text-sm text-gray-500">
                  Live statistics from your store orders.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                <div className="rounded-2xl border border-[#eee3e4] bg-white p-5 shadow-sm">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-medium text-gray-500">
                      Total Customers
                    </p>
                    <span className="text-2xl">👥</span>
                  </div>
                  <p className="mt-3 text-3xl font-bold text-[#751d35]">
                    {customers.length}
                  </p>
                  <p className="mt-1 text-xs text-gray-400">
                    Unique customers from orders
                  </p>
                </div>

                <div className="rounded-2xl border border-[#eee3e4] bg-white p-5 shadow-sm">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-medium text-gray-500">
                      Total Orders
                    </p>
                    <span className="text-2xl">📦</span>
                  </div>
                  <p className="mt-3 text-3xl font-bold text-[#751d35]">
                    {orders.length}
                  </p>
                  <p className="mt-1 text-xs text-gray-400">
                    All recorded customer orders
                  </p>
                </div>

                <div className="rounded-2xl border border-[#eee3e4] bg-white p-5 shadow-sm">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-medium text-gray-500">
                      Total Customer Spending
                    </p>
                    <span className="text-2xl">💰</span>
                  </div>
                  <p className="mt-3 text-3xl font-bold text-[#751d35]">
                    {money(totalRevenue)}
                  </p>
                  <p className="mt-1 text-xs text-gray-400">
                    Excluding cancelled orders
                  </p>
                </div>

                <div className="rounded-2xl border border-[#eee3e4] bg-white p-5 shadow-sm">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-medium text-gray-500">
                      Completed Orders
                    </p>
                    <span className="text-2xl">✅</span>
                  </div>
                  <p className="mt-3 text-3xl font-bold text-green-700">
                    {completedOrders}
                  </p>
                  <p className="mt-1 text-xs text-gray-400">
                    Delivered or completed orders
                  </p>
                </div>

                <div className="rounded-2xl border border-[#eee3e4] bg-white p-5 shadow-sm">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-medium text-gray-500">
                      Cancelled Orders
                    </p>
                    <span className="text-2xl">❌</span>
                  </div>
                  <p className="mt-3 text-3xl font-bold text-red-600">
                    {cancelledOrders}
                  </p>
                  <p className="mt-1 text-xs text-gray-400">
                    Cancelled customer orders
                  </p>
                </div>

                <div className="rounded-2xl border border-[#eee3e4] bg-white p-5 shadow-sm">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-medium text-gray-500">
                      Average Order Value
                    </p>
                    <span className="text-2xl">📈</span>
                  </div>
                  <p className="mt-3 text-3xl font-bold text-[#751d35]">
                    {money(averageOrderValue)}
                  </p>
                  <p className="mt-1 text-xs text-gray-400">
                    Excluding cancelled orders
                  </p>
                </div>
              </div>
            </section>

            {/* Customer Directory */}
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
                    placeholder="Search name, phone, email, city..."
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
                    Try another search or wait for new customer orders.
                  </p>
                </div>
              ) : (
                <>
                  {/* Desktop Table */}
                  <div className="hidden overflow-x-auto md:block">
                    <table className="w-full text-left text-sm">
                      <thead className="bg-[#faf7f4] text-xs uppercase tracking-wide text-gray-500">
                        <tr>
                          <th className="px-5 py-4">Customer</th>
                          <th className="px-5 py-4">Contact</th>
                          <th className="px-5 py-4">Location</th>
                          <th className="px-5 py-4">Orders</th>
                          <th className="px-5 py-4">Total Spent</th>
                          <th className="px-5 py-4">Last Order</th>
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

                            <td className="px-5 py-4 text-xs text-gray-500">
                              {customer.lastOrderDate
                                ? new Date(customer.lastOrderDate).toLocaleDateString()
                                : "—"}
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

                  {/* Mobile Cards */}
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
                          <p className="mt-1 text-xs text-gray-500">
                            {customer.city || customer.address || "Location unavailable"}
                          </p>
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                          <div className="rounded-xl bg-[#faf7f4] p-3">
                            <p className="text-xs text-gray-500">Orders</p>
                            <p className="mt-1 font-bold text-[#751d35]">
                              {customer.orders.length}
                            </p>
                          </div>

                          <div className="rounded-xl bg-[#faf7f4] p-3">
                            <p className="text-xs text-gray-500">Total Spent</p>
                            <p className="mt-1 font-bold text-[#751d35]">
                              {money(customer.totalSpent)}
                            </p>
                          </div>
                        </div>

                        <button
                          onClick={() => setSelectedCustomer(customer)}
                          className="w-full rounded-xl border border-[#751d35] py-2.5 text-sm font-semibold text-[#751d35] transition hover:bg-[#751d35] hover:text-white"
                        >
                          View Customer Details →
                        </button>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </section>
          </>
        )}

        {/* Customer Details Modal */}
        {selectedCustomer && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3 sm:p-5"
            onClick={() => setSelectedCustomer(null)}
          >
            <div
              className="max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-2xl bg-white shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Modal Header */}
              <div className="sticky top-0 z-10 flex items-center justify-between border-b border-gray-100 bg-white p-5">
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
                  className="rounded-lg bg-gray-100 px-3 py-2 text-lg text-gray-600 transition hover:bg-gray-200"
                  aria-label="Close customer details"
                >
                  ✕
                </button>
              </div>

              <div className="space-y-6 p-5">

                {/* Profile Information */}
                <section>
                  <h3 className="mb-3 font-bold text-[#751d35]">
                    Customer Information
                  </h3>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="rounded-xl bg-[#faf7f4] p-4">
                      <p className="text-xs text-gray-500">Phone Number</p>
                      <p className="mt-1 break-all font-semibold">
                        {selectedCustomer.phone || "—"}
                      </p>
                    </div>

                    <div className="rounded-xl bg-[#faf7f4] p-4">
                      <p className="text-xs text-gray-500">Email Address</p>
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
                      <p className="text-xs text-gray-500">Address</p>
                      <p className="mt-1 break-words font-semibold">
                        {selectedCustomer.address || "—"}
                      </p>
                    </div>
                  </div>
                </section>

                {/* Customer Statistics */}
                <section>
                  <h3 className="mb-3 font-bold text-[#751d35]">
                    Purchase Statistics
                  </h3>

                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    <div className="rounded-xl border border-gray-100 p-4">
                      <p className="text-xs text-gray-500">Total Orders</p>
                      <p className="mt-2 text-2xl font-bold text-[#751d35]">
                        {selectedCustomer.orders.length}
                      </p>
                    </div>

                    <div className="rounded-xl border border-gray-100 p-4">
                      <p className="text-xs text-gray-500">Completed</p>
                      <p className="mt-2 text-2xl font-bold text-green-700">
                        {selectedCustomer.completedOrders}
                      </p>
                    </div>

                    <div className="rounded-xl border border-gray-100 p-4">
                      <p className="text-xs text-gray-500">Cancelled</p>
                      <p className="mt-2 text-2xl font-bold text-red-600">
                        {selectedCustomer.cancelledOrders}
                      </p>
                    </div>

                    <div className="rounded-xl border border-gray-100 p-4">
                      <p className="text-xs text-gray-500">Total Spending</p>
                      <p className="mt-2 text-lg font-bold text-[#751d35]">
                        {money(selectedCustomer.totalSpent)}
                      </p>
                    </div>
                  </div>

                  <div className="mt-3 rounded-xl bg-[#faf7f4] p-4">
                    <p className="text-xs text-gray-500">Most Recent Order</p>
                    <p className="mt-1 font-semibold text-[#751d35]">
                      {selectedCustomer.lastOrderDate
                        ? formatDate(selectedCustomer.lastOrderDate)
                        : "No order date available"}
                    </p>
                  </div>
                </section>

                {/* Order History */}
                <section>
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-bold text-[#751d35]">
                      Order History
                    </h3>
                    <span className="rounded-full bg-[#f7e9ed] px-3 py-1 text-xs font-semibold text-[#751d35]">
                      {selectedCustomer.orders.length} Orders
                    </span>
                  </div>

                  {selectedCustomer.orders.length === 0 ? (
                    <div className="rounded-xl bg-[#faf7f4] p-6 text-center text-sm text-gray-500">
                      No order history available.
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {selectedCustomer.orders.map((order) => {
                        const items = parseItems(order.items);

                        return (
                          <div
                            key={order.id}
                            className="overflow-hidden rounded-xl border border-gray-100"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-3 bg-[#faf7f4] p-4">
                              <div>
                                <p className="font-bold text-[#751d35]">
                                  {order.order_id || `Order #${order.id}`}
                                </p>
                                <p className="mt-1 text-xs text-gray-500">
                                  {formatDate(getDate(order))}
                                </p>
                              </div>

                              <span
                                className={`rounded-full px-3 py-1.5 text-xs font-semibold ${getStatusStyle(
                                  order.status || "Pending"
                                )}`}
                              >
                                {order.status || "Pending"}
                              </span>
                            </div>

                            <div className="space-y-3 p-4">
                              <p className="text-xs font-bold uppercase tracking-wide text-gray-500">
                                Ordered Products
                              </p>

                              {items.length === 0 ? (
                                <p className="text-sm text-gray-400">
                                  Product details unavailable for this order.
                                </p>
                              ) : (
                                <div className="space-y-3">
                                  {items.map((item, index) => (
                                    <div
                                      key={`${order.id}-${index}`}
                                      className="flex items-start justify-between gap-3 text-sm"
                                    >
                                      <div>
                                        <p className="font-medium text-[#321923]">
                                          {getItemName(item)}
                                        </p>
                                        <p className="mt-1 text-xs text-gray-400">
                                          Quantity: {getItemQuantity(item)}
                                        </p>
                                      </div>

                                      <p className="shrink-0 font-semibold text-[#751d35]">
                                        {money(getItemTotal(item))}
                                      </p>
                                    </div>
                                  ))}
                                </div>
                              )}

                              <div className="space-y-2 border-t border-gray-100 pt-3 text-sm">
                                <div className="flex justify-between">
                                  <span className="text-gray-500">Subtotal</span>
                                  <span>{money(Number(order.subtotal || 0))}</span>
                                </div>

                                <div className="flex justify-between">
                                  <span className="text-gray-500">Delivery</span>
                                  <span>{money(Number(order.delivery || 0))}</span>
                                </div>

                                <div className="flex justify-between border-t border-gray-100 pt-3">
                                  <span className="font-bold text-[#321923]">
                                    Order Total
                                  </span>
                                  <span className="font-bold text-[#751d35]">
                                    {money(Number(order.total || 0))}
                                  </span>
                                </div>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>
              </div>

              <div className="sticky bottom-0 border-t border-gray-100 bg-white p-5">
                <button
                  onClick={() => setSelectedCustomer(null)}
                  className="w-full rounded-xl bg-[#751d35] py-3 text-sm font-semibold text-white transition hover:bg-[#5d162a]"
                >
                  Close Customer Profile
                </button>
              </div>
            </div>
          </div>
        )}

        <footer className="pb-4 text-center text-xs text-gray-400">
          © 2026 Cat’s World. Admin Access Only.
        </footer>
      </div>
    </main>
  );
}
