
"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { createClient } from "@supabase/supabase-js";

const OWNER_ID = "d6d7f71f-92e7-4caa-a3cb-b09c9590b70a";

const CATEGORIES = [
  "Cat Collars",
  "Cat Toys",
  "Cat Beds",
  "Cat Clothing",
  "Cat Accessories",
  "Feeding Products",
  "Grooming Products",
  "Carriers",
  "Other",
];

type Product = {
  id: number;
  name: string;
  description: string | null;
  price: number;
  image_url: string | null;
  category: string | null;
  stock: number;
  is_active: boolean;
  created_at: string;
};

const emptyForm = {
  name: "",
  description: "",
  price: "",
  image_url: "",
  category: "",
  stock: "0",
  is_active: true,
};

export default function ProductsPage() {
  const supabase = useMemo(() => {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    return url && key ? createClient(url, key) : null;
  }, []);

  const [products, setProducts] = useState<Product[]>([]);
  const [isOwner, setIsOwner] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [editing, setEditing] = useState<Product | null>(null);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [form, setForm] = useState(emptyForm);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("All");

  async function loadProducts() {
    if (!supabase) return;

    const { data, error } = await supabase
      .from("products")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      setMessage(error.message);
    } else {
      setProducts((data || []) as Product[]);
    }

    setLoading(false);
  }

  useEffect(() => {
    async function initialize() {
      if (!supabase) {
        setMessage("Supabase keys are missing.");
        setLoading(false);
        return;
      }

      const { data } = await supabase.auth.getUser();

      if (!data.user) {
        setMessage("Please login to your Admin account.");
        setLoading(false);
        return;
      }

      setIsOwner(data.user.id === OWNER_ID);
      await loadProducts();
    }

    initialize();
  }, [supabase]);

  function resetForm() {
    setForm(emptyForm);
    setEditing(null);
    setImageFile(null);
    setPreview("");
  }

  function startEdit(product: Product) {
    setEditing(product);

    setForm({
      name: product.name,
      description: product.description || "",
      price: String(product.price),
      image_url: product.image_url || "",
      category: product.category || "",
      stock: String(product.stock),
      is_active: product.is_active,
    });

    setImageFile(null);
    setPreview(product.image_url || "");

    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function changeImage(file: File | null) {
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setMessage("Please select a valid image.");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setMessage("Image must be smaller than 5 MB.");
      return;
    }

    setImageFile(file);
    setPreview(URL.createObjectURL(file));
    setMessage("");
  }

  async function uploadImage(): Promise<string> {
    if (!supabase || !imageFile) return "";

    const extension =
      imageFile.name.split(".").pop()?.toLowerCase() || "jpg";

    const fileName =
      `${Date.now()}-${Math.random().toString(36).slice(2)}.${extension}`;

    const { error } = await supabase.storage
      .from("product-images")
      .upload(fileName, imageFile, {
        contentType: imageFile.type,
      });

    if (error) throw error;

    return supabase.storage
      .from("product-images")
      .getPublicUrl(fileName).data.publicUrl;
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (!supabase || !isOwner) return;

    const price = Number(form.price);
    const stock = Number(form.stock);

    if (!form.name.trim() || !form.category) {
      setMessage("Product name and category are required.");
      return;
    }

    if (!Number.isFinite(price) || price < 0) {
      setMessage("Enter a valid product price.");
      return;
    }

    if (!Number.isInteger(stock) || stock < 0) {
      setMessage("Enter a valid stock quantity.");
      return;
    }

    setSaving(true);
    setMessage("");

    try {
      const imageUrl = imageFile
        ? await uploadImage()
        : form.image_url.trim();

      const productData = {
        name: form.name.trim(),
        description: form.description.trim(),
        price,
        stock,
        category: form.category,
        image_url: imageUrl || null,
        is_active: form.is_active,
        updated_at: new Date().toISOString(),
      };

      if (editing) {
        const { error } = await supabase
          .from("products")
          .update(productData)
          .eq("id", editing.id);

        if (error) throw error;

        setMessage("Product updated successfully!");
      } else {
        const { error } = await supabase
          .from("products")
          .insert(productData);

        if (error) throw error;

        setMessage("New product added successfully!");
      }

      resetForm();
      await loadProducts();
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Something went wrong."
      );
    } finally {
      setSaving(false);
    }
  }

  async function deleteProduct(product: Product) {
    if (!supabase || !isOwner) return;

    if (!window.confirm(`Delete ${product.name}?`)) return;

    const { error } = await supabase
      .from("products")
      .delete()
      .eq("id", product.id);

    if (error) {
      setMessage(error.message);
      return;
    }

    if (product.image_url) {
      const marker = "/storage/v1/object/public/product-images/";
      const index = product.image_url.indexOf(marker);

      if (index !== -1) {
        const path = decodeURIComponent(
          product.image_url.slice(index + marker.length)
        );

        const { error: storageError } = await supabase.storage
          .from("product-images")
          .remove([path]);

        if (storageError) {
          setMessage("Product deleted, but image cleanup failed: " + storageError.message);
        }
      }
    }

    if (editing?.id === product.id) resetForm();

    if (!message.includes("cleanup failed")) {
      setMessage("Product deleted successfully!");
    }

    await loadProducts();
  }

  const filteredProducts = products.filter((product) => {
    const matchesSearch =
      product.name.toLowerCase().includes(search.toLowerCase()) ||
      (product.category || "").toLowerCase().includes(search.toLowerCase());

    const matchesFilter =
      filter === "All" ||
      (filter === "Active" && product.is_active) ||
      (filter === "Inactive" && !product.is_active);

    return matchesSearch && matchesFilter;
  });

  const activeCount = products.filter((p) => p.is_active).length;

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#faf6f2] text-[#70243a]">
        Loading Products...
      </div>
    );
  }

  return (
    <main className="min-h-screen bg-[#faf6f2] p-4 text-[#351722] md:p-8">
      <div className="mx-auto max-w-7xl">

        {/* Header */}
        <header className="mb-8 flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-[#541d30] p-6 text-white shadow-lg">
          <div>
            <p className="mb-2 text-xs font-semibold tracking-[0.25em] text-[#e5bdc6]">
              CAT'S WORLD • ADMIN
            </p>
            <h1 className="text-2xl font-bold md:text-3xl">
              Products Management
            </h1>
            <p className="mt-2 text-sm text-[#f0dce1]">
              Manage your store inventory and products.
            </p>
          </div>

          <a
            href="/admin/dashboard"
            className="rounded-xl border border-white/40 px-5 py-3 text-sm font-semibold transition hover:bg-white hover:text-[#541d30]"
          >
            ← Dashboard
          </a>
        </header>

        {/* Message */}
        {message && (
          <div className="mb-6 flex items-center justify-between rounded-xl border border-[#e6cbd2] bg-white p-4 text-sm shadow-sm">
            <span>{message}</span>
            <button onClick={() => setMessage("")} className="ml-3 text-lg">
              ×
            </button>
          </div>
        )}

        {/* Statistics */}
        <div className="mb-8 grid grid-cols-2 gap-4 md:grid-cols-4">
          {[
            { label: "Total Products", value: products.length, icon: "📦" },
            { label: "Active Products", value: activeCount, icon: "✓" },
            { label: "Inactive Products", value: products.length - activeCount, icon: "◉" },
            { label: "Total Stock", value: products.reduce((sum, p) => sum + Number(p.stock), 0), icon: "🏷️" },
          ].map((stat) => (
            <div
              key={stat.label}
              className="rounded-2xl border border-[#ead9d5] bg-white p-5 shadow-sm"
            >
              <div className="mb-3 text-2xl">{stat.icon}</div>
              <p className="text-2xl font-bold text-[#70243a]">
                {stat.value}
              </p>
              <p className="mt-1 text-xs text-gray-500">{stat.label}</p>
            </div>
          ))}
        </div>

        {/* Add/Edit Form */}
        {isOwner && (
          <section className="mb-10 overflow-hidden rounded-2xl border border-[#ead9d5] bg-white shadow-sm">
            <div className="border-b border-[#ead9d5] bg-[#fffaf7] p-5 md:px-7">
              <h2 className="text-xl font-bold text-[#541d30]">
                {editing ? "Edit Product" : "Add New Product"}
              </h2>
              <p className="mt-1 text-sm text-gray-500">
                Enter product information below.
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-6 p-5 md:p-7">

              <div className="grid gap-5 md:grid-cols-2">
                <div>
                  <label className="mb-2 block text-sm font-semibold">
                    Product Name *
                  </label>
                  <input
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="Enter product name"
                    className="w-full rounded-xl border border-[#e5d7d5] bg-[#fffdfb] p-3 outline-none focus:border-[#70243a]"
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm font-semibold">
                    Category *
                  </label>
                  <select
                    required
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                    className="w-full rounded-xl border border-[#e5d7d5] bg-[#fffdfb] p-3 outline-none focus:border-[#70243a]"
                  >
                    <option value="">Select a category</option>
                    {CATEGORIES.map((category) => (
                      <option key={category} value={category}>
                        {category}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-2 block text-sm font-semibold">
                  Product Description
                </label>
                <textarea
                  rows={3}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  placeholder="Describe your product..."
                  className="w-full rounded-xl border border-[#e5d7d5] bg-[#fffdfb] p-3 outline-none focus:border-[#70243a]"
                />
              </div>

              <div className="grid gap-5 md:grid-cols-2">
                <div>
                  <label className="mb-2 block text-sm font-semibold">
                    Price (SAR) *
                  </label>
                  <div className="flex overflow-hidden rounded-xl border border-[#e5d7d5]">
                    <span className="bg-[#f7efec] px-4 py-3 font-semibold">
                      SAR
                    </span>
                    <input
                      required
                      type="number"
                      min="0"
                      step="0.01"
                      value={form.price}
                      onChange={(e) => setForm({ ...form, price: e.target.value })}
                      placeholder="0.00"
                      className="min-w-0 flex-1 p-3 outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-2 block text-sm font-semibold">
                    Stock Quantity *
                  </label>
                  <input
                    required
                    type="number"
                    min="0"
                    step="1"
                    value={form.stock}
                    onChange={(e) => setForm({ ...form, stock: e.target.value })}
                    className="w-full rounded-xl border border-[#e5d7d5] bg-[#fffdfb] p-3 outline-none focus:border-[#70243a]"
                  />
                </div>
              </div>

              {/* Image Upload */}
              <div className="rounded-2xl border border-dashed border-[#c9a6b0] bg-[#fffaf8] p-5">
                <h3 className="mb-4 font-bold text-[#541d30]">
                  Product Image
                </h3>

                <div className="grid gap-5 md:grid-cols-2">
                  <div>
                    <label className="mb-2 block text-sm font-semibold">
                      Upload from Device
                    </label>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => changeImage(e.target.files?.[0] || null)}
                      className="w-full rounded-xl border border-[#e5d7d5] bg-white p-3 text-sm"
                    />
                    <p className="mt-2 text-xs text-gray-500">
                      JPG, PNG or WEBP • Maximum 5 MB
                    </p>
                  </div>

                  <div>
                    <label className="mb-2 block text-sm font-semibold">
                      Or Enter Image URL
                    </label>
                    <input
                      type="url"
                      value={form.image_url}
                      onChange={(e) => {
                        setForm({ ...form, image_url: e.target.value });
                        if (!imageFile) setPreview(e.target.value);
                      }}
                      placeholder="https://example.com/image.jpg"
                      className="w-full rounded-xl border border-[#e5d7d5] bg-white p-3 text-sm outline-none focus:border-[#70243a]"
                    />
                    <p className="mt-2 text-xs text-gray-500">
                      Uploaded image takes priority over URL.
                    </p>
                  </div>
                </div>

                {preview && (
                  <div className="mt-5 flex items-center gap-4 rounded-xl border border-[#ead9d5] bg-white p-3">
                    <img
                      src={preview}
                      alt="Product preview"
                      onError={() => setPreview("")}
                      className="h-24 w-24 rounded-lg bg-[#faf6f2] object-contain"
                    />
                    <div>
                      <p className="font-semibold">Image Preview</p>
                      <p className="text-xs text-gray-500">
                        This image will be used for your product.
                      </p>
                    </div>
                  </div>
                )}
              </div>

              <label className="flex cursor-pointer items-center gap-3 rounded-xl bg-[#faf6f2] p-4">
                <input
                  type="checkbox"
                  checked={form.is_active}
                  onChange={(e) => setForm({ ...form, is_active: e.target.checked })}
                  className="h-5 w-5 accent-[#70243a]"
                />
                <div>
                  <p className="text-sm font-semibold">Active Product</p>
                  <p className="text-xs text-gray-500">
                    Active products can be shown in your store.
                  </p>
                </div>
              </label>

              <div className="flex flex-wrap gap-3">
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-xl bg-[#70243a] px-7 py-3 font-bold text-white shadow-md transition hover:bg-[#541d30] disabled:opacity-50"
                >
                  {saving ? "Saving..." : editing ? "Save Changes" : "+ Add Product"}
                </button>

                {editing && (
                  <button
                    type="button"
                    onClick={resetForm}
                    className="rounded-xl border border-[#e5d7d5] px-7 py-3 font-semibold"
                  >
                    Cancel
                  </button>
                )}
              </div>
            </form>
          </section>
        )}

        {/* Product List */}
        <section>
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-bold text-[#541d30]">
                Your Products
              </h2>
              <p className="mt-1 text-sm text-gray-500">
                {filteredProducts.length} products found
              </p>
            </div>

            <button
              onClick={loadProducts}
              className="rounded-xl border border-[#70243a] px-4 py-2 text-sm font-semibold text-[#70243a] hover:bg-[#f7efec]"
            >
              ↻ Refresh
            </button>
          </div>

          <div className="mb-6 grid gap-3 md:grid-cols-2">
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search products..."
              className="rounded-xl border border-[#e5d7d5] bg-white p-3 outline-none focus:border-[#70243a]"
            />

            <select
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              className="rounded-xl border border-[#e5d7d5] bg-white p-3 outline-none focus:border-[#70243a]"
            >
              <option>All</option>
              <option>Active</option>
              <option>Inactive</option>
            </select>
          </div>

          {filteredProducts.length === 0 ? (
            <div className="rounded-2xl border border-[#ead9d5] bg-white p-12 text-center">
              <div className="mb-3 text-4xl">📦</div>
              <h3 className="font-bold">No Products Found</h3>
              <p className="mt-2 text-sm text-gray-500">
                Add a product or change your search.
              </p>
            </div>
          ) : (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {filteredProducts.map((product) => (
                <article
                  key={product.id}
                  className="overflow-hidden rounded-2xl border border-[#ead9d5] bg-white shadow-sm transition hover:-translate-y-1 hover:shadow-lg"
                >
                  <div className="relative flex h-56 items-center justify-center bg-[#f8f3ef]">
                    {product.image_url ? (
                      <img
                        src={product.image_url}
                        alt={product.name}
                        className="h-full w-full object-contain"
                      />
                    ) : (
                      <span className="text-sm text-gray-400">No Image Available</span>
                    )}

                    <span
                      className={`absolute right-3 top-3 rounded-full px-3 py-1 text-xs font-bold ${
                        product.is_active
                          ? "bg-green-100 text-green-700"
                          : "bg-gray-200 text-gray-600"
                      }`}
                    >
                      {product.is_active ? "Active" : "Inactive"}
                    </span>
                  </div>

                  <div className="space-y-3 p-5">
                    <div>
                      <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-[#9b6877]">
                        {product.category || "Uncategorized"}
                      </p>
                      <h3 className="text-lg font-bold text-[#541d30]">
                        {product.name}
                      </h3>
                    </div>

                    <p className="line-clamp-2 min-h-10 text-sm text-gray-500">
                      {product.description || "No description available."}
                    </p>

                    <div className="flex items-center justify-between border-t border-[#f0e7e3] pt-3">
                      <div>
                        <p className="text-xs text-gray-500">Selling Price</p>
                        <p className="text-lg font-bold text-[#70243a]">
                          SAR {Number(product.price).toFixed(2)}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-xs text-gray-500">Available Stock</p>
                        <p className="font-bold">{product.stock} Units</p>
                      </div>
                    </div>

                    {isOwner && (
                      <div className="flex gap-2 pt-2">
                        <button
                          onClick={() => startEdit(product)}
                          className="flex-1 rounded-xl bg-[#70243a] py-2.5 text-sm font-bold text-white hover:bg-[#541d30]"
                        >
                          Edit Product
                        </button>
                        <button
                          onClick={() => deleteProduct(product)}
                          className="rounded-xl border border-red-200 px-4 py-2.5 text-sm font-bold text-red-600 hover:bg-red-50"
                        >
                          Delete
                        </button>
                      </div>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        <footer className="mt-12 border-t border-[#ead9d5] py-6 text-center text-xs text-gray-400">
          CAT'S WORLD • PREMIUM PET STORE
        </footer>
      </div>
    </main>
  );
}
