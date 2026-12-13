/* Dashboard & Manajemen Konten — RBAC: developer (8 menu), client-pro (7), client (guests) */
"use strict";

const $ = (sel, scope = document) => scope.querySelector(sel);
const $$ = (sel, scope = document) => Array.from(scope.querySelectorAll(sel));
const esc = (v) =>
  String(v == null ? "" : v)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");

const MENUS = [
  { key: "couple", label: "Pengantin", icon: "M12 21s-7-4.6-9.3-9A5.4 5.4 0 0 1 12 6.3 5.4 5.4 0 0 1 21.3 12C19 16.4 12 21 12 21Z" },
  { key: "events", label: "Rangkaian Acara & Musik", icon: "M6 3v10.5A3.5 3.5 0 1 0 9.5 17V7h9v6.5A3.5 3.5 0 1 0 22 17V3H6Z" },
  { key: "journey", label: "Our Journey", icon: "M4 19.5A2.5 2.5 0 0 1 6.5 17H20V4H6.5A2.5 2.5 0 0 0 4 6.5v13ZM4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5" },
  { key: "album", label: "Album", icon: "M4 5a1 1 0 0 1 1-1h14a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5Zm4 8 3-3 3 3M9 8h.01" },
  { key: "gifts", label: "Wedding Gift", icon: "M4 11h16v9H4zM3 8h18v3H3zM12 8v12M12 8s-4.5.2-4.5-2.3C7.5 3.6 12 4.4 12 8Zm0 0s4.5.2 4.5-2.3c0-2.1-4.5-1.3-4.5 2.3Z" },
  { key: "rsvp", label: "RSVP", icon: "M4 6h16v12H4zM4 7l8 6 8-6" },
  { key: "guests", label: "Tamu Undangan", icon: "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm13 10v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8" },
  { key: "clients", label: "Kelola Client", icon: "M12 15a7 7 0 1 0 0-14 7 7 0 0 0 0 14Zm0 0v6m-4 0h8" }
];

const SECRET_BASE = "/sdnUUfcj^&76/mcvd&68KNc65";
const LOGIN_URL = encodeURI(`${SECRET_BASE}/login`);

const IMAGE_MAX = 2 * 1024 * 1024;
const AUDIO_MAX = 8 * 1024 * 1024;

let currentUser = null;
let roleLabel = "";
let allowedMenus = [];
let invitation = null;
let guests = [];
let rsvpItems = [];
let clients = [];
let toastTimer = 0;

function showToast(message, ms = 2800) {
  const toast = $("#toast");
  if (!toast) return;
  window.clearTimeout(toastTimer);
  toast.textContent = message;
  toast.classList.add("is-visible");
  toastTimer = window.setTimeout(() => toast.classList.remove("is-visible"), ms);
}

async function api(path, options = {}) {
  const res = await fetch(path, {
    credentials: "same-origin",
    headers: { "Content-Type": "application/json", ...(options.headers || {}) },
    ...options
  });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401) {
    window.location.href = LOGIN_URL;
    throw new Error("Sesi berakhir. Silakan login kembali.");
  }
  if (!res.ok) throw new Error(data.error || `Permintaan gagal (${res.status}).`);
  return data;
}

/* ---------- Confirm modal ---------- */
let confirmResolve = null;
function askConfirm(title, message) {
  return new Promise((resolve) => {
    $("#confirmTitle").textContent = title;
    $("#confirmMessage").textContent = message;
    $("#confirmModal").classList.add("is-open");
    confirmResolve = resolve;
  });
}
$("#confirmCancel").addEventListener("click", () => {
  $("#confirmModal").classList.remove("is-open");
  if (confirmResolve) confirmResolve(false);
});
$("#confirmOk").addEventListener("click", () => {
  $("#confirmModal").classList.remove("is-open");
  if (confirmResolve) confirmResolve(true);
});

/* ---------- Upload media (Blob client upload, fallback dataURL lokal) ---------- */
function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error("Gagal membaca file."));
    reader.readAsDataURL(file);
  });
}

function sanitizeName(name) {
  return String(name || "file").replace(/[^a-zA-Z0-9.\-_]+/g, "-").slice(0, 60) || "file";
}

async function uploadMedia(file, kind) {
  try {
    const mod = await import("https://esm.sh/@vercel/blob@2.9.0/client");
    const folder = kind === "audio" ? "audio" : "images";
    const result = await mod.upload(
      `uploads/${folder}/${Date.now()}-${sanitizeName(file.name)}`,
      file,
      {
        access: "public",
        handleUploadUrl: "/api/blob-upload",
        clientPayload: JSON.stringify({ kind }),
        multipart: file.size > 4 * 1024 * 1024
      }
    );
    return result.url;
  } catch (error) {
    console.warn("[upload] Blob client upload gagal, fallback lokal:", error);
    showToast("Upload Blob tidak tersedia — foto disimpan lokal (mode dev).");
    return fileToDataUrl(file);
  }
}

/* ---------- Cropper (picker + crop + konfirmasi) ---------- */
const crop = {
  stage: $("#cropStage"),
  img: $("#cropImg"),
  zoomInput: $("#cropZoom"),
  modal: $("#cropModal"),
  confirmPreview: $("#cropConfirmPreview"),
  confirmImg: $("#cropConfirmImg"),
  confirmBtn: $("#cropConfirmBtn"),
  canvas: document.createElement("canvas"),
  file: null,
  objectUrl: null,
  naturalW: 0,
  naturalH: 0,
  zoom: 1,
  x: 0,
  y: 0,
  aspectW: 3,
  aspectH: 4,
  onDone: null,
  croppedBlob: null,
  dragStart: null
};

function cropLayout() {
  const stageW = crop.stage.clientWidth || 320;
  const stageH = stageW * (crop.aspectH / crop.aspectW);
  crop.stage.style.aspectRatio = `${crop.aspectW} / ${crop.aspectH}`;
  return { stageW, stageH };
}

