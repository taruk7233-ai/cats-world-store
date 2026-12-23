
"use client";

import { useEffect, useRef, useState } from "react";
import { createClient } from "@supabase/supabase-js";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

const OWNER_ID = "d6d7f71f-92e7-4caa-a3cb-b09c9590b70a";
const BUCKET = "product-images";

type HeroSlide = {
  image_url: string;
  title: string;
  description: string;
  button_text: string;
  button_link: string;
  enabled: boolean;
};

type Settings = {
  id: number;
  store_name: string;
  logo_url: string;
  favicon_url: string;
  contact_email: string;
  contact_phone: string;
  whatsapp_number: string;
  delivery_fee: number;
  free_delivery_threshold: number;
  is_store_open: boolean;
  gtm_id: string;
  ga4_measurement_id: string;
  hero_slides: HeroSlide[];
};

const defaultSlides: HeroSlide[] = [
  {
    image_url: "",
    title: "Love Your Cat. Spoil Them More.",
    description:
      "Discover beautiful accessories, adorable toys and premium essentials for your beloved furry friends.",
    button_text: "SHOP NOW",
    button_link: "#shop",
    enabled: true,
  },
  {
    image_url: "",
    title: "Comfort Meets Luxury",
    description: "Make every moment special for your cat.",
    button_text: "EXPLORE NOW",
    button_link: "#shop",
    enabled: true,
  },
  {
    image_url: "",
    title: "Made for Cat Lovers",
    description: "Discover something special for your furry friend.",
    button_text: "SHOP COLLECTION",
    button_link: "#shop",
    enabled: true,
  },
];

const initialSettings: Settings = {
  id: 1,
  store_name: "Cat's World",
  logo_url: "",
  favicon_url: "",
  contact_email: "",
  contact_phone: "",
  whatsapp_number: "",
  delivery_fee: 20,
  free_delivery_threshold: 199,
  is_store_open: true,
  gtm_id: "",
  ga4_measurement_id: "",
  hero_slides: defaultSlides,
};

const buttonClass =
  "inline-flex items-center justify-center rounded-xl bg-[#741f35] px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#5c1729] disabled:cursor-not-allowed disabled:opacity-50";

const inputClass =
  "mt-2 w-full rounded-xl border border-[#e7d9d5] bg-white px-4 py-3 text-sm text-[#38252a] outline-none transition focus:border-[#741f35] focus:ring-2 focus:ring-[#741f35]/10";

const labelClass = "text-sm font-semibold text-[#482d34]";

function getStoragePath(url: string): string | null {
  const marker = `/storage/v1/object/public/${BUCKET}/`;

  if (!url.includes(marker)) return null;

  try {
    return decodeURIComponent(url.split(marker)[1].split("?")[0]);
  } catch {
    return null;
  }
}

