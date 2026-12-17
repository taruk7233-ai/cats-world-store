
"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { createClient } from "@supabase/supabase-js";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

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
};

type Category = {
  id: number;
  name: string;
};

type StaffRole = "owner" | "full_admin" | "manager" | "moderator";

export default function ProductsPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("All");
  const [userRole, setUserRole] = useState<StaffRole | null>(null);

  const [productModal, setProductModal] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [deleteProduct, setDeleteProduct] = useState<Product | null>(null);

  const [name, setName] = useState("");
  const [category, setCategory] = useState("");
  const [price, setPrice] = useState("");
  const [stock, setStock] = useState("0");
  const [description, setDescription] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [active, setActive] = useState(true);

  const [categoryModal, setCategoryModal] = useState(false);
  const [categoryName, setCategoryName] = useState("");
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [deleteCategory, setDeleteCategory] = useState<Category | null>(null);

  const canManageProducts =
    userRole === "owner" ||
    userRole === "full_admin" ||
    userRole === "manager";

  useEffect(() => {
    initialize();
  }, []);

  async function initialize() {
    setLoading(true);
    setMessage("");

    const { data: authData, error: authError } =
      await supabase.auth.getUser();

    const user = authData.user;

    if (authError || !user) {
      setMessage("Please log in to your admin account.");
      setLoading(false);
      return;
    }

    let role: StaffRole | null = null;

    if (user.id === OWNER_ID) {
      role = "owner";
    } else {
      const { data: staffData, error: staffError } = await supabase
        .from("staff_roles")
        .select("role")
        .eq("user_id", user.id)
        .maybeSingle();

      if (staffError) {
        setMessage("Could not verify your staff permissions.");
        setLoading(false);
        return;
      }

      const foundRole = staffData?.role;

      if (
        foundRole === "full_admin" ||
        foundRole === "manager" ||
        foundRole === "moderator"
      ) {
        role = foundRole;
      }
    }

    setUserRole(role);

    if (
      role !== "owner" &&
      role !== "full_admin" &&
      role !== "manager"
    ) {
      setLoading(false);
      return;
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
      setMessage(error.message);
      return;
    }

    setProducts((data || []) as Product[]);
  }

  async function loadCategories() {
    const { data, error } = await supabase
      .from("product_categories")
      .select("*")
      .order("name");

    if (error) {
      setMessage(error.message);
      return;
    }

    setCategories((data || []) as Category[]);
  }

  function resetProductForm() {
    setEditingProduct(null);
    setName("");
    setCategory("");
    setPrice("");
    setStock("0");
    setDescription("");
    setImageUrl("");
    setImageFile(null);
    setActive(true);
  }

  function openAddProduct() {
    resetProductForm();
    setMessage("");
    setProductModal(true);
  }

  function openEditProduct(product: Product) {
    setEditingProduct(product);
    setName(product.name);
    setCategory(product.category || "");
    setPrice(String(product.price));
    setStock(String(product.stock));
    setDescription(product.description || "");
    setImageUrl(product.image_url || "");
    setImageFile(null);
    setActive(product.is_active);
    setMessage("");
    setProductModal(true);
  }

  async function saveProduct(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!canManageProducts) return;

    if (
      !name.trim() ||
      !category ||
      price === "" ||
      !Number.isFinite(Number(price)) ||
      Number(price) < 0
    ) {
      setMessage("Please complete all required fields correctly.");
      return;
    }

    if (stock !== "" && (!Number.isFinite(Number(stock)) || Number(stock) < 0)) {
      setMessage("Please enter a valid stock quantity.");
      return;
    }

    setSaving(true);
    setMessage("");

    let finalImageUrl = imageUrl.trim();

    if (imageFile) {
      if (!imageFile.type.startsWith("image/")) {
        setMessage("Please select a valid image file.");
        setSaving(false);
        return;
      }

      if (imageFile.size > 5 * 1024 * 1024) {
        setMessage("Image size must be 5 MB or less.");
        setSaving(false);
        return;
      }

      const extension = imageFile.name.split(".").pop() || "jpg";
      const fileName = `${Date.now()}-${Math.random()
        .toString(36)
        .slice(2)}.${extension}`;

      const { error: uploadError } = await supabase.storage
        .from("product-images")
        .upload(fileName, imageFile, {
          cacheControl: "3600",
          upsert: false,
        });

      if (uploadError) {
        setMessage(`Image upload failed: ${uploadError.message}`);
        setSaving(false);
        return;
      }

      const { data: publicData } = supabase.storage
        .from("product-images")
        .getPublicUrl(fileName);

      finalImageUrl = publicData.publicUrl;
    }

    const productData = {
      name: name.trim(),
      category,
      price: Number(price),
      stock: Math.max(0, Number(stock) || 0),
      description: description.trim(),
      image_url: finalImageUrl || null,
      is_active: active,
      updated_at: new Date().toISOString(),
    };

    const result = editingProduct
      ? await supabase
          .from("products")
          .update(productData)
          .eq("id", editingProduct.id)
      : await supabase.from("products").insert(productData);

    if (result.error) {
      setMessage(result.error.message);
      setSaving(false);
      return;
    }

    await loadProducts();

    const wasEditing = !!editingProduct;

    setProductModal(false);
    resetProductForm();
    setMessage(
      wasEditing
        ? "Product updated successfully."
        : "Product added successfully."
    );
    setSaving(false);
  }

  async function confirmDeleteProduct() {
    if (!deleteProduct || !canManageProducts) return;

    setSaving(true);

    const { error } = await supabase
      .from("products")
      .delete()
      .eq("id", deleteProduct.id);

    if (error) {
      setMessage(error.message);
    } else {
      setProducts((current) =>
        current.filter((item) => item.id !== deleteProduct.id)
      );
      setMessage("Product deleted successfully.");
    }

    setDeleteProduct(null);
    setSaving(false);
  }

  function openAddCategory() {
    setEditingCategory(null);
    setCategoryName("");
    setMessage("");
    setCategoryModal(true);
  }

  function openRenameCategory(item: Category) {
    setEditingCategory(item);
    setCategoryName(item.name);
    setCategoryModal(true);
  }

  async function saveCategory(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!canManageProducts) return;

    const newName = categoryName.trim();

    if (!newName) {
      setMessage("Please enter a category name.");
      return;
    }

    const duplicate = categories.some(
      (item) =>
        item.name.toLowerCase() === newName.toLowerCase() &&
        item.id !== editingCategory?.id
    );

    if (duplicate) {
      setMessage("This category already exists.");
      return;
    }

    setSaving(true);
    setMessage("");

    if (editingCategory) {
      const oldName = editingCategory.name;

      const { error: productError } = await supabase
        .from("products")
        .update({ category: newName })
        .eq("category", oldName);

      if (productError) {
        setMessage(productError.message);
        setSaving(false);
        return;
      }

      const { error } = await supabase
        .from("product_categories")
        .update({ name: newName })
        .eq("id", editingCategory.id);

      if (error) {
        setMessage(error.message);
      } else {
        setMessage("Category renamed successfully.");
      }
    } else {
      const { error } = await supabase
        .from("product_categories")
        .insert({ name: newName });

      if (error) {
        setMessage(error.message);
      } else {
        setMessage("Category added successfully.");
      }
    }

    await Promise.all([loadCategories(), loadProducts()]);
    setCategoryModal(false);
    setEditingCategory(null);
    setCategoryName("");
    setSaving(false);
  }

  async function confirmDeleteCategory() {
    if (!deleteCategory || !canManageProducts) return;

    const used = products.some(
      (product) => product.category === deleteCategory.name
    );

    if (used) {
      setMessage("This category has products. Move or remove them first.");
      setDeleteCategory(null);
      return;
    }

    setSaving(true);

    const { error } = await supabase
      .from("product_categories")
      .delete()
      .eq("id", deleteCategory.id);

    if (error) {
      setMessage(error.message);
    } else {
      setCategories((current) =>
        current.filter((item) => item.id !== deleteCategory.id)
      );
      setMessage("Category deleted successfully.");
    }

    setDeleteCategory(null);
    setSaving(false);
  }

  const filteredProducts = useMemo(() => {
    return products.filter((product) => {
      const matchesSearch =
        product.name.toLowerCase().includes(search.toLowerCase()) ||
        (product.category || "")
          .toLowerCase()
          .includes(search.toLowerCase());

      const matchesFilter =
        filter === "All" ||
        (filter === "Active" && product.is_active) ||
        (filter === "Inactive" && !product.is_active);

      return matchesSearch && matchesFilter;
    });
  }, [products, search, filter]);

  const activeCount = products.filter((item) => item.is_active).length;
  const inactiveCount = products.length - activeCount;

  const inputClass =
    "w-full rounded-xl border border-[#eadfdf] bg-white px-4 py-3 text-sm text-[#34272a] outline-none transition focus:border-[#791f39] focus:ring-2 focus:ring-[#791f39]/10";

  const buttonClass =
    "inline-flex items-center justify-center rounded-xl bg-[#751d35] px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#5d162a] disabled:cursor-not-allowed disabled:opacity-50";

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#f8f4f0]">
        <div className="text-center">
          <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-[#eadbd5] border-t-[#751d35]" />
          <p className="mt-4 text-sm text-[#765d61]">
            Checking permissions and loading products...
          </p>
        </div>
      </main>
    );
  }

  if (!canManageProducts) {
    return (
      <main className="min-h-screen bg-[#f8f4f0] p-6">
        <div className="mx-auto mt-16 max-w-lg rounded-2xl bg-white p-8 text-center shadow-sm">
          <h1 className="text-xl font-bold text-[#681a31]">
            Access Restricted
          </h1>
          <p className="mt-2 text-sm text-gray-600">
            Products Management is available only to Owner, Full Admin and Manager.
          </p>
          {message && (
            <p className="mt-3 text-xs text-red-600">{message}</p>
          )}
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#f8f4f0] px-4 py-6 text-[#34272a] sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <header className="mb-8 flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
          <div>
            <p className="mb-2 text-xs font-bold tracking-[0.22em] text-[#9b6674]">
              CAT’S WORLD • STORE CONTROL
            </p>
            <h1 className="text-3xl font-bold tracking-tight text-[#681a31]">
              Products Management
            </h1>
            <p className="mt-2 text-sm text-[#806e70]">
              Manage your products, prices, images and categories.
            </p>
            <span className="mt-3 inline-flex rounded-full bg-[#f2e5e9] px-3 py-1 text-xs font-semibold capitalize text-[#751d35]">
              Your role: {userRole?.replace("_", " ")}
            </span>
          </div>

          <button onClick={openAddProduct} className={buttonClass}>
            <span className="mr-2 text-lg">＋</span>
            Add New Product
          </button>
        </header>

        {message && (
          <div className="mb-6 flex items-center justify-between gap-3 rounded-xl border border-[#ead9dc] bg-white px-4 py-3 text-sm text-[#681a31]">
            <span>{message}</span>
            <button
              onClick={() => setMessage("")}
              className="text-lg text-[#8b6971]"
            >
              ×
            </button>
          </div>
        )}

        <section className="mb-7 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[
            { label: "Total Products", value: products.length, icon: "▣" },
            { label: "Active Products", value: activeCount, icon: "✓" },
            { label: "Inactive Products", value: inactiveCount, icon: "◷" },
            { label: "Categories", value: categories.length, icon: "▤" },
          ].map((stat) => (
            <div
              key={stat.label}
              className="rounded-2xl border border-[#eee4e0] bg-white p-4 shadow-sm sm:p-5"
            >
              <div className="mb-3 flex items-center justify-between">
                <p className="text-xs font-medium text-[#8b777a] sm:text-sm">
                  {stat.label}
                </p>
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#f8edf0] font-bold text-[#751d35]">
                  {stat.icon}
                </span>
              </div>
              <p className="text-2xl font-bold text-[#681a31]">
                {stat.value}
              </p>
            </div>
          ))}
        </section>

        <section className="mb-7 rounded-2xl border border-[#eee4e0] bg-white p-5 shadow-sm">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-lg font-bold text-[#681a31]">
                Category Management
              </h2>
              <p className="mt-1 text-xs text-[#8b777a]">
                Add, rename or remove product categories.
              </p>
            </div>

            <button onClick={openAddCategory} className={buttonClass}>
              <span className="mr-2 text-lg">＋</span>
              Manage Categories
            </button>
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            {categories.map((item) => (
              <span
                key={item.id}
                className="rounded-full border border-[#eee1e3] bg-[#fcf8f7] px-3 py-1.5 text-xs text-[#765d61]"
              >
                {item.name}
              </span>
            ))}
          </div>
        </section>

        <section className="overflow-hidden rounded-2xl border border-[#eee4e0] bg-white shadow-sm">
          <div className="border-b border-[#f0e8e5] p-5">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div>
                <h2 className="text-lg font-bold text-[#681a31]">
                  Your Products
                </h2>
                <p className="mt-1 text-xs text-[#8b777a]">
                  {filteredProducts.length} product(s) found
                </p>
              </div>

              <div className="flex flex-col gap-3 sm:flex-row">
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search products..."
                  className={`${inputClass} sm:w-56`}
                />

                <select
                  value={filter}
                  onChange={(e) => setFilter(e.target.value)}
                  className={`${inputClass} sm:w-36`}
                >
                  <option>All</option>
                  <option>Active</option>
                  <option>Inactive</option>
                </select>
              </div>
            </div>
          </div>

          {filteredProducts.length === 0 ? (
            <div className="px-5 py-16 text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#f8edf0] text-2xl text-[#751d35]">
                ▣
              </div>
              <h3 className="mt-4 font-semibold text-[#681a31]">
                No products found
              </h3>
              <p className="mt-1 text-sm text-[#8b777a]">
                Add a new product or change your search.
              </p>
              <button
                onClick={openAddProduct}
                className={`${buttonClass} mt-5`}
              >
                Add New Product
              </button>
            </div>
          ) : (
            <div className="divide-y divide-[#f1e9e6]">
              {filteredProducts.map((product) => (
                <article
                  key={product.id}
                  className="flex flex-col gap-4 p-4 transition hover:bg-[#fdfafa] sm:flex-row sm:items-center sm:p-5"
                >
                  <div className="flex min-w-0 flex-1 items-center gap-4">
                    <div className="h-20 w-20 shrink-0 overflow-hidden rounded-xl border border-[#eee4e0] bg-[#f8f4f0]">
                      {product.image_url ? (
                        <img
                          src={product.image_url}
                          alt={product.name}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full items-center justify-center text-2xl text-[#b99ca3]">
                          ♡
                        </div>
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="truncate font-bold text-[#492a32]">
                          {product.name}
                        </h3>
                        <span
                          className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${
                            product.is_active
                              ? "bg-[#eaf5ee] text-[#32734b]"
                              : "bg-[#f4eeee] text-[#896d72]"
                          }`}
                        >
                          {product.is_active ? "ACTIVE" : "INACTIVE"}
                        </span>
                      </div>

                      <p className="mt-1 text-xs text-[#8b777a]">
                        {product.category || "Uncategorized"}
                      </p>

                      {product.description && (
                        <p className="mt-1 line-clamp-1 text-xs text-[#99888a]">
                          {product.description}
                        </p>
                      )}

                      <div className="mt-2 flex flex-wrap items-center gap-3 text-xs">
                        <span className="font-bold text-[#751d35]">
                          SAR {Number(product.price).toFixed(2)}
                        </span>
                        <span className="text-[#8b777a]">
                          Stock: {product.stock}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 sm:justify-end">
                    <button
                      onClick={() => openEditProduct(product)}
                      className="flex-1 rounded-lg border border-[#ead9dc] px-4 py-2 text-xs font-semibold text-[#751d35] transition hover:bg-[#fbf3f5] sm:flex-none"
                    >
                      Edit
                    </button>
                    <button
                      onClick={() => setDeleteProduct(product)}
                      className="flex-1 rounded-lg border border-[#f0dede] px-4 py-2 text-xs font-semibold text-[#a04444] transition hover:bg-[#fff3f3] sm:flex-none"
                    >
                      Delete
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>

      {productModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#24151a]/60 p-3 backdrop-blur-sm sm:p-6"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && !saving) {
              setProductModal(false);
            }
          }}
        >
          <div className="my-auto w-full max-w-2xl overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#f0e8e5] px-5 py-4 sm:px-7">
              <div>
                <p className="text-[10px] font-bold tracking-[0.2em] text-[#a06b79]">
                  CAT’S WORLD
                </p>
                <h2 className="mt-1 text-xl font-bold text-[#681a31]">
                  {editingProduct ? "Edit Product" : "Add New Product"}
                </h2>
              </div>

              <button
                type="button"
                disabled={saving}
                onClick={() => setProductModal(false)}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-[#f8f2f0] text-xl text-[#765d61] hover:bg-[#f0e6e4]"
              >
                ×
              </button>
            </div>

            <form onSubmit={saveProduct} className="space-y-5 p-5 sm:p-7">
              <div>
                <label className="mb-2 block text-sm font-semibold text-[#51363c]">
                  Product Name *
                </label>
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Enter product name"
                  className={inputClass}
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-2 block text-sm font-semibold text-[#51363c]">
                    Category *
                  </label>
                  <select
                    required
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className={inputClass}
                  >
                    <option value="">Select Category</option>
                    {categories.map((item) => (
                      <option key={item.id} value={item.name}>
                        {item.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-2 block text-sm font-semibold text-[#51363c]">
                    Price (SAR) *
                  </label>
                  <input
                    required
                    type="number"
                    min="0"
                    step="0.01"
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    placeholder="0.00"
                    className={inputClass}
                  />
                </div>
              </div>

              <div>
                <label className="mb-2 block text-sm font-semibold text-[#51363c]">
                  Stock Quantity
                </label>
                <input
                  type="number"
                  min="0"
                  value={stock}
                  onChange={(e) => setStock(e.target.value)}
                  placeholder="0"
                  className={inputClass}
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-semibold text-[#51363c]">
                  Description
                </label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Write a short product description..."
                  className={inputClass}
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-semibold text-[#51363c]">
                  Product Image
                </label>

                <div className="rounded-xl border border-dashed border-[#d9c4c8] bg-[#fcf8f7] p-4">
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) =>
                      setImageFile(e.target.files?.[0] || null)
                    }
                    className="w-full text-sm text-[#765d61] file:mr-3 file:rounded-lg file:border-0 file:bg-[#751d35] file:px-4 file:py-2 file:text-xs file:font-semibold file:text-white"
                  />

                  <p className="mt-2 text-xs text-[#9a8589]">
                    Upload an image from your device. Maximum 5 MB.
                  </p>

                  {imageFile && (
                    <p className="mt-2 break-all text-xs font-medium text-[#32734b]">
                      Selected: {imageFile.name}
                    </p>
                  )}

                  <div className="my-4 flex items-center gap-3">
                    <div className="h-px flex-1 bg-[#eadfdf]" />
                    <span className="text-[10px] font-bold text-[#a38e92]">
                      OR
                    </span>
                    <div className="h-px flex-1 bg-[#eadfdf]" />
                  </div>

                  <label className="mb-2 block text-xs font-semibold text-[#51363c]">
                    Direct Image URL
                  </label>
                  <input
                    type="url"
                    value={imageUrl}
                    onChange={(e) => {
                      setImageUrl(e.target.value);
                      setImageFile(null);
                    }}
                    placeholder="https://example.com/image.jpg"
                    className={inputClass}
                  />

                  {imageUrl && !imageFile && (
                    <div className="mt-3">
                      <img
                        src={imageUrl}
                        alt="Product preview"
                        className="h-24 w-24 rounded-xl border border-[#eadfdf] object-cover"
                      />
                    </div>
                  )}
                </div>
              </div>

              <label className="flex cursor-pointer items-center gap-3 rounded-xl bg-[#f8f4f0] p-4">
                <input
                  type="checkbox"
                  checked={active}
                  onChange={(e) => setActive(e.target.checked)}
                  className="h-4 w-4 accent-[#751d35]"
                />
                <span>
                  <span className="block text-sm font-semibold text-[#51363c]">
                    Active — visible in the store
                  </span>
                  <span className="mt-1 block text-xs text-[#9a8589]">
                    Turn off to hide this product from customers.
                  </span>
                </span>
              </label>

              {message && (
                <p className="rounded-lg bg-[#fff2f2] p-3 text-xs text-[#a04444]">
                  {message}
                </p>
              )}

              <div className="flex flex-col-reverse gap-3 border-t border-[#f0e8e5] pt-5 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => setProductModal(false)}
                  className="rounded-xl border border-[#eadfdf] px-5 py-3 text-sm font-semibold text-[#765d61] hover:bg-[#faf6f5]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className={buttonClass}
                >
                  {saving
                    ? "Saving..."
                    : editingProduct
                    ? "Save Changes"
                    : "Add Product"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {categoryModal && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center overflow-y-auto bg-[#24151a]/60 p-3 backdrop-blur-sm sm:p-6">
          <div className="my-auto w-full max-w-xl overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#f0e8e5] p-5">
              <div>
                <p className="text-[10px] font-bold tracking-[0.2em] text-[#a06b79]">
                  STORE ORGANIZATION
                </p>
                <h2 className="mt-1 text-xl font-bold text-[#681a31]">
                  Manage Categories
                </h2>
              </div>
              <button
                onClick={() => {
                  setCategoryModal(false);
                  setEditingCategory(null);
                  setCategoryName("");
                }}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-[#f8f2f0] text-xl text-[#765d61]"
              >
                ×
              </button>
            </div>

            <div className="p-5">
              <form
                onSubmit={saveCategory}
                className="mb-5 flex flex-col gap-3 sm:flex-row"
              >
                <input
                  required
                  value={categoryName}
                  onChange={(e) => setCategoryName(e.target.value)}
                  placeholder={
                    editingCategory
                      ? "Rename category"
                      : "Enter new category name"
                  }
                  className={`${inputClass} flex-1`}
                />
                <button
                  type="submit"
                  disabled={saving}
                  className={buttonClass}
                >
                  {saving
                    ? "Saving..."
                    : editingCategory
                    ? "Save Name"
                    : "Add Category"}
                </button>
              </form>

              {editingCategory && (
                <button
                  onClick={() => {
                    setEditingCategory(null);
                    setCategoryName("");
                  }}
                  className="mb-4 text-xs font-semibold text-[#8b777a] underline"
                >
                  Cancel rename
                </button>
              )}

              <div className="max-h-72 space-y-2 overflow-y-auto">
                {categories.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-[#eee4e0] bg-[#fcfaf9] p-3"
                  >
                    <span className="min-w-0 flex-1 break-words text-sm font-medium text-[#51363c]">
                      {item.name}
                    </span>

                    <div className="flex shrink-0 items-center gap-2">
                      <button
                        onClick={() => openRenameCategory(item)}
                        title="Rename category"
                        className="rounded-lg border border-[#ead9dc] px-3 py-2 text-xs font-semibold text-[#751d35] hover:bg-[#fbf3f5]"
                      >
                        Rename
                      </button>
                      <button
                        onClick={() => setDeleteCategory(item)}
                        title="Delete category"
                        className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#f0dede] text-[#a04444] hover:bg-[#fff1f1]"
                      >
                        <svg
                          viewBox="0 0 24 24"
                          className="h-4 w-4"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.8"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <path d="M3 6h18" />
                          <path d="M8 6V4h8v2" />
                          <path d="m19 6-1 14H6L5 6" />
                          <path d="M10 11v5M14 11v5" />
                        </svg>
                      </button>
                    </div>
                  </div>
                ))}

                {categories.length === 0 && (
                  <p className="py-8 text-center text-sm text-[#9a8589]">
                    No categories found.
                  </p>
                )}
              </div>
            </div>

            <div className="border-t border-[#f0e8e5] p-4 text-right">
              <button
                onClick={() => {
                  setCategoryModal(false);
                  setEditingCategory(null);
                  setCategoryName("");
                }}
                className="rounded-xl border border-[#eadfdf] px-5 py-2.5 text-sm font-semibold text-[#765d61]"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {deleteProduct && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-[#24151a]/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#fff0f0] text-xl text-[#a04444]">
              !
            </div>
            <h2 className="mt-4 text-center text-xl font-bold text-[#681a31]">
              Delete Product?
            </h2>
            <p className="mt-2 text-center text-sm leading-6 text-[#8b777a]">
              Are you sure you want to permanently delete{" "}
              <strong className="text-[#51363c]">
                {deleteProduct.name}
              </strong>
              ? This action cannot be undone.
            </p>
            <div className="mt-6 flex gap-3">
              <button
                disabled={saving}
                onClick={() => setDeleteProduct(null)}
                className="flex-1 rounded-xl border border-[#eadfdf] px-4 py-3 text-sm font-semibold text-[#765d61]"
              >
                Cancel
              </button>
              <button
                disabled={saving}
                onClick={confirmDeleteProduct}
                className="flex-1 rounded-xl bg-[#a04444] px-4 py-3 text-sm font-semibold text-white hover:bg-[#873535] disabled:opacity-50"
              >
                {saving ? "Deleting..." : "Delete Permanently"}
              </button>
            </div>
          </div>
        </div>
      )}

      {deleteCategory && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-[#24151a]/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#fff0f0] text-xl text-[#a04444]">
              !
            </div>
            <h2 className="mt-4 text-center text-xl font-bold text-[#681a31]">
              Delete Category?
            </h2>
            <p className="mt-2 text-center text-sm leading-6 text-[#8b777a]">
              Are you sure you want to permanently delete{" "}
              <strong className="text-[#51363c]">
                {deleteCategory.name}
              </strong>
              ?
            </p>
            <p className="mt-2 text-center text-xs text-[#a04444]">
              Categories assigned to products cannot be deleted.
            </p>
            <div className="mt-6 flex gap-3">
              <button
                disabled={saving}
                onClick={() => setDeleteCategory(null)}
                className="flex-1 rounded-xl border border-[#eadfdf] px-4 py-3 text-sm font-semibold text-[#765d61]"
              >
                Cancel
              </button>
              <button
                disabled={saving}
                onClick={confirmDeleteCategory}
                className="flex-1 rounded-xl bg-[#a04444] px-4 py-3 text-sm font-semibold text-white hover:bg-[#873535] disabled:opacity-50"
              >
                {saving ? "Deleting..." : "Delete Permanently"}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}

