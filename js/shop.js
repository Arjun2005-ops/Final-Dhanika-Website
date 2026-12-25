/**
 * Fiona Florist by Dhanika - Flower Shop Logic
 * Handles product rendering, variant selection, live price updates, category filtering, and search.
 */

document.addEventListener("DOMContentLoaded", () => {
  const productsContainer = document.getElementById("products-grid");
  const searchInput = document.getElementById("shop-search-input");
  const filterButtons = document.querySelectorAll(".filter-btn");
  const sortSelect = document.getElementById("shop-sort-select");

  let currentCategory = "all";
  let searchQuery = "";
  let currentSort = "default";
  let visibleProducts = PRODUCTS_DATA;

  function escapeHtml(value) {
    return String(value || "").replace(/[&<>"']/g, character => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    })[character]);
  }

  function safeMediaUrl(value) {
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

  // Check URL query parameters (e.g. ?search=rose or ?category=tulips)
  const urlParams = new URLSearchParams(window.location.search);
  if (urlParams.has("search")) {
    searchQuery = urlParams.get("search").trim().toLowerCase();
    if (searchInput) searchInput.value = searchQuery;
  }
  if (urlParams.has("category")) {
    currentCategory = urlParams.get("category").toLowerCase();
  }

  // Function to render dynamic category filter tabs
  function renderCategoryTabs() {
    const tabsContainers = document.querySelectorAll(".category-tabs");
    if (!tabsContainers || tabsContainers.length === 0) return;

    const categories = (typeof StoreData !== "undefined" && typeof StoreData.loadCategories === "function")
      ? StoreData.loadCategories()
      : [
          { id: "bouquets", name: "Bouquets" },
          { id: "roses", name: "Roses" },
          { id: "sunflowers", name: "Sunflowers" },
          { id: "flowers", name: "Stems & Lilies" },
          { id: "keychains", name: "Keychains" },
          { id: "accessories", name: "Hair Accessories" }
        ];

    const totalCount = visibleProducts.length;

    tabsContainers.forEach(container => {
      let html = `<button type="button" class="filter-btn ${currentCategory === 'all' ? 'active' : ''}" data-category="all">All Items (${totalCount})</button>`;
      
      categories.forEach(cat => {
        // Count items matching this category
        const count = visibleProducts.filter(p => {
          if (cat.id === "bouquets") return p.type === "bouquet" || p.category === "bouquets";
          if (cat.id === "roses") return p.category === "roses";
          if (cat.id === "sunflowers") return p.category === "sunflowers" || p.id.includes("sunflower");
          if (cat.id === "flowers") return p.category === "flowers" || p.category === "lilies";
          if (cat.id === "keychains") return p.category === "keychains" || p.type === "keychain";
          if (cat.id === "accessories") return p.category === "accessories" || p.type === "accessory";
          return p.category === cat.id || p.type === cat.id;
        }).length;

        const countBadge = count > 0 ? ` (${count})` : "";
        const isActive = currentCategory === cat.id ? "active" : "";
        html += `<button type="button" class="filter-btn ${isActive}" data-category="${escapeHtml(cat.id)}">${escapeHtml(cat.name)}${countBadge}</button>`;
      });

      container.innerHTML = html;

      // Bind click listeners
      container.querySelectorAll(".filter-btn").forEach(btn => {
        btn.addEventListener("click", () => {
          document.querySelectorAll(".category-tabs .filter-btn").forEach(b => b.classList.remove("active"));
          btn.classList.add("active");
          currentCategory = btn.getAttribute("data-category");
          renderProducts();
        });
      });
    });
  }

  // Initial tab binding if HTML already has buttons
  if (filterButtons.length > 0) {
    filterButtons.forEach(btn => {
      btn.addEventListener("click", () => {
        document.querySelectorAll(".category-tabs .filter-btn").forEach(b => b.classList.remove("active"));
        btn.classList.add("active");
        currentCategory = btn.getAttribute("data-category");
        renderProducts();
      });
    });
  }

  if (searchInput) {
    searchInput.addEventListener("input", (e) => {
      searchQuery = e.target.value.trim().toLowerCase();
      renderProducts();
    });
  }

  if (sortSelect) {
    sortSelect.addEventListener("change", (e) => {
      currentSort = e.target.value;
      renderProducts();
    });
  }

  /**
   * Filter and sort products according to user interaction
   */
  function getFilteredProducts() {
    return visibleProducts.filter(product => {
      // Category match
      let matchCategory = true;
      if (currentCategory === "bouquets") {
        matchCategory = product.type === "bouquet" || product.category === "bouquets";
      } else if (currentCategory === "roses") {
        matchCategory = product.category === "roses";
      } else if (currentCategory === "sunflowers") {
        matchCategory = product.category === "sunflowers" || product.id.includes("sunflower");
      } else if (currentCategory === "flowers") {
        matchCategory = product.category === "flowers" || product.category === "lilies";
      } else if (currentCategory === "keychains") {
        matchCategory = product.category === "keychains" || product.type === "keychain";
      } else if (currentCategory === "accessories") {
        matchCategory = product.category === "accessories" || product.type === "accessory";
      } else if (currentCategory === "singles") {
        matchCategory = product.type === "single";
      } else if (currentCategory !== "all") {
        matchCategory = product.category === currentCategory || product.type === currentCategory;
      }

      // Search query match
      const matchSearch = searchQuery === "" ||
        product.name.toLowerCase().includes(searchQuery) ||
        product.description.toLowerCase().includes(searchQuery) ||
        product.category.toLowerCase().includes(searchQuery);

      return matchCategory && matchSearch;
    }).sort((a, b) => {
      if (currentSort === "price-low") {
        return a.prices.single - b.prices.single;
      } else if (currentSort === "price-high") {
        return b.prices.single - a.prices.single;
      } else if (currentSort === "name") {
        return a.name.localeCompare(b.name);
      }
      return 0; // Default order
    });
  }

  /**
   * Render products cards into the DOM
   */
  function renderProducts() {
    if (!productsContainer) return;

    const filtered = getFilteredProducts();

    if (filtered.length === 0) {
      productsContainer.innerHTML = `
        <div class="no-results" style="grid-column: 1 / -1; text-align: center; padding: 4rem 1rem;">
          <div class="no-results-icon" style="font-size: 3rem; margin-bottom: 1rem;">🌸</div>
          <h3 class="heading-tertiary">No Creations Found</h3>
          <p class="text-muted" style="margin-bottom: 1.5rem;">
            We couldn't find any creations matching "${escapeHtml(searchQuery || currentCategory)}".
          </p>
          <button class="btn btn-secondary btn-sm" id="btn-reset-filters">
            Show All Creations
          </button>
        </div>
      `;

      const resetBtn = document.getElementById("btn-reset-filters");
      if (resetBtn) {
        resetBtn.addEventListener("click", () => {
          searchQuery = "";
          currentCategory = "all";
          if (searchInput) searchInput.value = "";
          filterButtons.forEach(b => {
            b.classList.toggle("active", b.getAttribute("data-category") === "all");
          });
          renderProducts();
        });
      }
      return;
    }

    productsContainer.innerHTML = filtered.map(product => {
      const singlePrice = Number(product.prices.single) || 0;
      const singleOriginal = Number(product.originalPrices.single) || 0;
      const isPack = product.type === "keychain" || product.type === "accessory";
      const imageUrl = safeMediaUrl(product.image);
      const videoUrl = safeMediaUrl(product.video);
      const categoryLabel = product.type === "bouquet" 
        ? "Handcrafted Bouquet" 
        : product.type === "keychain" 
          ? "Handmade Keychain" 
          : product.type === "accessory" 
            ? "Hair Accessory" 
            : "Single Stem Flower";

      const variantLabel = isPack ? "Select Pack Size:" : "Choose Arrangement Size:";
      const opt1 = isPack ? "1 Pc" : "Single";
      const opt2 = isPack ? "2 Pcs" : "Double";
      const opt3 = isPack ? "3 Pcs" : "Triple";
      
      return `
        <article class="product-card" data-product-id="${product.id}">
          ${product.badge ? `<span class="card-badge">${escapeHtml(product.badge)}</span>` : ""}
          <div class="card-image-box">
            ${videoUrl
              ? `<video src="${escapeHtml(videoUrl)}" aria-label="${escapeHtml(product.name)} video" controls preload="metadata"></video>`
              : imageUrl
                ? `<img src="${escapeHtml(imageUrl)}" alt="${escapeHtml(product.name)} - Handmade Pipe Cleaner" loading="lazy">`
                : `<div class="card-image-placeholder" aria-label="No product photo available">🌸</div>`}
          </div>
          <div class="card-content">
            <span class="card-category">${escapeHtml(categoryLabel)}</span>
            <h3 class="card-title">${escapeHtml(product.name)}</h3>
            <p class="card-description">${escapeHtml(product.description)}</p>
            
            <div class="variant-selector">
              <span class="variant-label">${variantLabel}</span>
              <div class="variant-options">
                <button type="button" class="variant-btn active" data-variant="single">${opt1}</button>
                <button type="button" class="variant-btn" data-variant="double">${opt2}</button>
                <button type="button" class="variant-btn" data-variant="triple">${opt3}</button>
              </div>
            </div>

            <div class="card-bottom">
              <div class="price-quantity-row">
                <div>
                  <span class="product-price">₹<span class="price-val">${singlePrice}</span></span>
                  <span class="product-price-strike">₹<span class="orig-price-val">${singleOriginal}</span></span>
                </div>
                <div class="qty-control">
                  <button type="button" class="qty-btn btn-qty-minus" aria-label="Decrease quantity">−</button>
                  <input type="text" class="qty-input" value="1" readonly aria-label="Quantity">
                  <button type="button" class="qty-btn btn-qty-plus" aria-label="Increase quantity">+</button>
                </div>
              </div>

              <button type="button" class="btn btn-add-cart">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"></path>
                  <line x1="3" y1="6" x2="21" y2="6"></line>
                  <path d="M16 10a4 4 0 0 1-8 0"></path>
                </svg>
                Add to Bag
              </button>
            </div>
          </div>
        </article>
      `;
    }).join("");

    attachCardEventListeners();
  }

  /**
   * Bind variant selection, quantity increment/decrement, and add to bag buttons
   */
  function attachCardEventListeners() {
    const cards = productsContainer.querySelectorAll(".product-card");

    cards.forEach(card => {
      const productId = card.getAttribute("data-product-id");
      const product = getProductById(productId);
      if (!product) return;

      const variantButtons = card.querySelectorAll(".variant-btn");
      const priceVal = card.querySelector(".price-val");
      const origPriceVal = card.querySelector(".orig-price-val");
      const qtyInput = card.querySelector(".qty-input");
      const btnMinus = card.querySelector(".btn-qty-minus");
      const btnPlus = card.querySelector(".btn-qty-plus");
      const btnAddCart = card.querySelector(".btn-add-cart");

      let currentVariant = "single";

      // Variant Buttons
      variantButtons.forEach(btn => {
        btn.addEventListener("click", () => {
          variantButtons.forEach(b => b.classList.remove("active"));
          btn.classList.add("active");
          currentVariant = btn.getAttribute("data-variant");

          // Update Price
          const newPrice = Number(product.prices[currentVariant]) || 0;
          const newOrig = Number(product.originalPrices[currentVariant]) || 0;
          if (priceVal) priceVal.textContent = newPrice;
          if (origPriceVal) origPriceVal.textContent = newOrig;
        });
      });

      // Quantity controls
      if (btnMinus && qtyInput) {
        btnMinus.addEventListener("click", () => {
          let val = parseInt(qtyInput.value, 10) || 1;
          if (val > 1) {
            qtyInput.value = val - 1;
          }
        });
      }

      if (btnPlus && qtyInput) {
        btnPlus.addEventListener("click", () => {
          let val = parseInt(qtyInput.value, 10) || 1;
          if (val < 20) {
            qtyInput.value = val + 1;
          }
        });
      }

      // Add to Cart
      if (btnAddCart && qtyInput) {
        btnAddCart.addEventListener("click", () => {
          const qty = parseInt(qtyInput.value, 10) || 1;
          addToCart(productId, currentVariant, qty);
        });
      }
    });
  }

  StoreData.loadProducts().then(products => {
    visibleProducts = products;
    window.STORE_PRODUCTS = products;
    renderCategoryTabs();
    renderProducts();
  }).catch(error => {
    console.error("Could not load products from storage:", error);
    productsContainer.innerHTML = '<p class="store-load-error" role="status">The shop is temporarily unavailable. Please try again later.</p>';
  });
});
