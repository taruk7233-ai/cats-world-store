
"use client";

import { useEffect, useState } from "react";
import { createClient } from "@supabase/supabase-js";

const OWNER_ID = "d6d7f71f-92e7-4caa-a3cb-b09c9590b70a";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

type Product = {
  id: number;
  name: string;
  description: string | null;
  price: number;
  image_url: string | null;
  category: string | null;
  stock: number;
  is_active: boolean;
};

type Category = {
  id: number;
  name: string;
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
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("All");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [isOwner, setIsOwner] = useState(false);
  const [imageFile, setImageFile] = useState<File | null>(null);

  const [categoryName, setCategoryName] = useState("");
  const [editingCategoryId, setEditingCategoryId] = useState<number | null>(null);
  const [categorySaving, setCategorySaving] = useState(false);
  const [showCategories, setShowCategories] = useState(false);
  const [deletingCategory, setDeletingCategory] = useState<Category | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  useEffect(() => {
    initialize();
  }, []);

  async function initialize() {
    setLoading(true);

    const { data: userData } = await supabase.auth.getUser();

    if (userData.user?.id === OWNER_ID) {
      setIsOwner(true);
    } else {
      setMessage("Only the Owner can manage products and categories.");
    }

    await Promise.all([loadProducts(), loadCategories()]);
    setLoading(false);
  }

  async function loadProducts() {
    const { data, error } = await supabase
      .from("products")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      setMessage("Products loading failed: " + error.message);
      return;
    }

    setProducts(data || []);
  }

  async function loadCategories() {
    const { data, error } = await supabase
      .from("product_categories")
      .select("*")
      .order("name");

    if (error) {
      setMessage("Categories loading failed: " + error.message);
      return;
    }

    setCategories(data || []);
  }

  function updateForm(field: string, value: string | boolean) {
    setForm((previous) => ({ ...previous, [field]: value }));
  }

  function resetForm() {
    setForm(emptyForm);
    setEditingId(null);
    setImageFile(null);
  }

  function editProduct(product: Product) {
    setEditingId(product.id);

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
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function uploadImage() {
    if (!imageFile) return form.image_url;

    const extension = imageFile.name.split(".").pop() || "jpg";
    const fileName = `${Date.now()}-${Math.random()
      .toString(36)
      .slice(2)}.${extension}`;

    const { error } = await supabase.storage
      .from("product-images")
      .upload(fileName, imageFile, { upsert: false });

    if (error) throw error;

    const { data } = supabase.storage
      .from("product-images")
      .getPublicUrl(fileName);

    return data.publicUrl;
  }

  async function saveProduct(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (!isOwner) return;

    if (!form.name.trim() || !form.price || !form.category) {
      setMessage("Please fill in Product Name, Price and Category.");
      return;
    }

    setSaving(true);
    setMessage("");

    try {
      const imageUrl = await uploadImage();

      const productData = {
        name: form.name.trim(),
        description: form.description.trim(),
        price: Number(form.price),
        image_url: imageUrl,
        category: form.category,
        stock: Number(form.stock),
        is_active: form.is_active,
        updated_at: new Date().toISOString(),
      };

      const result = editingId
        ? await supabase.from("products").update(productData).eq("id", editingId)
        : await supabase.from("products").insert(productData);

      if (result.error) throw result.error;

      setMessage(
        editingId
          ? "Product updated successfully!"
          : "Product added successfully!"
      );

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
    if (!confirm(`Delete "${product.name}" permanently?`)) return;

    const { error } = await supabase
      .from("products")
      .delete()
      .eq("id", product.id);

    if (error) {
      setMessage("Delete failed: " + error.message);
      return;
    }

    setMessage("Product deleted successfully.");
    await loadProducts();
  }

  async function saveCategory() {
    if (!isOwner || !categoryName.trim()) {
      setMessage("Please enter a category name.");
      return;
    }

    setCategorySaving(true);
    setMessage("");

    const cleanName = categoryName.trim();

    if (
      categories.some(
        (category) =>
          category.name.toLowerCase() === cleanName.toLowerCase() &&
          category.id !== editingCategoryId
      )
    ) {
      setMessage("This category already exists.");
      setCategorySaving(false);
      return;
    }

    if (editingCategoryId) {
      const oldCategory = categories.find(
        (category) => category.id === editingCategoryId
      );

      if (!oldCategory) {
        setCategorySaving(false);
        return;
      }

      const { error: productError } = await supabase
        .from("products")
        .update({ category: cleanName })
        .eq("category", oldCategory.name);

      if (productError) {
        setMessage("Could not update products: " + productError.message);
        setCategorySaving(false);
        return;
      }

      const { error } = await supabase
        .from("product_categories")
        .update({ name: cleanName })
        .eq("id", editingCategoryId);

      if (error) {
        setMessage("Category update failed: " + error.message);
      } else {
        setMessage("Category renamed successfully.");
      }
    } else {
      const { error } = await supabase
        .from("product_categories")
        .insert({ name: cleanName });

      if (error) {
        setMessage("Category add failed: " + error.message);
      } else {
        setMessage("New category added successfully.");
      }
    }

    setCategoryName("");
    setEditingCategoryId(null);

    await Promise.all([loadCategories(), loadProducts()]);
    setCategorySaving(false);
  }

  async function confirmDeleteCategory() {
    if (!deletingCategory || !isOwner) return;

    const category = deletingCategory;

    const usedCount = products.filter(
      (product) => product.category === category.name
    ).length;

    if (usedCount > 0) {
      setMessage(
        `Cannot delete "${category.name}". ${usedCount} product(s) still use this category. Reassign those products first.`
      );
      setDeletingCategory(null);
      return;
    }

    setDeleteLoading(true);

    const { error } = await supabase
      .from("product_categories")
      .delete()
      .eq("id", category.id);

    if (error) {
      setMessage("Category delete failed: " + error.message);
    } else {
      setMessage("Category deleted successfully.");
      if (editingCategoryId === category.id) {
        setEditingCategoryId(null);
        setCategoryName("");
      }
      await loadCategories();
    }

    setDeleteLoading(false);
    setDeletingCategory(null);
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

  if (loading) {
    return (
      <main className="min-h-screen bg-[#faf7f2] flex items-center justify-center">
        <p className="text-[#741c35] font-semibold">Loading Products...</p>
      </main>
    );
  }

  if (!isOwner) {
    return (
      <main className="min-h-screen bg-[#faf7f2] p-8">
        <p className="text-red-700">{message || "Access denied."}</p>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#faf7f2] p-4 md:p-8 text-[#302329]">
      <div className="max-w-7xl mx-auto space-y-7">

        <header className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <p className="text-xs tracking-[0.25em] text-[#9b6574] font-bold">
              CAT’S WORLD • STORE CONTROL
            </p>
            <h1 className="text-3xl md:text-4xl font-bold text-[#741c35] mt-2">
              Products Management
            </h1>
            <p className="text-sm text-gray-500 mt-2">
              Manage your products, prices, images and categories.
            </p>
          </div>

          <button
            onClick={() => setShowCategories(!showCategories)}
            className="rounded-xl bg-[#741c35] text-white px-5 py-3 font-semibold hover:bg-[#571326] transition"
          >
            {showCategories ? "Close Category Manager" : "Manage Categories"}
          </button>
        </header>

        {message && (
          <div className="rounded-xl border border-[#ead6dc] bg-white p-4 text-sm text-[#741c35]">
            {message}
            <button
              onClick={() => setMessage("")}
              className="float-right font-bold"
            >
              ✕
            </button>
          </div>
        )}

        {showCategories && (
          <section className="rounded-2xl bg-white border border-[#eee3e5] shadow-sm p-5 md:p-7 space-y-5">
            <div>
              <h2 className="text-xl font-bold text-[#741c35]">
                Category Management
              </h2>
              <p className="text-sm text-gray-500 mt-1">
                Add, rename or remove your store categories.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <input
                value={categoryName}
                onChange={(e) => setCategoryName(e.target.value)}
                placeholder="Enter category name"
                className="flex-1 rounded-xl border border-gray-200 px-4 py-3 outline-none focus:border-[#741c35]"
              />

              <button
                onClick={saveCategory}
                disabled={categorySaving}
                className="rounded-xl bg-[#741c35] text-white px-6 py-3 font-semibold disabled:opacity-50"
              >
                {categorySaving
                  ? "Saving..."
                  : editingCategoryId
                  ? "Save Changes"
                  : "Add Category"}
              </button>

              {editingCategoryId && (
                <button
                  onClick={() => {
                    setEditingCategoryId(null);
                    setCategoryName("");
                  }}
                  className="rounded-xl border px-5 py-3"
                >
                  Cancel
                </button>
              )}
            </div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {categories.map((category) => {
                const count = products.filter(
                  (product) => product.category === category.name
                ).length;

                return (
                  <div
                    key={category.id}
                    className="rounded-xl border border-[#eee3e5] p-4 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold truncate">{category.name}</p>
                      <p className="text-xs text-gray-500 mt-1">
                        {count} product(s)
                      </p>
                    </div>

                    <div className="flex gap-2 shrink-0">
                      <button
                        onClick={() => {
                          setEditingCategoryId(category.id);
                          setCategoryName(category.name);
                        }}
                        title="Edit category"
                        aria-label={`Edit ${category.name}`}
                        className="w-9 h-9 flex items-center justify-center rounded-lg bg-[#f5e9ed] text-[#741c35] hover:bg-[#ead6dc] transition"
                      >
                        <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M12 20h9" />
                          <path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L8 18l-4 1 1-4Z" />
                        </svg>
                      </button>

                      <button
                        onClick={() => setDeletingCategory(category)}
                        title="Delete category"
                        aria-label={`Delete ${category.name}`}
                        className="w-9 h-9 flex items-center justify-center rounded-lg bg-red-50 text-red-600 hover:bg-red-100 transition"
                      >
                        <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M3 6h18" />
                          <path d="M8 6V4h8v2" />
                          <path d="m19 6-1 14H6L5 6" />
                          <path d="M10 11v5M14 11v5" />
                        </svg>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        <section className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[
            { label: "Total Products", value: products.length },
            { label: "Active Products", value: products.filter((p) => p.is_active).length },
            { label: "Inactive Products", value: products.filter((p) => !p.is_active).length },
            { label: "Categories", value: categories.length },
          ].map((stat) => (
            <div
              key={stat.label}
              className="bg-white rounded-2xl border border-[#eee3e5] p-5 shadow-sm"
            >
              <p className="text-xs text-gray-500">{stat.label}</p>
              <p className="text-2xl md:text-3xl font-bold text-[#741c35] mt-2">
                {stat.value}
              </p>
            </div>
          ))}
        </section>

        <section className="bg-white rounded-2xl border border-[#eee3e5] shadow-sm p-5 md:p-7">
          <div className="mb-6">
            <h2 className="text-xl font-bold text-[#741c35]">
              {editingId ? "Edit Product" : "Add New Product"}
            </h2>
            <p className="text-sm text-gray-500 mt-1">
              Add product details and upload a product image.
            </p>
          </div>

          <form onSubmit={saveProduct} className="grid md:grid-cols-2 gap-5">
            <div>
              <label className="block text-sm font-semibold mb-2">Product Name *</label>
              <input
                required
                value={form.name}
                onChange={(e) => updateForm("name", e.target.value)}
                placeholder="Example: Luxury Cat Collar"
                className="w-full rounded-xl border border-gray-200 px-4 py-3 outline-none focus:border-[#741c35]"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold mb-2">Category *</label>
              <select
                required
                value={form.category}
                onChange={(e) => updateForm("category", e.target.value)}
                className="w-full rounded-xl border border-gray-200 px-4 py-3 bg-white outline-none focus:border-[#741c35]"
              >
                <option value="">Select Category</option>
                {categories.map((category) => (
                  <option key={category.id} value={category.name}>
                    {category.name}
                  </option>
                ))}
              </select>
              {categories.length === 0 && (
                <p className="text-xs text-red-600 mt-2">
                  Add a category using Manage Categories first.
                </p>
              )}
            </div>

            <div>
              <label className="block text-sm font-semibold mb-2">Price (SAR) *</label>
              <input
                required
                type="number"
                min="0"
                step="0.01"
                value={form.price}
                onChange={(e) => updateForm("price", e.target.value)}
                placeholder="35"
                className="w-full rounded-xl border border-gray-200 px-4 py-3 outline-none focus:border-[#741c35]"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold mb-2">Stock Quantity</label>
              <input
                type="number"
                min="0"
                value={form.stock}
                onChange={(e) => updateForm("stock", e.target.value)}
                className="w-full rounded-xl border border-gray-200 px-4 py-3 outline-none focus:border-[#741c35]"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-sm font-semibold mb-2">Description</label>
              <textarea
                rows={3}
                value={form.description}
                onChange={(e) => updateForm("description", e.target.value)}
                placeholder="Write a short product description..."
                className="w-full rounded-xl border border-gray-200 px-4 py-3 outline-none focus:border-[#741c35]"
              />
            </div>

            <div className="md:col-span-2 rounded-xl bg-[#faf7f2] p-4 space-y-4">
              <div>
                <p className="font-semibold text-sm">Product Image</p>
                <p className="text-xs text-gray-500 mt-1">
                  Upload from your device or enter a direct image URL.
                </p>
              </div>

              <input
                type="file"
                accept="image/*"
                onChange={(e) => setImageFile(e.target.files?.[0] || null)}
                className="w-full text-sm"
              />

              <div className="text-center text-xs text-gray-400 font-semibold">
                OR
              </div>

              <input
                value={form.image_url}
                onChange={(e) => {
                  updateForm("image_url", e.target.value);
                  setImageFile(null);
                }}
                placeholder="https://example.com/image.jpg"
                className="w-full rounded-xl border border-gray-200 px-4 py-3 outline-none focus:border-[#741c35]"
              />

              {(imageFile || form.image_url) && (
                <div className="flex items-center gap-3">
                  <img
                    src={imageFile ? URL.createObjectURL(imageFile) : form.image_url}
                    alt="Product preview"
                    className="w-20 h-20 rounded-xl object-cover border"
                  />
                  <p className="text-xs text-gray-500">
                    {imageFile ? imageFile.name : "Image URL preview"}
                  </p>
                </div>
              )}
            </div>

            <div className="md:col-span-2 flex items-center gap-3">
              <input
                id="active"
                type="checkbox"
                checked={form.is_active}
                onChange={(e) => updateForm("is_active", e.target.checked)}
                className="w-4 h-4 accent-[#741c35]"
              />
              <label htmlFor="active" className="text-sm font-semibold">
                Active — visible in the store
              </label>
            </div>

            <div className="md:col-span-2 flex flex-col sm:flex-row gap-3 pt-2">
              <button
                type="submit"
                disabled={saving || categories.length === 0}
                className="rounded-xl bg-[#741c35] text-white px-7 py-3 font-bold hover:bg-[#571326] disabled:opacity-50"
              >
                {saving
                  ? "Saving..."
                  : editingId
                  ? "Save Product Changes"
                  : "Add Product"}
              </button>

              {editingId && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="rounded-xl border border-gray-200 px-7 py-3 font-semibold"
                >
                  Cancel Edit
                </button>
              )}
            </div>
          </form>
        </section>

        <section className="space-y-4">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
            <div>
              <h2 className="text-xl font-bold text-[#741c35]">Your Products</h2>
              <p className="text-sm text-gray-500">
                {filteredProducts.length} product(s) found
              </p>
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search products..."
                className="rounded-xl border border-gray-200 bg-white px-4 py-3 outline-none focus:border-[#741c35]"
              />
              <select
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
                className="rounded-xl border border-gray-200 bg-white px-4 py-3"
              >
                <option>All</option>
                <option>Active</option>
                <option>Inactive</option>
              </select>
            </div>
          </div>

          {filteredProducts.length === 0 ? (
            <div className="rounded-2xl bg-white border border-[#eee3e5] p-10 text-center text-gray-500">
              No products found.
            </div>
          ) : (
            <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-5">
              {filteredProducts.map((product) => (
                <article
                  key={product.id}
                  className="bg-white rounded-2xl border border-[#eee3e5] shadow-sm overflow-hidden"
                >
                  {product.image_url ? (
                    <img
                      src={product.image_url}
                      alt={product.name}
                      className="w-full h-48 object-cover bg-[#faf7f2]"
                    />
                  ) : (
                    <div className="w-full h-48 bg-[#f4ecee] flex items-center justify-center text-[#a77b87]">
                      No Image
                    </div>
                  )}

                  <div className="p-5 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-bold text-lg">{product.name}</h3>
                      <span
                        className={`text-xs rounded-full px-3 py-1 font-semibold ${
                          product.is_active
                            ? "bg-green-50 text-green-700"
                            : "bg-gray-100 text-gray-500"
                        }`}
                      >
                        {product.is_active ? "Active" : "Inactive"}
                      </span>
                    </div>

                    <p className="text-xs text-[#9b6574] font-semibold">
                      {product.category || "Uncategorized"}
                    </p>

                    <p className="text-sm text-gray-500 line-clamp-2 min-h-10">
                      {product.description || "No description added."}
                    </p>

                    <div className="flex items-center justify-between border-t border-gray-100 pt-3">
                      <div>
                        <p className="text-xl font-bold text-[#741c35]">
                          SAR {Number(product.price).toFixed(2)}
                        </p>
                        <p className="text-xs text-gray-500">
                          Stock: {product.stock}
                        </p>
                      </div>

                      <div className="flex gap-2">
                        <button
                          onClick={() => editProduct(product)}
                          className="rounded-lg bg-[#f5e9ed] text-[#741c35] px-3 py-2 text-sm font-semibold"
                        >
                          Edit
                        </button>
                        <button
                          onClick={() => deleteProduct(product)}
                          className="rounded-lg bg-red-50 text-red-600 px-3 py-2 text-sm font-semibold"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>

      {deletingCategory && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4"
          onClick={() => !deleteLoading && setDeletingCategory(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-category-title"
            className="w-full max-w-md rounded-3xl bg-white p-6 md:p-8 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-red-50 text-red-600">
              <svg
                viewBox="0 0 24 24"
                className="h-8 w-8"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.7"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M3 6h18" />
                <path d="M8 6V4h8v2" />
                <path d="m19 6-1 14H6L5 6" />
                <path d="M10 11v5M14 11v5" />
              </svg>
            </div>

            <h2
              id="delete-category-title"
              className="mt-5 text-center text-xl font-bold text-[#302329]"
            >
              Delete Category?
            </h2>

            <p className="mt-3 text-center text-sm leading-6 text-gray-500">
              Are you sure you want to permanently delete{" "}
              <span className="font-bold text-[#741c35]">
                {deletingCategory.name}
              </span>
              ? This action cannot be undone.
            </p>

            <div className="mt-7 flex flex-col-reverse sm:flex-row gap-3">
              <button
                type="button"
                disabled={deleteLoading}
                onClick={() => setDeletingCategory(null)}
                className="flex-1 rounded-xl border border-gray-200 px-5 py-3 font-semibold text-gray-600 hover:bg-gray-50 disabled:opacity-50"
              >
                Cancel
              </button>

              <button
                type="button"
                disabled={deleteLoading}
                onClick={confirmDeleteCategory}
                className="flex-1 rounded-xl bg-red-600 px-5 py-3 font-semibold text-white hover:bg-red-700 disabled:opacity-50"
              >
                {deleteLoading ? "Deleting..." : "Delete Permanently"}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