export default function SettingsPage() {
  const [settings, setSettings] = useState<Settings>(initialSettings);
  const [original, setOriginal] = useState<Settings>(initialSettings);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadingFavicon, setUploadingFavicon] = useState(false);
  const [uploadingSlide, setUploadingSlide] = useState<number | null>(null);
  const [authorized, setAuthorized] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const fileInputRef = useRef<HTMLInputElement>(null);
  const faviconInputRef = useRef<HTMLInputElement>(null);
  const slideInputRefs = useRef<(HTMLInputElement | null)[]>([]);
  const pendingUploads = useRef<string[]>([]);

  useEffect(() => {
    void loadSettings();
  }, []);

  async function checkPermission() {
    const { data, error: authError } = await supabase.auth.getUser();

    if (authError || !data.user) {
      throw new Error("Please login to access Store Settings.");
    }

    if (data.user.id === OWNER_ID) return true;

    const { data: roleData, error: roleError } = await supabase
      .from("staff_roles")
      .select("role")
      .eq("user_id", data.user.id)
      .maybeSingle();

    if (roleError) throw roleError;

    return roleData?.role === "full_admin";
  }

  async function loadSettings() {
    setLoading(true);
    setError("");
    setMessage("");

    try {
      const allowed = await checkPermission();

      if (!allowed) {
        setAuthorized(false);
        return;
      }

      setAuthorized(true);

      const { data, error: settingsError } = await supabase
        .from("store_settings")
        .select("*")
        .eq("id", 1)
        .single();

      if (settingsError) throw settingsError;

      const loaded = {
        ...initialSettings,
        ...data,
        hero_slides:
          Array.isArray(data.hero_slides) && data.hero_slides.length
            ? data.hero_slides
            : defaultSlides,
      } as Settings;

      setSettings(loaded);
      setOriginal(loaded);
      pendingUploads.current = [];
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not load settings."
      );
    } finally {
      setLoading(false);
    }
  }

  function updateField<K extends keyof Settings>(
    field: K,
    value: Settings[K]
  ) {
    setSettings((previous) => ({
      ...previous,
      [field]: value,
    }));
  }

  function updateSlide(
    index: number,
    field: keyof HeroSlide,
    value: string | boolean
  ) {
    setSettings((previous) => ({
      ...previous,
      hero_slides: previous.hero_slides.map((slide, i) =>
        i === index ? { ...slide, [field]: value } : slide
      ),
    }));
  }

  async function removeStorageFile(url: string, folder: string) {
    const path = getStoragePath(url);

    if (!path || !path.startsWith(`${folder}/`)) return;

    const { error: removeError } = await supabase.storage
      .from(BUCKET)
      .remove([path]);

    if (removeError) {
      console.error("Storage cleanup failed:", removeError.message);
    }
  }

  async function cleanupPendingUploads(keepUrls: string[] = []) {
    const keep = new Set(keepUrls);

    for (const url of pendingUploads.current) {
      if (!keep.has(url)) {
        await removeStorageFile(url, "hero-slides");
      }
    }

    pendingUploads.current = pendingUploads.current.filter((url) =>
      keep.has(url)
    );
  }

  async function uploadLogo(file?: File) {
    if (!file) return;

    setError("");
    setMessage("");

    if (!file.type.startsWith("image/")) {
      setError("Please select a valid image file.");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setError("Logo image must be smaller than 5 MB.");
      return;
    }

    setUploading(true);

    try {
      const allowed = await checkPermission();
      if (!allowed) throw new Error("You are not allowed to upload store logos.");

      const extension = file.name.split(".").pop()?.toLowerCase() || "png";
      if (!/^[a-z0-9]+$/.test(extension)) {
        throw new Error("Invalid image file extension.");
      }

      const filePath = `store-logo/${Date.now()}-${Math.random()
        .toString(36)
        .slice(2)}.${extension}`;

      const { error: uploadError } = await supabase.storage
        .from(BUCKET)
        .upload(filePath, file, {
          cacheControl: "3600",
          upsert: false,
          contentType: file.type,
        });

      if (uploadError) throw uploadError;

      const { data } = supabase.storage.from(BUCKET).getPublicUrl(filePath);

      updateField("logo_url", data.publicUrl);
      setMessage("Logo uploaded. Click Save Changes to apply it.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Logo upload failed.");
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  async function uploadFavicon(file?: File) {
    if (!file) return;

    setError("");
    setMessage("");

    const allowedTypes = [
      "image/png",
      "image/x-icon",
      "image/vnd.microsoft.icon",
      "image/jpeg",
      "image/webp",
    ];

    if (!allowedTypes.includes(file.type)) {
      setError("Please select a PNG, ICO, JPG or WebP favicon image.");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setError("Favicon image must be smaller than 5 MB.");
      return;
    }

    setUploadingFavicon(true);

    try {
      const allowed = await checkPermission();
      if (!allowed) throw new Error("You are not allowed to upload a favicon.");

      const extension = file.name.split(".").pop()?.toLowerCase() || "png";
      if (!["png", "ico", "jpg", "jpeg", "webp"].includes(extension)) {
        throw new Error("Invalid favicon file extension.");
      }

      const filePath = `store-favicon/${Date.now()}-${Math.random()
        .toString(36)
        .slice(2)}.${extension}`;

      const { error: uploadError } = await supabase.storage
        .from(BUCKET)
        .upload(filePath, file, {
          cacheControl: "3600",
          upsert: false,
          contentType: file.type,
        });

      if (uploadError) throw uploadError;

      const { data } = supabase.storage.from(BUCKET).getPublicUrl(filePath);

      updateField("favicon_url", data.publicUrl);
      setMessage("Favicon uploaded. Click Save Changes to apply it.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Favicon upload failed.");
    } finally {
      setUploadingFavicon(false);
      if (faviconInputRef.current) faviconInputRef.current.value = "";
    }
  }

  async function uploadHeroImage(index: number, file?: File) {
    if (!file) return;

    setError("");
    setMessage("");

    if (!file.type.startsWith("image/")) {
      setError("Please select a valid image for the slide.");
      return;
    }

    if (file.size > 8 * 1024 * 1024) {
      setError("Hero slide image must be smaller than 8 MB.");
      return;
    }

    setUploadingSlide(index);

    try {
      const allowed = await checkPermission();
      if (!allowed) throw new Error("You are not allowed to upload slide images.");

      const extension = file.name.split(".").pop()?.toLowerCase() || "jpg";
      if (!/^[a-z0-9]+$/.test(extension)) {
        throw new Error("Invalid image file extension.");
      }

      const filePath = `hero-slides/${Date.now()}-${index}-${Math.random()
        .toString(36)
        .slice(2)}.${extension}`;

      const { error: uploadError } = await supabase.storage
        .from(BUCKET)
        .upload(filePath, file, {
          cacheControl: "3600",
          upsert: false,
          contentType: file.type,
        });

      if (uploadError) throw uploadError;

      const { data } = supabase.storage.from(BUCKET).getPublicUrl(filePath);

      pendingUploads.current.push(data.publicUrl);
      updateSlide(index, "image_url", data.publicUrl);

      setMessage(
        `Slide ${index + 1} image uploaded. Click Save Changes to publish it.`
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Slide image upload failed."
      );
    } finally {
      setUploadingSlide(null);

      const input = slideInputRefs.current[index];
      if (input) input.value = "";
    }
  }

  async function saveSettings() {
    setError("");
    setMessage("");

    const storeName = settings.store_name.trim();
    const email = settings.contact_email.trim();
    const gtmId = settings.gtm_id.trim().toUpperCase();
    const ga4Id = settings.ga4_measurement_id.trim().toUpperCase();

    if (!storeName) {
      setError("Please enter a store name.");
      return;
    }

    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setError("Please enter a valid contact email.");
      return;
    }

    if (
      !Number.isFinite(Number(settings.delivery_fee)) ||
      Number(settings.delivery_fee) < 0
    ) {
      setError("Delivery fee cannot be negative.");
      return;
    }

    if (
      !Number.isFinite(Number(settings.free_delivery_threshold)) ||
      Number(settings.free_delivery_threshold) < 0
    ) {
      setError("Free delivery threshold cannot be negative.");
      return;
    }

    if (gtmId && !/^GTM-[A-Z0-9]+$/.test(gtmId)) {
      setError("Invalid Google Tag Manager ID. Example: GTM-ABC1234");
      return;
    }

    if (ga4Id && !/^G-[A-Z0-9]+$/.test(ga4Id)) {
      setError("Invalid GA4 Measurement ID. Example: G-ABC1234567");
      return;
    }

    if (settings.hero_slides.length !== 3) {
      setError("Please keep exactly 3 hero slides.");
      return;
    }

    setSaving(true);

    try {
      const allowed = await checkPermission();
      if (!allowed) throw new Error("You are not allowed to update Store Settings.");

      const slides = settings.hero_slides.map((slide) => ({
        ...slide,
        title: slide.title.trim(),
        description: slide.description.trim(),
        button_text: slide.button_text.trim(),
        button_link: slide.button_link.trim(),
      }));

      const savedValues = {
        store_name: storeName,
        logo_url: settings.logo_url,
        favicon_url: settings.favicon_url,
        contact_email: email,
        contact_phone: settings.contact_phone.trim(),
        whatsapp_number: settings.whatsapp_number.trim(),
        delivery_fee: Number(settings.delivery_fee),
        free_delivery_threshold: Number(settings.free_delivery_threshold),
        is_store_open: settings.is_store_open,
        gtm_id: gtmId,
        ga4_measurement_id: ga4Id,
        hero_slides: slides,
        updated_at: new Date().toISOString(),
      };

      const { error: saveError } = await supabase
        .from("store_settings")
        .update(savedValues)
        .eq("id", 1);

      if (saveError) throw saveError;

      const saved = {
        ...settings,
        ...savedValues,
      };

      setSettings(saved);
      setOriginal(saved);

      if (original.logo_url && original.logo_url !== saved.logo_url) {
        await removeStorageFile(original.logo_url, "store-logo");
      }

      if (
        original.favicon_url &&
        original.favicon_url !== saved.favicon_url
      ) {
        await removeStorageFile(original.favicon_url, "store-favicon");
      }

      const activeSlideUrls = slides
        .map((slide) => slide.image_url)
        .filter(Boolean);

      await cleanupPendingUploads(activeSlideUrls);

      for (const oldSlide of original.hero_slides) {
        if (
          oldSlide.image_url &&
          !activeSlideUrls.includes(oldSlide.image_url)
        ) {
          await removeStorageFile(oldSlide.image_url, "hero-slides");
        }
      }

      pendingUploads.current = [];
      setMessage("Settings and hero slides saved successfully.");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not save settings."
      );
    } finally {
      setSaving(false);
    }
  }

  async function cancelChanges() {
    if (saving || uploading || uploadingFavicon || uploadingSlide !== null) {
      return;
    }

    setSettings({ ...original });
    setError("");
    setMessage("Changes have been cancelled.");

    await cleanupPendingUploads();
  }

  const busy =
    saving ||
    uploading ||
    uploadingFavicon ||
    uploadingSlide !== null;

  if (loading) {
    return (
      <main className="min-h-screen bg-[#faf6f2] p-8 text-center text-[#741f35]">
        Loading Settings...
      </main>
    );
  }

  if (!authorized) {
    return (
      <main className="min-h-screen bg-[#faf6f2] p-6">
        <div className="mx-auto mt-20 max-w-lg rounded-3xl border border-[#eadbd5] bg-white p-8 text-center shadow-sm">
          <div className="text-4xl">🔒</div>
          <h1 className="mt-4 text-2xl font-bold text-[#741f35]">
            Access Restricted
          </h1>
          <p className="mt-3 text-sm text-[#806d70]">
            Only the Owner and Full Admin can access Store Settings.
          </p>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#faf6f2] p-4 sm:p-8">
      <div className="mx-auto max-w-5xl">
        <div className="mb-8">
          <p className="text-xs font-bold uppercase tracking-[0.25em] text-[#a47a79]">
            Cat's World • Administration
          </p>
          <h1 className="mt-2 text-3xl font-bold text-[#741f35] sm:text-4xl">
            Store Settings
          </h1>
          <p className="mt-2 text-sm text-[#806d70]">
            Manage your store identity, homepage slider, contact information,
            delivery rules and tracking.
          </p>
        </div>

        {error && (
          <div className="mb-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {error}
          </div>
        )}

        {message && (
          <div className="mb-5 rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-800">
            {message}
          </div>
        )}

        <div className="space-y-6">
          <section className="rounded-3xl border border-[#eadbd5] bg-white p-5 shadow-sm sm:p-7">
            <div className="mb-6">
              <h2 className="text-xl font-bold text-[#741f35]">
                Store Identity
              </h2>
              <p className="mt-1 text-sm text-[#907b7e]">
                Customize your brand name, store logo and browser favicon.
              </p>
            </div>

            <div>
              <label className={labelClass}>Store Name</label>
              <input
                className={inputClass}
                value={settings.store_name}
                onChange={(e) => updateField("store_name", e.target.value)}
                placeholder="Cat's World"
              />
            </div>

            <div className="mt-6">
              <label className={labelClass}>Store Logo</label>

              <div className="mt-3 flex flex-col items-center gap-5 rounded-2xl border border-dashed border-[#d9c2bd] bg-[#fcf9f6] p-6 sm:flex-row">
                <div className="flex h-32 w-32 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-[#eadbd5] bg-white">
                  {settings.logo_url ? (
                    <img
                      src={settings.logo_url}
                      alt="Store logo preview"
                      className="h-full w-full object-contain p-2"
                    />
                  ) : (
                    <span className="text-center text-xs text-[#a58b8d]">
                      Logo Preview
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap gap-3">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => uploadLogo(e.target.files?.[0])}
                  />
                  <button
                    type="button"
                    className={buttonClass}
                    disabled={busy}
                    onClick={() => fileInputRef.current?.click()}
                  >
                    {uploading ? "Uploading..." : "Upload Logo"}
                  </button>
                  <button
                    type="button"
                    className={buttonClass}
                    disabled={busy || !settings.logo_url}
                    onClick={() => updateField("logo_url", "")}
                  >
                    Remove Logo
                  </button>
                </div>
              </div>

              <p className="mt-2 text-xs text-[#9a8587]">
                Image formats supported. Maximum size: 5 MB.
              </p>
            </div>

            <div className="mt-8 border-t border-[#eadbd5] pt-7">
              <label className={labelClass}>Website Favicon</label>
              <p className="mt-1 text-sm text-[#907b7e]">
                This small icon appears in the browser tab beside your website name.
              </p>

              <div className="mt-4 flex flex-col items-center gap-5 rounded-2xl border border-dashed border-[#d9c2bd] bg-[#fcf9f6] p-6 sm:flex-row">
                <div className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-[#eadbd5] bg-white">
                  {settings.favicon_url ? (
                    <img
                      src={settings.favicon_url}
                      alt="Website favicon preview"
                      className="h-16 w-16 object-contain"
                    />
                  ) : (
                    <span className="text-center text-xs text-[#a58b8d]">
                      Favicon Preview
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap gap-3">
                  <input
                    ref={faviconInputRef}
                    type="file"
                    accept=".png,.ico,.jpg,.jpeg,.webp,image/png,image/x-icon,image/vnd.microsoft.icon,image/jpeg,image/webp"
                    className="hidden"
                    onChange={(e) => uploadFavicon(e.target.files?.[0])}
                  />
                  <button
                    type="button"
                    className={buttonClass}
                    disabled={busy}
                    onClick={() => faviconInputRef.current?.click()}
                  >
                    {uploadingFavicon ? "Uploading..." : "Upload Favicon"}
                  </button>
                  <button
                    type="button"
                    className={buttonClass}
                    disabled={busy || !settings.favicon_url}
                    onClick={() => updateField("favicon_url", "")}
                  >
                    Remove Favicon
                  </button>
                </div>
              </div>

              <p className="mt-2 text-xs text-[#9a8587]">
                Supported: PNG, ICO, JPG and WebP. Maximum size: 5 MB.
                A square image is recommended.
              </p>
            </div>
          </section>

          <section className="rounded-3xl border-2 border-[#d9c2bd] bg-white p-5 shadow-sm sm:p-7">
            <div className="mb-6">
              <p className="text-xs font-bold uppercase tracking-widest text-[#a47a79]">
                Homepage Design
              </p>
              <h2 className="mt-2 text-xl font-bold text-[#741f35]">
                Hero Image Slider
              </h2>
              <p className="mt-1 text-sm text-[#907b7e]">
                Upload and manage the three main banners shown on your homepage.
                Each image can be up to 8 MB.
              </p>
            </div>

            <div className="space-y-7">
              {settings.hero_slides.map((slide, index) => (
                <div
                  key={index}
                  className="rounded-2xl border border-[#eadbd5] bg-[#fcf9f6] p-4 sm:p-5"
                >
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                    <h3 className="text-lg font-bold text-[#741f35]">
                      Slide {index + 1}
                    </h3>

                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        updateSlide(index, "enabled", !slide.enabled)
                      }
                      className={`rounded-full px-4 py-2 text-xs font-bold ${
                        slide.enabled
                          ? "bg-green-100 text-green-800"
                          : "bg-gray-200 text-gray-600"
                      }`}
                    >
                      {slide.enabled ? "Enabled" : "Disabled"}
                    </button>
                  </div>

                  <div className="overflow-hidden rounded-xl border border-[#eadbd5] bg-white">
                    {slide.image_url ? (
                      <img
                        src={slide.image_url}
                        alt={`Hero slide ${index + 1}`}
                        className="h-48 w-full object-cover sm:h-64"
                      />
                    ) : (
                      <div className="flex h-48 items-center justify-center bg-[#f2e8e3] text-sm text-[#907b7e] sm:h-64">
                        No image uploaded yet
                      </div>
                    )}
                  </div>

                  <input
                    ref={(element) => {
                      slideInputRefs.current[index] = element;
                    }}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) =>
                      uploadHeroImage(index, e.target.files?.[0])
                    }
                  />

                  <div className="mt-4 flex flex-wrap gap-3">
                    <button
                      type="button"
                      className={buttonClass}
                      disabled={busy}
                      onClick={() => slideInputRefs.current[index]?.click()}
                    >
                      {uploadingSlide === index
                        ? "Uploading..."
                        : slide.image_url
                          ? "Replace Image"
                          : "Upload Image"}
                    </button>

                    <button
                      type="button"
                      className={buttonClass}
                      disabled={busy || !slide.image_url}
                      onClick={() => updateSlide(index, "image_url", "")}
                    >
                      Remove Image
                    </button>
                  </div>

                  <p className="mt-2 text-xs text-[#9a8587]">
                    Choose a wide landscape image for the best banner appearance.
                    Maximum size: 8 MB.
                  </p>

                  <div className="mt-5 space-y-4">
                    <div>
                      <label className={labelClass}>Slide Title</label>
                      <input
                        className={inputClass}
                        value={slide.title}
                        onChange={(e) =>
                          updateSlide(index, "title", e.target.value)
                        }
                        placeholder="Enter slide title"
                      />
                    </div>

                    <div>
                      <label className={labelClass}>Description</label>
                      <textarea
                        className={inputClass}
                        rows={3}
                        value={slide.description}
                        onChange={(e) =>
                          updateSlide(index, "description", e.target.value)
                        }
                        placeholder="Enter slide description"
                      />
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <label className={labelClass}>Button Text</label>
                        <input
                          className={inputClass}
                          value={slide.button_text}
                          onChange={(e) =>
                            updateSlide(index, "button_text", e.target.value)
                          }
                          placeholder="SHOP NOW"
                        />
                      </div>

                      <div>
                        <label className={labelClass}>Button Link</label>
                        <input
                          className={inputClass}
                          value={slide.button_link}
                          onChange={(e) =>
                            updateSlide(index, "button_link", e.target.value)
                          }
                          placeholder="#shop or /shop"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-5 rounded-xl border border-[#eadbd5] bg-[#fcf9f6] p-4 text-sm text-[#806d70]">
              <strong className="text-[#741f35]">Important:</strong>{" "}
              Uploading an image does not publish it immediately. Click
              <strong> Save Changes</strong> at the bottom to apply all slider
              changes to your store.
            </div>
          </section>

          <section className="rounded-3xl border border-[#eadbd5] bg-white p-5 shadow-sm sm:p-7">
            <div className="mb-6">
              <h2 className="text-xl font-bold text-[#741f35]">
                Google Analytics & Tracking
              </h2>
              <p className="mt-1 text-sm text-[#907b7e]">
                Add your Google tracking IDs to manage website analytics.
              </p>
            </div>

            <div className="space-y-5">
              <div>
                <label className={labelClass}>Google Tag Manager ID</label>
                <input
                  className={inputClass}
                  value={settings.gtm_id}
                  onChange={(e) =>
                    updateField("gtm_id", e.target.value.toUpperCase())
                  }
                  placeholder="GTM-XXXXXXXX"
                  autoCapitalize="characters"
                />
                <p className="mt-2 text-xs text-[#9a8587]">
                  Example: GTM-ABC1234. Find this ID in your Google Tag Manager container.
                </p>
              </div>

              <div>
                <label className={labelClass}>GA4 Measurement ID</label>
                <input
                  className={inputClass}
                  value={settings.ga4_measurement_id}
                  onChange={(e) =>
                    updateField(
                      "ga4_measurement_id",
                      e.target.value.toUpperCase()
                    )
                  }
                  placeholder="G-XXXXXXXXXX"
                  autoCapitalize="characters"
                />
                <p className="mt-2 text-xs text-[#9a8587]">
                  Example: G-ABC1234567. Find this ID in Google Analytics → Admin → Data Streams.
                </p>
              </div>

              <div className="rounded-xl border border-[#eadbd5] bg-[#fcf9f6] p-4 text-sm text-[#806d70]">
                <strong className="text-[#741f35]">Important:</strong>{" "}
                Saving these IDs stores them in your store settings. The website
                tracking integration and Google Tag Manager tag configuration
                must also be completed before analytics data appears in GA4.
              </div>
            </div>
          </section>

          <section className="rounded-3xl border border-[#eadbd5] bg-white p-5 shadow-sm sm:p-7">
            <div className="mb-6">
              <h2 className="text-xl font-bold text-[#741f35]">
                Contact Information
              </h2>
              <p className="mt-1 text-sm text-[#907b7e]">
                Set your store's contact details.
              </p>
            </div>

            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <label className={labelClass}>Contact Email</label>
                <input
                  type="email"
                  className={inputClass}
                  value={settings.contact_email}
                  onChange={(e) =>
                    updateField("contact_email", e.target.value)
                  }
                  placeholder="hello@example.com"
                />
              </div>

              <div>
                <label className={labelClass}>Contact Phone</label>
                <input
                  className={inputClass}
                  value={settings.contact_phone}
                  onChange={(e) =>
                    updateField("contact_phone", e.target.value)
                  }
                  placeholder="+966..."
                />
              </div>

              <div className="sm:col-span-2">
                <label className={labelClass}>WhatsApp Number</label>
                <input
                  className={inputClass}
                  value={settings.whatsapp_number}
                  onChange={(e) =>
                    updateField("whatsapp_number", e.target.value)
                  }
                  placeholder="+966..."
                />
                <p className="mt-2 text-xs text-[#9a8587]">
                  Include your country code.
                </p>
              </div>
            </div>
          </section>

          <section className="rounded-3xl border border-[#eadbd5] bg-white p-5 shadow-sm sm:p-7">
            <div className="mb-6">
              <h2 className="text-xl font-bold text-[#741f35]">
                Delivery Settings
              </h2>
              <p className="mt-1 text-sm text-[#907b7e]">
                Configure delivery charges and free delivery threshold.
              </p>
            </div>

            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <label className={labelClass}>Delivery Fee (SAR)</label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  className={inputClass}
                  value={settings.delivery_fee}
                  onChange={(e) =>
                    updateField("delivery_fee", Number(e.target.value))
                  }
                />
              </div>

              <div>
                <label className={labelClass}>Free Delivery Above (SAR)</label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  className={inputClass}
                  value={settings.free_delivery_threshold}
                  onChange={(e) =>
                    updateField(
                      "free_delivery_threshold",
                      Number(e.target.value)
                    )
                  }
                />
              </div>
            </div>
          </section>

          <section className="rounded-3xl border border-[#eadbd5] bg-white p-5 shadow-sm sm:p-7">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div>
                <h2 className="text-xl font-bold text-[#741f35]">
                  Store Availability
                </h2>
                <p className="mt-1 text-sm text-[#907b7e]">
                  Control whether your store is open or closed.
                </p>
              </div>

              <button
                type="button"
                className={buttonClass}
                disabled={busy}
                onClick={() =>
                  updateField("is_store_open", !settings.is_store_open)
                }
              >
                {settings.is_store_open ? "Store: Open" : "Store: Closed"}
              </button>
            </div>
          </section>

          <section className="rounded-3xl border border-[#eadbd5] bg-white p-5 shadow-sm sm:p-7">
            <div className="flex flex-col gap-3 sm:flex-row sm:justify-end">
              <button
                type="button"
                className={buttonClass}
                onClick={cancelChanges}
                disabled={busy}
              >
                Cancel Changes
              </button>

              <button
                type="button"
                className={buttonClass}
                onClick={loadSettings}
                disabled={busy}
              >
                Reload Settings
              </button>

              <button
                type="button"
                className={buttonClass}
                onClick={saveSettings}
                disabled={busy}
              >
                {saving ? "Saving..." : "Save Changes"}
              </button>
            </div>
          </section>
        </div>

        <p className="mt-6 text-center text-xs text-[#a18c8d]">
          Cat's World • Store Control Center
        </p>
      </div>
    </main>
  );
}
