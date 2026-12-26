/**
 * Fiona Florist by Dhanika - Store Admin Logic
 * Private Admin Studio for Products, Media & Website Sections.
 * Securely authenticated via SHA-256 hash verification.
 */
"use strict";

document.addEventListener("DOMContentLoaded", () => {
  // Elements
  const loginPanel = document.getElementById("login-panel");
  const dashboard = document.getElementById("dashboard");
  const loginForm = document.getElementById("login-form");
  const loginMessage = document.getElementById("login-message");
  const dashboardMessage = document.getElementById("dashboard-message");
  const logoutButton = document.getElementById("logout-button");

  // Forms
  const productForm = document.getElementById("product-form");
  const sectionForm = document.getElementById("section-form");
  const deleteProductBtn = document.getElementById("delete-product-btn");
  const deleteSectionBtn = document.getElementById("delete-section-btn");

  // Media preview containers
  const productImagePreview = document.getElementById("product-image-preview");
  const productVideoPreview = document.getElementById("product-video-preview");
  const sectionMediaPreview = document.getElementById("section-media-preview");

  // State
  let allProducts = [];
  let allSections = [];
  let pendingProductImageData = "";
  let pendingProductVideoData = "";
  let pendingSectionMediaData = "";

  // ============================================================
  // SECURE AUTHENTICATION (SHA-256 HASH VERIFICATION)
  // Credentials are not stored as plain text anywhere in the code.
  // ============================================================
  const VALID_ID_HASHES = [
    "a8f93958a5dcee340ce59b465df4087d94e30b033a21f31d28c08c8296513f99", // Admin Number Hash
    "71948b926f0b62d460c82a515c1ccd547f46152f45363c82262da39d89e758e9"  // Admin ID Hash
  ];
  const VALID_PWD_HASH = "f08a723d52b6dc68c1aabd9a973065cc2de0f5bd8ec467ceb254368b330c46a5"; // Admin Password Hash

  async function sha256(str) {
    const encoder = new TextEncoder();
    const data = encoder.encode(str);
    const hashBuf = await crypto.subtle.digest("SHA-256", data);
    return Array.from(new Uint8Array(hashBuf))
      .map(b => b.toString(16).padStart(2, "0"))
      .join("");
  }

  async function verifyAdmin(identifier, password) {
    const cleanId = String(identifier || "").trim().toLowerCase();
    const cleanPwd = String(password || "");
    if (!cleanId || !cleanPwd) return false;

    const [idHash, pwdHash] = await Promise.all([
      sha256(cleanId),
      sha256(cleanPwd)
    ]);

    return VALID_ID_HASHES.includes(idHash) && pwdHash === VALID_PWD_HASH;
  }

  function isAdminLoggedIn() {
    return localStorage.getItem("fiona_admin_active") === "true";
  }

  function setAdminSession(active) {
    if (active) {
      localStorage.setItem("fiona_admin_active", "true");
    } else {
      localStorage.removeItem("fiona_admin_active");
    }
  }

  function showDashboard(isVisible) {
    loginPanel.hidden = isVisible;
    dashboard.hidden = !isVisible;
    logoutButton.hidden = !isVisible;
    if (isVisible) {
      loadAndRenderAll();
    }
  }

  function setMessage(element, message, isError = false) {
    if (!element) return;
    element.textContent = message;
    element.classList.toggle("is-error", isError);
    if (message) {
      setTimeout(() => {
        if (element.textContent === message) {
          element.textContent = "";
          element.classList.remove("is-error");
        }
      }, 5000);
    }
  }

  // ============================================================
  // LOGIN & LOGOUT HANDLERS
  // ============================================================
  loginForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    setMessage(loginMessage, "Verifying credentials…");

    const identifier = document.getElementById("admin-identifier").value.trim();
    const password = document.getElementById("admin-password").value;

    const isValid = await verifyAdmin(identifier, password);
    if (isValid) {
      setAdminSession(true);
      setMessage(loginMessage, "");
      showDashboard(true);
      setMessage(dashboardMessage, "Welcome back, Admin Dhanika! 🌸");
    } else {
      setMessage(loginMessage, "Incorrect admin mobile number/ID or password.", true);
    }
  });

  logoutButton.addEventListener("click", () => {
    setAdminSession(false);
    showDashboard(false);
    loginForm.reset();
  });

  // ============================================================
  // IMAGE COMPRESSION HELPER (Canvas-based)
  // Keeps photo files lightweight (< 150KB) for fast client loading
  // ============================================================
  function resizeImageFile(file, maxWidth = 1000, quality = 0.82) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const img = new Image();
        img.onload = () => {
          let width = img.width;
          let height = img.height;
          if (width > maxWidth) {
            height = Math.round((height * maxWidth) / width);
            width = maxWidth;
          }
          const canvas = document.createElement("canvas");
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext("2d");
          ctx.drawImage(img, 0, 0, width, height);
          resolve(canvas.toDataURL("image/jpeg", quality));
        };
        img.onerror = () => reject(new Error("Could not decode image."));
        img.src = e.target.result;
      };
      reader.onerror = () => reject(new Error("Could not read file."));
      reader.readAsDataURL(file);
    });
  }

  function readFileAsDataUrl(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(new Error("Could not read media file."));
      reader.readAsDataURL(file);
    });
  }

  // File upload change listeners for instant previews
  const productImageFileInput = document.getElementById("product-media-file");
  if (productImageFileInput) {
    productImageFileInput.addEventListener("change", async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      try {
        pendingProductImageData = await resizeImageFile(file, 1000, 0.84);
        renderPreview(productImagePreview, pendingProductImageData, "image");
      } catch (err) {
        console.error(err);
      }
    });
  }

  const productVideoFileInput = document.getElementById("product-video-file");
  if (productVideoFileInput) {
    productVideoFileInput.addEventListener("change", async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      try {
        pendingProductVideoData = await readFileAsDataUrl(file);
        renderPreview(productVideoPreview, pendingProductVideoData, "video");
      } catch (err) {
        console.error(err);
      }
    });
  }

  const sectionMediaFileInput = document.getElementById("section-media-file");
  if (sectionMediaFileInput) {
    sectionMediaFileInput.addEventListener("change", async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      try {
        const isVideo = file.type.startsWith("video/");
        pendingSectionMediaData = isVideo ? await readFileAsDataUrl(file) : await resizeImageFile(file, 1200, 0.84);
        renderPreview(sectionMediaPreview, pendingSectionMediaData, isVideo ? "video" : "image");
      } catch (err) {
        console.error(err);
      }
    });
  }

  function renderPreview(container, src, type) {
    if (!container) return;
    if (!src) {
      container.hidden = true;
      container.innerHTML = "";
      return;
    }
    container.hidden = false;
    if (type === "video") {
      container.innerHTML = `
        <video src="${src}" controls style="max-height:160px; max-width:100%; border-radius:var(--radius-sm);"></video>
        <button type="button" class="btn-clear-preview" title="Remove preview">&times;</button>
      `;
    } else {
      container.innerHTML = `
        <img src="${src}" alt="Preview" style="max-height:140px; max-width:100%; border-radius:var(--radius-sm); object-fit:cover;">
        <button type="button" class="btn-clear-preview" title="Remove preview">&times;</button>
      `;
    }
    const clearBtn = container.querySelector(".btn-clear-preview");
    if (clearBtn) {
      clearBtn.addEventListener("click", () => {
        container.hidden = true;
        container.innerHTML = "";
      });
    }
  }

  // ============================================================
  // LOAD & RENDER DATA
  // ============================================================
  async function loadAndRenderAll() {
    try {
      allProducts = await StoreData.loadProducts();
      allSections = StoreData.getLocalSections() || [];

      // Update counters
      const pCount = document.getElementById("product-count-badge");
      if (pCount) pCount.textContent = `${allProducts.length} items`;
      const sCount = document.getElementById("section-count-badge");
      if (sCount) sCount.textContent = `${allSections.length} sections`;

      renderCategories();
      renderProductList();
      renderSectionList();
    } catch (err) {
      console.error("Error loading store data:", err);
      setMessage(dashboardMessage, "Could not load data.", true);
    }
  }

  // ============================================================
  // CATEGORY MANAGEMENT
  // ============================================================
  function renderCategories(selectedId) {
    const select = document.getElementById("product-category");
    const pillsContainer = document.getElementById("admin-category-pills");
    if (!select || !pillsContainer) return;

    const categories = StoreData.loadCategories();
    const currentVal = selectedId || select.value;

    // 1. Populate <select> dropdown
    select.innerHTML = categories.map(cat => `
      <option value="${cat.id}">${cat.name}</option>
    `).join("");

    if (currentVal && categories.some(c => c.id === currentVal)) {
      select.value = currentVal;
    }

    // 2. Populate Category Pills
    pillsContainer.innerHTML = categories.map(cat => {
      const isDefault = cat.isDefault !== false;
      const delBtn = !isDefault
        ? `<button type="button" class="btn-del-cat" data-id="${cat.id}" title="Delete category">&times;</button>`
        : "";
      return `
        <span class="category-chip ${isDefault ? 'is-default' : ''}">
          <span>${cat.name}</span>
          ${delBtn}
        </span>
      `;
    }).join("");

    // Bind delete category buttons
    pillsContainer.querySelectorAll(".btn-del-cat").forEach(btn => {
      btn.addEventListener("click", () => {
        const catId = btn.getAttribute("data-id");
        const cat = categories.find(c => c.id === catId);
        const name = cat ? cat.name : catId;
        if (confirm(`Delete category "${name}"? Products in this category will remain, but the category tab will be removed.`)) {
          StoreData.deleteCategory(catId);
          renderCategories();
          setMessage(dashboardMessage, `Category "${name}" deleted.`);
        }
      });
    });
  }

  // Add category button & Enter key listener
  const btnAddCat = document.getElementById("btn-add-category");
  const newCatInput = document.getElementById("new-category-name");
  const btnToggleCatManager = document.getElementById("btn-toggle-cat-manager");
  const catManagerBox = document.getElementById("category-manager-box");

  if (btnAddCat && newCatInput) {
    const handleAddCategory = () => {
      const name = newCatInput.value.trim();
      if (!name) return;
      try {
        const newCat = StoreData.addCategory(name);
        newCatInput.value = "";
        renderCategories(newCat.id);
        setMessage(dashboardMessage, `Category "${newCat.name}" created! It now appears in your website shop tabs 🌸`);
      } catch (err) {
        setMessage(dashboardMessage, err.message, true);
      }
    };

    btnAddCat.addEventListener("click", handleAddCategory);
    newCatInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        handleAddCategory();
      }
    });
  }

  if (btnToggleCatManager && catManagerBox && newCatInput) {
    btnToggleCatManager.addEventListener("click", () => {
      catManagerBox.scrollIntoView({ behavior: "smooth", block: "center" });
      newCatInput.focus();
    });
  }

  // Render Product List
  function renderProductList() {
    const list = document.getElementById("product-list");
    if (!list) return;
    list.innerHTML = "";

    if (allProducts.length === 0) {
      list.innerHTML = `<p class="text-muted" style="text-align:center; padding:1.5rem;">No products in catalog yet.</p>`;
      return;
    }

    allProducts.forEach((p, index) => {
      const item = document.createElement("div");
      item.className = "admin-list-item";
      
      const thumb = p.image || "assets/logo/logo.jpeg";
      const badgeHtml = p.badge ? `<span class="badge-mini">${p.badge}</span>` : "";
      const statusText = p.active !== false ? "Visible" : "Hidden";
      const statusClass = p.active !== false ? "status-visible" : "status-hidden";

      item.innerHTML = `
        <div style="display:flex; align-items:center; gap:0.75rem; min-width:0;">
          <img src="${thumb}" alt="" class="admin-thumb" onerror="this.src='assets/logo/logo.jpeg'">
          <div style="min-width:0;">
            <strong style="white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${p.name} ${badgeHtml}</strong>
            <small>₹${p.prices?.single || 0} · ${p.category} · <span class="${statusClass}">${statusText}</span></small>
          </div>
        </div>
        <div class="admin-list-actions">
          <button type="button" class="btn-item-edit" title="Edit product details">Edit</button>
          <button type="button" class="btn-item-toggle" title="Toggle visibility on website">${p.active !== false ? "Hide" : "Show"}</button>
          <button type="button" class="btn-item-delete" title="Delete product">&times;</button>
        </div>
      `;

      item.querySelector(".btn-item-edit").addEventListener("click", () => editProduct(p));
      item.querySelector(".btn-item-toggle").addEventListener("click", () => toggleProductActive(index));
      item.querySelector(".btn-item-delete").addEventListener("click", () => deleteProduct(index));

      list.appendChild(item);
    });
  }

  // Render Section List
  function renderSectionList() {
    const list = document.getElementById("section-list");
    if (!list) return;
    list.innerHTML = "";

    if (allSections.length === 0) {
      list.innerHTML = `<p class="text-muted" style="text-align:center; padding:1.5rem;">No custom sections yet. Add one above to showcase videos or featured offers!</p>`;
      return;
    }

    allSections.forEach((s, index) => {
      const item = document.createElement("div");
      item.className = "admin-list-item";
      const statusText = s.active !== false ? "Visible" : "Hidden";
      const statusClass = s.active !== false ? "status-visible" : "status-hidden";

      item.innerHTML = `
        <div>
          <strong>${s.title}</strong>
          <small>Page: ${s.page} · Type: ${s.media_type} · <span class="${statusClass}">${statusText}</span></small>
        </div>
        <div class="admin-list-actions">
          <button type="button" class="btn-item-edit">Edit</button>
          <button type="button" class="btn-item-toggle">${s.active !== false ? "Hide" : "Show"}</button>
          <button type="button" class="btn-item-delete">&times;</button>
        </div>
      `;

      item.querySelector(".btn-item-edit").addEventListener("click", () => editSection(s));
      item.querySelector(".btn-item-toggle").addEventListener("click", () => toggleSectionActive(index));
      item.querySelector(".btn-item-delete").addEventListener("click", () => deleteSection(index));

      list.appendChild(item);
    });
  }

  // ============================================================
  // PRODUCT ACTIONS (ADD, EDIT, DELETE, TOGGLE)
  // ============================================================
  function editProduct(p) {
    renderCategories(p.category);
    document.getElementById("product-id").value = p.id;
    document.getElementById("product-name").value = p.name || "";
    document.getElementById("product-category").value = p.category || "bouquets";
    document.getElementById("product-type").value = p.type || "bouquet";
    document.getElementById("product-badge").value = p.badge || "";
    document.getElementById("product-description").value = p.description || "";

    document.getElementById("price-single").value = p.prices?.single ?? "";
    document.getElementById("price-double").value = p.prices?.double ?? "";
    document.getElementById("price-triple").value = p.prices?.triple ?? "";

    document.getElementById("original-single").value = p.originalPrices?.single ?? "";
    document.getElementById("original-double").value = p.originalPrices?.double ?? "";
    document.getElementById("original-triple").value = p.originalPrices?.triple ?? "";

    document.getElementById("product-image").value = p.image || "";
    document.getElementById("product-video").value = p.video || "";
    document.getElementById("product-order").value = p.sort_order || 0;
    document.getElementById("product-active").checked = p.active !== false;

    // Show preview if image exists
    pendingProductImageData = "";
    pendingProductVideoData = "";
    if (p.image) renderPreview(productImagePreview, p.image, "image");
    if (p.video) renderPreview(productVideoPreview, p.video, "video");

    deleteProductBtn.hidden = false;
    productForm.scrollIntoView({ behavior: "smooth", block: "start" });
    setMessage(dashboardMessage, `Editing "${p.name}". Make changes and click Save Product.`);
  }

  function resetProductForm() {
    productForm.reset();
    document.getElementById("product-id").value = "";
    pendingProductImageData = "";
    pendingProductVideoData = "";
    renderPreview(productImagePreview, "", "image");
    renderPreview(productVideoPreview, "", "video");
    deleteProductBtn.hidden = true;
  }

  document.getElementById("reset-product").addEventListener("click", resetProductForm);

  productForm.addEventListener("submit", (e) => {
    e.preventDefault();
    try {
      const idInput = document.getElementById("product-id").value.trim();
      const name = document.getElementById("product-name").value.trim();
      if (!name) return;

      const single = Number(document.getElementById("price-single").value) || 0;
      const double = Number(document.getElementById("price-double").value) || single * 2;
      const triple = Number(document.getElementById("price-triple").value) || single * 3;

      const origSingle = Number(document.getElementById("original-single").value) || Math.round(single * 1.25);
      const origDouble = Number(document.getElementById("original-double").value) || Math.round(double * 1.25);
      const origTriple = Number(document.getElementById("original-triple").value) || Math.round(triple * 1.25);

      const finalImage = pendingProductImageData || document.getElementById("product-image").value.trim() || "assets/logo/logo.jpeg";
      const finalVideo = pendingProductVideoData || document.getElementById("product-video").value.trim() || "";

      const productObj = {
        id: idInput || (name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") + "-" + Date.now().toString(36)),
        name: name,
        category: document.getElementById("product-category").value,
        type: document.getElementById("product-type").value,
        badge: document.getElementById("product-badge").value.trim(),
        description: document.getElementById("product-description").value.trim(),
        prices: { single, double, triple },
        originalPrices: { single: origSingle, double: origDouble, triple: origTriple },
        image: finalImage,
        video: finalVideo,
        rating: 5.0,
        reviewsCount: 1,
        sort_order: Number(document.getElementById("product-order").value) || 0,
        active: document.getElementById("product-active").checked
      };

      if (idInput) {
        // Update existing
        const idx = allProducts.findIndex(p => p.id === idInput);
        if (idx > -1) {
          allProducts[idx] = Object.assign({}, allProducts[idx], productObj);
        } else {
          allProducts.push(productObj);
        }
      } else {
        // Add new
        allProducts.unshift(productObj);
      }

      StoreData.saveProducts(allProducts);
      resetProductForm();
      loadAndRenderAll();
      setMessage(dashboardMessage, `Product "${name}" saved successfully! 🌸`);
    } catch (err) {
      console.error(err);
      setMessage(dashboardMessage, "Could not save product: " + err.message, true);
    }
  });

  // Delete product button on form
  deleteProductBtn.addEventListener("click", () => {
    const idInput = document.getElementById("product-id").value;
    if (!idInput) return;
    const idx = allProducts.findIndex(p => p.id === idInput);
    if (idx > -1) {
      deleteProduct(idx);
    }
  });

  function deleteProduct(index) {
    const item = allProducts[index];
    if (!item) return;
    if (confirm(`Are you sure you want to delete "${item.name}" from your catalog?`)) {
      allProducts.splice(index, 1);
      StoreData.saveProducts(allProducts);
      resetProductForm();
      loadAndRenderAll();
      setMessage(dashboardMessage, `Deleted "${item.name}".`);
    }
  }

  function toggleProductActive(index) {
    if (!allProducts[index]) return;
    allProducts[index].active = allProducts[index].active === false ? true : false;
    StoreData.saveProducts(allProducts);
    loadAndRenderAll();
  }

  // Restore Default 15 Products
  const seedBtn = document.getElementById("seed-products");
  if (seedBtn) {
    seedBtn.addEventListener("click", () => {
      if (!confirm("Reset to the default 15 handcrafted blooms? Any custom added items will be overwritten.")) return;
      if (typeof PRODUCTS_DATA !== "undefined" && Array.isArray(PRODUCTS_DATA)) {
        allProducts = JSON.parse(JSON.stringify(PRODUCTS_DATA));
        StoreData.saveProducts(allProducts);
        resetProductForm();
        loadAndRenderAll();
        setMessage(dashboardMessage, "Default catalog restored! 🌸");
      }
    });
  }

  // ============================================================
  // SECTION ACTIONS (ADD, EDIT, DELETE, TOGGLE)
  // ============================================================
  function editSection(s) {
    document.getElementById("section-id").value = s.id;
    document.getElementById("section-title").value = s.title || "";
    document.getElementById("section-description").value = s.description || "";
    document.getElementById("section-page").value = s.page || "home";
    document.getElementById("section-media-type").value = s.media_type || "image";
    document.getElementById("section-media-url").value = s.media_url || "";
    document.getElementById("section-button-label").value = s.button_label || "";
    document.getElementById("section-button-url").value = s.button_url || "";
    document.getElementById("section-order").value = s.sort_order || 0;
    document.getElementById("section-active").checked = s.active !== false;

    pendingSectionMediaData = "";
    if (s.media_url) renderPreview(sectionMediaPreview, s.media_url, s.media_type);

    deleteSectionBtn.hidden = false;
    sectionForm.scrollIntoView({ behavior: "smooth", block: "start" });
    setMessage(dashboardMessage, `Editing section "${s.title}".`);
  }

  function resetSectionForm() {
    sectionForm.reset();
    document.getElementById("section-id").value = "";
    pendingSectionMediaData = "";
    renderPreview(sectionMediaPreview, "", "image");
    deleteSectionBtn.hidden = true;
  }

  document.getElementById("reset-section").addEventListener("click", resetSectionForm);

  sectionForm.addEventListener("submit", (e) => {
    e.preventDefault();
    try {
      const idInput = document.getElementById("section-id").value.trim();
      const title = document.getElementById("section-title").value.trim();
      if (!title) return;

      const mediaUrl = pendingSectionMediaData || document.getElementById("section-media-url").value.trim();

      const sectionObj = {
        id: idInput || ("sec-" + Date.now().toString(36)),
        title: title,
        description: document.getElementById("section-description").value.trim(),
        page: document.getElementById("section-page").value,
        media_type: document.getElementById("section-media-type").value,
        media_url: mediaUrl,
        button_label: document.getElementById("section-button-label").value.trim(),
        button_url: document.getElementById("section-button-url").value.trim(),
        sort_order: Number(document.getElementById("section-order").value) || 0,
        active: document.getElementById("section-active").checked
      };

      if (idInput) {
        const idx = allSections.findIndex(s => s.id === idInput);
        if (idx > -1) {
          allSections[idx] = Object.assign({}, allSections[idx], sectionObj);
        } else {
          allSections.push(sectionObj);
        }
      } else {
        allSections.push(sectionObj);
      }

      StoreData.saveSections(allSections);
      resetSectionForm();
      loadAndRenderAll();
      setMessage(dashboardMessage, `Section "${title}" published successfully! 🌸`);
    } catch (err) {
      console.error(err);
      setMessage(dashboardMessage, "Could not save section: " + err.message, true);
    }
  });

  deleteSectionBtn.addEventListener("click", () => {
    const idInput = document.getElementById("section-id").value;
    if (!idInput) return;
    const idx = allSections.findIndex(s => s.id === idInput);
    if (idx > -1) {
      deleteSection(idx);
    }
  });

  function deleteSection(index) {
    const s = allSections[index];
    if (!s) return;
    if (confirm(`Delete section "${s.title}"?`)) {
      allSections.splice(index, 1);
      StoreData.saveSections(allSections);
      resetSectionForm();
      loadAndRenderAll();
      setMessage(dashboardMessage, `Deleted section "${s.title}".`);
    }
  }

  function toggleSectionActive(index) {
    if (!allSections[index]) return;
    allSections[index].active = allSections[index].active === false ? true : false;
    StoreData.saveSections(allSections);
    loadAndRenderAll();
  }

  // ============================================================
  // INITIAL CHECK
  // ============================================================
  if (isAdminLoggedIn()) {
    showDashboard(true);
  } else {
    showDashboard(false);
  }
});
