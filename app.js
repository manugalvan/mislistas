import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import {
  getFirestore,
  doc,
  onSnapshot,
  setDoc
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyDZnLfedHVTKid1NXFlch8GYvSiBgqj2Yo",
  authDomain: "listeria-87d4d.firebaseapp.com",
  projectId: "listeria-87d4d",
  storageBucket: "listeria-87d4d.firebasestorage.app",
  messagingSenderId: "140594427898",
  appId: "1:140594427898:web:3e84002a8e601870aed643",
  measurementId: "G-0714GFSNJ9"
};

const firebaseApp = initializeApp(firebaseConfig);
const db = getFirestore(firebaseApp);
const SHARED_DOC_REF = doc(db, "listasApp", "datosCompartidos");

const STORAGE_KEY = "listas_app_replant_v1";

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
  activeFilterText: "",
  listasSearch: "",
  listasSortField: "name",
  listasSortAsc: true,
  detalleSearch: "",
  detalleSortField: "product",
  detalleSortAsc: true,
  productosSearch: "",
  productosSortAsc: true,
  clientesSearch: "",
  clientesSortAsc: true,
  clients: [
    { id: "cli-1", name: "Arturo" },
    { id: "cli-2", name: "Martín" },
    { id: "cli-3", name: "Paola" }
  ],
  catalog: [
    { id: "prod-1", name: "Huevos" },
    { id: "prod-2", name: "Pan" },
    { id: "prod-3", name: "Chorizo" },
    { id: "prod-4", name: "Queso" },
    { id: "prod-5", name: "Café" },
    { id: "prod-6", name: "Plátanos" },
    { id: "prod-7", name: "Tortillas" }
  ],
  lists: [
    {
      id: "list-1",
      name: "Despensa",
      date: "30 / 10 / 2026",
      createdAt: "2026-10-30T12:00:00.000Z",
      items: [
        { id: "item-1", product: "Huevos", forWho: "Martín", qty: 1, checked: false },
        { id: "item-2", product: "Pan", forWho: "Martín", qty: 1, checked: true },
        { id: "item-3", product: "Chorizo", forWho: "Martín", qty: 1, checked: false },
        { id: "item-4", product: "Queso", forWho: "Martín", qty: 1, checked: false },
        { id: "item-5", product: "Café", forWho: "Martín", qty: 1, checked: false },
        { id: "item-6", product: "Café", forWho: "Paola", qty: 2, checked: true },
        { id: "item-7", product: "Plátanos", forWho: "Paola", qty: 1, checked: false }
      ]
    },
    {
      id: "list-2",
      name: "Tamales posada",
      date: "08 / 11 / 2026",
      createdAt: "2026-11-08T12:00:00.000Z",
      items: []
    },
    {
      id: "list-3",
      name: "Fiesta tío Rodrigo",
      date: "28 / 11 / 2026",
      createdAt: "2026-11-28T12:00:00.000Z",
      items: []
    }
  ]
};

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(DEFAULT_STATE);
    const parsed = JSON.parse(raw);
    return {
      ...structuredClone(DEFAULT_STATE),
      ...parsed,
      clients: Array.isArray(parsed.clients) ? parsed.clients : structuredClone(DEFAULT_STATE.clients),
      catalog: Array.isArray(parsed.catalog) ? parsed.catalog : structuredClone(DEFAULT_STATE.catalog),
      lists: Array.isArray(parsed.lists) ? parsed.lists : structuredClone(DEFAULT_STATE.lists)
    };
  } catch {
    return structuredClone(DEFAULT_STATE);
  }
}

let state = loadState();
let formModalSubmitHandler = null;
let confirmActionHandler = null;
let pickedProductIdInModal = null;
let pickedClientNameInModal = "";

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));

  setDoc(
    SHARED_DOC_REF,
    {
      clients: state.clients,
      catalog: state.catalog,
      lists: state.lists,
      updatedAt: Date.now()
    },
    { merge: true }
  ).catch((err) => {
    console.error("Error al guardar en Firebase:", err);
  });
}

function uid(prefix) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function formatDate(d = new Date()) {
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const yyyy = d.getFullYear();
  return `${dd} / ${mm} / ${yyyy}`;
}

