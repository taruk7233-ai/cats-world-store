
"use client";

import { Suspense, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { createClient } from "@supabase/supabase-js";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

const products = [
  {
    id: 1,
    name: "Luxury Cat Collar",
    category: "Collars",
    price: 35,
    image: "https://images.unsplash.com/photo-1573865526739-10659fec78a5?w=1000",
    description: "Give your beloved cat a stylish look with our Luxury Cat Collar. A beautiful accessory for everyday comfort and style.",
  },
  {
    id: 2,
    name: "Cute Cat Toy",
    category: "Toys",
    price: 25,
    image: "https://images.unsplash.com/photo-1514888286974-6c03e2ca1dba?w=1000",
    description: "Keep your furry friend entertained with our Cute Cat Toy. Perfect for playful moments and daily fun.",
  },
  {
    id: 3,
    name: "Premium Cat Bed",
    category: "Accessories",
    price: 89,
    image: "https://images.unsplash.com/photo-1513360371669-4adf3dd7dff8?w=1000",
    description: "Create a cozy resting space for your cat with our Premium Cat Bed. Designed to bring comfort to your cat's daily routine.",
  },
  {
    id: 4,
    name: "Royal Cat Collection",
    category: "Clothing",
    price: 55,
    image: "https://images.unsplash.com/photo-1533738363-b7f9aef128ce?w=1000",
    description: "Discover the Royal Cat Collection and add an extra touch of elegance to your cat's wardrobe.",
  },
];

function ProductDetailsContent() {
  const params = useParams();
  const id = Number(params.id);
  const product = products.find((item) => item.id === id);

  const [quantity, setQuantity] = useState(1);
  const [logoUrl, setLogoUrl] = useState("");
  const [storeName, setStoreName] = useState("Cat’s World");
  const [cartCount, setCartCount] = useState(0);
  const [toast, setToast] = useState("");

  const relatedProducts = product
    ? [
        ...products.filter(
          (item) => item.id !== product.id && item.category === product.category
        ),
        ...products.filter(
          (item) => item.id !== product.id && item.category !== product.category
        ),
      ].slice(0, 4)
    : [];

  useEffect(() => {
    async function loadStoreIdentity() {
      const { data } = await supabase
        .from("store_settings")
        .select("logo_url, store_name")
        .eq("id", 1)
        .single();

      if (data) {
        setLogoUrl(data.logo_url || "");
        setStoreName(data.store_name || "Cat’s World");
      }
    }

    void loadStoreIdentity();

    try {
      const saved = JSON.parse(
        localStorage.getItem("cats-world-cart") || "{}"
      );

      const count = Object.values(saved).reduce(
        (sum: number, value: unknown) =>
          sum + (typeof value === "number" ? value : 0),
        0
      );

      setCartCount(count);
    } catch {
      setCartCount(0);
    }
  }, []);

  const saveCart = (goToCheckout: boolean) => {
    if (!product) return;

    try {
      const saved = JSON.parse(
        localStorage.getItem("cats-world-cart") || "{}"
      );

      const updated = {
        ...saved,
        [product.id]: (Number(saved[product.id]) || 0) + quantity,
      };

      localStorage.setItem(
        "cats-world-cart",
        JSON.stringify(updated)
      );

      setCartCount(
        Object.values(updated).reduce(
          (sum: number, value: unknown) =>
            sum + (typeof value === "number" ? value : 0),
          0
        )
      );

      window.dataLayer = window.dataLayer || [];
      window.dataLayer.push({ event: "add_to_cart", ecommerce: null });
      window.dataLayer.push({
        event: "add_to_cart",
        ecommerce: {
          currency: "SAR",
          value: product.price * quantity,
          items: [
            {
              item_id: String(product.id),
              item_name: product.name,
              item_category: product.category,
              price: product.price,
              quantity,
            },
          ],
        },
      });

      if (goToCheckout) {
        window.location.href = "/checkout";
      } else {
        setToast("✓ Product added to your cart!");
        setTimeout(() => setToast(""), 2000);
      }
    } catch (error) {
      console.error("Cart error:", error);
      setToast("Could not update cart. Please try again.");
    }
  };

  if (!product) {
    return (
      <main className="min-h-screen bg-[#fffaf4] flex flex-col items-center justify-center text-[#641e32] px-5">
        <h1 className="font-serif text-3xl">Product Not Found</h1>
        <a href="/" className="mt-5 underline">
          Return to Home
        </a>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#fffaf4] text-[#30221f]">
      <div className="bg-[#641e32] text-white text-center py-2 text-xs tracking-widest">
        FREE DELIVERY ON ORDERS OVER 199 SAR
      </div>

      <header className="sticky top-0 z-40 bg-[#fffaf4]/95 backdrop-blur border-b border-[#eadbd2]">
        <div className="max-w-7xl mx-auto px-4 py-4 flex justify-between items-center">
          <a href="/" className="flex items-center gap-3">
            {logoUrl && (
              <img
                src={logoUrl}
                alt="Store Logo"
                className="w-12 h-12 object-contain"
              />
            )}
            <div>
              <span className="text-xl sm:text-2xl font-serif font-bold text-[#641e32]">
                {storeName}
                <span className="text-[#c69b59]">.</span>
              </span>
              <p className="text-[9px] tracking-[3px] text-[#987c70]">
                PREMIUM PET STORE
              </p>
            </div>
          </a>

          <a href="/cart" className="relative text-2xl" aria-label="Shopping Cart">
            🛍️
            <span className="absolute -top-2 -right-3 bg-[#641e32] text-white rounded-full text-[10px] w-5 h-5 flex items-center justify-center">
              {cartCount}
            </span>
          </a>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-5 pt-7">
        <a href="/" className="text-sm text-[#987c70] hover:text-[#641e32]">
          ← Back to Shop
        </a>
      </div>

      <section className="max-w-7xl mx-auto px-5 py-10 md:py-16 grid md:grid-cols-2 gap-10 md:gap-16 items-start">
        <div className="bg-[#f4eae1] overflow-hidden">
          <img
            src={product.image}
            alt={product.name}
            className="w-full aspect-square object-cover"
          />
        </div>

        <div className="md:py-8">
          <p className="text-xs tracking-[4px] text-[#a77b45] font-semibold">
            {product.category.toUpperCase()}
          </p>

          <h1 className="font-serif text-3xl md:text-5xl text-[#641e32] mt-4 leading-tight">
            {product.name}
          </h1>

          <p className="text-2xl font-semibold text-[#641e32] mt-6">
            {product.price} SAR
          </p>

          <div className="border-t border-b border-[#eadbd2] py-6 mt-7">
            <h2 className="font-serif text-xl text-[#641e32]">
              Product Description
            </h2>
            <p className="text-[#806e67] leading-8 mt-3 text-sm">
              {product.description}
            </p>
          </div>

          <div className="mt-7">
            <p className="text-sm font-semibold mb-3">Quantity</p>
            <div className="flex items-center border border-[#eadbd2] w-fit">
              <button
                onClick={() => setQuantity((old) => Math.max(1, old - 1))}
                className="px-5 py-3 hover:bg-[#f4eae1]"
              >
                −
              </button>
              <span className="px-5 py-3 min-w-14 text-center">
                {quantity}
              </span>
              <button
                onClick={() => setQuantity((old) => Math.min(99, old + 1))}
                className="px-5 py-3 hover:bg-[#f4eae1]"
              >
                +
              </button>
            </div>
          </div>

          <p className="text-sm text-[#806e67] mt-5">
            Total:{" "}
            <strong className="text-[#641e32] text-lg">
              {product.price * quantity} SAR
            </strong>
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-7">
            <button
              onClick={() => saveCart(false)}
              className="bg-[#641e32] text-white py-4 text-sm tracking-widest hover:bg-[#842b45] transition"
            >
              ADD TO CART
            </button>

            <button
              onClick={() => saveCart(true)}
              className="border border-[#641e32] text-[#641e32] py-4 text-sm tracking-widest hover:bg-[#f4eae1] transition"
            >
              BUY NOW →
            </button>
          </div>

          <div className="bg-[#f4eae1] p-5 mt-8 text-sm text-[#806e67] leading-7">
            <p>✦ Premium Cat Accessories</p>
            <p>✦ Secure Order Placement</p>
            <p>✦ Cash on Delivery Available</p>
          </div>
        </div>
      </section>

      {/* Related Products */}
      {relatedProducts.length > 0 && (
        <section className="max-w-7xl mx-auto px-5 pb-16">
          <div className="text-center mb-9">
            <p className="text-xs tracking-[4px] text-[#a77b45] font-semibold">
              DISCOVER MORE
            </p>
            <h2 className="font-serif text-3xl md:text-4xl text-[#641e32] mt-3">
              You May Also Like
            </h2>
            <p className="text-sm text-[#987c70] mt-3">
              Explore more products from Cat’s World.
            </p>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 md:gap-6">
            {relatedProducts.map((item) => (
              <a
                key={item.id}
                href={`/products/${item.id}`}
                className="group bg-white border border-[#eadbd2] hover:shadow-lg transition overflow-hidden"
              >
                <div className="overflow-hidden bg-[#f4eae1]">
                  <img
                    src={item.image}
                    alt={item.name}
                    className="w-full aspect-square object-cover group-hover:scale-105 transition duration-500"
                  />
                </div>

                <div className="p-3 md:p-4">
                  <p className="text-[10px] tracking-widest text-[#a77b45] uppercase">
                    {item.category}
                  </p>
                  <h3 className="font-serif text-sm md:text-lg text-[#641e32] mt-2 group-hover:text-[#a77b45] transition">
                    {item.name}
                  </h3>
                  <p className="text-sm font-semibold text-[#641e32] mt-2">
                    {item.price} SAR
                  </p>
                  <p className="text-xs text-[#987c70] mt-3">
                    VIEW PRODUCT →
                  </p>
                </div>
              </a>
            ))}
          </div>
        </section>
      )}

      <footer className="bg-[#29171c] text-[#eadbd2] py-9 px-5 text-center">
        <h2 className="font-serif text-2xl text-white">{storeName}</h2>
        <p className="text-xs tracking-widest mt-2">PREMIUM PET STORE</p>
        <p className="text-xs mt-6">
          © 2026 Cat’s World. All rights reserved.
        </p>
      </footer>

      {toast && (
        <div className="fixed bottom-5 right-5 left-5 md:left-auto md:w-auto z-[70] bg-[#641e32] text-white px-6 py-4 shadow-xl text-sm text-center">
          {toast}
        </div>
      )}
    </main>
  );
}

export default function ProductDetails() {
  return (
    <Suspense
      fallback={
        <main className="min-h-screen bg-[#fffaf4] flex items-center justify-center text-[#641e32]">
          Loading product...
        </main>
      }
    >
      <ProductDetailsContent />
    </Suspense>
  );
}
