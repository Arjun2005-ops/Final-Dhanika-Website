"use strict";

/**
 * Fiona Florist by Dhanika - Store Data Layer
 * Handles loading & saving products, dynamic categories, and website sections.
 * Powered by LocalStorage (client-side data persistence).
 */
const StoreData = (() => {
  const PRODUCTS_STORAGE_KEY = "fiona_store_products_v1";
  const SECTIONS_STORAGE_KEY = "fiona_store_sections_v1";
  const CATEGORIES_STORAGE_KEY = "fiona_store_categories_v1";

  const DEFAULT_CATEGORIES = [
    { id: "bouquets", name: "Bouquets", isDefault: true },
    { id: "roses", name: "Roses", isDefault: true },
    { id: "sunflowers", name: "Sunflowers", isDefault: true },
    { id: "flowers", name: "Stems & Lilies", isDefault: true },
    { id: "keychains", name: "Keychains", isDefault: true },
    { id: "accessories", name: "Hair Accessories", isDefault: true }
  ];

  // ============================================================
  // PRODUCTS
  // ============================================================
  function getLocalProducts() {
    try {
      const data = localStorage.getItem(PRODUCTS_STORAGE_KEY);
      if (data) {
        const parsed = JSON.parse(data);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch (e) {
      console.warn("Could not parse products from storage:", e);
    }
    return null;
  }

  function saveProducts(products) {
    if (!Array.isArray(products)) return;
    try {
      localStorage.setItem(PRODUCTS_STORAGE_KEY, JSON.stringify(products));
      window.STORE_PRODUCTS = products;
    } catch (e) {
      console.error("Could not save products to storage:", e);
      throw e;
    }
  }

  async function loadProducts() {
    const local = getLocalProducts();
    if (local) {
      window.STORE_PRODUCTS = local;
      return local;
    }
    const fallback = (typeof PRODUCTS_DATA !== "undefined" && Array.isArray(PRODUCTS_DATA))
      ? PRODUCTS_DATA
      : [];
    window.STORE_PRODUCTS = fallback;
    return fallback;
  }

  // ============================================================
  // CATEGORIES
  // ============================================================
  function getLocalCategories() {
    try {
      const data = localStorage.getItem(CATEGORIES_STORAGE_KEY);
      if (data) {
        const parsed = JSON.parse(data);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch (e) {
      console.warn("Could not parse categories from storage:", e);
    }
    return DEFAULT_CATEGORIES;
  }

  function saveCategories(categories) {
    if (!Array.isArray(categories)) return;
    try {
      localStorage.setItem(CATEGORIES_STORAGE_KEY, JSON.stringify(categories));
    } catch (e) {
      console.error("Could not save categories to storage:", e);
      throw e;
    }
  }

  function loadCategories() {
    const list = [...getLocalCategories()];
    // Auto-detect any extra category already present in products
    const products = window.STORE_PRODUCTS || getLocalProducts() || (typeof PRODUCTS_DATA !== "undefined" ? PRODUCTS_DATA : []);
    if (Array.isArray(products)) {
      products.forEach(p => {
        if (p && p.category) {
          const cleanId = String(p.category).toLowerCase().trim();
          if (cleanId && !list.some(c => c.id === cleanId)) {
            const prettyName = p.category.charAt(0).toUpperCase() + p.category.slice(1);
            list.push({ id: cleanId, name: prettyName, isDefault: false });
          }
        }
      });
    }
    return list;
  }

  function addCategory(name) {
    const cleanName = String(name || "").trim();
    if (!cleanName) throw new Error("Category name cannot be empty.");
    const id = cleanName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    if (!id) throw new Error("Invalid category name.");
    
    const current = loadCategories();
    if (current.some(c => c.id === id)) {
      throw new Error(`Category "${cleanName}" already exists.`);
    }
    const newCat = { id, name: cleanName, isDefault: false };
    current.push(newCat);
    saveCategories(current);
    return newCat;
  }

  function deleteCategory(id) {
    const current = loadCategories().filter(c => c.id !== id);
    saveCategories(current);
    return current;
  }

  // ============================================================
  // SECTIONS
  // ============================================================
  function getLocalSections() {
    try {
      const data = localStorage.getItem(SECTIONS_STORAGE_KEY);
      if (data) {
        const parsed = JSON.parse(data);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch (e) {
      console.warn("Could not parse sections from storage:", e);
    }
    return [];
  }

  function saveSections(sections) {
    if (!Array.isArray(sections)) return;
    try {
      localStorage.setItem(SECTIONS_STORAGE_KEY, JSON.stringify(sections));
    } catch (e) {
      console.error("Could not save sections to storage:", e);
      throw e;
    }
  }

  async function loadSections(page) {
    const all = getLocalSections();
    if (!all || !Array.isArray(all)) return [];
    return all
      .filter(s => s.active !== false)
      .filter(s => !page || s.page === "both" || s.page === page)
      .sort((a, b) => (Number(a.sort_order) || 0) - (Number(b.sort_order) || 0));
  }

  function safeUrl(value) {
    if (!value) return "";
    const str = String(value).trim();
    if (str.startsWith("data:image/") || str.startsWith("data:video/")) return str;
    try {
      const url = new URL(str, window.location.href);
      return (url.protocol === "https:" || url.protocol === "http:" || url.origin === window.location.origin) ? url.href : "";
    } catch {
      return "";
    }
  }

  function escapeHtml(value) {
    return String(value || "").replace(/[&<>"']/g, character => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    })[character]);
  }

  async function renderSections(container) {
    if (!container) return;
    const pageTarget = container.dataset.managedSections || "home";
    try {
      const sections = await loadSections(pageTarget);
      if (!sections || sections.length === 0) {
        container.innerHTML = "";
        return;
      }

      container.innerHTML = sections.map(section => {
        const media = safeUrl(section.media_url);
        const buttonUrl = safeUrl(section.button_url);
        const mediaMarkup = media && section.media_type === "video"
          ? `<video src="${escapeHtml(media)}" controls preload="metadata" style="max-width:100%; border-radius:var(--radius-md); box-shadow:var(--shadow-md);"></video>`
          : media
            ? `<img src="${escapeHtml(media)}" alt="${escapeHtml(section.title)}" loading="lazy" style="max-width:100%; border-radius:var(--radius-md); box-shadow:var(--shadow-md); object-fit:cover;">`
            : "";
        const buttonMarkup = buttonUrl && section.button_label
          ? `<a class="btn btn-primary" href="${escapeHtml(buttonUrl)}">${escapeHtml(section.button_label)}</a>`
          : "";
        return `
          <section class="managed-section">
            <div class="container managed-section-content">
              ${mediaMarkup}
              <div class="managed-section-text">
                <span class="subheading">✦ Special Spotlight ✦</span>
                <h2 class="heading-secondary">${escapeHtml(section.title)}</h2>
                <p>${escapeHtml(section.description)}</p>
                ${buttonMarkup ? `<div style="margin-top:1.25rem;">${buttonMarkup}</div>` : ""}
              </div>
            </div>
          </section>
        `;
      }).join("");
    } catch (error) {
      console.error("Could not render store sections:", error);
    }
  }

  document.addEventListener("DOMContentLoaded", () => {
    document.querySelectorAll("[data-managed-sections]").forEach(renderSections);
  });

  return {
    loadProducts,
    loadSections,
    loadCategories,
    saveProducts,
    saveSections,
    saveCategories,
    addCategory,
    deleteCategory,
    getLocalProducts,
    getLocalSections,
    getLocalCategories,
    renderSections,
    safeUrl
  };
})();
