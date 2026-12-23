
"use client";

import { useState, useEffect } from "react";
import { createClient } from "@supabase/supabase-js";

declare global {
  interface Window {
    dataLayer: Record<string, unknown>[];
  }
}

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
    image: "https://images.unsplash.com/photo-1573865526739-10659fec78a5?w=600",
  },
  {
    id: 2,
    name: "Cute Cat Toy",
    category: "Toys",
    price: 25,
    image: "https://images.unsplash.com/photo-1514888286974-6c03e2ca1dba?w=600",
  },
  {
    id: 3,
    name: "Premium Cat Bed",
    category: "Accessories",
    price: 89,
    image: "https://images.unsplash.com/photo-1513360371669-4adf3dd7dff8?w=600",
  },
  {
    id: 4,
    name: "Royal Cat Collection",
    category: "Clothing",
    price: 55,
    image: "https://images.unsplash.com/photo-1533738363-b7f9aef128ce?w=600",
  },
];

type HeroSlide = {
  image_url: string;
  title: string;
  description: string;
  button_text: string;
  button_link: string;
  enabled: boolean;
};

const defaultSlides: HeroSlide[] = [
  {
    image_url: "https://images.unsplash.com/photo-1573865526739-10659fec78a5?w=1400",
    title: "Love Your Cat. Spoil Them More.",
    description: "Discover beautiful accessories, adorable toys and premium essentials for your beloved furry friends.",
    button_text: "SHOP NOW",
    button_link: "#shop",
    enabled: true,
  },
  {
    image_url: "https://images.unsplash.com/photo-1514888286974-6c03e2ca1dba?w=1400",
    title: "Comfort Meets Luxury",
    description: "Make every moment special for your cat with our beautiful collection.",
    button_text: "EXPLORE NOW",
    button_link: "#shop",
    enabled: true,
  },
  {
    image_url: "https://images.unsplash.com/photo-1533738363-b7f9aef128ce?w=1400",
    title: "Made for Cat Lovers",
    description: "Discover something special for your furry friend.",
    button_text: "SHOP COLLECTION",
    button_link: "#shop",
    enabled: true,
  },
];

const translations = {
  en: {
    delivery: "FREE DELIVERY ON ORDERS OVER 199 SAR",
    home: "Home",
    shop: "Shop",
    categories: "Categories",
    about: "About Us",
    myCart: "My Cart",
    welcome: "WELCOME TO CAT’S WORLD",
    heroTitle: "Love Your Cat. Spoil Them More.",
    heroDescription: "Discover beautiful accessories, adorable toys and premium essentials for your beloved furry friends.",
    shopCollection: "SHOP COLLECTION",
    quality: "✦ PREMIUM QUALITY ✦ MADE FOR CAT LOVERS",
    explore: "EXPLORE",
    shopByCategory: "Shop By Category",
    exploreCollection: "Explore Collection",
    selection: "OUR SELECTION",
    bestSellers: "Best Sellers",
    search: "Search products...",
    noProducts: "No products found.",
    addToCart: "+ Add to Cart",
    added: "✓ Added to Cart",
    buyNow: "BUY NOW →",
    promise: "OUR PROMISE",
    aboutTitle: "A Little More Love, Every Day.",
    aboutDescription: "At Cat’s World, we believe every cat deserves comfort, happiness and a little luxury.",
    footer: "PREMIUM PET STORE",
    rights: "© 2026 Cat’s World. All rights reserved.",
    addedToast: "✓ Product added to your cart!",
    errorToast: "Could not continue. Please try again.",
    collars: "Collars",
    toys: "Toys",
    clothing: "Clothing",
    accessories: "Accessories",
  },
  ar: {
    delivery: "توصيل مجاني للطلبات التي تزيد عن 199 ريال",
    home: "الرئيسية",
    shop: "تسوق",
    categories: "الأقسام",
    about: "من نحن",
    myCart: "سلة التسوق",
    welcome: "مرحباً بكم في عالم القطط",
    heroTitle: "أحب قطتك. دللها أكثر.",
    heroDescription: "اكتشف إكسسوارات جميلة وألعاباً لطيفة ومستلزمات فاخرة لصديقك الأليف.",
    shopCollection: "تسوق المجموعة",
    quality: "✦ جودة ممتازة ✦ لعشاق القطط",
    explore: "اكتشف",
    shopByCategory: "تسوق حسب القسم",
    exploreCollection: "اكتشف المجموعة",
    selection: "اختياراتنا",
    bestSellers: "الأكثر مبيعاً",
    search: "ابحث عن المنتجات...",
    noProducts: "لم يتم العثور على منتجات.",
    addToCart: "+ أضف إلى السلة",
    added: "✓ تمت الإضافة",
    buyNow: "اشتر الآن ←",
    promise: "وعدنا لكم",
    aboutTitle: "المزيد من الحب كل يوم.",
    aboutDescription: "في عالم القطط، نؤمن أن كل قطة تستحق الراحة والسعادة والقليل من الرفاهية.",
    footer: "متجر الحيوانات الأليفة الفاخر",
    rights: "© 2026 عالم القطط. جميع الحقوق محفوظة.",
    addedToast: "✓ تمت إضافة المنتج إلى سلة التسوق!",
    errorToast: "تعذر المتابعة. يرجى المحاولة مرة أخرى.",
    collars: "أطواق",
    toys: "ألعاب",
    clothing: "ملابس",
    accessories: "إكسسوارات",
  },
};

