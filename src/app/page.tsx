
"use client";

import { useState, useEffect, useCallback } from "react";
import { createClient } from "@supabase/supabase-js";

declare global {
  interface Window {
    dataLayer: Record<string, unknown>[];
  }
}

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  {
    global: {
      fetch: (input, init) =>
        fetch(input, {
          ...init,
          cache: "no-store",
        }),
    },
  }
);

const products = [
  { id: 1, name: "Luxury Cat Collar", category: "Collars", price: 35, image: "https://images.unsplash.com/photo-1573865526739-10659fec78a5?w=600" },
  { id: 2, name: "Cute Cat Toy", category: "Toys", price: 25, image: "https://images.unsplash.com/photo-1514888286974-6c03e2ca1dba?w=600" },
  { id: 3, name: "Premium Cat Bed", category: "Accessories", price: 89, image: "https://images.unsplash.com/photo-1513360371669-4adf3dd7dff8?w=600" },
  { id: 4, name: "Royal Cat Collection", category: "Clothing", price: 55, image: "https://images.unsplash.com/photo-1533738363-b7f9aef128ce?w=600" },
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
    description: "Make every moment special for your cat.",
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
    buyNow: "BUY NOW",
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
    buyNow: "اشتر الآن",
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
  window.dataLayer.push({ event: eventName, ecommerce: null });
  window.dataLayer.push({ event: eventName, ecommerce: eventData });
}