function cropRender() {
  if (!crop.naturalW) return;
  const { stageW, stageH } = cropLayout();
  const base = Math.max(stageW / crop.naturalW, stageH / crop.naturalH) * crop.zoom;
  const w = crop.naturalW * base;
  const h = crop.naturalH * base;
  crop.x = Math.min(0, Math.max(stageW - w, crop.x));
  crop.y = Math.min(0, Math.max(stageH - h, crop.y));
  crop.img.style.width = `${w}px`;
  crop.img.style.height = `${h}px`;
  crop.img.style.transform = `translate(${crop.x}px, ${crop.y}px)`;
  crop.croppedBlob = null;
  crop.confirmPreview.classList.remove("is-visible");
  crop.confirmBtn.disabled = true;
}

function cropCenter() {
  const { stageW, stageH } = cropLayout();
  const base = Math.max(stageW / crop.naturalW, stageH / crop.naturalH) * crop.zoom;
  crop.x = (stageW - crop.naturalW * base) / 2;
  crop.y = (stageH - crop.naturalH * base) / 2;
}

function cropSourceRect() {
  const { stageW, stageH } = cropLayout();
  const scale = Math.max(stageW / crop.naturalW, stageH / crop.naturalH) * crop.zoom;
  return {
    sx: -crop.x / scale,
    sy: -crop.y / scale,
    sw: stageW / scale,
    sh: stageH / scale
  };
}

function cropMakeBlob() {
  return new Promise((resolve) => {
    const { sx, sy, sw, sh } = cropSourceRect();
    const targetLong = 1200;
    const scaleOut = targetLong / Math.max(sw, sh);
    crop.canvas.width = Math.max(1, Math.round(sw * scaleOut));
    crop.canvas.height = Math.max(1, Math.round(sh * scaleOut));
    const ctx = crop.canvas.getContext("2d");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, crop.canvas.width, crop.canvas.height);
    ctx.drawImage(crop.img, sx, sy, sw, sh, 0, 0, crop.canvas.width, crop.canvas.height);
    crop.canvas.toBlob((blob) => resolve(blob), "image/jpeg", 0.9);
  });
}

function openCrop(file, aspect, onDone) {
  if (file.size > IMAGE_MAX) {
    showToast("Ukuran foto melebihi maksimal 2 MB.");
    return;
  }
  crop.file = file;
  crop.onDone = onDone;
  const [aw, ah] = String(aspect || "3:4").split(":").map(Number);
  crop.aspectW = aw || 3;
  crop.aspectH = ah || 4;
  $$("#aspectBtns .aspect-btn").forEach((b) =>
    b.classList.toggle("is-active", b.dataset.aspect === `${crop.aspectW}:${crop.aspectH}`)
  );
  if (crop.objectUrl) URL.revokeObjectURL(crop.objectUrl);
  crop.objectUrl = URL.createObjectURL(file);
  crop.img.onload = () => {
    crop.naturalW = crop.img.naturalWidth;
    crop.naturalH = crop.img.naturalHeight;
    crop.zoom = 1;
    crop.zoomInput.value = "1";
    cropCenter();
    cropRender();
  };
  crop.img.src = crop.objectUrl;
  crop.modal.classList.add("is-open");
  requestAnimationFrame(() => {
    cropCenter();
    cropRender();
  });
}

function closeCrop() {
  crop.modal.classList.remove("is-open");
  if (crop.objectUrl) URL.revokeObjectURL(crop.objectUrl);
  crop.objectUrl = null;
  crop.file = null;
  crop.onDone = null;
}

crop.stage.addEventListener("pointerdown", (event) => {
  crop.dragStart = { px: event.clientX, py: event.clientY, x: crop.x, y: crop.y };
  crop.stage.setPointerCapture(event.pointerId);
});
crop.stage.addEventListener("pointermove", (event) => {
  if (!crop.dragStart) return;
  crop.x = crop.dragStart.x + (event.clientX - crop.dragStart.px);
  crop.y = crop.dragStart.y + (event.clientY - crop.dragStart.py);
  cropRender();
});
["pointerup", "pointercancel"].forEach((type) =>
  crop.stage.addEventListener(type, () => (crop.dragStart = null))
);
crop.zoomInput.addEventListener("input", () => {
  crop.zoom = Number(crop.zoomInput.value) || 1;
  cropRender();
});
$$("#aspectBtns .aspect-btn").forEach((button) => {
  button.addEventListener("click", () => {
    const [aw, ah] = button.dataset.aspect.split(":").map(Number);
    crop.aspectW = aw;
    crop.aspectH = ah;
    $$("#aspectBtns .aspect-btn").forEach((b) => b.classList.toggle("is-active", b === button));
    cropCenter();
    cropRender();
  });
});
$("#cropPreviewBtn").addEventListener("click", async () => {
  const blob = await cropMakeBlob();
  if (!blob) return;
  crop.croppedBlob = blob;
  crop.confirmImg.src = URL.createObjectURL(blob);
  crop.confirmPreview.classList.add("is-visible");
  crop.confirmBtn.disabled = false;
});
$("#cropConfirmBtn").addEventListener("click", async () => {
  const blob = crop.croppedBlob || (await cropMakeBlob());
  const done = crop.onDone;
  closeCrop();
  if (done && blob) {
    const file = new File([blob], `crop-${Date.now()}.jpg`, { type: "image/jpeg" });
    await done(file);
  }
});
$("#cropCancel").addEventListener("click", closeCrop);

/* ---------- Generic image picker ---------- */
let pendingPicker = null;
function pickAndCrop(aspect, onFile) {
  pendingPicker = { aspect, onFile };
  $("#globalFileInput").value = "";
  $("#globalFileInput").click();
}
$("#globalFileInput").addEventListener("change", (event) => {
  const file = event.target.files && event.target.files[0];
  if (!file || !pendingPicker) return;
  if (!file.type.startsWith("image/")) {
    showToast("File harus berupa gambar.");
    pendingPicker = null;
    return;
  }
  if (file.size > IMAGE_MAX) {
    showToast("Ukuran foto melebihi maksimal 2 MB.");
    pendingPicker = null;
    return;
  }
  const { aspect, onFile } = pendingPicker;
  pendingPicker = null;
  openCrop(file, aspect, onFile);
});

