
"use client";

import { useEffect, useMemo, useState } from "react";
import { createClient } from "@supabase/supabase-js";

const OWNER_ID = "d6d7f71f-92e7-4caa-a3cb-b09c9590b70a";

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

export default function ProductsPage() {
  const supabase = useMemo(() => {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

    if (!url || !key) return null;
    return createClient(url, key);
  }, []);

  const [products, setProducts] = useState<Product[]>([]);
  const [isOwner, setIsOwner] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [editing, setEditing] = useState<Product | null>(null);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [preview, setPreview] = useState("");

  const [form, setForm] = useState({
    name: "",
    description: "",
    price: "",
    image_url: "",
    category: "",
    stock: "0",
    is_active: true,
  });

  async function loadProducts() {
    if (!supabase) return;

    setLoading(true);

    const { data, error } = await supabase
      .from("products")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      setMessage("Products load error: " + error.message);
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

      const { data, error } = await supabase.auth.getUser();

      if (error || !data.user) {
        setMessage("Please login to your Admin account first.");
        setLoading(false);
        return;
      }

      const owner = data.user.id === OWNER_ID;
      setIsOwner(owner);

      await loadProducts();
    }

    initialize();
  }, [supabase]);

  function resetForm() {
    setForm({
      name: "",
      description: "",
      price: "",
      image_url: "",
      category: "",
      stock: "0",
      is_active: true,
    });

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

  function handleImageChange(file: File | null) {
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setMessage("Please select an image file.");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setMessage("Image size must be below 5 MB.");
      return;
    }

    setImageFile(file);
    setPreview(URL.createObjectURL(file));
    setMessage("");
  }

  async function uploadImage(): Promise<string | null> {
    if (!supabase || !imageFile) return null;

    const extension =
      imageFile.name.split(".").pop()?.toLowerCase() || "jpg";

    const fileName =
      `${Date.now()}-${Math.random().toString(36).slice(2)}.${extension}`;

    const { error } = await supabase.storage
      .from("product-images")
      .upload(fileName, imageFile, {
        contentType: imageFile.type,
        upsert: false,
      });

    if (error) throw error;

    const { data } = supabase.storage
      .from("product-images")
      .getPublicUrl(fileName);

    return data.publicUrl;
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (!supabase || !isOwner) return;

    if (!form.name.trim()) {
      setMessage("Product name is required.");
      return;
    }

    const price = Number(form.price);
    const stock = Number(form.stock);

    if (!Number.isFinite(price) || price < 0) {
      setMessage("Please enter a valid price.");
      return;
    }

    if (!Number.isInteger(stock) || stock < 0) {
      setMessage("Please enter a valid stock quantity.");
      return;
    }

    setSaving(true);
    setMessage("");

    try {
      let imageUrl = form.image_url.trim();

      if (imageFile) {
        const uploadedUrl = await uploadImage();
        if (uploadedUrl) imageUrl = uploadedUrl;
      } else if (!imageUrl && editing?.image_url) {
        imageUrl = editing.image_url;
      }

      const productData = {
        name: form.name.trim(),
        description: form.description.trim(),
        price,
        image_url: imageUrl || null,
        category: form.category.trim() || null,
        stock,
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

        setMessage("Product added successfully!");
      }

      resetForm();
      await loadProducts();
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Something went wrong."
      );
    } finally {
      setSaving(false);
    }
  }

  async function deleteProduct(product: Product) {
    if (!supabase || !isOwner) return;

    const confirmed = window.confirm(
      `Are you sure you want to delete "${product.name}"?`
    );

    if (!confirmed) return;

    const { error } = await supabase
      .from("products")
      .delete()
      .eq("id", product.id);

    if (error) {
      setMessage("Delete failed: " + error.message);
      return;
    }

    // Remove uploaded image from Storage when applicable.
    if (product.image_url) {
      const marker =
        "/storage/v1/object/public/product-images/";

      const index = product.image_url.indexOf(marker);

      if (index !== -1) {
        const filePath = decodeURIComponent(
          product.image_url.slice(index + marker.length)
        );

        const { error: storageError } = await supabase.storage
          .from("product-images")
          .remove([filePath]);

        if (storageError) {
          setMessage(
            "Product deleted, but image cleanup failed: " +
              storageError.message
          );
          await loadProducts();
          return;
        }
      }
    }

    setMessage("Product deleted successfully!");

    if (editing?.id === product.id) resetForm();

    await loadProducts();
  }

  if (loading) {
    return (
      <main className="min-h-screen bg-[#fffaf5] p-8 text-center">
        Loading Products...
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#fffaf5] p-4 md:p-8 text-[#481c29]">
      <div className="mx-auto max-w-6xl">

        <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold">
              Products Management
            </h1>
            <p className="mt-2 text-sm text-gray-600">
              Manage your Cat's World products.
            </p>
          </div>

          <a
            href="/admin/dashboard"
            className="rounded-lg border border-[#7b263d] px-4 py-2 font-semibold"
          >
            Back to Dashboard
          </a>
        </div>

        {message && (
          <div className="mb-5 rounded-lg border border-[#e5c5cd] bg-white p-4 text-sm">
            {message}
            <button
              onClick={() => setMessage("")}
              className="ml-3 font-bold"
            >
              ×
            </button>
          </div>
        )}

        {!isOwner && (
          <div className="mb-6 rounded-xl border border-amber-300 bg-amber-50 p-4">
            <h2 className="font-bold">View Only Access</h2>
            <p className="mt-1 text-sm">
              Only the Store Owner can currently add, edit or delete products.
            </p>
          </div>
        )}

        {isOwner && (
          <section className="mb-10 rounded-2xl border border-[#ead9d5] bg-white p-5 shadow-sm md:p-7">
            <h2 className="mb-6 text-xl font-bold">
              {editing ? "Edit Product" : "Add New Product"}
            </h2>

            <form onSubmit={handleSubmit} className="space-y-5">

              <div>
                <label className="mb-2 block font-semibold">
                  Product Name *
                </label>
                <input
                  required
                  value={form.name}
                  onChange={(e) =>
                    setForm({ ...form, name: e.target.value })
                  }
                  placeholder="Enter product name"
                  className="w-full rounded-lg border p-3 outline-none focus:border-[#7b263d]"
                />
              </div>

              <div>
                <label className="mb-2 block font-semibold">
                  Description
                </label>
                <textarea
                  value={form.description}
                  onChange={(e) =>
                    setForm({ ...form, description: e.target.value })
                  }
                  placeholder="Product description"
                  rows={3}
                  className="w-full rounded-lg border p-3 outline-none focus:border-[#7b263d]"
                />
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <label className="mb-2 block font-semibold">
                    Price (SAR) *
                  </label>
                  <input
                    required
                    type="number"
                    min="0"
                    step="0.01"
                    value={form.price}
                    onChange={(e) =>
                      setForm({ ...form, price: e.target.value })
                    }
                    placeholder="35"
                    className="w-full rounded-lg border p-3"
                  />
                </div>

                <div>
                  <label className="mb-2 block font-semibold">
                    Stock Quantity *
                  </label>
                  <input
                    required
                    type="number"
                    min="0"
                    step="1"
                    value={form.stock}
                    onChange={(e) =>
                      setForm({ ...form, stock: e.target.value })
                    }
                    className="w-full rounded-lg border p-3"
                  />
                </div>
              </div>

              <div>
                <label className="mb-2 block font-semibold">
                  Category
                </label>
                <input
                  value={form.category}
                  onChange={(e) =>
                    setForm({ ...form, category: e.target.value })
                  }
                  placeholder="Collars, Toys, Beds..."
                  className="w-full rounded-lg border p-3"
                />
              </div>

              <div className="rounded-xl border border-dashed border-[#cbaab1] p-4">
                <h3 className="mb-3 font-bold">
                  Product Image
                </h3>

                <label className="mb-2 block text-sm font-semibold">
                  Option 1: Upload from your device
                </label>

                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) =>
                    handleImageChange(e.target.files?.[0] || null)
                  }
                  className="w-full rounded-lg border p-3"
                />

                <p className="my-3 text-center text-sm text-gray-500">
                  OR
                </p>

                <label className="mb-2 block text-sm font-semibold">
                  Option 2: Image URL
                </label>

                <input
                  type="url"
                  value={form.image_url}
                  onChange={(e) => {
                    setForm({ ...form, image_url: e.target.value });
                    if (!imageFile) setPreview(e.target.value);
                  }}
                  placeholder="https://example.com/image.jpg"
                  className="w-full rounded-lg border p-3"
                />

                <p className="mt-2 text-xs text-gray-500">
                  If both options are used, uploaded image takes priority.
                  Maximum upload size: 5 MB.
                </p>

                {preview && (
                  <div className="mt-4">
                    <p className="mb-2 text-sm font-semibold">
                      Image Preview
                    </p>
                    <img
                      src={preview}
                      alt="Product preview"
                      onError={() => setPreview("")}
                      className="h-40 w-40 rounded-xl border bg-gray-50 object-contain"
                    />
                  </div>
                )}
              </div>

              <label className="flex items-center gap-3">
                <input
                  type="checkbox"
                  checked={form.is_active}
                  onChange={(e) =>
                    setForm({ ...form, is_active: e.target.checked })
                  }
                  className="h-5 w-5 accent-[#7b263d]"
                />
                <span className="font-semibold">
                  Active Product
                </span>
              </label>

              <div className="flex flex-wrap gap-3">
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-[#7b263d] px-7 py-3 font-bold text-white disabled:opacity-50"
                >
                  {saving
                    ? "Saving..."
                    : editing
                    ? "Save Changes"
                    : "Add Product"}
                </button>

                {editing && (
                  <button
                    type="button"
                    onClick={resetForm}
                    className="rounded-lg border px-7 py-3 font-semibold"
                  >
                    Cancel
                  </button>
                )}
              </div>

            </form>
          </section>
        )}

        <section>
          <div className="mb-5 flex items-center justify-between">
            <h2 className="text-xl font-bold">
              All Products ({products.length})
            </h2>

            <button
              onClick={loadProducts}
              className="rounded-lg border border-[#7b263d] px-4 py-2 text-sm font-semibold"
            >
              Refresh
            </button>
          </div>

          {products.length === 0 ? (
            <div className="rounded-xl border bg-white p-10 text-center text-gray-500">
              No products found. Add your first product!
            </div>
          ) : (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {products.map((product) => (
                <article
                  key={product.id}
                  className="overflow-hidden rounded-2xl border border-[#ead9d5] bg-white shadow-sm"
                >
                  <div className="flex h-52 items-center justify-center bg-[#faf5f2]">
                    {product.image_url ? (
                      <img
                        src={product.image_url}
                        alt={product.name}
                        className="h-full w-full object-contain"
                      />
                    ) : (
                      <span className="text-gray-400">
                        No Image
                      </span>
                    )}
                  </div>

                  <div className="space-y-3 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-bold">{product.name}</h3>

                      <span
                        className={`rounded-full px-2 py-1 text-xs ${
                          product.is_active
                            ? "bg-green-100 text-green-700"
                            : "bg-gray-100 text-gray-600"
                        }`}
                      >
                        {product.is_active ? "Active" : "Inactive"}
                      </span>
                    </div>

                    <p className="text-sm text-gray-500">
                      {product.category || "Uncategorized"}
                    </p>

                    <div className="flex justify-between font-semibold">
                      <span>SAR {Number(product.price).toFixed(2)}</span>
                      <span>Stock: {product.stock}</span>
                    </div>

                    {product.description && (
                      <p className="text-sm text-gray-600">
                        {product.description}
                      </p>
                    )}

                    {isOwner && (
                      <div className="flex gap-2 pt-2">
                        <button
                          onClick={() => startEdit(product)}
                          className="flex-1 rounded-lg bg-[#7b263d] px-3 py-2 text-sm font-semibold text-white"
                        >
                          Edit
                        </button>

                        <button
                          onClick={() => deleteProduct(product)}
                          className="flex-1 rounded-lg border border-red-300 px-3 py-2 text-sm font-semibold text-red-600"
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

      </div>
    </main>
  );
}
