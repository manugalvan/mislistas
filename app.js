const STORAGE_KEY = "listas_app_state_v3";

const ICONS = {
  arrowRight: "icons/arrow-right.svg",
  arrowLeft: "icons/arrow-left.svg",
  plus: "icons/plus.svg",
  trash: "icons/trash.svg",
  edit: "icons/edit.svg",
  check: "icons/check.svg"
};

const DEFAULT_STATE = {
  currentView: "home",
  selectedListId: null,
  searchQuery: "",
  sortBy: "az",
  productSearchQuery: "",
  productSortBy: "az",
  catalog: [
    { id: "cat-1", name: "Huevos" },
    { id: "cat-2", name: "Pan" },
    { id: "cat-3", name: "Chorizo" },
    { id: "cat-4", name: "Queso" },
    { id: "cat-5", name: "Leche" },
    { id: "cat-6", name: "Café" },
    { id: "cat-7", name: "Plátanos" },
    { id: "cat-8", name: "Hojas de maíz" },
    { id: "cat-9", name: "Masa" },
    { id: "cat-10", name: "Refrescos" },
    { id: "cat-11", name: "Hielo" }
  ],
  lists: [
    {
      id: "lista-despensa",
      name: "Despensa",
      createdAt: "2026-10-05T10:00:00.000Z",
      displayDate: "05 / 10 / 2026",
      items: [
        { id: "p-1", name: "Huevos", checked: false },
        { id: "p-2", name: "Pan", checked: true },
        { id: "p-3", name: "Chorizo", checked: false },
        { id: "p-4", name: "Queso", checked: false },
        { id: "p-5", name: "Leche", checked: false },
        { id: "p-6", name: "Café", checked: false },
        { id: "p-7", name: "Plátanos", checked: false }
      ]
    },
    {
      id: "lista-tamales",
      name: "Tamales posada",
      createdAt: "2026-11-06T10:00:00.000Z",
      displayDate: "06 / 11 / 2026",
      items: [
        { id: "p-8", name: "Hojas de maíz", checked: false },
        { id: "p-9", name: "Masa", checked: false }
      ]
    },
    {
      id: "lista-fiesta",
      name: "Fiesta tío Rodrigo",
      createdAt: "2026-11-23T10:00:00.000Z",
      displayDate: "23 / 11 / 2026",
      items: [
        { id: "p-10", name: "Refrescos", checked: false },
        { id: "p-11", name: "Hielo", checked: false }
      ]
    }
  ]
};

function normalizeCatalog(rawCatalog) {
  if (!Array.isArray(rawCatalog)) return structuredClone(DEFAULT_STATE.catalog);
  return rawCatalog
    .map((entry, idx) => {
      if (typeof entry === "string") {
        return { id: `cat-migrated-${idx}`, name: entry };
      }
      if (entry && typeof entry.name === "string") {
        return { id: entry.id || `cat-${idx}`, name: entry.name };
      }
      return null;
    })
    .filter(Boolean);
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(DEFAULT_STATE);
    const parsed = JSON.parse(raw);
    return {
      ...structuredClone(DEFAULT_STATE),
      ...parsed,
      lists: Array.isArray(parsed.lists) ? parsed.lists : structuredClone(DEFAULT_STATE.lists),
      catalog: normalizeCatalog(parsed.catalog)
    };
  } catch {
    return structuredClone(DEFAULT_STATE);
  }
}

let state = loadState();
let modalCallback = null;
let confirmCallback = null;

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function formatDateDDMMYYYY(date = new Date()) {
  const dd = String(date.getDate()).padStart(2, "0");
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const yyyy = date.getFullYear();
  return `${dd} / ${mm} / ${yyyy}`;
}