async function uploadCropped(file) {
  showToast("Mengunggah foto…");
  return uploadMedia(file, "image");
}

/* ---------- Routing + RBAC ---------- */
function buildNav() {
  const nav = $("#navList");
  nav.innerHTML = "";
  MENUS.forEach((menu) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "nav-item";
    button.dataset.menu = menu.key;
    button.hidden = !allowedMenus.includes(menu.key);
    button.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="${menu.icon}"/></svg><span>${esc(menu.label)}</span>`;
    button.addEventListener("click", () => {
      window.location.hash = menu.key;
    });
    nav.appendChild(button);
  });
}

function showPanel(key, opts = {}) {
  if (!allowedMenus.includes(key)) {
    if (!opts.silent) showToast("Akses menu ini ditolak untuk role Anda.");
    const fallback = allowedMenus[0] || "guests";
    if (window.location.hash !== `#${fallback}`) window.location.hash = fallback;
    return;
  }
  $$(".panel").forEach((panel) => panel.classList.toggle("is-active", panel.dataset.panel === key));
  $$(".nav-item").forEach((item) => item.classList.toggle("is-active", item.dataset.menu === key));
  const menu = MENUS.find((m) => m.key === key);
  document.title = `${menu ? menu.label : "Dashboard"} — Dashboard Undangan`;
  if (key === "rsvp") loadRsvp().catch((e) => showToast(e.message));
  if (key === "clients") loadClients().catch((e) => showToast(e.message));
  if (key === "guests") renderWaPreview();
  window.scrollTo({ top: 0, behavior: "auto" });
}