function trackEvent(
  eventName: string,
  eventData: Record<string, unknown>
) {
  if (typeof window === "undefined") return;

  window.dataLayer = window.dataLayer || [];

  window.dataLayer.push({
    event: eventName,
    ecommerce: null,
  });

  window.dataLayer.push({
    event: eventName,
    ecommerce: eventData,
  });
}

export default function Home() {
  const [cart, setCart] = useState<Record<number, number>>({});
  const [cartLoaded, setCartLoaded] = useState(false);
  const [addedProduct, setAddedProduct] = useState<number | null>(null);
  const [toast, setToast] = useState("");
  const [search, setSearch] = useState("");

  const [logoUrl, setLogoUrl] = useState("");
  const [storeName, setStoreName] = useState("Cat’s World");
  const [logoFailed, setLogoFailed] = useState(false);

  const [menuOpen, setMenuOpen] = useState(false);
  const [language, setLanguage] = useState<"en" | "ar">("en");

  const [slides, setSlides] = useState<HeroSlide[]>(defaultSlides);
  const [activeSlide, setActiveSlide] = useState(0);

  const isArabic = language === "ar";
  const t = translations[language];

  useEffect(() => {
    try {
      const savedLanguage = localStorage.getItem("cats-world-language");

      if (savedLanguage === "ar" || savedLanguage === "en") {
        setLanguage(savedLanguage);
      }
    } catch {
      console.error("Could not load language preference");
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem("cats-world-language", language);
    } catch {
      console.error("Could not save language preference");
    }
  }, [language]);

  useEffect(() => {
    async function loadStoreSettings() {
      const { data, error } = await supabase
        .from("store_settings")
        .select("logo_url, store_name, hero_slides")
        .eq("id", 1)
        .single();

      if (error) {
        console.error("Could not load store settings:", error.message);
        return;
      }

      setLogoUrl(data?.logo_url || "");
      setStoreName(data?.store_name || "Cat’s World");
      setLogoFailed(false);

      if (Array.isArray(data?.hero_slides)) {
        const enabledSlides = data.hero_slides.filter(
          (slide: HeroSlide) => slide.enabled === true
        );

        if (enabledSlides.length > 0) {
          setSlides(enabledSlides);
          setActiveSlide(0);
        }
      }
    }

    void loadStoreSettings();
  }, []);

  useEffect(() => {
    const interval = window.setInterval(() => {
      setActiveSlide((current) => {
        return (current + 1) % slides.length;
      });
    }, 5000);

    return () => window.clearInterval(interval);
  }, [slides.length]);

  useEffect(() => {
    try {
      const savedCart = localStorage.getItem("cats-world-cart");

      if (savedCart) {
        const parsedCart = JSON.parse(savedCart);

        if (
          parsedCart &&
          typeof parsedCart === "object" &&
          !Array.isArray(parsedCart)
        ) {
          const validCart: Record<number, number> = {};

          products.forEach((product) => {
            const quantity = parsedCart[product.id];

            if (
              Number.isInteger(quantity) &&
              quantity > 0 &&
              quantity <= 999
            ) {
              validCart[product.id] = quantity;
            }
          });

          setCart(validCart);
        }
      }
    } catch {
      console.error("Could not load saved cart");
    }

    setCartLoaded(true);
  }, []);

  useEffect(() => {
    if (!cartLoaded) return;

    try {
      localStorage.setItem("cats-world-cart", JSON.stringify(cart));
    } catch {
      console.error("Could not save cart");
    }
  }, [cart, cartLoaded]);

  useEffect(() => {
    trackEvent("view_item_list", {
      item_list_name: "Best Sellers",
      items: products.map((product) => ({
        item_id: String(product.id),
        item_name: product.name,
        item_category: product.category,
        price: product.price,
        quantity: 1,
      })),
    });
  }, []);

  const addToCart = (id: number) => {
    const product = products.find((item) => item.id === id);

    if (!product) return;

    trackEvent("add_to_cart", {
      currency: "SAR",
      value: product.price,
      items: [
        {
          item_id: String(product.id),
          item_name: product.name,
          item_category: product.category,
          price: product.price,
          quantity: 1,
        },
      ],
    });

    setCart((old) => ({
      ...old,
      [id]: (old[id] || 0) + 1,
    }));

    setAddedProduct(id);
    setToast(t.addedToast);

    window.setTimeout(() => {
      setAddedProduct((current) =>
        current === id ? null : current
      );
      setToast("");
    }, 1800);
  };

  const buyNow = (id: number) => {
    if (!cartLoaded) return;

    const product = products.find((item) => item.id === id);

    if (!product) return;

    const updatedCart = {
      ...cart,
      [id]: (cart[id] || 0) + 1,
    };

    try {
      localStorage.setItem(
        "cats-world-cart",
        JSON.stringify(updatedCart)
      );

      trackEvent("add_to_cart", {
        currency: "SAR",
        value: product.price,
        items: [
          {
            item_id: String(product.id),
            item_name: product.name,
            item_category: product.category,
            price: product.price,
            quantity: 1,
          },
        ],
      });

      setCart(updatedCart);
      window.location.href = "/checkout";
    } catch (error) {
      console.error("Could not save cart for checkout:", error);
      setToast(t.errorToast);
    }
  };

  const totalItems = Object.values(cart).reduce(
    (sum, quantity) => sum + quantity,
    0
  );

  const filteredProducts = products.filter((product) =>
    product.name.toLowerCase().includes(search.toLowerCase())
  );

  const closeMenu = () => setMenuOpen(false);

  const changeSlide = (direction: number) => {
    setActiveSlide((current) => {
      return (current + direction + slides.length) % slides.length;
    });
  };

  const categoryNames: Record<string, string> = {
    Collars: t.collars,
    Toys: t.toys,
    Clothing: t.clothing,
    Accessories: t.accessories,
  };

  const currentSlide = slides[activeSlide] || defaultSlides[0];

  return (
    <main
      dir={isArabic ? "rtl" : "ltr"}
      lang={language}
      className="min-h-screen bg-[#fffaf4] text-[#30221f]"
    >
      {/* Announcement */}
      <div className="bg-[#641e32] text-white text-center py-2 px-3 text-xs tracking-widest">
        {t.delivery}
      </div>

      {/* Header */}
      <header className="sticky top-0 z-40 bg-[#fffaf4]/95 backdrop-blur border-b border-[#eadbd2]">
        <div className="relative max-w-7xl mx-auto px-4 sm:px-5 py-3 sm:py-4 flex justify-between items-center gap-3">

          {/* Mobile Hamburger - Left */}
          <button
            type="button"
            onClick={() => setMenuOpen(!menuOpen)}
            className="md:hidden flex flex-col justify-center items-center w-10 h-10 rounded-lg border border-[#eadbd2] text-[#641e32] hover:bg-[#f4eae1] transition shrink-0"
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            aria-expanded={menuOpen}
          >
            {menuOpen ? (
              <span className="text-3xl leading-none">×</span>
            ) : (
              <span className="flex flex-col gap-[5px]">
                <span className="block w-6 h-[2px] bg-[#641e32]" />
                <span className="block w-6 h-[2px] bg-[#641e32]" />
                <span className="block w-6 h-[2px] bg-[#641e32]" />
              </span>
            )}
          </button>

          {/* Desktop Logo */}
          <a
            href="/"
            className="hidden md:flex items-center gap-3 min-w-0"
            aria-label="Cat's World Home"
          >
            {logoUrl && !logoFailed ? (
              <img
                src={logoUrl}
                alt={`${storeName} Logo`}
                onError={() => setLogoFailed(true)}
                className="w-14 h-14 object-contain shrink-0"
              />
            ) : (
              <span className="text-4xl">🐱</span>
            )}

            <div className="min-w-0">
              <span className="text-2xl font-serif font-bold text-[#641e32]">
                {storeName}
                <span className="text-[#c69b59]">.</span>
              </span>

              <p className="text-[9px] tracking-[3px] text-[#987c70]">
                PREMIUM PET STORE
              </p>
            </div>
          </a>

          {/* Mobile Center Logo */}
          <a
            href="/"
            className="md:hidden absolute left-1/2 -translate-x-1/2 flex items-center justify-center gap-1 max-w-[55%]"
            aria-label="Cat's World Home"
          >
            {logoUrl && !logoFailed ? (
              <img
                src={logoUrl}
                alt={`${storeName} Logo`}
                onError={() => setLogoFailed(true)}
                className="w-9 h-9 object-contain shrink-0"
              />
            ) : (
              <span className="text-2xl">🐱</span>
            )}

            <span className="text-base font-serif font-bold text-[#641e32] truncate">
              {storeName}
            </span>
          </a>

          {/* Desktop Navigation */}
          <nav className="hidden md:flex gap-8 text-sm shrink-0">
            <a href="/" className="hover:text-[#a77b45] transition">{t.home}</a>
            <a href="#shop" className="hover:text-[#a77b45] transition">{t.shop}</a>
            <a href="#categories" className="hover:text-[#a77b45] transition">{t.categories}</a>
            <a href="#about" className="hover:text-[#a77b45] transition">{t.about}</a>
          </nav>

          {/* Cart and Language */}
          <div className="flex items-center gap-3 shrink-0">

            <button
              type="button"
              onClick={() => setLanguage(isArabic ? "en" : "ar")}
              className="flex items-center gap-1 text-[#641e32] border border-[#eadbd2] rounded-lg px-2.5 py-2 hover:bg-[#f4eae1] transition text-xs font-semibold"
              aria-label="Change website language"
            >
              <span className="text-base">🌐</span>
              {isArabic ? "EN" : "ع"}
            </button>

            <a
              href="/cart"
              className="relative text-2xl shrink-0 text-[#641e32]"
              aria-label="Open shopping cart"
            >
              🛍️

              <span className="absolute -top-2 -right-3 bg-[#641e32] text-white rounded-full text-[10px] w-5 h-5 flex items-center justify-center">
                {cartLoaded ? totalItems : 0}
              </span>
            </a>
          </div>
        </div>

        {/* Mobile Dropdown Menu */}
        {menuOpen && (
          <nav className="md:hidden border-t border-[#eadbd2] bg-[#fffaf4] shadow-lg px-5 py-3">
            <div className="max-w-7xl mx-auto flex flex-col">

              <a
                href="/"
                onClick={closeMenu}
                className="py-4 border-b border-[#eadbd2] text-[#641e32] font-semibold"
              >
                🏠 {t.home}
              </a>

              <a
                href="#shop"
                onClick={closeMenu}
                className="py-4 border-b border-[#eadbd2] text-[#641e32] font-semibold"
              >
                🛍️ {t.shop}
              </a>

              <a
                href="#categories"
                onClick={closeMenu}
                className="py-4 border-b border-[#eadbd2] text-[#641e32] font-semibold"
              >
                🐱 {t.categories}
              </a>

              <a
                href="#about"
                onClick={closeMenu}
                className="py-4 border-b border-[#eadbd2] text-[#641e32] font-semibold"
              >
                ❤️ {t.about}
              </a>

              <a
                href="/cart"
                onClick={closeMenu}
                className="py-4 text-[#641e32] font-semibold"
              >
                🛒 {t.myCart} ({totalItems})
              </a>

            </div>
          </nav>
        )}
      </header>

      {/* Hero Image Slider */}
      <section className="relative w-full overflow-hidden bg-[#29171c]">

        <div className="relative min-h-[510px] md:min-h-[620px] flex items-center">

          {slides.map((slide, index) => (
            <div
              key={index}
              className={`absolute inset-0 transition-opacity duration-1000 ${
                index === activeSlide
                  ? "opacity-100 z-10"
                  : "opacity-0 z-0 pointer-events-none"
              }`}
            >
              <img
                src={slide.image_url || defaultSlides[index % defaultSlides.length].image_url}
                alt={slide.title || "Cat's World collection"}
                className="absolute inset-0 w-full h-full object-cover"
              />

              <div className="absolute inset-0 bg-gradient-to-r from-[#241319]/90 via-[#241319]/60 to-transparent" />
            </div>
          ))}

          <div className="relative z-20 max-w-7xl mx-auto w-full px-6 sm:px-10 md:px-16 py-20">
            <div className={`max-w-2xl text-white ${isArabic ? "mr-auto text-right" : "mr-auto text-left"}`}>

              <p className="text-[#e0bd82] tracking-[4px] text-xs font-bold mb-5">
                {t.welcome}
              </p>

              <h1 className="font-serif text-4xl sm:text-5xl md:text-7xl leading-tight">
                {isArabic && currentSlide.title === defaultSlides[0].title
                  ? t.heroTitle
                  : currentSlide.title}
              </h1>

              <p className="mt-6 text-[#f1e5dc] leading-7 max-w-xl text-sm sm:text-base">
                {isArabic && currentSlide.description === defaultSlides[0].description
                  ? t.heroDescription
                  : currentSlide.description}
              </p>

              <a
                href={currentSlide.button_link || "#shop"}
                className="inline-block mt-8 bg-[#641e32] text-white px-9 py-4 text-sm tracking-widest hover:bg-[#842b45] transition"
              >
                {isArabic && currentSlide.button_text === defaultSlides[0].button_text
                  ? t.shopCollection
                  : currentSlide.button_text} →
              </a>

              <p className="mt-7 text-xs text-[#e5d0bc]">
                {t.quality}
              </p>
            </div>
          </div>

          {/* Previous / Next */}
          {slides.length > 1 && (
            <>
              <button
                type="button"
                onClick={() => changeSlide(-1)}
                aria-label="Previous slide"
                className="absolute z-30 left-3 md:left-7 top-1/2 -translate-y-1/2 w-10 h-10 md:w-12 md:h-12 rounded-full bg-white/20 text-white backdrop-blur hover:bg-white/40 transition text-2xl"
              >
                ‹
              </button>

              <button
                type="button"
                onClick={() => changeSlide(1)}
                aria-label="Next slide"
                className="absolute z-30 right-3 md:right-7 top-1/2 -translate-y-1/2 w-10 h-10 md:w-12 md:h-12 rounded-full bg-white/20 text-white backdrop-blur hover:bg-white/40 transition text-2xl"
              >
                ›
              </button>
            </>
          )}

          {/* Slide Dots */}
          <div className="absolute z-30 bottom-7 left-0 right-0 flex justify-center gap-3">
            {slides.map((_, index) => (
              <button
                key={index}
                type="button"
                onClick={() => setActiveSlide(index)}
                aria-label={`Go to slide ${index + 1}`}
                className={`h-2 rounded-full transition-all ${
                  activeSlide === index
                    ? "w-9 bg-white"
                    : "w-2 bg-white/50 hover:bg-white"
                }`}
              />
            ))}
          </div>
        </div>
      </section>

      {/* Categories */}
      <section id="categories" className="bg-[#f4eae1] py-14">
        <div className="max-w-7xl mx-auto px-5">

          <div className="text-center mb-10">
            <p className="text-[#a77b45] text-xs tracking-[4px]">
              {t.explore}
            </p>

            <h2 className="font-serif text-3xl md:text-4xl text-[#641e32] mt-2">
              {t.shopByCategory}
            </h2>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[
              ["🐱", t.collars],
              ["🧸", t.toys],
              ["👕", t.clothing],
              ["✨", t.accessories],
            ].map(([emoji, name]) => (
              <a
                href="#shop"
                key={name}
                className="bg-[#fffaf4] p-7 text-center hover:-translate-y-1 transition shadow-sm"
              >
                <span className="text-4xl">{emoji}</span>

                <h3 className="font-serif text-lg text-[#641e32] mt-3">
                  {name}
                </h3>

                <p className="text-xs text-[#987c70] mt-1">
                  {t.exploreCollection} →
                </p>
              </a>
            ))}
          </div>

        </div>
      </section>

      {/* Products */}
      <section id="shop" className="max-w-7xl mx-auto px-5 py-16">

        <div className="flex flex-col md:flex-row justify-between gap-5 mb-9">

          <div>
            <p className="text-[#a77b45] text-xs tracking-[4px]">
              {t.selection}
            </p>

            <h2 className="font-serif text-3xl md:text-4xl text-[#641e32] mt-2">
              {t.bestSellers}
            </h2>
          </div>

          <input
            type="search"
            placeholder={t.search}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="border border-[#eadbd2] bg-white px-4 py-3 outline-none focus:border-[#641e32] w-full md:w-64"
          />

        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-5">

          {filteredProducts.map((product) => (
            <article key={product.id} className="group">

              <a
                href={`/products/${product.id}`}
                aria-label={`View ${product.name}`}
                className="block overflow-hidden bg-[#f4eae1] cursor-pointer"
              >
                <img
                  src={product.image}
                  alt={product.name}
                  className="w-full h-44 md:h-64 object-cover group-hover:scale-105 transition duration-500"
                />
              </a>

              <p className="text-[10px] tracking-widest text-[#a77b45] mt-4">
                {(categoryNames[product.category] || product.category).toUpperCase()}
              </p>

              <h3 className="font-serif text-base md:text-lg mt-1">
                <a
                  href={`/products/${product.id}`}
                  className="hover:text-[#a77b45] transition"
                >
                  {product.name}
                </a>
              </h3>

              <div className="flex items-center justify-between gap-2 mt-3">
                <span className="font-semibold text-[#641e32]">
                  {product.price} SAR
                </span>
              </div>

              <div className="grid grid-cols-1 gap-2 mt-3">

                <button
                  onClick={() => addToCart(product.id)}
                  className={`w-full text-xs py-3 transition ${
                    addedProduct === product.id
                      ? "bg-green-700 text-white"
                      : "bg-[#641e32] text-white hover:bg-[#842b45]"
                  }`}
                >
                  {addedProduct === product.id
                    ? t.added
                    : t.addToCart}
                </button>

                <button
                  onClick={() => buyNow(product.id)}
                  disabled={!cartLoaded}
                  className="w-full text-xs py-3 border border-[#641e32] text-[#641e32] hover:bg-[#f4eae1] transition disabled:opacity-50"
                >
                  {t.buyNow}
                </button>

              </div>

            </article>
          ))}

        </div>

        {filteredProducts.length === 0 && (
          <p className="text-center py-12 text-[#987c70]">
            {t.noProducts}
          </p>
        )}

      </section>

      {/* About */}
      <section
        id="about"
        className="bg-[#641e32] text-white text-center py-16 px-5"
      >

        <p className="text-[#d7b57e] tracking-[4px] text-xs">
          {t.promise}
        </p>

        <h2 className="font-serif text-3xl md:text-4xl mt-4">
          {t.aboutTitle}
        </h2>

        <p className="text-sm text-[#eadbd2] max-w-lg mx-auto mt-5 leading-7">
          {t.aboutDescription}
        </p>

      </section>

      {/* Footer */}
      <footer className="bg-[#29171c] text-[#eadbd2] py-9 px-5 text-center">

        <h2 className="font-serif text-2xl text-white">
          {storeName}
        </h2>

        <p className="text-xs tracking-widest mt-2">
          {t.footer}
        </p>

        <p className="text-xs mt-6">
          {t.rights}
        </p>

      </footer>

      {/* Success Notification */}
      {toast && (
        <div className="fixed bottom-5 right-5 left-5 md:left-auto md:w-auto z-[70] bg-[#641e32] text-white px-6 py-4 shadow-xl rounded-sm text-sm text-center">
          {toast}
        </div>
      )}

    </main>
  );
}