function uid(prefix = "id") {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

/* Navegación entre vistas */
function navigateTo(viewName, listId = null) {
  state.currentView = viewName;
  if (listId !== null) {
    state.selectedListId = listId;
  }
  closeAllFilterMenus();
  closePicker();
  saveState();
  render();
}

/* Modal de texto */
function openModal({ title, label, placeholder = "", value = "", submitText = "Guardar", onSubmit }) {
  const backdrop = document.getElementById("modal-backdrop");
  const titleEl = document.getElementById("modal-title");
  const labelEl = document.getElementById("modal-label");
  const inputEl = document.getElementById("modal-input");
  const submitBtn = document.getElementById("modal-submit");

  titleEl.textContent = title;
  labelEl.textContent = label;
  inputEl.placeholder = placeholder;
  inputEl.value = value;
  submitBtn.textContent = submitText;
  modalCallback = onSubmit;

  backdrop.hidden = false;
  setTimeout(() => inputEl.focus(), 20);
}

function closeModal() {
  document.getElementById("modal-backdrop").hidden = true;
  modalCallback = null;
}

/* Modal de confirmación */
function openConfirm({ title, cancelText = "No borrar", acceptText = "Borrar", onConfirm }) {
  const backdrop = document.getElementById("confirm-backdrop");
  const titleEl = document.getElementById("confirm-title");
  const cancelBtn = document.getElementById("confirm-cancel");
  const acceptBtn = document.getElementById("confirm-accept");

  titleEl.textContent = title;
  cancelBtn.textContent = cancelText;
  acceptBtn.textContent = acceptText;
  confirmCallback = onConfirm;

  backdrop.hidden = false;
}

function closeConfirm() {
  document.getElementById("confirm-backdrop").hidden = true;
  confirmCallback = null;
}

/* Selector de productos creados en PRODUCTOS */
function openProductPicker() {
  const list = state.lists.find((l) => l.id === state.selectedListId);
  if (!list) return;

  const backdrop = document.getElementById("picker-backdrop");
  const searchEl = document.getElementById("picker-search");
  searchEl.value = "";
  backdrop.hidden = false;
  renderPickerList("");
  setTimeout(() => searchEl.focus(), 20);
}

function closePicker() {
  const backdrop = document.getElementById("picker-backdrop");
  if (backdrop) backdrop.hidden = true;
}

function renderPickerList(query = "") {
  const list = state.lists.find((l) => l.id === state.selectedListId);
  const pickerListEl = document.getElementById("picker-list");
  if (!list || !pickerListEl) return;

  const q = query.trim().toLowerCase();
  const existingNames = new Set(list.items.map((item) => item.name.trim().toLowerCase()));

  const sortedCatalog = [...state.catalog]
    .filter((prod) => prod.name.toLowerCase().includes(q))
    .sort((a, b) => a.name.localeCompare(b.name, "es", { sensitivity: "base" }));

  if (!state.catalog.length) {
    pickerListEl.innerHTML = `
      <div class="picker-empty">
        <div>Aún no has creado productos en la sección Productos.</div>
        <button type="button" class="picker-link-btn" id="picker-go-productos">Ir a Productos</button>
      </div>
    `;
    return;
  }

  if (!sortedCatalog.length) {
    pickerListEl.innerHTML = `<div class="picker-empty">No hay productos que coincidan con "${escapeHtml(query)}".</div>`;
    return;
  }

  pickerListEl.innerHTML = sortedCatalog
    .map((prod) => {
      const alreadyInList = existingNames.has(prod.name.trim().toLowerCase());
      return `
        <button
          type="button"
          class="picker-row"
          data-pick-product-id="${prod.id}"
          ${alreadyInList ? "disabled" : ""}
        >
          <span>${escapeHtml(prod.name)}</span>
          <span class="picker-status">${alreadyInList ? "Ya en la lista" : "+"}</span>
        </button>
      `;
    })
    .join("");
}

/* Menús de filtros */
function closeAllFilterMenus() {
  document.querySelectorAll(".filter-dropdown").forEach((dropdown) => {
    dropdown.classList.remove("is-open");
    const trigger = dropdown.querySelector(".filter-trigger");
    trigger?.setAttribute("aria-expanded", "false");
  });
}

function getFilteredAndSortedLists() {
  const q = state.searchQuery.trim().toLowerCase();
  const filtered = state.lists.filter((list) =>
    list.name.toLowerCase().includes(q)
  );

  return filtered.sort((a, b) => {
    switch (state.sortBy) {
      case "za":
        return b.name.localeCompare(a.name, "es", { sensitivity: "base" });
      case "newest":
        return new Date(b.createdAt) - new Date(a.createdAt);
      case "oldest":
        return new Date(a.createdAt) - new Date(b.createdAt);
      case "az":
      default:
        return a.name.localeCompare(b.name, "es", { sensitivity: "base" });
    }
  });
}

function getFilteredAndSortedProducts() {
  const q = state.productSearchQuery.trim().toLowerCase();
  const filtered = state.catalog.filter((prod) =>
    prod.name.toLowerCase().includes(q)
  );

  return filtered.sort((a, b) => {
    if (state.productSortBy === "za") {
      return b.name.localeCompare(a.name, "es", { sensitivity: "base" });
    }
    return a.name.localeCompare(b.name, "es", { sensitivity: "base" });
  });
}

/* Renderizado */
function renderViewsVisibility() {
  const map = {
    home: "view-home",
    misListas: "view-mis-listas",
    detalleLista: "view-detalle-lista",
    productos: "view-productos"
  };

  Object.entries(map).forEach(([key, id]) => {
    const el = document.getElementById(id);
    if (el) {
      el.classList.toggle("is-active", state.currentView === key);
    }
  });
}

function syncStickyOffsets() {
  const activeHeader = document.querySelector(".view.is-active .screen-header");
  if (activeHeader) {
    const headerHeight = Math.round(activeHeader.getBoundingClientRect().height);
    if (headerHeight > 0) {
      document.documentElement.style.setProperty("--header-height", `${headerHeight}px`);
    }
  }

  const activeBottomBar = document.querySelector(".view.is-active .bottom-cta-wrap");
  if (activeBottomBar) {
    const bottomHeight = Math.ceil(activeBottomBar.getBoundingClientRect().height);
    if (bottomHeight > 0) {
      document.documentElement.style.setProperty("--bottom-bar-offset", `${bottomHeight}px`);
    }
  }
}

function renderMisListas() {
  const container = document.getElementById("listas-container");
  const searchInput = document.getElementById("search-listas");
  if (searchInput && searchInput.value !== state.searchQuery) {
    searchInput.value = state.searchQuery;
  }

  document.querySelectorAll('.filter-option[data-menu="listas"]').forEach((btn) => {
    btn.classList.toggle("is-selected", btn.dataset.sort === state.sortBy);
  });

  const lists = getFilteredAndSortedLists();
  if (lists.length === 0) {
    container.innerHTML = `<div class="empty-state">No hay listas que coincidan.</div>`;
    return;
  }

  container.innerHTML = lists
    .map(
      (list) => `
      <button type="button" class="list-item list-item--clickable" data-list-id="${list.id}">
        <span class="list-item__name">${escapeHtml(list.name)}</span>
        <span class="list-item__meta">
          <span class="list-item__date">${escapeHtml(list.displayDate)}</span>
          <span class="circle-icon circle-icon--sm" aria-hidden="true">
            <img src="${ICONS.arrowRight}" alt="" class="icon-svg icon-svg--sm" />
          </span>
        </span>
      </button>
    `
    )
    .join("");
}

function renderDetalleLista() {
  const list = state.lists.find((l) => l.id === state.selectedListId);
  if (!list) {
    navigateTo("misListas");
    return;
  }

  document.getElementById("detalle-titulo").textContent = list.name;
  const container = document.getElementById("detalle-items-container");

  if (!list.items.length) {
    container.innerHTML = `<div class="empty-state">Esta lista aún no tiene productos.</div>`;
    return;
  }

  container.innerHTML = list.items
    .map(
      (item) => `
      <div class="list-item" data-item-id="${item.id}">
        <span class="list-item__name product-name ${item.checked ? "is-checked" : ""}">
          ${escapeHtml(item.name)}
        </span>
        <div class="list-item__controls">
          <button
            type="button"
            class="circle-btn circle-btn--row-danger"
            data-delete-list-item="${item.id}"
            aria-label="Borrar ${escapeHtml(item.name)} de la lista"
          >
            <img src="${ICONS.trash}" alt="" class="icon-svg icon-svg--xs" />
          </button>
          <button
            type="button"
            class="check-toggle ${item.checked ? "is-checked" : ""}"
            data-toggle-item="${item.id}"
            aria-label="${item.checked ? "Desmarcar" : "Marcar"} ${escapeHtml(item.name)}"
            aria-pressed="${item.checked}"
          >
            ${item.checked ? `<img src="${ICONS.check}" alt="" class="icon-svg icon-svg--check" />` : ""}
          </button>
        </div>
      </div>
    `
    )
    .join("");
}

function renderProductos() {
  const container = document.getElementById("productos-container");
  const searchInput = document.getElementById("search-productos");
  if (searchInput && searchInput.value !== state.productSearchQuery) {
    searchInput.value = state.productSearchQuery;
  }

  document.querySelectorAll('.filter-option[data-menu="productos"]').forEach((btn) => {
    btn.classList.toggle("is-selected", btn.dataset.sort === state.productSortBy);
  });

  const products = getFilteredAndSortedProducts();
  if (!products.length) {
    container.innerHTML = `<div class="empty-state">No hay productos que coincidan.</div>`;
    return;
  }

  container.innerHTML = products
    .map(
      (prod) => `
      <div class="list-item" data-product-id="${prod.id}">
        <span class="list-item__name">${escapeHtml(prod.name)}</span>
        <button
          type="button"
          class="circle-btn circle-btn--row-danger"
          data-delete-product="${prod.id}"
          aria-label="Borrar ${escapeHtml(prod.name)}"
        >
          <img src="${ICONS.trash}" alt="" class="icon-svg icon-svg--xs" />
        </button>
      </div>
    `
    )
    .join("");
}

function escapeHtml(str) {
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function render() {
  renderViewsVisibility();
  if (state.currentView === "misListas") renderMisListas();
  if (state.currentView === "detalleLista") renderDetalleLista();
  if (state.currentView === "productos") renderProductos();
  requestAnimationFrame(syncStickyOffsets);
}

/* Eventos */
function bindEvents() {
  document.getElementById("go-mis-listas")?.addEventListener("click", () => navigateTo("misListas"));
  document.getElementById("go-productos")?.addEventListener("click", () => navigateTo("productos"));
  document.getElementById("back-to-home")?.addEventListener("click", () => navigateTo("home"));
  document.getElementById("back-from-productos")?.addEventListener("click", () => navigateTo("home"));
  document.getElementById("back-to-mis-listas")?.addEventListener("click", () => navigateTo("misListas"));

  /* Búsqueda y filtro en Mis listas */
  document.getElementById("search-listas")?.addEventListener("input", (e) => {
    state.searchQuery = e.target.value;
    renderMisListas();
  });

  const dropdownListas = document.getElementById("filter-dropdown-listas");
  const triggerListas = document.getElementById("filter-trigger-listas");

  triggerListas?.addEventListener("click", (e) => {
    e.stopPropagation();
    const willOpen = !dropdownListas?.classList.contains("is-open");
    closeAllFilterMenus();
    dropdownListas?.classList.toggle("is-open", willOpen);
    triggerListas.setAttribute("aria-expanded", String(willOpen));
  });

  /* Búsqueda y filtro en Productos */
  document.getElementById("search-productos")?.addEventListener("input", (e) => {
    state.productSearchQuery = e.target.value;
    renderProductos();
  });

  const dropdownProductos = document.getElementById("filter-dropdown-productos");
  const triggerProductos = document.getElementById("filter-trigger-productos");

  triggerProductos?.addEventListener("click", (e) => {
    e.stopPropagation();
    const willOpen = !dropdownProductos?.classList.contains("is-open");
    closeAllFilterMenus();
    dropdownProductos?.classList.toggle("is-open", willOpen);
    triggerProductos.setAttribute("aria-expanded", String(willOpen));
  });

  document.querySelectorAll(".filter-option").forEach((option) => {
    option.addEventListener("click", () => {
      const menuType = option.dataset.menu;
      const sortVal = option.dataset.sort;
      if (menuType === "listas") {
        state.sortBy = sortVal;
        saveState();
        closeAllFilterMenus();
        renderMisListas();
      } else if (menuType === "productos") {
        state.productSortBy = sortVal;
        saveState();
        closeAllFilterMenus();
        renderProductos();
      }
    });
  });

  document.addEventListener("click", (e) => {
    if (!e.target.closest(".filter-dropdown")) {
      closeAllFilterMenus();
    }
  });

  /* Abrir detalle de lista */
  document.getElementById("listas-container")?.addEventListener("click", (e) => {
    const row = e.target.closest("[data-list-id]");
    if (row) {
      navigateTo("detalleLista", row.dataset.listId);
    }
  });

  /* Nueva lista */
  document.getElementById("btn-nueva-lista")?.addEventListener("click", () => {
    openModal({
      title: "Nueva lista",
      label: "Nombre de la lista",
      placeholder: "Ejemplo: Despensa",
      submitText: "Crear",
      onSubmit: (name) => {
        const now = new Date();
        const newList = {
          id: uid("lista"),
          name,
          createdAt: now.toISOString(),
          displayDate: formatDateDDMMYYYY(now),
          items: []
        };
        state.lists.unshift(newList);
        saveState();
        navigateTo("detalleLista", newList.id);
      }
    });
  });

  /* Check y borrar producto en detalle de lista */
  document.getElementById("detalle-items-container")?.addEventListener("click", (e) => {
    const deleteBtn = e.target.closest("[data-delete-list-item]");
    if (deleteBtn) {
      const itemId = deleteBtn.dataset.deleteListItem;
      const list = state.lists.find((l) => l.id === state.selectedListId);
      if (!list) return;
      const item = list.items.find((i) => i.id === itemId);
      if (!item) return;

      openConfirm({
        title: "¿Quieres borrar este producto?",
        cancelText: "No borrar",
        acceptText: "Borrar",
        onConfirm: () => {
          list.items = list.items.filter((i) => i.id !== itemId);
          saveState();
          renderDetalleLista();
        }
      });
      return;
    }

    const toggleBtn = e.target.closest("[data-toggle-item]");
    if (!toggleBtn) return;
    const itemId = toggleBtn.dataset.toggleItem;
    const list = state.lists.find((l) => l.id === state.selectedListId);
    if (!list) return;
    const item = list.items.find((i) => i.id === itemId);
    if (!item) return;
    item.checked = !item.checked;
    saveState();
    renderDetalleLista();
  });

  /* Editar y borrar lista */
  document.getElementById("btn-editar-lista")?.addEventListener("click", () => {
    const list = state.lists.find((l) => l.id === state.selectedListId);
    if (!list) return;
    openModal({
      title: "Editar lista",
      label: "Nuevo nombre de la lista",
      placeholder: "Ejemplo: Despensa",
      value: list.name,
      submitText: "Guardar",
      onSubmit: (newName) => {
        list.name = newName;
        saveState();
        renderDetalleLista();
      }
    });
  });

  document.getElementById("btn-borrar-lista")?.addEventListener("click", () => {
    const list = state.lists.find((l) => l.id === state.selectedListId);
    if (!list) return;
    openConfirm({
      title: "¿Quieres borrar esta lista?",
      cancelText: "No borrar",
      acceptText: "Borrar",
      onConfirm: () => {
        state.lists = state.lists.filter((l) => l.id !== list.id);
        state.selectedListId = null;
        saveState();
        navigateTo("misListas");
      }
    });
  });

  /* Agregar producto a la lista SOLO desde los creados en PRODUCTOS */
  document.getElementById("btn-agrega-productos")?.addEventListener("click", () => {
    openProductPicker();
  });

  document.getElementById("picker-search")?.addEventListener("input", (e) => {
    renderPickerList(e.target.value);
  });

  document.getElementById("picker-close")?.addEventListener("click", closePicker);
  document.getElementById("picker-backdrop")?.addEventListener("click", (e) => {
    if (e.target.id === "picker-backdrop") closePicker();
  });

  document.getElementById("picker-list")?.addEventListener("click", (e) => {
    if (e.target.closest("#picker-go-productos")) {
      navigateTo("productos");
      return;
    }

    const row = e.target.closest("[data-pick-product-id]");
    if (!row || row.disabled) return;

    const prodId = row.dataset.pickProductId;
    const catalogItem = state.catalog.find((p) => p.id === prodId);
    const list = state.lists.find((l) => l.id === state.selectedListId);
    if (!catalogItem || !list) return;

    const alreadyExists = list.items.some(
      (i) => i.name.trim().toLowerCase() === catalogItem.name.trim().toLowerCase()
    );
    if (alreadyExists) return;

    list.items.push({
      id: uid("prod"),
      name: catalogItem.name,
      checked: false
    });
    saveState();
    closePicker();
    renderDetalleLista();
  });

  /* Nuevo producto en catálogo Productos */
  document.getElementById("btn-nuevo-producto")?.addEventListener("click", () => {
    openModal({
      title: "Nuevo producto",
      label: "Nombre del producto",
      placeholder: "Ejemplo: Arroz",
      submitText: "Crear",
      onSubmit: (productName) => {
        const exists = state.catalog.some(
          (p) => p.name.toLowerCase() === productName.toLowerCase()
        );
        if (!exists) {
          state.catalog.push({ id: uid("cat"), name: productName });
          saveState();
          renderProductos();
        }
      }
    });
  });

  /* Borrar producto del catálogo con modal de confirmación */
  document.getElementById("productos-container")?.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-delete-product]");
    if (!btn) return;
    const prodId = btn.dataset.deleteProduct;
    const prod = state.catalog.find((p) => p.id === prodId);
    if (!prod) return;

    openConfirm({
      title: "¿Quieres borrar este producto?",
      cancelText: "No borrar",
      acceptText: "Borrar",
      onConfirm: () => {
        state.catalog = state.catalog.filter((p) => p.id !== prodId);
        saveState();
        renderProductos();
      }
    });
  });

  /* Eventos del modal de confirmación */
  document.getElementById("confirm-cancel")?.addEventListener("click", closeConfirm);
  document.getElementById("confirm-backdrop")?.addEventListener("click", (e) => {
    if (e.target.id === "confirm-backdrop") closeConfirm();
  });
  document.getElementById("confirm-accept")?.addEventListener("click", () => {
    if (typeof confirmCallback !== "function") return;
    const cb = confirmCallback;
    closeConfirm();
    cb();
  });

  /* Eventos del modal de texto */
  document.getElementById("modal-cancel")?.addEventListener("click", closeModal);
  document.getElementById("modal-backdrop")?.addEventListener("click", (e) => {
    if (e.target.id === "modal-backdrop") closeModal();
  });

  document.getElementById("modal-form")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const inputEl = document.getElementById("modal-input");
    const val = inputEl.value.trim();
    if (!val || typeof modalCallback !== "function") return;
    const cb = modalCallback;
    closeModal();
    cb(val);
  });

  window.addEventListener("resize", syncStickyOffsets);
}

bindEvents();
render();
```[cite: 11]