/* ==========================================================================
   BODY SCENT - Shared Script Across All Pages
   ========================================================================== */

(function () {
  "use strict";

  const PRODUCTS_URL = "products.json";
  const ORDER_ENDPOINT =
    "https://script.google.com/macros/s/AKfycbw8CXf9BldsP3HcwODVzFcYRC4dUDTFx05ghnYBCxT4hckfZIgRTSh7QNmackzd2VLX/exec";
  const ORDERS_CSV_URL =
    "https://docs.google.com/spreadsheets/d/e/2PACX-1vTmtKw4ZggaEtYTXnBjheoQ4KdpDEnayKCzB5HpgVSu90MVk6nxyo728a0FxFvj9ebTbAJ9lAgTaLk5/pub?gid=0&single=true&output=csv";

  const MOOD_LIST = [
    { key: "all", label: "ทั้งหมด" },
    { key: "fresh", label: "Fresh" },
    { key: "sweet", label: "Sweet" },
    { key: "confident", label: "Confident" },
    { key: "romance", label: "Romance" }
  ];

  const MOOD_LABELS = {
    all: "ทั้งหมด",
    fresh: "Fresh",
    sweet: "Sweet",
    confident: "Confident",
    romance: "Romance"
  };

  let allProducts = [];

  function getQueryParam(key) {
    const params = new URLSearchParams(window.location.search);
    return params.get(key);
  }

  function escapeHtml(value) {
    return String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  /* ========================================================================
     1. PRODUCT CATALOG (product.html)
     ======================================================================== */

  function buildOrderItemLabel(product) {
    const name = (product.name || "").trim();
    const size = (product.size || "").trim();
    if (!size) return name;
    if (name.includes(size)) return name;
    return `${name} ${size}`;
  }

  function buildOrderUrl(product) {
    const itemLabel = buildOrderItemLabel(product);
    const params = new URLSearchParams({
      item: itemLabel,
      price: String(product.price ?? "")
    });
    return `order.html?${params.toString()}`;
  }

  function createProductCardHtml(product) {
    const moodKey = (product.mood || "fresh").toLowerCase();
    const moodLabel = MOOD_LABELS[moodKey] || product.mood || "";
    const orderUrl = buildOrderUrl(product);
    const formattedPrice = Number(product.price).toLocaleString("th-TH");
    const sizeText = product.size ? ` · ${escapeHtml(product.size)}` : "";

    return `
      <article class="product-card mood-${escapeHtml(moodKey)}" data-mood="${escapeHtml(moodKey)}" data-type="${escapeHtml(product.type || "")}">
        <div class="product-image-wrap">
          <img src="${escapeHtml(product.image)}" alt="${escapeHtml(product.name)} ${escapeHtml(product.size || "")}" loading="lazy" />
          ${product.size ? `<span class="product-size-tag">${escapeHtml(product.size)}</span>` : ""}
        </div>
        <div class="product-info">
          <div class="mood-indicator">
            <span class="mood-dot" aria-hidden="true"></span>
            <span class="mood-text">${escapeHtml(moodLabel)}</span>
          </div>
          <h3 class="product-title">${escapeHtml(product.name)}${sizeText}</h3>
          <div class="mood-underline" aria-hidden="true"></div>
          ${product.description ? `<p class="product-desc">${escapeHtml(product.description)}</p>` : ""}
          <div class="product-footer">
            <div class="product-price">${escapeHtml(formattedPrice)}<span>บาท</span></div>
            <a href="${escapeHtml(orderUrl)}" class="btn btn-sm">สั่งซื้อ</a>
          </div>
        </div>
      </article>
    `;
  }

  function ensureFilterButtons(filterBarEl, activeMood) {
    if (!filterBarEl) return;

    const existingButtons = filterBarEl.querySelectorAll("[data-mood-filter]");
    if (existingButtons.length === 0) {
      filterBarEl.innerHTML = MOOD_LIST.map((m) => {
        const isActive = m.key === activeMood;
        return `<button type="button" class="filter-btn${isActive ? " active" : ""}" data-mood-filter="${m.key}" aria-pressed="${isActive}">${m.label}</button>`;
      }).join("");
    }

    const buttons = filterBarEl.querySelectorAll("[data-mood-filter]");
    buttons.forEach((btn) => {
      const btnMood = (btn.getAttribute("data-mood-filter") || "all").toLowerCase();
      const isActive = btnMood === activeMood;
      btn.classList.toggle("active", isActive);
      btn.setAttribute("aria-pressed", String(isActive));
    });
  }

  function renderProducts(mood = "all") {
    const gridEl = document.getElementById("product-list");
    if (!gridEl) return;

    const filterBarEl = document.getElementById("filter-bar");
    const normalizedMood = MOOD_LABELS[mood] ? mood : "all";

    ensureFilterButtons(filterBarEl, normalizedMood);

    const filtered =
      normalizedMood === "all"
        ? allProducts
        : allProducts.filter((item) => (item.mood || "").toLowerCase() === normalizedMood);

    if (filtered.length === 0) {
      gridEl.innerHTML = `<p class="empty-state">ไม่พบสินค้าในหมวดหมู่ที่เลือก</p>`;
      return;
    }

    gridEl.innerHTML = filtered.map(createProductCardHtml).join("");
  }

  function bindFilterBar(initialMood) {
    const filterBarEl = document.getElementById("filter-bar");
    if (!filterBarEl) return;

    ensureFilterButtons(filterBarEl, initialMood);

    filterBarEl.addEventListener("click", (event) => {
      const btn = event.target.closest("[data-mood-filter]");
      if (!btn) return;
      event.preventDefault();

      const selectedMood = (btn.getAttribute("data-mood-filter") || "all").toLowerCase();
      const normalizedMood = MOOD_LABELS[selectedMood] ? selectedMood : "all";
      renderProducts(normalizedMood);

      const url = new URL(window.location.href);
      if (normalizedMood === "all") {
        url.searchParams.delete("mood");
      } else {
        url.searchParams.set("mood", normalizedMood);
      }
      window.history.replaceState({}, "", url.toString());
    });
  }

  async function initProductPage() {
    const gridEl = document.getElementById("product-list");
    if (!gridEl) return;

    const rawMood = (getQueryParam("mood") || "all").toLowerCase().trim();
    const initialMood = MOOD_LABELS[rawMood] ? rawMood : "all";

    bindFilterBar(initialMood);

    try {
      const response = await fetch(PRODUCTS_URL, { cache: "no-store" });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      const data = await response.json();
      allProducts = Array.isArray(data) ? data : [];
      renderProducts(initialMood);
    } catch (error) {
      console.error("Error loading products.json:", error);
      gridEl.innerHTML = `<p class="error-state">ไม่สามารถโหลดข้อมูลสินค้าได้ในขณะนี้</p>`;
    }
  }

  /* ========================================================================
     2. ORDER FORM (order.html)
     ======================================================================== */

  function prefillOrderFields() {
    const itemParam = getQueryParam("item");
    const priceParam = getQueryParam("price");

    const itemsEl = document.getElementById("items");
    const totalEl = document.getElementById("total");

    if (itemsEl && itemParam !== null) {
      itemsEl.value = itemParam;
    }

    if (totalEl && priceParam !== null) {
      totalEl.value = priceParam;
    }
  }

  function handleOrderSubmit(event) {
    event.preventDefault();

    const customerNameEl = document.getElementById("customerName");
    const contactEl = document.getElementById("contact");
    const itemsEl = document.getElementById("items");
    const totalEl = document.getElementById("total");
    const noteEl = document.getElementById("note");

    const payload = {
      customerName: customerNameEl ? customerNameEl.value.trim() : "",
      contact: contactEl ? contactEl.value.trim() : "",
      items: itemsEl ? itemsEl.value.trim() : "",
      total: totalEl ? totalEl.value.trim() : "",
      note: noteEl ? noteEl.value.trim() : ""
    };

    const submitBtn = event.currentTarget.querySelector('[type="submit"]');
    if (submitBtn) submitBtn.disabled = true;

    fetch(ORDER_ENDPOINT, {
      method: "POST",
      body: JSON.stringify(payload)
    })
      .then(() => {
        window.location.href = "thankyou.html";
      })
      .catch((error) => {
        console.error(error);
        if (submitBtn) submitBtn.disabled = false;
        alert("เกิดข้อผิดพลาด กรุณาลองใหม่อีกครั้ง");
      });
  }

  function initOrderPage() {
    const orderForm = document.getElementById("orderForm");
    if (!orderForm) return;

    prefillOrderFields();
    orderForm.addEventListener("submit", handleOrderSubmit);
  }

  /* ========================================================================
     3. ADMIN ORDERS TABLE (admin.html)
     ======================================================================== */

  /**
   * Custom RFC-4180 compliant CSV parser (no external libraries)
   */
  function parseCSV(csvText) {
    const rows = [];
    let currentRow = [];
    let currentField = "";
    let inQuotes = false;

    const normalized = String(csvText || "").replace(/
/g, "
").replace(//g, "
");

    for (let i = 0; i < normalized.length; i++) {
      const char = normalized[i];
      const nextChar = normalized[i + 1];

      if (inQuotes) {
        if (char === '"' && nextChar === '"') {
          currentField += '"';
          i++;
        } else if (char === '"') {
          inQuotes = false;
        } else {
          currentField += char;
        }
      } else {
        if (char === '"') {
          inQuotes = true;
        } else if (char === ",") {
          currentRow.push(currentField);
          currentField = "";
        } else if (char === "
") {
          currentRow.push(currentField);
          const hasAnyValue = currentRow.some((cell) => cell.trim() !== "");
          if (hasAnyValue) {
            rows.push(currentRow);
          }
          currentRow = [];
          currentField = "";
        } else {
          currentField += char;
        }
      }
    }

    if (currentField.length > 0 || currentRow.length > 0) {
      currentRow.push(currentField);
      if (currentRow.some((cell) => cell.trim() !== "")) {
        rows.push(currentRow);
      }
    }

    return rows;
  }

  function looksLikeHeaderRow(row) {
    const joined = row.join(" ").toLowerCase();
    return (
      joined.includes("วันเวลา") ||
      joined.includes("timestamp") ||
      joined.includes("ชื่อลูกค้า") ||
      joined.includes("customername") ||
      joined.includes("จำนวนเงิน") ||
      joined.includes("total")
    );
  }

  async function initAdminPage() {
    const tbody = document.querySelector("#ordersTable tbody");
    if (!tbody) return;

    try {
      const response = await fetch(ORDERS_CSV_URL, { cache: "no-store" });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      const csvText = await response.text();
      const parsedRows = parseCSV(csvText);

      if (parsedRows.length === 0) {
        tbody.innerHTML = `<tr><td colspan="6">ยังไม่มีข้อมูลคำสั่งซื้อ</td></tr>`;
        return;
      }

      const dataRows = looksLikeHeaderRow(parsedRows[0]) ? parsedRows.slice(1) : parsedRows;
      const latestFirstRows = dataRows.slice().reverse();

      if (latestFirstRows.length === 0) {
        tbody.innerHTML = `<tr><td colspan="6">ยังไม่มีข้อมูลคำสั่งซื้อ</td></tr>`;
        return;
      }

      tbody.innerHTML = latestFirstRows
        .map((row) => {
          const timestamp = row[0] ?? "";
          const customerName = row[1] ?? "";
          const contact = row[2] ?? "";
          const items = row[3] ?? "";
          const total = row[4] ?? "";
          const note = row[5] ?? "";

          return `
            <tr>
              <td>${escapeHtml(timestamp)}</td>
              <td>${escapeHtml(customerName)}</td>
              <td>${escapeHtml(contact)}</td>
              <td>${escapeHtml(items)}</td>
              <td>${escapeHtml(total)}</td>
              <td>${escapeHtml(note)}</td>
            </tr>
          `;
        })
        .join("");
    } catch (error) {
      console.error("Failed to load orders CSV:", error);
      tbody.innerHTML = `<tr><td colspan="6">ไม่สามารถโหลดข้อมูลคำสั่งซื้อได้</td></tr>`;
    }
  }

  document.addEventListener("DOMContentLoaded", () => {
    initProductPage();
    initOrderPage();
    initAdminPage();
  });
})();