function cleanSlides(value: unknown): HeroSlide[] {
  if (!Array.isArray(value)) return [];

  return value
    .filter((slide) => slide && typeof slide === "object")
    .map((slide: any) => ({
      image_url:
        typeof slide.image_url === "string" ? slide.image_url.trim() : "",
      title:
        typeof slide.title === "string" ? slide.title.trim() : "",
      description:
        typeof slide.description === "string"
          ? slide.description.trim()
          : "",
      button_text:
        typeof slide.button_text === "string"
          ? slide.button_text.trim()
          : "SHOP NOW",
      button_link:
        typeof slide.button_link === "string" &&
        slide.button_link.trim()
          ? slide.button_link.trim()
          : "#shop",
      enabled: slide.enabled === true,
    }))
    .filter((slide) => slide.enabled);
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

  // Forces browsers to request fresh image URLs
  const [imageVersion, setImageVersion] = useState(() => Date.now());

  const freshImageUrl = useCallback(
    (url: string) => {
      if (!url) return "";

      try {
        const imageUrl = new URL(url);
        imageUrl.searchParams.set(
          "cw_version",
          String(imageVersion)
        );
        return imageUrl.toString();
      } catch {
        return url;
      }
    },
    [imageVersion]
  );

  const isArabic = language === "ar";
  const t = translations[language];
  const currentSlide =
    slides[activeSlide] || slides[0] || defaultSlides[0];

  // Load saved language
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

  // Save language
  useEffect(() => {
    try {
      localStorage.setItem("cats-world-language", language);
    } catch {
      console.error("Could not save language preference");
    }
  }, [language]);

  // Load the latest Store Settings
  useEffect(() => {
    let isMounted = true;
    let requestNumber = 0;

    async function loadStoreSettings() {
      const thisRequest = ++requestNumber;

      try {
        const { data, error } = await supabase
          .from("store_settings")
          .select("logo_url, store_name, hero_slides")
          .eq("id", 1)
          .single();

        if (!isMounted || thisRequest !== requestNumber) return;

        if (error) {
          console.error(
            "Could not load store settings:",
            error.message
          );
          return;
        }

        // Update image version whenever settings are fetched
        setImageVersion(Date.now());

        setLogoUrl(data?.logo_url || "");
        setStoreName(data?.store_name || "Cat’s World");
        setLogoFailed(false);

        const latestSlides = cleanSlides(data?.hero_slides);

        if (latestSlides.length > 0) {
          setSlides(latestSlides);
          setActiveSlide(0);
          console.log(
            "Latest Hero Slides loaded:",
            latestSlides.length
          );
          console.log(
            "Latest Hero Slide URLs:",
            latestSlides.map((slide) => slide.image_url)
          );
        } else {
          setSlides(defaultSlides);
          setActiveSlide(0);
          console.log("Using default Hero Slides");
        }
      } catch (error) {
        console.error("Store Settings loading failed:", error);
      }
    }

    void loadStoreSettings();

    // Refresh settings when customer returns to the page
    const handlePageShow = () => {
      void loadStoreSettings();
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        void loadStoreSettings();
      }
    };

    window.addEventListener("pageshow", handlePageShow);
    document.addEventListener(
      "visibilitychange",
      handleVisibilityChange
    );

    return () => {
      isMounted = false;
      window.removeEventListener("pageshow", handlePageShow);
      document.removeEventListener(
        "visibilitychange",
        handleVisibilityChange
      );
    };
  }, []);

  // Automatic Hero Slider
  useEffect(() => {
    if (slides.length <= 1) return;

    const timer = window.setInterval(() => {
      setActiveSlide((current) => (current + 1) % slides.length);
    }, 5000);

    return () => window.clearInterval(timer);
  }, [slides.length]);

  // Load saved Cart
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

  // Save Cart
  useEffect(() => {
    if (!cartLoaded) return;

    try {
      localStorage.setItem("cats-world-cart", JSON.stringify(cart));
    } catch {
      console.error("Could not save cart");
    }
  }, [cart, cartLoaded]);

  // Google Analytics / Google Tag Manager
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

  const totalItems = Object.values(cart).reduce(
    (sum, quantity) => sum + quantity,
    0
  );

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

  const filteredProducts = products.filter((product) =>
    product.name.toLowerCase().includes(search.toLowerCase())
  );

  const categoryNames: Record<string, string> = {
    Collars: t.collars,
    Toys: t.toys,
    Clothing: t.clothing,
    Accessories: t.accessories,
  };

  const closeMenu = () => setMenuOpen(false);

  const changeSlide = (direction: number) => {
    setActiveSlide((current) => {
      const total = slides.length;
      return (current + direction + total) % total;
    });
  };

  return (
    <main
      dir={isArabic ? "rtl" : "ltr"}
      lang={language}
      className="min-h-screen bg-[#fffaf4] text-[#30221f]"
    >
      {/* Announcement */}
      <div className="bg-[#641e32] text-white text-center py-2 px-3 text-[10px] sm:text-xs tracking-[1.5px]">
        {t.delivery}
      </div>

      {/* Header */}
      <header className="sticky top-0 z-50 bg-[#fffaf4]/95 backdrop-blur-xl border-b border-[#eadbd2] shadow-sm">
        <div className="max-w-7xl mx-auto px-3 sm:px-5 h-[76px] sm:h-[88px] grid grid-cols-[44px_1fr_auto] md:flex md:justify-between items-center gap-2">

          {/* Mobile Menu */}
          <button
            type="button"
            onClick={() => setMenuOpen(!menuOpen)}
            className="md:hidden w-10 h-10 flex items-center justify-center rounded-lg border border-[#eadbd2] text-[#641e32] hover:bg-[#f4eae1] transition"
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            aria-expanded={menuOpen}
          >
            {menuOpen ? (
              <svg viewBox="0 0 24 24" className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="1.8">
                <path d="m6 6 12 12M18 6 6 18" strokeLinecap="round" />
              </svg>
            ) : (
              <svg viewBox="0 0 24 24" className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="1.8">
                <path d="M4 7h16M4 12h16M4 17h16" strokeLinecap="round" />
              </svg>
            )}
          </button>

          {/* Desktop Brand */}
          <a href="/" className="hidden md:flex items-center gap-3 min-w-0">
            {logoUrl && !logoFailed ? (
              <img
                src={freshImageUrl(logoUrl)}
                alt={`${storeName} Logo`}
                onError={() => setLogoFailed(true)}
                className="w-14 h-14 object-contain"
              />
            ) : (
              <span className="text-4xl">🐱</span>
            )}

            <div>
              <div className="font-serif text-2xl font-bold text-[#641e32] leading-tight">
                {storeName}<span className="text-[#c69b59]">.</span>
              </div>
              <p className="text-[9px] tracking-[3px] text-[#987c70] mt-1">
                PREMIUM PET STORE
              </p>
            </div>
          </a>

          {/* Mobile Centered Brand */}
          <a
            href="/"
            className="md:hidden justify-self-center flex flex-col items-center justify-center min-w-0 leading-none"
            aria-label="Cat's World Home"
          >
            <div className="flex items-center justify-center gap-1.5 max-w-full">
              {logoUrl && !logoFailed ? (
                <img
                  src={freshImageUrl(logoUrl)}
                  alt={`${storeName} Logo`}
                  onError={() => setLogoFailed(true)}
                  className="w-8 h-8 object-contain shrink-0"
                />
              ) : (
                <span className="text-[22px] leading-none">🐱</span>
              )}

              <span className="font-serif text-[16px] font-bold text-[#641e32] whitespace-nowrap">
                {storeName}
              </span>
            </div>

            <span className="text-[8px] tracking-[2.2px] text-[#987c70] mt-2 whitespace-nowrap">
              PREMIUM PET STORE
            </span>
          </a>

          {/* Desktop Navigation */}
          <nav className="hidden md:flex items-center gap-8 text-sm text-[#503b36]">
            <a href="/" className="hover:text-[#a77b45] transition">{t.home}</a>
            <a href="#shop" className="hover:text-[#a77b45] transition">{t.shop}</a>
            <a href="#categories" className="hover:text-[#a77b45] transition">{t.categories}</a>
            <a href="#about" className="hover:text-[#a77b45] transition">{t.about}</a>
          </nav>

          {/* Right Actions */}
          <div className="flex items-center justify-end gap-2 sm:gap-3">

            {/* Language Button */}
            <button
              type="button"
              onClick={() => setLanguage(isArabic ? "en" : "ar")}
              className="h-10 flex items-center gap-1.5 px-2.5 sm:px-3 rounded-lg border border-[#eadbd2] bg-white text-[#641e32] hover:bg-[#f4eae1] transition"
              aria-label="Translate website"
              title="Change language"
            >
              <svg viewBox="0 0 24 24" className="w-[19px] h-[19px]" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Z" />
                <path d="M3 12h18M12 3a15 15 0 0 1 0 18M12 3a15 15 0 0 0 0 18" />
              </svg>
              <span className="text-[11px] font-bold tracking-wide">
                {isArabic ? "EN" : "عربي"}
              </span>
            </button>

            {/* Cart */}
            <a
              href="/cart"
              className="relative w-10 h-10 flex items-center justify-center rounded-lg text-[#641e32] hover:bg-[#f4eae1] transition"
              aria-label="Open shopping cart"
            >
              <svg viewBox="0 0 24 24" className="w-[23px] h-[23px]" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                <path d="M5 8h14l1 13H4L5 8Z" />
                <path d="M9 9V6a3 3 0 0 1 6 0v3" />
              </svg>

              <span className="absolute top-0 right-0 min-w-[18px] h-[18px] px-1 rounded-full bg-[#641e32] text-white text-[9px] font-bold flex items-center justify-center">
                {cartLoaded ? totalItems : 0}
              </span>
            </a>
          </div>
        </div>

        {/* Mobile Dropdown */}
        {menuOpen && (
          <nav className="md:hidden border-t border-[#eadbd2] bg-[#fffaf4] shadow-xl px-5 py-2">
            <a href="/" onClick={closeMenu} className="flex items-center gap-3 py-4 border-b border-[#eadbd2] text-[#641e32] font-medium">
              <span>⌂</span>{t.home}
            </a>
            <a href="#shop" onClick={closeMenu} className="flex items-center gap-3 py-4 border-b border-[#eadbd2] text-[#641e32] font-medium">
              <span>♡</span>{t.shop}
            </a>
            <a href="#categories" onClick={closeMenu} className="flex items-center gap-3 py-4 border-b border-[#eadbd2] text-[#641e32] font-medium">
              <span>✧</span>{t.categories}
            </a>
            <a href="#about" onClick={closeMenu} className="flex items-center gap-3 py-4 border-b border-[#eadbd2] text-[#641e32] font-medium">
              <span>♥</span>{t.about}
            </a>
            <a href="/cart" onClick={closeMenu} className="flex items-center gap-3 py-4 text-[#641e32] font-medium">
              <span>▢</span>{t.myCart} ({totalItems})
            </a>
          </nav>
        )}
      </header>

      {/* Hero Slider */}
      <section className="relative w-full overflow-hidden bg-[#29171c]">
        <div className="relative min-h-[490px] h-[72vh] max-h-[680px] flex items-center">

          {slides.map((slide, index) => (
            <div
              key={`${slide.image_url}-${index}`}
              className={`absolute inset-0 transition-opacity duration-1000 ${
                index === activeSlide
                  ? "opacity-100 z-10"
                  : "opacity-0 z-0 pointer-events-none"
              }`}
            >
              <img
                src={freshImageUrl(
                  slide.image_url ||
                  defaultSlides[index % defaultSlides.length].image_url
                )}
                alt={slide.title || "Cat's World"}
                loading={index === 0 ? "eager" : "lazy"}
                className="absolute inset-0 w-full h-full object-cover object-center"
              />

              <div
                className={`absolute inset-0 ${
                  isArabic
                    ? "bg-gradient-to-l from-[#241319]/85 via-[#241319]/55 to-[#241319]/15"
                    : "bg-gradient-to-r from-[#241319]/85 via-[#241319]/55 to-[#241319]/15"
                }`}
              />

              <div className="absolute inset-0 bg-gradient-to-t from-[#241319]/40 via-transparent to-[#241319]/10" />
            </div>
          ))}

          <div className="relative z-20 max-w-7xl mx-auto w-full px-7 sm:px-12 md:px-16 py-16">
            <div
              className={`max-w-[620px] text-white ${
                isArabic ? "mr-auto text-right" : "mr-0 text-left"
              }`}
            >
              <p className="text-[#e0bd82] tracking-[3px] text-[10px] sm:text-xs font-bold mb-5">
                {t.welcome}
              </p>

              <h1 className="font-serif text-[38px] leading-[1.15] sm:text-5xl md:text-7xl md:leading-[1.12]">
                {isArabic && currentSlide.title === defaultSlides[0].title
                  ? t.heroTitle
                  : currentSlide.title}
              </h1>

              <p className="mt-5 text-[#f1e5dc] leading-7 max-w-md text-[13px] sm:text-base">
                {isArabic &&
                currentSlide.description === defaultSlides[0].description
                  ? t.heroDescription
                  : currentSlide.description}
              </p>

              <a
                href={currentSlide.button_link || "#shop"}
                className="inline-flex items-center justify-center mt-7 bg-[#641e32] text-white px-7 sm:px-9 py-3.5 sm:py-4 text-[11px] sm:text-xs font-semibold tracking-[2px] hover:bg-[#842b45] transition shadow-lg"
              >
                {isArabic &&
                currentSlide.button_text === defaultSlides[0].button_text
                  ? t.shopCollection
                  : currentSlide.button_text}
                <span className="ml-2">→</span>
              </a>

              <p className="mt-6 text-[9px] sm:text-[10px] tracking-[2px] text-[#e5d0bc]">
                {t.quality}
              </p>
            </div>
          </div>

          {/* Slider Arrows */}
          {slides.length > 1 && (
            <>
              <button
                type="button"
                onClick={() => changeSlide(isArabic ? 1 : -1)}
                aria-label="Previous slide"
                className="absolute z-30 left-3 sm:left-6 top-1/2 -translate-y-1/2 w-9 h-9 sm:w-11 sm:h-11 rounded-full border border-white/40 bg-black/20 text-white backdrop-blur hover:bg-white/20 transition text-xl"
              >
                ‹
              </button>

              <button
                type="button"
                onClick={() => changeSlide(isArabic ? -1 : 1)}
                aria-label="Next slide"
                className="absolute z-30 right-3 sm:right-6 top-1/2 -translate-y-1/2 w-9 h-9 sm:w-11 sm:h-11 rounded-full border border-white/40 bg-black/20 text-white backdrop-blur hover:bg-white/20 transition text-xl"
              >
                ›
              </button>
            </>
          )}

          {/* Slider Dots */}
          <div className="absolute z-30 bottom-6 left-0 right-0 flex justify-center gap-2.5">
            {slides.map((_, index) => (
              <button
                key={index}
                type="button"
                onClick={() => setActiveSlide(index)}
                aria-label={`Go to slide ${index + 1}`}
                className={`h-[3px] rounded-full transition-all duration-300 ${
                  activeSlide === index
                    ? "w-9 bg-white"
                    : "w-4 bg-white/50"
                }`}
              />
            ))}
          </div>
        </div>
      </section>

      {/* Categories */}
      <section id="categories" className="bg-[#f4eae1] py-12 sm:py-16">
        <div className="max-w-7xl mx-auto px-5">
          <div className="text-center mb-9 sm:mb-11">
            <p className="text-[#a77b45] text-[10px] tracking-[4px]">
              {t.explore}
            </p>
            <h2 className="font-serif text-3xl sm:text-4xl text-[#641e32] mt-2">
              {t.shopByCategory}
            </h2>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-5">
            {[
              ["🐱", t.collars],
              ["🧸", t.toys],
              ["👕", t.clothing],
              ["✨", t.accessories],
            ].map(([emoji, name]) => (
              <a
                href="#shop"
                key={name}
                className="bg-[#fffaf4] p-5 sm:p-8 text-center hover:-translate-y-1 transition shadow-sm border border-[#eadbd2]/60"
              >
                <span className="text-3xl sm:text-4xl">{emoji}</span>
                <h3 className="font-serif text-base sm:text-lg text-[#641e32] mt-3">
                  {name}
                </h3>
                <p className="text-[10px] sm:text-xs text-[#987c70] mt-2">
                  {t.exploreCollection} →
                </p>
              </a>
            ))}
          </div>
        </div>
      </section>

      {/* Products */}
      <section
        id="shop"
        className="max-w-7xl mx-auto px-4 sm:px-5 py-14 sm:py-16"
      >
        <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-5 mb-8 sm:mb-10">
          <div>
            <p className="text-[#a77b45] text-[10px] tracking-[4px]">
              {t.selection}
            </p>
            <h2 className="font-serif text-3xl sm:text-4xl text-[#641e32] mt-2">
              {t.bestSellers}
            </h2>
          </div>

          <input
            type="search"
            placeholder={t.search}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="border border-[#eadbd2] bg-white px-4 py-3.5 outline-none focus:border-[#641e32] w-full md:w-64 text-sm"
          />
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-x-3 gap-y-7 sm:gap-5">
          {filteredProducts.map((product) => (
            <article key={product.id} className="group min-w-0">
              <a
                href={`/products/${product.id}`}
                aria-label={`View ${product.name}`}
                className="block overflow-hidden bg-[#f4eae1]"
              >
                <img
                  src={product.image}
                  alt={product.name}
                  loading="lazy"
                  className="w-full h-40 sm:h-52 md:h-64 object-cover group-hover:scale-105 transition duration-500"
                />
              </a>

              <p className="text-[9px] sm:text-[10px] tracking-widest text-[#a77b45] mt-3 sm:mt-4">
                {(categoryNames[product.category] || product.category).toUpperCase()}
              </p>

              <h3 className="font-serif text-sm sm:text-lg mt-1 leading-snug">
                <a
                  href={`/products/${product.id}`}
                  className="hover:text-[#a77b45] transition"
                >
                  {product.name}
                </a>
              </h3>

              <p className="font-semibold text-[#641e32] mt-2 text-sm">
                {product.price} SAR
              </p>

              <div className="grid grid-cols-1 gap-2 mt-3">
                <button
                  type="button"
                  onClick={() => addToCart(product.id)}
                  className={`w-full text-[10px] sm:text-xs py-3 transition ${
                    addedProduct === product.id
                      ? "bg-green-700 text-white"
                      : "bg-[#641e32] text-white hover:bg-[#842b45]"
                  }`}
                >
                  {addedProduct === product.id ? t.added : t.addToCart}
                </button>

                <button
                  type="button"
                  onClick={() => buyNow(product.id)}
                  disabled={!cartLoaded}
                  className="w-full text-[10px] sm:text-xs py-3 border border-[#641e32] text-[#641e32] hover:bg-[#f4eae1] transition disabled:opacity-50"
                >
                  {t.buyNow} →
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
        className="bg-[#641e32] text-white text-center py-14 sm:py-16 px-5"
      >
        <p className="text-[#d7b57e] tracking-[4px] text-[10px]">
          {t.promise}
        </p>
        <h2 className="font-serif text-3xl sm:text-4xl mt-4">
          {t.aboutTitle}
        </h2>
        <p className="text-sm text-[#eadbd2] max-w-lg mx-auto mt-5 leading-7">
          {t.aboutDescription}
        </p>
      </section>

      {/* Footer */}
      <footer className="bg-[#29171c] text-[#eadbd2] py-9 px-5 text-center">
        <h2 className="font-serif text-2xl text-white">{storeName}</h2>
        <p className="text-[9px] tracking-[3px] mt-2">{t.footer}</p>
        <p className="text-[10px] sm:text-xs mt-6">{t.rights}</p>
      </footer>

      {/* Toast */}
      {toast && (
        <div className="fixed bottom-5 left-4 right-4 sm:left-auto sm:right-5 sm:w-auto z-[70] bg-[#641e32] text-white px-6 py-4 shadow-xl text-sm text-center">
          {toast}
        </div>
      )}
    </main>
  );
}