function routeFromHash() {
  const key = (window.location.hash || "").replace(/^#\/?/, "").split("?")[0];
  const target = MENUS.some((m) => m.key === key) ? key : allowedMenus[0];
  showPanel(target);
}
window.addEventListener("hashchange", routeFromHash);

/* ---------- Invitation save/load ---------- */
async function loadInvitation() {
  invitation = await api("/api/invitation", { method: "GET" });
  renderCouple();
  renderEvents();
  renderMusic();
  renderJourney();
  renderAlbum();
  renderGifts();
  $("#waTemplateInput").value = invitation.waTemplate || "";
  renderWaPreview();
}

async function saveInvitation(message = "Perubahan tersimpan.") {
  invitation = await api("/api/invitation", {
    method: "PUT",
    body: JSON.stringify(invitation)
  });
  showToast(message);
  renderMusic();
  renderWaPreview();
  return invitation;
}

/* ---------- 1. Pengantin ---------- */
function personCardHTML(kind, person, title) {
  return `
  <div class="card" data-person="${kind}">
    <h3>${title}</h3>
    <p class="card-sub">Foto maksimal 2 MB — dipilih lewat picker + cropping.</p>
    <div class="photo-picker">
      <img data-photo-preview src="${esc(person.photo || "")}" alt="Foto ${title}">
      <div class="photo-picker__body">
        <button class="btn btn-gold btn-sm" type="button" data-pick-photo="${kind}">Pilih &amp; Crop Foto</button>
        <p data-photo-url>${esc(person.photo || "Belum ada foto.")}</p>
      </div>
    </div>
    <div class="grid-fields">
      <label class="inline-field"><span>Nama Panggilan</span><input data-field="nickname" type="text" value="${esc(person.nickname)}"></label>
      <label class="inline-field"><span>Nama Panjang Mempelai</span><input data-field="fullName" type="text" value="${esc(person.fullName)}"></label>
      <label class="inline-field"><span>Nama Ayah</span><input data-field="fatherName" type="text" value="${esc(person.fatherName)}"></label>
      <label class="inline-field"><span>Nama Ibu</span><input data-field="motherName" type="text" value="${esc(person.motherName)}"></label>
      <label class="inline-field span-2"><span>Kelahiran / Asal Mempelai</span><input data-field="origin" type="text" value="${esc(person.origin)}"></label>
    </div>
  </div>`;
}

function renderCouple() {
  const wrap = $("#coupleForms");
  wrap.innerHTML =
    personCardHTML("groom", invitation.couple.groom, "Mempelai Pria") +
    personCardHTML("bride", invitation.couple.bride, "Mempelai Wanita");

  $$("[data-pick-photo]", wrap).forEach((button) => {
    button.addEventListener("click", () => {
      const kind = button.dataset.pickPhoto;
      pickAndCrop("3:4", async (file) => {
        const url = await uploadCropped(file);
        invitation.couple[kind].photo = url;
        collectCouple();
        renderCouplePhotos(kind);
      });
    });
  });
}

function renderCouplePhotos(kind) {
  const card = $(`[data-person="${kind}"]`);
  if (!card) return;
  const person = invitation.couple[kind];
  $("[data-photo-preview]", card).src = person.photo || "";
  $("[data-photo-url]", card).textContent = person.photo || "Belum ada foto.";
}

function collectCouple() {
  $$("[data-person]").forEach((card) => {
    const kind = card.dataset.person;
    $$("[data-field]", card).forEach((input) => {
      invitation.couple[kind][input.dataset.field] = input.value.trim();
    });
  });
}
$("#saveCouple").addEventListener("click", async () => {
  collectCouple();
  try {
    await saveInvitation("Data pengantin tersimpan.");
  } catch (e) {
    showToast(e.message);
  }
});

/* ---------- 2. Acara & Musik ---------- */
function toLocalInputValue(iso) {
  const d = new Date(iso || "");
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function deriveDateFields(iso) {
  const d = new Date(iso || "");
  if (Number.isNaN(d.getTime())) return {};
  const months = ["JAN", "FEB", "MAR", "APR", "MEI", "JUN", "JUL", "AGU", "SEP", "OKT", "NOV", "DES"];
  return {
    dateText: d.toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric" }),
    dateDay: String(d.getDate()),
    dateMonth: months[d.getMonth()],
    dateYear: String(d.getFullYear())
  };
}

function deriveEmbedUrl(mapsUrl, fallbackText) {
  if (!mapsUrl) return `https://maps.google.com/maps?q=${encodeURIComponent(fallbackText)}&t=&z=15&ie=UTF8&iwloc=&output=embed`;
  try {
    const u = new URL(mapsUrl);
    const q = u.searchParams.get("query") || u.searchParams.get("q") || u.searchParams.get("destination");
    if (q) return `https://maps.google.com/maps?q=${encodeURIComponent(q)}&t=&z=15&ie=UTF8&iwloc=&output=embed`;
  } catch (e) { /* abaikan */ }
  return `https://maps.google.com/maps?q=${encodeURIComponent(fallbackText)}&t=&z=15&ie=UTF8&iwloc=&output=embed`;
}

function eventCardHTML(kind, event, title, sub) {
  return `
  <div class="card" data-event="${kind}">
    <h3>${title}</h3>
    <p class="card-sub">${sub}</p>
    <div class="grid-fields">
      <label class="inline-field"><span>Hari &amp; Tanggal (tanggal + jam mulai)</span><input data-field="dateISOInput" type="datetime-local" value="${esc(toLocalInputValue(event.dateISO))}"></label>
      <label class="inline-field"><span>Waktu (teks tampil)</span><input data-field="time" type="text" value="${esc(event.time)}"></label>
      <label class="inline-field"><span>Tempat — nama lokasi</span><input data-field="placeName" type="text" value="${esc(event.placeName)}"></label>
      <label class="inline-field"><span>Titik Lokasi Maps (tautan Google Maps)</span><input data-field="mapsUrl" type="url" value="${esc(event.mapsUrl)}"></label>
      <label class="inline-field span-2"><span>Alamat tempat</span><input data-field="placeAddress" type="text" value="${esc(event.placeAddress)}"></label>
      <p class="span-2" data-derived style="margin:0;font-size:.8rem;color:var(--muted)"></p>
    </div>
  </div>`;
}

function renderEvents() {
  const wrap = $("#eventsForms");
  wrap.innerHTML =
    eventCardHTML("akad", invitation.events.akad, "Bagian 1 — Akad Nikah", "Tanggal & waktu ditampilkan apa adanya di undangan.") +
    eventCardHTML("reception", invitation.events.reception, "Bagian 2 — Resepsi Pernikahan", "Tanggal & waktu ini menjadi target Countdown undangan.");

  $$("[data-event] input[type='datetime-local']", wrap).forEach((input) => {
    const update = () => {
      const card = input.closest("[data-event]");
      const derived = deriveDateFields(new Date(input.value).toISOString());
      $("[data-derived]", card).textContent = derived.dateText ? `Tampil di undangan: ${derived.dateText}` : "";
    };
    input.addEventListener("change", update);
    update();
  });
}

function collectEvents() {
  $$("[data-event]").forEach((card) => {
    const kind = card.dataset.event;
    const target = invitation.events[kind];
    $$("[data-field]", card).forEach((input) => {
      const field = input.dataset.field;
      if (field === "dateISOInput") {
        if (input.value) {
          const iso = new Date(input.value).toISOString();
          target.dateISO = iso;
          Object.assign(target, deriveDateFields(iso));
        }
      } else {
        target[field] = input.value.trim();
      }
    });
    target.mapsEmbed = deriveEmbedUrl(target.mapsUrl, `${target.placeName} ${target.placeAddress}`.trim());
  });
}
$("#saveEvents").addEventListener("click", async () => {
  collectEvents();
  try {
    await saveInvitation("Rangkaian acara tersimpan.");
  } catch (e) {
    showToast(e.message);
  }
});

function renderMusic() {
  const url = (invitation.music && invitation.music.url) || "";
  const player = $("#musicPreview");
  const label = $("#musicCurrentLabel");
  const removeBtn = $("#removeMusic");
  if (url) {
    player.hidden = false;
    player.src = url;
    label.textContent = `Musik aktif: ${invitation.music.label || "Musik latar"}`;
    removeBtn.hidden = false;
  } else {
    player.hidden = true;
    player.removeAttribute("src");
    label.textContent = "Belum ada musik khusus (memakai ambiens bawaan).";
    removeBtn.hidden = true;
  }
}
$("#pickMusic").addEventListener("click", () => {
  $("#musicFileInput").value = "";
  $("#musicFileInput").click();
});
$("#musicFileInput").addEventListener("change", async (event) => {
  const file = event.target.files && event.target.files[0];
  if (!file) return;
  const validType = file.type.startsWith("audio/") || /\.(mp3|wav|ogg|m4a)$/i.test(file.name);
  if (!validType) {
    showToast("File harus berupa audio (.mp3/.wav/.ogg).");
    return;
  }
  if (file.size > AUDIO_MAX) {
    showToast("Ukuran musik melebihi maksimal 8 MB.");
    return;
  }
  $("#musicUploadNote").textContent = "Mengunggah ke Vercel Blob…";
  try {
    const url = await uploadMedia(file, "audio");
    invitation.music = { url, label: file.name };
    await saveInvitation("Musik latar tersimpan & terpasang di undangan.");
  } catch (e) {
    showToast(e.message);
  } finally {
    $("#musicUploadNote").textContent = "";
  }
});
$("#removeMusic").addEventListener("click", async () => {
  invitation.music = { url: "", label: "Musik Latar" };
  try {
    await saveInvitation("Musik latar dihapus.");
  } catch (e) {
    showToast(e.message);
  }
});

/* ---------- 3. Our Journey ---------- */
function renderJourney() {
  const wrap = $("#journeyListAdmin");
  wrap.innerHTML = "";
  if (!invitation.journey.length) {
    wrap.innerHTML = `<div class="empty-note">Belum ada kisah perjalanan. Klik “Tambah Kisah”.</div>`;
    return;
  }
  invitation.journey.forEach((item, index) => {
    const card = document.createElement("div");
    card.className = "item-card";
    card.dataset.index = String(index);
    card.innerHTML = `
      <div class="item-card__head">
        <h4>Kisah ${index + 1}</h4>
        <button class="btn btn-danger btn-sm" type="button" data-journey-delete="${index}">Hapus</button>
      </div>
      <div class="photo-picker photo-picker--wide">
        <img data-photo src="${esc(item.photo || "")}" alt="">
        <div class="photo-picker__body">
          <button class="btn btn-gold btn-sm" type="button" data-journey-pick="${index}">Pilih &amp; Crop Foto (maks 2 MB)</button>
          <p data-photo-url>${esc(item.photo || "Belum ada foto.")}</p>
        </div>
      </div>
      <div class="grid-fields">
        <label class="inline-field"><span>Tahun</span><input data-jfield="year" type="text" value="${esc(item.year)}"></label>
        <label class="inline-field"><span>Judul</span><input data-jfield="title" type="text" value="${esc(item.title)}"></label>
        <label class="inline-field span-2"><span>Cerita</span><textarea data-jfield="story" rows="3">${esc(item.story)}</textarea></label>
      </div>`;
    wrap.appendChild(card);
  });

  $$("[data-journey-delete]", wrap).forEach((button) => {
    button.addEventListener("click", async () => {
      const idx = Number(button.dataset.journeyDelete);
      if (!(await askConfirm("Hapus Kisah?", "Kisah perjalanan ini akan dihapus dari undangan."))) return;
      invitation.journey.splice(idx, 1);
      renderJourney();
    });
  });
  $$("[data-journey-pick]", wrap).forEach((button) => {
    button.addEventListener("click", () => {
      const idx = Number(button.dataset.journeyPick);
      pickAndCrop("4:3", async (file) => {
        const url = await uploadCropped(file);
        invitation.journey[idx].photo = url;
        renderJourney();
      });
    });
  });
}
function collectJourney() {
  $$("#journeyListAdmin [data-index]").forEach((card) => {
    const idx = Number(card.dataset.index);
    if (!invitation.journey[idx]) return;
    $$("[data-jfield]", card).forEach((input) => {
      invitation.journey[idx][input.dataset.jfield] = input.value.trim();
    });
  });
}
$("#addJourney").addEventListener("click", () => {
  collectJourney();
  invitation.journey.push({ id: `journey-${Date.now()}`, year: "", title: "", story: "", photo: "" });
  renderJourney();
});
$("#saveJourney").addEventListener("click", async () => {
  collectJourney();
  try {
    await saveInvitation("Our Journey tersimpan.");
  } catch (e) {
    showToast(e.message);
  }
});

/* ---------- 4. Album ---------- */
function renderAlbum() {
  const wrap = $("#albumListAdmin");
  wrap.innerHTML = "";
  if (!invitation.album.length) {
    wrap.innerHTML = `<div class="empty-note">Belum ada foto album. Klik “Tambah Foto”.</div>`;
    return;
  }
  invitation.album.forEach((item, index) => {
    const card = document.createElement("div");
    card.className = "album-card";
    card.innerHTML = `
      <img src="${esc(item.photo || "")}" alt="">
      <label class="inline-field"><span>Keterangan foto</span><input data-afield="alt" type="text" value="${esc(item.alt || "")}"></label>
      <div class="row-btns">
        <button class="btn btn-ghost btn-sm" type="button" data-album-pick="${index}">Crop Foto</button>
        <button class="btn btn-ghost btn-sm" type="button" data-album-up="${index}" ${index === 0 ? "disabled" : ""}>↑ Naik</button>
        <button class="btn btn-ghost btn-sm" type="button" data-album-down="${index}" ${index === invitation.album.length - 1 ? "disabled" : ""}>↓ Turun</button>
        <button class="btn btn-danger btn-sm" type="button" data-album-delete="${index}">Hapus</button>
      </div>`;
    card.dataset.index = String(index);
    wrap.appendChild(card);
  });

  $$("[data-album-pick]", wrap).forEach((button) =>
    button.addEventListener("click", () => {
      const idx = Number(button.dataset.albumPick);
      pickAndCrop("3:4", async (file) => {
        invitation.album[idx].photo = await uploadCropped(file);
        renderAlbum();
      });
    })
  );
  $$("[data-album-up]", wrap).forEach((button) =>
    button.addEventListener("click", () => {
      const idx = Number(button.dataset.albumUp);
      collectAlbum();
      [invitation.album[idx - 1], invitation.album[idx]] = [invitation.album[idx], invitation.album[idx - 1]];
      renderAlbum();
    })
  );
  $$("[data-album-down]", wrap).forEach((button) =>
    button.addEventListener("click", () => {
      const idx = Number(button.dataset.albumDown);
      collectAlbum();
      [invitation.album[idx + 1], invitation.album[idx]] = [invitation.album[idx], invitation.album[idx + 1]];
      renderAlbum();
    })
  );
  $$("[data-album-delete]", wrap).forEach((button) =>
    button.addEventListener("click", async () => {
      const idx = Number(button.dataset.albumDelete);
      if (!(await askConfirm("Hapus Foto?", "Foto ini akan dihapus dari album undangan."))) return;
      invitation.album.splice(idx, 1);
      renderAlbum();
    })
  );
}
function collectAlbum() {
  $$("#albumListAdmin [data-index]").forEach((card) => {
    const idx = Number(card.dataset.index);
    const input = $("[data-afield='alt']", card);
    if (input && invitation.album[idx]) invitation.album[idx].alt = input.value.trim();
  });
}
$("#addAlbum").addEventListener("click", () => {
  collectAlbum();
  invitation.album.push({ id: `album-${Date.now()}`, photo: "", alt: "" });
  renderAlbum();
});
$("#saveAlbum").addEventListener("click", async () => {
  collectAlbum();
  try {
    await saveInvitation("Album tersimpan.");
  } catch (e) {
    showToast(e.message);
  }
});

/* ---------- 5. Wedding Gift ---------- */
function renderGifts() {
  const wrap = $("#giftListAdmin");
  wrap.innerHTML = "";
  if (!invitation.gifts.length) {
    wrap.innerHTML = `<div class="empty-note">Belum ada rekening. Klik “Tambah Rekening”.</div>`;
    return;
  }
  invitation.gifts.forEach((gift, index) => {
    const card = document.createElement("div");
    card.className = "item-card";
    card.dataset.index = String(index);
    card.innerHTML = `
      <div class="item-card__head">
        <h4>${esc(gift.bankName || "Rekening")}</h4>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button class="btn btn-ghost btn-sm" type="button" data-gift-copy="${index}">Salin Nomor</button>
          <button class="btn btn-danger btn-sm" type="button" data-gift-delete="${index}">Hapus</button>
        </div>
      </div>
      <div class="grid-fields">
        <label class="inline-field"><span>Nama Bank / E-Wallet</span><input data-gfield="bankName" type="text" value="${esc(gift.bankName)}"></label>
        <label class="inline-field"><span>Tipe</span><input data-gfield="type" type="text" value="${esc(gift.type)}" placeholder="Bank Transfer / E-Wallet"></label>
        <label class="inline-field"><span>Nomor Rekening</span><input data-gfield="accountNumber" type="text" value="${esc(gift.accountNumber)}"></label>
        <label class="inline-field"><span>Nama Pemilik Rekening</span><input data-gfield="ownerName" type="text" value="${esc(gift.ownerName)}"></label>
      </div>`;
    wrap.appendChild(card);
  });

  $$("[data-gift-delete]", wrap).forEach((button) =>
    button.addEventListener("click", async () => {
      const idx = Number(button.dataset.giftDelete);
      if (!(await askConfirm("Hapus Rekening?", "Rekening ini akan dihapus dari undangan."))) return;
      invitation.gifts.splice(idx, 1);
      renderGifts();
    })
  );
  $$("[data-gift-copy]", wrap).forEach((button) =>
    button.addEventListener("click", async () => {
      collectGifts();
      const gift = invitation.gifts[Number(button.dataset.giftCopy)];
      if (!gift) return;
      try {
        await navigator.clipboard.writeText(gift.accountNumber);
        showToast("Nomor rekening berhasil disalin.");
      } catch (e) {
        showToast("Gagal menyalin nomor.");
      }
    })
  );
}
function collectGifts() {
  $$("#giftListAdmin [data-index]").forEach((card) => {
    const idx = Number(card.dataset.index);
    if (!invitation.gifts[idx]) return;
    $$("[data-gfield]", card).forEach((input) => {
      invitation.gifts[idx][input.dataset.gfield] = input.value.trim();
    });
  });
}
$("#addGift").addEventListener("click", () => {
  collectGifts();
  invitation.gifts.push({ id: `gift-${Date.now()}`, bankName: "", type: "Bank Transfer", accountNumber: "", ownerName: "" });
  renderGifts();
});
$("#saveGifts").addEventListener("click", async () => {
  collectGifts();
  try {
    await saveInvitation("Wedding Gift tersimpan.");
  } catch (e) {
    showToast(e.message);
  }
});

/* ---------- 6. RSVP Inbox ---------- */
function attendanceBadgeClass(attendance) {
  if (attendance === "Hadir") return "badge--hadir";
  if (attendance === "Tidak Hadir") return "badge--tidak";
  return "badge--ragu";
}

function renderRsvp() {
  const stats = $("#rsvpStats");
  const hadir = rsvpItems.filter((i) => i.attendance === "Hadir");
  const totalGuests = hadir.reduce((sum, i) => sum + (Number(i.guests) || 0), 0);
  stats.innerHTML = `
    <div class="stat-chip"><strong>${rsvpItems.length}</strong><span>Total Kiriman</span></div>
    <div class="stat-chip"><strong>${hadir.length}</strong><span>Hadir</span></div>
    <div class="stat-chip"><strong>${totalGuests}</strong><span>Jumlah Tamu Hadir</span></div>
    <div class="stat-chip"><strong>${rsvpItems.filter((i) => i.attendance === "Tidak Hadir").length}</strong><span>Tidak Hadir</span></div>
    <div class="stat-chip"><strong>${rsvpItems.filter((i) => i.attendance === "Ragu").length}</strong><span>Ragu</span></div>`;

  const wrap = $("#rsvpList");
  wrap.innerHTML = "";
  if (!rsvpItems.length) {
    wrap.innerHTML = `<div class="empty-note">Kotak masuk kosong.</div>`;
    return;
  }
  rsvpItems.forEach((item) => {
    const row = document.createElement("div");
    row.className = "data-row";
    const when = item.createdAt ? new Date(item.createdAt).toLocaleString("id-ID") : "-";
    row.innerHTML = `
      <span class="avatar-dot">${esc((item.name || "?").trim().charAt(0).toUpperCase())}</span>
      <div class="grow">
        <strong>${esc(item.name)}</strong>
        <small>${esc(when)}${item.attendance === "Hadir" ? ` · ${Number(item.guests) || 0} orang` : ""} — “${esc(item.message)}”</small>
      </div>
      <span class="badge ${attendanceBadgeClass(item.attendance)}">${esc(item.attendance)}</span>
      <button class="btn btn-danger btn-sm" type="button" data-rsvp-delete="${esc(item.id)}">Hapus</button>`;
    wrap.appendChild(row);
  });

  $$("[data-rsvp-delete]", wrap).forEach((button) => {
    button.addEventListener("click", async () => {
      if (!(await askConfirm("Hapus Kiriman RSVP?", "Kiriman ini akan dihapus dari kotak masuk."))) return;
      await api(`/api/rsvp?id=${encodeURIComponent(button.dataset.rsvpDelete)}`, { method: "DELETE" });
      showToast("Kiriman RSVP dihapus.");
      loadRsvp().catch((e) => showToast(e.message));
    });
  });
}

async function loadRsvp() {
  rsvpItems = await api("/api/rsvp", { method: "GET" });
  renderRsvp();
}
$("#rsvpDeleteAll").addEventListener("click", async () => {
  if (!(await askConfirm("Hapus Semua Kotak Masuk?", "Seluruh kiriman RSVP akan dihapus permanen. Tindakan ini tidak dapat dibatalkan."))) return;
  await api("/api/rsvp?all=1", { method: "DELETE" });
  showToast("Semua kotak masuk RSVP dihapus.");
  loadRsvp().catch((e) => showToast(e.message));
});

/* ---------- 7. Tamu Undangan ---------- */
function renderTemplateText(guestName) {
  return String(invitation.waTemplate || "")
    .replaceAll("{nama_tamu}", guestName || "Tamu Undangan")
    .replaceAll("{mempelai_pria}", invitation.couple.groom.nickname || invitation.couple.groom.fullName)
    .replaceAll("{mempelai_wanita}", invitation.couple.bride.nickname || invitation.couple.bride.fullName);
}

function guestLink(name) {
  return `${window.location.origin}/?to=${encodeURIComponent(name).replaceAll("%20", "+")}`;
}

function renderWaPreview() {
  if (!invitation) return;
  const sample = guests[0] ? guests[0].name : "Bapak/Ibu/Saudara/i";
  $("#waPreview").textContent = renderTemplateText(sample);
  $("#waPreviewLink").textContent = `Link contoh: ${guestLink(sample)}`;
}

const templateInput = $("#waTemplateInput");
templateInput.addEventListener("input", () => {
  invitation.waTemplate = templateInput.value;
  renderWaPreview();
});
$$("#variableChips .chip").forEach((chip) => {
  chip.addEventListener("click", () => {
    const insert = chip.dataset.variable;
    const start = templateInput.selectionStart || templateInput.value.length;
    const end = templateInput.selectionEnd || templateInput.value.length;
    templateInput.value =
      templateInput.value.slice(0, start) + insert + templateInput.value.slice(end);
    templateInput.focus();
    templateInput.selectionStart = templateInput.selectionEnd = start + insert.length;
    invitation.waTemplate = templateInput.value;
    renderWaPreview();
  });
});
$("#saveTemplate").addEventListener("click", async () => {
  invitation.waTemplate = templateInput.value;
  try {
    await saveInvitation("Template WhatsApp tersimpan.");
  } catch (e) {
    showToast(e.message);
  }
});

async function loadGuests() {
  guests = await api("/api/guests", { method: "GET" });
  renderGuests();
  renderWaPreview();
}

function renderGuests() {
  const wrap = $("#guestList");
  wrap.innerHTML = "";
  if (!guests.length) {
    wrap.innerHTML = `<div class="empty-note">Belum ada tamu. Tambahkan nama tamu di atas.</div>`;
    return;
  }
  guests.forEach((guest) => {
    const row = document.createElement("div");
    row.className = "data-row";
    row.dataset.guestId = guest.id;
    row.innerHTML = `
      <span class="avatar-dot">${esc((guest.name || "?").trim().charAt(0).toUpperCase())}</span>
      <div class="grow">
        <strong data-guest-name>${esc(guest.name)}</strong>
        <small>${esc(guestLink(guest.name))}</small>
      </div>
      <button class="btn btn-gold btn-sm" type="button" data-guest-copy="${esc(guest.id)}">Salin Link &amp; Teks</button>
      <button class="btn btn-ghost btn-sm" type="button" data-guest-edit="${esc(guest.id)}">Ubah</button>
      <button class="btn btn-danger btn-sm" type="button" data-guest-delete="${esc(guest.id)}">Hapus</button>`;
    wrap.appendChild(row);
  });

  $$("[data-guest-copy]", wrap).forEach((button) =>
    button.addEventListener("click", async () => {
      const guest = guests.find((g) => g.id === button.dataset.guestCopy);
      if (!guest) return;
      const text = `${renderTemplateText(guest.name)}\n\n${guestLink(guest.name)}`;
      try {
        await navigator.clipboard.writeText(text);
        showToast("Link & teks undangan berhasil disalin.");
      } catch (e) {
        showToast("Gagal menyalin. Periksa izin clipboard browser.");
      }
    })
  );

  $$("[data-guest-edit]", wrap).forEach((button) =>
    button.addEventListener("click", async () => {
      const row = button.closest("[data-guest-id]");
      const strong = $("[data-guest-name]", row);
      const current = strong.textContent;
      const input = document.createElement("input");
      input.type = "text";
      input.value = current;
      strong.replaceWith(input);
      input.focus();
      input.select();
      const commit = async () => {
        const name = input.value.trim();
        if (!name || name === current) {
          renderGuests();
          return;
        }
        await api("/api/guests", { method: "PUT", body: JSON.stringify({ id: button.dataset.guestEdit, name }) });
        showToast("Nama tamu diperbarui.");
        loadGuests().catch((e) => showToast(e.message));
      };
      input.addEventListener("keydown", (ev) => {
        if (ev.key === "Enter") commit();
        if (ev.key === "Escape") renderGuests();
      });
      input.addEventListener("blur", commit);
    })
  );

  $$("[data-guest-delete]", wrap).forEach((button) =>
    button.addEventListener("click", async () => {
      if (!(await askConfirm("Hapus Tamu?", "Nama tamu ini akan dihapus dari daftar undangan."))) return;
      await api(`/api/guests?id=${encodeURIComponent(button.dataset.guestDelete)}`, { method: "DELETE" });
      showToast("Tamu dihapus.");
      loadGuests().catch((e) => showToast(e.message));
    })
  );
}

$("#addGuest").addEventListener("click", async () => {
  const input = $("#newGuestName");
  const name = input.value.trim();
  if (!name) {
    showToast("Nama tamu wajib diisi.");
    input.focus();
    return;
  }
  try {
    await api("/api/guests", { method: "POST", body: JSON.stringify({ name }) });
    input.value = "";
    showToast("Tamu ditambahkan.");
    loadGuests().catch((e) => showToast(e.message));
  } catch (e) {
    showToast(e.message);
  }
});
$("#newGuestName").addEventListener("keydown", (event) => {
  if (event.key === "Enter") $("#addGuest").click();
});

/* ---------- 8. Kelola Client ---------- */
const ROLE_TEXT = { developer: "Developer", "client-pro": "Client Pro", client: "Client" };

async function loadClients() {
  clients = await api("/api/clients", { method: "GET" });
  renderClients();
}

function renderClients() {
  const wrap = $("#clientList");
  wrap.innerHTML = "";
  clients.forEach((client) => {
    const card = document.createElement("div");
    card.className = "item-card";
    card.dataset.clientId = client.id;
    const isDeveloper = client.role === "developer";
    card.innerHTML = `
      <div class="item-card__head">
        <h4>${esc(client.name || client.username)}</h4>
        <span class="badge ${client.active ? "badge--role" : "badge--off"}">Role: ${esc(ROLE_TEXT[client.role] || client.role)}${client.active ? "" : " · Nonaktif"}</span>
      </div>
      <div class="grid-fields">
        <label class="inline-field"><span>Nama</span><input data-cfield="name" type="text" value="${esc(client.name || "")}" ${isDeveloper ? "disabled" : ""}></label>
        <label class="inline-field"><span>Username / Email</span><input data-cfield="username" type="text" value="${esc(client.username || "")}" ${isDeveloper ? "disabled" : ""}></label>
        <label class="inline-field"><span>Role Klien</span>
          <select data-cfield="role" ${isDeveloper ? "disabled" : ""}>
            <option value="client" ${client.role === "client" ? "selected" : ""}>Client — Tamu Undangan saja</option>
            <option value="client-pro" ${client.role === "client-pro" ? "selected" : ""}>Client Pro — semua menu kecuali Kelola Client</option>
            ${isDeveloper ? `<option value="developer" selected>Developer</option>` : ""}
          </select>
        </label>
        <label class="inline-field"><span>Password Baru (kosongkan jika tetap)</span><input data-cfield="password" type="password" placeholder="••••••••" ${isDeveloper ? "disabled" : ""}></label>
      </div>
      <div class="actions-row" style="margin-top:2px">
        <label class="checkbox-field"><input type="checkbox" data-cfield="active" ${client.active ? "checked" : ""} ${isDeveloper ? "disabled" : ""}> Akun aktif</label>
        <span class="spacer"></span>
        ${isDeveloper ? "" : `<button class="btn btn-ghost btn-sm" type="button" data-client-save="${esc(client.id)}">Simpan</button>
        <button class="btn btn-danger btn-sm" type="button" data-client-delete="${esc(client.id)}">Hapus</button>`}
      </div>`;
    wrap.appendChild(card);
  });

  $$("[data-client-save]", wrap).forEach((button) =>
    button.addEventListener("click", async () => {
      const card = button.closest("[data-client-id]");
      const body = { id: button.dataset.clientSave };
      $$("[data-cfield]", card).forEach((input) => {
        if (input.type === "checkbox") body.active = input.checked;
        else if (input.dataset.cfield === "password") {
          if (input.value) body.password = input.value;
        } else body[input.dataset.cfield] = input.value.trim();
      });
      try {
        await api("/api/clients", { method: "PUT", body: JSON.stringify(body) });
        showToast("Akun klien diperbarui.");
        loadClients().catch((e) => showToast(e.message));
      } catch (e) {
        showToast(e.message);
      }
    })
  );

  $$("[data-client-delete]", wrap).forEach((button) =>
    button.addEventListener("click", async () => {
      if (!(await askConfirm("Hapus Akun Klien?", "Akun ini tidak dapat login lagi setelah dihapus."))) return;
      try {
        await api(`/api/clients?id=${encodeURIComponent(button.dataset.clientDelete)}`, { method: "DELETE" });
        showToast("Akun klien dihapus.");
        loadClients().catch((e) => showToast(e.message));
      } catch (e) {
        showToast(e.message);
      }
    })
  );
}

$("#createClient").addEventListener("click", async () => {
  const body = {
    name: $("#clientNewName").value.trim(),
    username: $("#clientNewUsername").value.trim(),
    password: $("#clientNewPassword").value,
    role: $("#clientNewRole").value,
    active: true
  };
  try {
    await api("/api/clients", { method: "POST", body: JSON.stringify(body) });
    $("#clientNewName").value = "";
    $("#clientNewUsername").value = "";
    $("#clientNewPassword").value = "";
    showToast("Akun klien dibuat.");
    loadClients().catch((e) => showToast(e.message));
  } catch (e) {
    showToast(e.message);
  }
});

/* ---------- Init ---------- */
async function init() {
  let me;
  try {
    me = await api("/api/auth/me", { method: "GET" });
  } catch (e) {
    return; // api() sudah redirect ke /login untuk 401
  }
  currentUser = me.user;
  roleLabel = me.roleLabel || ROLE_TEXT[currentUser.role] || currentUser.role;
  allowedMenus = Array.isArray(me.menus) && me.menus.length ? me.menus : [];

  $("#currentUserName").textContent = currentUser.name || currentUser.username;
  $("#currentUsername").textContent = currentUser.username || "";
  $("#roleBadge").textContent = `Role: ${roleLabel}`;

  buildNav();
  $("#dashShell").hidden = false;
  $("#loadingScreen").hidden = true;

  try {
    await loadInvitation();
    await loadGuests().catch((e) => showToast(e.message));
  } catch (e) {
    showToast(e.message);
  }
  routeFromHash();
}

$("#logoutButton").addEventListener("click", async () => {
  try {
    await fetch("/api/auth/logout", { method: "POST", credentials: "same-origin" });
  } catch (e) { /* abaikan */ }
  window.location.href = LOGIN_URL;
});

init();