function escapeHtml(str) {
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function syncBottomOffset() {
  const bar = document.querySelector(".view.is-active .bottom-cta-wrap");
  if (!bar) return;
  const h = Math.ceil(bar.getBoundingClientRect().height);
  if (h > 0) {
    document.documentElement.style.setProperty("--bottom-bar-offset", `${h}px`);
  }
}

function navigateTo(view, listId = null) {
  state.currentView = view;
  if (listId !== null) state.selectedListId = listId;
  if (view !== "detalleLista") state.activeFilterText = "";
  saveState();
  render();
}

/* Modal formulario simple */
function openFormModal({ title, placeholder, submitText, value = "", onSubmit }) {
  const backdrop = document.getElementById("form-modal-backdrop");
  const titleEl = document.getElementById("form-modal-title");
  const inputEl = document.getElementById("form-modal-input");
  const submitEl = document.getElementById("form-modal-submit");

  titleEl.textContent = title;
  inputEl.placeholder = placeholder;
  inputEl.value = value;
  submitEl.textContent = submitText;
  formModalSubmitHandler = onSubmit;

  backdrop.hidden = false;
  setTimeout(() => inputEl.focus(), 20);
}

function closeFormModal() {
  document.getElementById("form-modal-backdrop").hidden = true;
  formModalSubmitHandler = null;
}

/* Modal confirmación */
function openConfirmModal(title, onConfirm) {
  document.getElementById("confirm-title").textContent = title;
  confirmActionHandler = onConfirm;
  document.getElementById("confirm-backdrop").hidden = false;
}

function closeConfirmModal() {
  document.getElementById("confirm-backdrop").hidden = true;
  confirmActionHandler = null;
}

/* Modal agregar producto a lista */
function openAddItemModal() {
  const list = state.lists.find((l) => l.id === state.selectedListId);
  if (!list) return;

  pickedProductIdInModal = state.catalog[0] ? state.catalog[0].id : null;
  pickedClientNameInModal = "";

  const labelEl = document.getElementById("client-select-label");
  labelEl.textContent = "¿Para quién es?";
  const menuEl = document.getElementById("client-select-menu");
  menuEl.hidden = true;
  document.getElementById("client-select-trigger").setAttribute("aria-expanded", "false");

  const searchEl = document.getElementById("add-item-search");
  searchEl.value = "";

  renderClientSelectMenu();
  renderPickerProducts("");
  document.getElementById("add-item-backdrop").hidden = false;
  setTimeout(() => searchEl.focus(), 20);
}

function closeAddItemModal() {
  document.getElementById("add-item-backdrop").hidden = true;
}

function renderClientSelectMenu() {
  const menuEl = document.getElementById("client-select-menu");
  if (!menuEl) return;

  if (!state.clients.length) {
    menuEl.innerHTML = `<li><div class="empty-row">Sin clientes creados</div></li>`;
    return;
  }

  menuEl.innerHTML = state.clients
    .map(
      (c) => `
      <li>
        <button
          type="button"
          class="client-select-option ${pickedClientNameInModal === c.name ? "is-selected" : ""}"
          data-pick-client="${escapeHtml(c.name)}"
        >
          ${escapeHtml(c.name)}
        </button>
      </li>
    `
    )
    .join("");
}

function renderPickerProducts(query) {
  const listEl = document.getElementById("picker-products-list");
  if (!listEl) return;

  const q = query.trim().toLowerCase();
  const filtered = state.catalog.filter((p) => p.name.toLowerCase().includes(q));

  if (!filtered.length) {
    listEl.innerHTML = `<div class="empty-row">No hay productos que coincidan</div>`;
    return;
  }

  listEl.innerHTML = filtered
    .map(
      (p) => `
      <button
        type="button"
        class="picker-prod-row ${pickedProductIdInModal === p.id ? "is-picked" : ""}"
        data-pick-prod="${p.id}"
      >
        <span>${escapeHtml(p.name)}</span>
        <span class="picker-prod-plus">+</span>
      </button>
    `
    )
    .join("");
}

/* Renderizado de vistas */
function renderViews() {
  const map = {
    home: "view-home",
    misListas: "view-mis-listas",
    detalleLista: "view-detalle-lista",
    productos: "view-productos",
    clientes: "view-clientes"
  };
  Object.entries(map).forEach(([k, id]) => {
    const el = document.getElementById(id);
    if (el) el.classList.toggle("is-active", state.currentView === k);
  });
}

function renderMisListas() {
  const container = document.getElementById("listas-container");
  const searchEl = document.getElementById("search-listas");
  if (searchEl && searchEl.value !== state.listasSearch) searchEl.value = state.listasSearch;

  const q = state.listasSearch.trim().toLowerCase();
  const rows = state.lists
    .filter((l) => l.name.toLowerCase().includes(q) || l.date.toLowerCase().includes(q))
    .sort((a, b) => {
      if (state.listasSortField === "date") {
        const diff = new Date(a.createdAt) - new Date(b.createdAt);
        return state.listasSortAsc ? diff : -diff;
      }
      const cmp = a.name.localeCompare(b.name, "es", { sensitivity: "base" });
      return state.listasSortAsc ? cmp : -cmp;
    });

  document.getElementById("sort-listas-name-dir").textContent =
    state.listasSortField === "name" && !state.listasSortAsc ? "↓" : "↑";
  document.getElementById("sort-listas-date-dir").textContent =
    state.listasSortField === "date" && !state.listasSortAsc ? "↓" : "↑";

  if (!rows.length) {
    container.innerHTML = `<div class="empty-row">No hay listas</div>`;
    return;
  }

  container.innerHTML = rows
    .map(
      (l) => `
      <div class="data-row data-row--listas" data-open-list="${l.id}">
        <div class="data-cell">
          <span class="data-cell-text">${escapeHtml(l.name)}</span>
        </div>
        <div class="data-cell-date">${escapeHtml(l.date)}</div>
        <span class="row-action-btn" aria-hidden="true">
          <img src="${ICONS.arrowRight}" alt="" class="icon-svg icon-svg--xs" />
        </span>
      </div>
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
  const searchEl = document.getElementById("search-detalle");
  if (searchEl && searchEl.value !== state.detalleSearch) searchEl.value = state.detalleSearch;

  document.getElementById("sort-detalle-prod-dir").textContent =
    state.detalleSortField === "product" && !state.detalleSortAsc ? "↓" : "↑";
  document.getElementById("sort-detalle-para-dir").textContent =
    state.detalleSortField === "forWho" && !state.detalleSortAsc ? "↓" : "↑";

  const q = state.detalleSearch.trim().toLowerCase();
  const filterVal = state.activeFilterText.trim().toLowerCase();

  const items = list.items
    .filter((it) => {
      const matchSearch =
        !q ||
        it.product.toLowerCase().includes(q) ||
        it.forWho.toLowerCase().includes(q);
      const matchChip =
        !filterVal ||
        it.product.toLowerCase() === filterVal ||
        it.forWho.toLowerCase() === filterVal;
      return matchSearch && matchChip;
    })
    .sort((a, b) => {
      const field = state.detalleSortField === "forWho" ? "forWho" : "product";
      const cmp = a[field].localeCompare(b[field], "es", { sensitivity: "base" });
      return state.detalleSortAsc ? cmp : -cmp;
    });

  const container = document.getElementById("detalle-items-container");
  if (!items.length) {
    container.innerHTML = `<div class="empty-row">Sin productos en esta lista</div>`;
    return;
  }

  container.innerHTML = items
    .map(
      (it) => `
      <div class="data-row data-row--detalle" data-item-id="${it.id}">
        <div class="data-cell">
          <span class="data-cell-text ${it.checked ? "is-checked" : ""}" data-filter-value="${escapeHtml(it.product)}">
            ${escapeHtml(it.product)}
          </span>
        </div>
        <div class="data-cell">
          <span class="data-cell-text ${it.checked ? "is-checked" : ""}" data-filter-value="${escapeHtml(it.forWho)}">
            ${escapeHtml(it.forWho)}
          </span>
        </div>
        <div class="detail-controls-grid">
          <button type="button" class="ctrl-cell" data-qty-dec="${it.id}" aria-label="Restar cantidad">−</button>
          <span class="ctrl-cell ctrl-cell--static">${it.qty}</span>
          <button type="button" class="ctrl-cell" data-qty-inc="${it.id}" aria-label="Sumar cantidad">+</button>
          <button type="button" class="ctrl-cell" data-delete-item="${it.id}" aria-label="Borrar producto">
            <img src="${ICONS.trash}" alt="" class="icon-svg icon-svg--xs" />
          </button>
          <button
            type="button"
            class="ctrl-cell ctrl-cell--check ${it.checked ? "is-checked" : ""}"
            data-toggle-check="${it.id}"
            aria-label="Marcar producto"
            aria-pressed="${it.checked}"
          >
            ${it.checked ? `<img src="${ICONS.check}" alt="" class="icon-svg icon-svg--check" />` : ""}
          </button>
        </div>
      </div>
    `
    )
    .join("");
}

function renderProductos() {
  const container = document.getElementById("productos-container");
  const searchEl = document.getElementById("search-productos");
  if (searchEl && searchEl.value !== state.productosSearch) searchEl.value = state.productosSearch;

  document.getElementById("sort-productos-dir").textContent = state.productosSortAsc ? "↑" : "↓";

  const q = state.productosSearch.trim().toLowerCase();
  const rows = state.catalog
    .filter((p) => p.name.toLowerCase().includes(q))
    .sort((a, b) => {
      const cmp = a.name.localeCompare(b.name, "es", { sensitivity: "base" });
      return state.productosSortAsc ? cmp : -cmp;
    });

  if (!rows.length) {
    container.innerHTML = `<div class="empty-row">No hay productos</div>`;
    return;
  }

  container.innerHTML = rows
    .map(
      (p) => `
      <div class="data-row data-row--simple">
        <div class="data-cell">
          <span class="data-cell-text">${escapeHtml(p.name)}</span>
        </div>
        <button type="button" class="row-action-btn" data-delete-catalog-prod="${p.id}" aria-label="Borrar ${escapeHtml(p.name)}">
          <img src="${ICONS.trash}" alt="" class="icon-svg icon-svg--xs" />
        </button>
      </div>
    `
    )
    .join("");
}

function renderClientes() {
  const container = document.getElementById("clientes-container");
  const searchEl = document.getElementById("search-clientes");
  if (searchEl && searchEl.value !== state.clientesSearch) searchEl.value = state.clientesSearch;

  document.getElementById("sort-clientes-dir").textContent = state.clientesSortAsc ? "↑" : "↓";

  const q = state.clientesSearch.trim().toLowerCase();
  const rows = state.clients
    .filter((c) => c.name.toLowerCase().includes(q))
    .sort((a, b) => {
      const cmp = a.name.localeCompare(b.name, "es", { sensitivity: "base" });
      return state.clientesSortAsc ? cmp : -cmp;
    });

  if (!rows.length) {
    container.innerHTML = `<div class="empty-row">No hay clientes</div>`;
    return;
  }

  container.innerHTML = rows
    .map(
      (c) => `
      <div class="data-row data-row--simple">
        <div class="data-cell">
          <span class="data-cell-text">${escapeHtml(c.name)}</span>
        </div>
        <button type="button" class="row-action-btn" data-delete-client="${c.id}" aria-label="Borrar ${escapeHtml(c.name)}">
          <img src="${ICONS.trash}" alt="" class="icon-svg icon-svg--xs" />
        </button>
      </div>
    `
    )
    .join("");
}

function render() {
  renderViews();
  if (state.currentView === "misListas") renderMisListas();
  if (state.currentView === "detalleLista") renderDetalleLista();
  if (state.currentView === "productos") renderProductos();
  if (state.currentView === "clientes") renderClientes();
  requestAnimationFrame(syncBottomOffset);
}

/* Eventos */
function bindEvents() {
  document.getElementById("go-mis-listas")?.addEventListener("click", () => navigateTo("misListas"));
  document.getElementById("go-productos")?.addEventListener("click", () => navigateTo("productos"));
  document.getElementById("go-clientes")?.addEventListener("click", () => navigateTo("clientes"));

  document.getElementById("back-from-listas")?.addEventListener("click", () => navigateTo("home"));
  document.getElementById("back-from-productos")?.addEventListener("click", () => navigateTo("home"));
  document.getElementById("back-from-clientes")?.addEventListener("click", () => navigateTo("home"));
  document.getElementById("back-to-mis-listas")?.addEventListener("click", () => navigateTo("misListas"));

  /* Búsquedas */
  document.getElementById("search-listas")?.addEventListener("input", (e) => {
    state.listasSearch = e.target.value;
    renderMisListas();
  });

  document.getElementById("search-detalle")?.addEventListener("input", (e) => {
    state.detalleSearch = e.target.value;
    renderDetalleLista();
  });

  document.getElementById("search-productos")?.addEventListener("input", (e) => {
    state.productosSearch = e.target.value;
    renderProductos();
  });

  document.getElementById("search-clientes")?.addEventListener("input", (e) => {
    state.clientesSearch = e.target.value;
    renderClientes();
  });

  /* Ordenamiento */
  const toggleListasSort = (field) => {
    if (state.listasSortField === field) {
      state.listasSortAsc = !state.listasSortAsc;
    } else {
      state.listasSortField = field;
      state.listasSortAsc = true;
    }
    saveState();
    renderMisListas();
  };

  document.getElementById("sort-listas-name-dir")?.addEventListener("click", () => toggleListasSort("name"));
  document.getElementById("sort-listas-name")?.addEventListener("click", () => toggleListasSort("name"));
  document.getElementById("sort-listas-date-dir")?.addEventListener("click", () => toggleListasSort("date"));
  document.getElementById("sort-listas-date")?.addEventListener("click", () => toggleListasSort("date"));

  const toggleDetalleSort = (field) => {
    if (state.detalleSortField === field) {
      state.detalleSortAsc = !state.detalleSortAsc;
    } else {
      state.detalleSortField = field;
      state.detalleSortAsc = true;
    }
    saveState();
    renderDetalleLista();
  };

  document.getElementById("sort-detalle-prod-dir")?.addEventListener("click", () => toggleDetalleSort("product"));
  document.getElementById("sort-detalle-prod")?.addEventListener("click", () => toggleDetalleSort("product"));
  document.getElementById("sort-detalle-para-dir")?.addEventListener("click", () => toggleDetalleSort("forWho"));
  document.getElementById("sort-detalle-para")?.addEventListener("click", () => toggleDetalleSort("forWho"));

  document.getElementById("sort-productos-dir")?.addEventListener("click", () => {
    state.productosSortAsc = !state.productosSortAsc;
    saveState();
    renderProductos();
  });
  document.getElementById("sort-productos-label")?.addEventListener("click", () => {
    state.productosSortAsc = !state.productosSortAsc;
    saveState();
    renderProductos();
  });

  document.getElementById("sort-clientes-dir")?.addEventListener("click", () => {
    state.clientesSortAsc = !state.clientesSortAsc;
    saveState();
    renderClientes();
  });
  document.getElementById("sort-clientes-label")?.addEventListener("click", () => {
    state.clientesSortAsc = !state.clientesSortAsc;
    saveState();
    renderClientes();
  });

  /* Abrir lista */
  document.getElementById("listas-container")?.addEventListener("click", (e) => {
    const row = e.target.closest("[data-open-list]");
    if (row) navigateTo("detalleLista", row.dataset.openList);
  });

  /* Nueva lista */
  document.getElementById("btn-nueva-lista")?.addEventListener("click", () => {
    openFormModal({
      title: "Nueva lista",
      placeholder: "Ejemplo: Despensa",
      submitText: "Crear",
      onSubmit: (name) => {
        const now = new Date();
        const newList = {
          id: uid("list"),
          name,
          date: formatDate(now),
          createdAt: now.toISOString(),
          items: []
        };
        state.lists.unshift(newList);
        saveState();
        navigateTo("detalleLista", newList.id);
      }
    });
  });

  /* Editar y borrar lista */
  document.getElementById("btn-editar-lista")?.addEventListener("click", () => {
    const list = state.lists.find((l) => l.id === state.selectedListId);
    if (!list) return;
    openFormModal({
      title: "Editar lista",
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
    openConfirmModal("¿Quieres borrar esta lista?", () => {
      state.lists = state.lists.filter((l) => l.id !== list.id);
      state.selectedListId = null;
      saveState();
      navigateTo("misListas");
    });
  });

  /* Acciones en detalle de lista */
  document.getElementById("detalle-items-container")?.addEventListener("click", (e) => {
    const list = state.lists.find((l) => l.id === state.selectedListId);
    if (!list) return;

    const decBtn = e.target.closest("[data-qty-dec]");
    if (decBtn) {
      const item = list.items.find((i) => i.id === decBtn.dataset.qtyDec);
      if (item && item.qty > 1) {
        item.qty -= 1;
        saveState();
        renderDetalleLista();
      }
      return;
    }

    const incBtn = e.target.closest("[data-qty-inc]");
    if (incBtn) {
      const item = list.items.find((i) => i.id === incBtn.dataset.qtyInc);
      if (item) {
        item.qty += 1;
        saveState();
        renderDetalleLista();
      }
      return;
    }

    const delBtn = e.target.closest("[data-delete-item]");
    if (delBtn) {
      const itemId = delBtn.dataset.deleteItem;
      openConfirmModal("¿Quieres borrar este producto?", () => {
        list.items = list.items.filter((i) => i.id !== itemId);
        saveState();
        renderDetalleLista();
      });
      return;
    }

    const checkBtn = e.target.closest("[data-toggle-check]");
    if (checkBtn) {
      const item = list.items.find((i) => i.id === checkBtn.dataset.toggleCheck);
      if (item) {
        item.checked = !item.checked;
        saveState();
        renderDetalleLista();
      }
      return;
    }

    const filterCell = e.target.closest("[data-filter-value]");
    if (filterCell) {
      const val = filterCell.dataset.filterValue;
      state.activeFilterText = state.activeFilterText === val ? "" : val;
      renderDetalleLista();
    }
  });

  document.getElementById("clear-active-filter")?.addEventListener("click", () => {
    state.activeFilterText = "";
    renderDetalleLista();
  });

  /* Modal agregar producto a la lista */
  document.getElementById("btn-agrega-productos")?.addEventListener("click", openAddItemModal);
  document.getElementById("add-item-close")?.addEventListener("click", closeAddItemModal);
  document.getElementById("add-item-cancel")?.addEventListener("click", closeAddItemModal);
  document.getElementById("add-item-backdrop")?.addEventListener("click", (e) => {
    if (e.target.id === "add-item-backdrop") closeAddItemModal();
  });

  document.getElementById("client-select-trigger")?.addEventListener("click", () => {
    const menu = document.getElementById("client-select-menu");
    const trigger = document.getElementById("client-select-trigger");
    const willOpen = menu.hidden;
    menu.hidden = !willOpen;
    trigger.setAttribute("aria-expanded", String(willOpen));
  });

  document.getElementById("client-select-menu")?.addEventListener("click", (e) => {
    const opt = e.target.closest("[data-pick-client]");
    if (!opt) return;
    pickedClientNameInModal = opt.dataset.pickClient;
    document.getElementById("client-select-label").textContent = pickedClientNameInModal;
    document.getElementById("client-select-menu").hidden = true;
    document.getElementById("client-select-trigger").setAttribute("aria-expanded", "false");
    renderClientSelectMenu();
  });

  document.getElementById("add-item-search")?.addEventListener("input", (e) => {
    renderPickerProducts(e.target.value);
  });

  document.getElementById("picker-products-list")?.addEventListener("click", (e) => {
    const row = e.target.closest("[data-pick-prod]");
    if (!row) return;
    pickedProductIdInModal = row.dataset.pickProd;
    renderPickerProducts(document.getElementById("add-item-search").value);
  });

  document.getElementById("add-item-confirm")?.addEventListener("click", () => {
    const list = state.lists.find((l) => l.id === state.selectedListId);
    const prod = state.catalog.find((p) => p.id === pickedProductIdInModal);
    if (!list || !prod) return;

    const targetPerson = pickedClientNameInModal || (state.clients[0] ? state.clients[0].name : "General");
    const existing = list.items.find(
      (i) =>
        i.product.toLowerCase() === prod.name.toLowerCase() &&
        i.forWho.toLowerCase() === targetPerson.toLowerCase()
    );

    if (existing) {
      existing.qty += 1;
    } else {
      list.items.push({
        id: uid("item"),
        product: prod.name,
        forWho: targetPerson,
        qty: 1,
        checked: false
      });
    }

    saveState();
    closeAddItemModal();
    renderDetalleLista();
  });

  /* Nuevo y borrar producto en catálogo */
  document.getElementById("btn-nuevo-producto")?.addEventListener("click", () => {
    openFormModal({
      title: "Agregar nuevo producto",
      placeholder: "Ejemplo: Arroz",
      submitText: "Agregar",
      onSubmit: (name) => {
        if (!state.catalog.some((p) => p.name.toLowerCase() === name.toLowerCase())) {
          state.catalog.push({ id: uid("prod"), name });
          saveState();
          renderProductos();
        }
      }
    });
  });

  document.getElementById("productos-container")?.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-delete-catalog-prod]");
    if (!btn) return;
    const prodId = btn.dataset.deleteCatalogProd;
    openConfirmModal("¿Quieres borrar este producto?", () => {
      state.catalog = state.catalog.filter((p) => p.id !== prodId);
      saveState();
      renderProductos();
    });
  });

  /* Nuevo y borrar cliente */
  document.getElementById("btn-nuevo-cliente")?.addEventListener("click", () => {
    openFormModal({
      title: "Agregar nuevo cliente",
      placeholder: "Ejemplo: Sofía",
      submitText: "Agregar",
      onSubmit: (name) => {
        if (!state.clients.some((c) => c.name.toLowerCase() === name.toLowerCase())) {
          state.clients.push({ id: uid("cli"), name });
          saveState();
          renderClientes();
        }
      }
    });
  });

  document.getElementById("clientes-container")?.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-delete-client]");
    if (!btn) return;
    const cliId = btn.dataset.deleteClient;
    openConfirmModal("¿Quieres borrar este cliente?", () => {
      state.clients = state.clients.filter((c) => c.id !== cliId);
      saveState();
      renderClientes();
    });
  });

  /* Cerrar y enviar modal de formulario */
  document.getElementById("form-modal-close")?.addEventListener("click", closeFormModal);
  document.getElementById("form-modal-cancel")?.addEventListener("click", closeFormModal);
  document.getElementById("form-modal-backdrop")?.addEventListener("click", (e) => {
    if (e.target.id === "form-modal-backdrop") closeFormModal();
  });
  document.getElementById("form-modal-form")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const val = document.getElementById("form-modal-input").value.trim();
    if (!val || typeof formModalSubmitHandler !== "function") return;
    const fn = formModalSubmitHandler;
    closeFormModal();
    fn(val);
  });

  /* Cerrar y aceptar confirmación */
  document.getElementById("confirm-cancel")?.addEventListener("click", closeConfirmModal);
  document.getElementById("confirm-backdrop")?.addEventListener("click", (e) => {
    if (e.target.id === "confirm-backdrop") closeConfirmModal();
  });
  document.getElementById("confirm-accept")?.addEventListener("click", () => {
    if (typeof confirmActionHandler !== "function") return;
    const fn = confirmActionHandler;
    closeConfirmModal();
    fn();
  });

  window.addEventListener("resize", syncBottomOffset);

  /* Mostrar/ocultar y limpiar buscadores con la X personalizada */
  document.querySelectorAll(".search-clear-btn").forEach((btn) => {
    const input = document.getElementById(btn.dataset.clearInput);
    if (!input) return;

    const toggleClear = () => {
      btn.hidden = input.value.length === 0;
    };

    input.addEventListener("input", toggleClear);
    btn.addEventListener("click", () => {
      input.value = "";
      toggleClear();
      input.dispatchEvent(new Event("input", { bubbles: true }));
      input.focus();
    });

    toggleClear();
  });
}

function initRealtimeSync() {
  onSnapshot(
    SHARED_DOC_REF,
    (snapshot) => {
      if (!snapshot.exists()) {
        // Primera vez: sube los datos iniciales a Firestore
        saveState();
        return;
      }

      const data = snapshot.data();
      if (Array.isArray(data.clients)) state.clients = data.clients;
      if (Array.isArray(data.catalog)) state.catalog = data.catalog;
      if (Array.isArray(data.lists)) state.lists = data.lists;

      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      render();
    },
    (err) => {
      console.error("Error en sincronización en tiempo real:", err);
    }
  );
}

bindEvents();
render();
initRealtimeSync();