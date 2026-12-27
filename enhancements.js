import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const db = createClient(
  "https://gcamafqsiytfnryiidid.supabase.co",
  "sb_publishable_OeqMBJMzUae_zZiQLvBkJw_MCWLALjS"
);
const $ = (selector) => document.querySelector(selector);
const escapeHTML = (value) => String(value ?? "").replace(/[&<>"']/g, (c) => ({
  "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;"
}[c]));

let user = null;
let saved = new Set();
let rows = [];
let compareIds = new Set();
let selectedListing = null;
let galleryPhotos = [];
let galleryIndex = 0;
let refreshBusy = false;

const style = document.createElement("style");
style.textContent = `
.enhance-filters{display:grid;grid-template-columns:2fr 1fr 1fr 1fr auto;gap:9px;margin:10px 0 18px}
.enhance-filters input{min-width:0;background:#101a14;border:1px solid #304436;border-radius:8px;color:#f3f7f2;padding:12px;font:12px "DM Sans"}
.enhance-filters label{display:flex;align-items:center;gap:7px;color:#cbd8ce;font-size:11px}
.enhance-toolbar{display:flex;gap:8px;flex-wrap:wrap;margin:0 0 14px}
.enhance-toolbar .btn{padding:9px 12px}
.enhance-badge{display:inline-flex;align-items:center;gap:4px;color:#a6ff5f;font-size:10px;font-weight:800}
.favorite-btn{position:absolute;right:12px;top:12px;z-index:2;border:1px solid #ffffff70;background:#07100cdd;color:#fff;border-radius:30px;padding:8px 11px;font-size:18px;cursor:pointer}
.card-menu-wrap{position:absolute;left:12px;top:12px;z-index:5}
.card-menu-trigger{width:36px;height:36px;border:1px solid #ffffff70;border-radius:50%;background:#07100cdd;color:#fff;font-size:22px;line-height:1;cursor:pointer}
.card-menu{position:fixed;left:0;top:0;z-index:99999;min-width:190px;max-width:calc(100vw - 24px);max-height:min(55vh,280px);overflow-y:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;touch-action:pan-y;padding:6px;background:#101b15;border:1px solid #38513c;border-radius:9px;box-shadow:0 8px 24px #0009}
.card-menu[hidden]{display:none}
.card-menu button{display:block;width:100%;padding:10px;border:0;border-radius:6px;background:transparent;color:#f3f7f2;text-align:left;cursor:pointer}
.card-menu button:hover{background:#26392b;color:#a6ff5f}
.favorite-btn.active{color:#a6ff5f;border-color:#a6ff5f}
.profile-link{background:none;border:0;color:#a6ff5f;text-decoration:underline;padding:0;cursor:pointer;font:inherit}
.featured-tag{position:absolute;right:12px;bottom:12px;background:#a6ff5f;color:#07100c;border-radius:5px;padding:6px 8px;font-size:9px;font-weight:800}
.card-gallery{display:flex;gap:6px;overflow:auto;padding:8px 0}
.card-gallery img{width:54px;height:42px;object-fit:cover;border-radius:5px;cursor:pointer;border:1px solid #405544}
.trade-offer-btn,.rating-open{width:100%;margin-top:9px}
.compare-check{display:flex;align-items:center;gap:7px;margin-top:10px;color:#cbd8ce;font-size:11px}
.compare-check input{width:auto;margin:0}
.enhance-dialog{width:min(680px,calc(100% - 22px));max-height:88dvh;overflow:auto;background:#101b15;color:#f3f7f2;border:1px solid #38513c;border-radius:14px;padding:22px}
.enhance-dialog::backdrop{background:#000b;backdrop-filter:blur(4px)}
.enhance-dialog input,.enhance-dialog textarea,.enhance-dialog select{display:block;width:100%;margin:8px 0 14px;background:#09120d;color:white;border:1px solid #304436;border-radius:7px;padding:11px;font:13px "DM Sans"}
.enhance-dialog .btn{margin:4px 5px 4px 0}
.gallery-main{width:100%;max-height:62vh;object-fit:contain;background:#050906;border-radius:9px}
.gallery-thumbs{display:flex;gap:8px;overflow:auto;margin-top:10px}
.gallery-thumbs img{width:76px;height:58px;object-fit:cover;border-radius:6px;cursor:pointer}
.enhance-note{color:#9ba99f;font-size:12px;line-height:1.6}
.compare-table{width:100%;border-collapse:collapse;font-size:12px}
.compare-table th,.compare-table td{padding:10px;border-bottom:1px solid #304436;text-align:left;overflow-wrap:anywhere}
.compare-table th{color:#a6ff5f}
.admin-metrics{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:9px;margin:12px 0 22px}
.admin-metric{padding:13px;border:1px solid #304436;border-radius:9px;background:#09120d}
.admin-metric strong{display:block;color:#a6ff5f;font:700 22px "Space Grotesk"}
.admin-metric small{color:#9ba99f;font-size:10px}
.review-photo{width:100%;max-width:150px;height:95px;object-fit:cover;border-radius:7px;margin:6px 6px 0 0}
.rating-stars{color:#a6ff5f;letter-spacing:2px}
@media(max-width:700px){.enhance-filters{grid-template-columns:1fr 1fr}.enhance-filters input:first-child{grid-column:1/-1}.enhance-filters label{grid-column:1/-1}.admin-metrics{grid-template-columns:repeat(2,minmax(0,1fr))}}
`;
document.head.append(style);
style.textContent += "\n/* Finite horizontal rows: 20 vehicle cards per row */\n#listingGrid{display:flex!important;flex-direction:column!important;flex-wrap:nowrap!important;gap:20px;overflow:visible!important;padding:6px 0 18px}\n#listingGrid .listing-row{display:flex;flex:0 0 auto;gap:16px;width:100%;min-width:0;overflow-x:auto;overflow-y:hidden;padding:4px 3px 14px;scroll-snap-type:x mandatory;scroll-padding-inline:8px;-webkit-overflow-scrolling:touch;overscroll-behavior-x:contain}\n#listingGrid .car-card{flex:0 0 320px;width:320px;min-width:0;scroll-snap-align:start}\n#listingGrid .listing-row::-webkit-scrollbar{height:7px}\n#listingGrid .listing-row::-webkit-scrollbar-thumb{background:#42633a;border-radius:8px}\n#listingGrid .listing-row::-webkit-scrollbar-track{background:#101a14;border-radius:8px}\n#listingGrid .car-info{position:relative;overflow:visible}\n#listingGrid .card-menu-wrap{position:absolute;top:8px;right:10px;left:auto;z-index:20}\n#listingGrid .card-menu{position:absolute;top:42px;right:0;left:auto!important;width:190px;min-width:190px;max-width:min(220px,calc(100vw - 30px));max-height:min(42vh,220px);overflow-y:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;touch-action:pan-y;padding:6px;background:#101b15;border:1px solid #38513c;border-radius:9px;box-shadow:0 8px 24px #0009}\n#listingGrid .card-menu[hidden]{display:none}\n@media(max-width:700px){#listingGrid{gap:16px}#listingGrid .listing-row{gap:12px}#listingGrid .car-card{flex-basis:min(84vw,340px);width:min(84vw,340px)}}\n

function makeDialog(id, title, body) {
  let dialog = document.getElementById(id);
  if (dialog) return dialog;
  dialog = document.createElement("dialog");
  dialog.id = id;
  dialog.className = "enhance-dialog";
  dialog.innerHTML = '<button class="close-modal" type="button" data-close aria-label="Kapat">×</button><div class="eyebrow">CPM2İLAN</div><h2>' + title + '</h2>' + body;
  document.body.append(dialog);
  dialog.querySelector("[data-close]").addEventListener("click", () => dialog.close());
  return dialog;
}

const galleryDialog = makeDialog("galleryEnhance", "Araç fotoğrafları",
  '<img id="galleryMain" class="gallery-main" alt="Araç fotoğrafı"><div id="galleryThumbs" class="gallery-thumbs"></div>');
const offerDialog = makeDialog("offerEnhance", "Takas teklifi",
  '<form id="offerForm"><p class="enhance-note">Teklifini satıcıya ilet.</p><label>Teklif açıklaması<textarea name="offer" rows="4" maxlength="500" required placeholder="Örn. BMW M4 + ek CP"></textarea></label><button class="btn btn-primary" type="submit">Teklif gönder</button></form>');
const offersDialog = makeDialog("offersEnhance", "Takas tekliflerim", '<div id="offersBody" class="management-list"></div>');
const favoritesDialog = makeDialog("favoritesEnhance", "Favorilerim", '<div id="favoritesBody" class="management-list"></div>');
const compareDialog = makeDialog("compareEnhance", "Araç karşılaştırma", '<div id="compareBody"></div>');
const ratingDialog = makeDialog("ratingEnhance", "Satıcıyı puanla",
  '<form id="ratingForm"><label>Puan<select name="rating" required><option value="5">5 yıldız</option><option value="4">4 yıldız</option><option value="3">3 yıldız</option><option value="2">2 yıldız</option><option value="1">1 yıldız</option></select></label><label>Yorum (isteğe bağlı)<textarea name="comment" maxlength="400" rows="3" placeholder="Satıcı deneyimini anlat…"></textarea></label><button class="btn btn-primary" type="submit">Puanı gönder</button></form>');
const sellerDialog = makeDialog("sellerEnhance", "Satıcı profili", '<div id="sellerBody" class="enhance-note">Yükleniyor…</div>');

const filterBox = document.createElement("div");
filterBox.className = "enhance-filters";
filterBox.innerHTML = '<input id="fQuery" placeholder="Marka / model ara" aria-label="Marka veya model"><input id="fColor" placeholder="Renk" aria-label="Renk"><input id="fMin" type="number" min="0" placeholder="Min. CP" aria-label="En düşük fiyat"><input id="fMax" type="number" min="0" placeholder="Maks. CP" aria-label="En yüksek fiyat"><label><input id="fTrade" type="checkbox"> Takaslı ilanlar</label>';
$("#ilanlar .filters").after(filterBox);

const toolbar = document.createElement("div");
toolbar.className = "enhance-toolbar";
toolbar.innerHTML = '<button class="btn btn-outline" id="showFavorites">♥ Favorilerim</button><button class="btn btn-outline" id="showOffers">⇄ Takas tekliflerim</button><button class="btn btn-outline" id="compareCars">⇆ Karşılaştır <span id="compareCount">0</span></button><span id="unreadBadge" class="demo-pill" hidden></span>';
filterBox.after(toolbar);

function photoURL(path) {
  return db.storage.from("vehicle-photos").getPublicUrl(path).data.publicUrl;
}
function activeFeatured(item) {
  return !!item.featured_until && new Date(item.featured_until) > new Date();
}
async function loadUser() {
  const { data } = await db.auth.getUser();
  user = data.user || null;
  saved = new Set();
  if (user) {
    const { data: favorites } = await db.from("favorites").select("listing_id").eq("user_id", user.id);
    saved = new Set((favorites || []).map((item) => item.listing_id));
  }
}
async function refreshRows() {
  if (refreshBusy) return;
  refreshBusy = true;
  const { data, error } = await db.from("listings")
    .select("id,owner_id,title,price,description,vehicle_model,color,trade_status,trade_for,featured_until,created_at,profiles(id,username,created_at,is_verified),listing_photos(storage_path)")
    .eq("status", "published").gte("created_at", new Date(Date.now() - 7 * 86400000).toISOString()).order("created_at", { ascending: false });
  refreshBusy = false;
  if (error) { console.warn("İlan ek özellikleri yüklenemedi:", error.message); return; }
  rows = data || [];
  decorateCards();
  applyFilters();
  sortFeatured();
  arrangeCardRows();
}
function currentFilters() {
  return {
    q: $("#fQuery").value.trim().toLocaleLowerCase("tr"),
    color: $("#fColor").value.trim().toLocaleLowerCase("tr"),
    min: $("#fMin").value,
    max: $("#fMax").value,
    trade: $("#fTrade").checked
  };
}
function applyFilters() {
  const f = currentFilters();
  const matches = rows.filter((item) =>
    (item.title + " " + (item.vehicle_model || "")).toLocaleLowerCase("tr").includes(f.q) &&
    (!f.color || (item.color || "").toLocaleLowerCase("tr").includes(f.color)) &&
    (!f.min || Number(item.price) >= Number(f.min)) &&
    (!f.max || Number(item.price) <= Number(f.max)) &&
    (!f.trade || item.trade_status)
  );
  const ids = new Set(matches.map((item) => item.id));
  document.querySelectorAll("#listingGrid .car-card").forEach((card) => {
    card.hidden = !!card.dataset.enhanceId && !ids.has(card.dataset.enhanceId);
  });
}
function sortFeatured() {
  const cards = [...document.querySelectorAll("#listingGrid .car-card")];
  cards.sort((a, b) => Number(activeFeatured(rows.find((x) => x.id === b.dataset.enhanceId) || {})) -
    Number(activeFeatured(rows.find((x) => x.id === a.dataset.enhanceId) || {})));
  cards.forEach((card) => $("#listingGrid").append(card));
}

function arrangeCardRows() {
  const grid = $("#listingGrid");
  if (!grid) return;
  const cards = [...grid.querySelectorAll(".car-card")];
  if (!cards.length) return;
  grid.replaceChildren();
  for (let start = 0; start < cards.length; start += 20) {
    const row = document.createElement("div");
    row.className = "listing-row";
    row.setAttribute("aria-label", "Araç ilanları " + (start + 1) + "–" + Math.min(start + 20, cards.length));
    cards.slice(start, start + 20).forEach((card) => row.append(card));
    grid.append(row);
  }
}

async function toggleFavorite(item, button) {
  if (!user) { alert("Favori eklemek için önce giriş yapmalısın."); $("#loginBtn").click(); return; }
  if (saved.has(item.id)) {
    const { error } = await db.from("favorites").delete().eq("user_id", user.id).eq("listing_id", item.id);
    if (error) return alert("Favori kaldırılamadı: " + error.message);
    saved.delete(item.id);
    button.classList.remove("active");
    button.textContent = "♡";
  } else {
    const { error } = await db.from("favorites").insert({ user_id: user.id, listing_id: item.id });
    if (error) return alert("Favori eklenemedi: " + error.message);
    saved.add(item.id);
    button.classList.add("active");
    button.textContent = "♥";
  }
}
function renderGallery() {
  $("#galleryMain").src = galleryPhotos[galleryIndex];
  $("#galleryThumbs").replaceChildren();
  galleryPhotos.forEach((src, index) => {
    const image = document.createElement("img");
    image.src = src;
    image.alt = "Araç fotoğrafı " + (index + 1);
    image.addEventListener("click", () => { galleryIndex = index; renderGallery(); });
    $("#galleryThumbs").append(image);
  });
}
function openGallery(photos, index = 0) {
  galleryPhotos = photos;
  galleryIndex = index;
  renderGallery();
  galleryDialog.showModal();
}
async function openSellerProfile(sellerId) {
  sellerDialog.showModal();
  const box = $("#sellerBody");
  box.textContent = "Satıcı bilgileri yükleniyor…";
  const [{ data: profile, error }, { data: listings }, { data: ratings }] = await Promise.all([
    db.from("profiles").select("id,username,created_at,is_verified").eq("id", sellerId).single(),
    db.from("listings").select("id,title,price").eq("owner_id", sellerId).eq("status", "published").order("created_at", { ascending: false }).limit(20),
    db.from("seller_ratings").select("rating,comment,created_at").eq("seller_id", sellerId).order("created_at", { ascending: false }).limit(30)
  ]);
  if (error) { box.textContent = "Satıcı profili yüklenemedi."; return; }
  const average = ratings?.length ? (ratings.reduce((sum, x) => sum + x.rating, 0) / ratings.length).toFixed(1) : "Henüz puan yok";
  box.innerHTML = '<h3>' + escapeHTML(profile.username) + (profile.is_verified ? ' <span class="enhance-badge">✓ Doğrulanmış satıcı</span>' : '') + '</h3>' +
    '<p>Üyelik: ' + new Date(profile.created_at).toLocaleDateString("tr-TR") + '</p>' +
    '<p>Yayındaki ilan: ' + (listings || []).length + '</p>' +
    '<p class="rating-stars">★ ' + average + ' <span class="enhance-note">(' + (ratings || []).length + ' değerlendirme)</span></p>' +
    '<button class="btn btn-outline" id="rateThisSeller">Satıcıyı puanla</button>' +
    '<h3>Yayındaki ilanları</h3><div class="management-list">' +
    (listings || []).map((item) => '<div class="management-item"><div><strong>' + escapeHTML(item.title) + '</strong><small>' + Number(item.price).toLocaleString("tr-TR") + ' CP</small></div></div>').join("") +
    '</div><h3>Son değerlendirmeler</h3><div class="management-list">' +
    (ratings || []).map((item) => '<div class="management-item"><div><strong class="rating-stars">' + "★".repeat(item.rating) + "☆".repeat(5-item.rating) + '</strong><small>' + escapeHTML(item.comment || "Yorum yok") + '</small></div></div>').join("") + '</div>';
  $("#rateThisSeller").addEventListener("click", () => {
    if (!user) { alert("Puan vermek için giriş yapmalısın."); $("#loginBtn").click(); return; }
    if (user.id === sellerId) { alert("Kendi profiline puan veremezsin."); return; }
    selectedListing = { owner_id: sellerId };
    $("#ratingForm").reset();
    ratingDialog.showModal();
  });
}
function decorateCards() {
  const cards = [...document.querySelectorAll("#listingGrid .car-card")];
  for (const card of cards) {
    const title = card.querySelector("h3")?.textContent || "";
    const item = rows.find((x) => x.id === card.dataset.listingId || title === x.title + (x.vehicle_model ? " · " + x.vehicle_model : ""));
    if (!item) continue;
    card.dataset.enhanceId = item.id;
    if (card.dataset.enhanced === "1") continue;
    card.dataset.enhanced = "1";
    const imageBox = card.querySelector(".car-image");
    imageBox.style.position = "relative";
    const menuWrap = document.createElement("div");
    menuWrap.className = "card-menu-wrap";
    const menuTrigger = document.createElement("button");
    menuTrigger.className = "card-menu-trigger";
    menuTrigger.type = "button";
    menuTrigger.textContent = "⋮";
    menuTrigger.setAttribute("aria-label", "İlan seçenekleri");
    menuTrigger.setAttribute("aria-expanded", "false");
    const menu = document.createElement("div");
    menu.className = "card-menu";
    menu.hidden = true;
    const dmAction = document.createElement("button");
    dmAction.type = "button";
    dmAction.textContent = "✉ DM kutusu";
    dmAction.addEventListener("click", async (event) => {
      event.stopPropagation();
      menu.hidden = true;
      menuTrigger.setAttribute("aria-expanded", "false");
      const { data: authData } = await db.auth.getUser();
      if (!authData.user) {
        document.getElementById("loginBtn")?.click();
        return;
      }
      const inboxButton = document.getElementById("messagesBtn");
      const inboxDialog = document.getElementById("messagesDialog");
      if (inboxButton) inboxButton.click();
      else if (inboxDialog && !inboxDialog.open) inboxDialog.showModal();
      else alert("DM kutusu şu anda açılamıyor.");
    });
    const reportAction = document.createElement("button");
    reportAction.type = "button";
    reportAction.textContent = "⚑ İlanı şikâyet et";
    reportAction.addEventListener("click", (event) => {
      event.stopPropagation();
      menu.hidden = true;
      menuTrigger.setAttribute("aria-expanded", "false");
      const reportButton = card.querySelector(".report-listing");
      if (reportButton) reportButton.click();
      else alert("Şikâyet bölümü şu anda kullanılamıyor.");
    });
    menu.append(dmAction, reportAction);
    menuTrigger.addEventListener("click", (event) => {
      event.stopPropagation();
      menu.hidden = !menu.hidden;
      menuTrigger.setAttribute("aria-expanded", String(!menu.hidden));
      if (!menu.hidden) {
        menu.style.maxHeight = Math.min(Math.floor(window.innerHeight * 0.42), 220) + "px";
      }
    });
    document.addEventListener("click", (event) => {
      if (!menuWrap.contains(event.target)) {
        menu.hidden = true;
        menuTrigger.setAttribute("aria-expanded", "false");
      }
    });
    menuWrap.append(menuTrigger, menu);
    card.querySelector(".car-info").append(menuWrap);
    const favorite = document.createElement("button");
    favorite.className = "favorite-btn" + (saved.has(item.id) ? " active" : "");
    favorite.textContent = saved.has(item.id) ? "♥" : "♡";
    favorite.title = "Favorilere ekle";
    favorite.setAttribute("aria-label", "Favorilere ekle");
    favorite.addEventListener("click", () => toggleFavorite(item, favorite));
    imageBox.append(favorite);
    if (activeFeatured(item)) {
      const tag = document.createElement("span");
      tag.className = "featured-tag";
      tag.textContent = "ÖNE ÇIKAN";
      imageBox.append(tag);
    }
    const seller = card.querySelector(".seller");
    if (seller) {
      seller.replaceChildren("Satıcı: ");
      const name = document.createElement("button");
      name.className = "profile-link";
      name.textContent = item.profiles?.username || "Oyuncu";
      name.addEventListener("click", () => openSellerProfile(item.owner_id));
      seller.append(name);
      if (item.profiles?.is_verified) {
        const verified = document.createElement("span");
        verified.className = "enhance-badge";
        verified.textContent = " ✓ Doğrulanmış";
        seller.append(verified);
      }
    }
    const photos = (item.listing_photos || []).map((photo) => photoURL(photo.storage_path));
    if (photos.length > 1) {
      const gallery = document.createElement("div");
      gallery.className = "card-gallery";
      photos.forEach((src, index) => {
        const thumb = document.createElement("img");
        thumb.src = src;
        thumb.alt = "Araç fotoğrafı " + (index + 1);
        thumb.addEventListener("click", () => openGallery(photos, index));
        gallery.append(thumb);
      });
      card.querySelector(".car-info").append(gallery);
    }
    const mainImage = card.querySelector(".car-image img");
    if (mainImage) {
      mainImage.style.cursor = "zoom-in";
      mainImage.addEventListener("click", () => openGallery(photos.length ? photos : [mainImage.src], 0));
    }
    if (item.trade_status) {
      const offerButton = document.createElement("button");
      offerButton.className = "btn btn-outline trade-offer-btn";
      offerButton.textContent = "Takas teklifi gönder";
      offerButton.addEventListener("click", () => {
        if (!user) { alert("Takas teklifi için giriş yapmalısın."); $("#loginBtn").click(); return; }
        if (user.id === item.owner_id) { alert("Kendi ilanına teklif gönderemezsin."); return; }
        selectedListing = item;
        $("#offerForm").reset();
        offerDialog.showModal();
      });
      card.querySelector(".car-info").append(offerButton);
    }
    const compare = document.createElement("label");
    compare.className = "compare-check";
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.checked = compareIds.has(item.id);
    checkbox.addEventListener("change", () => {
      if (checkbox.checked) {
        if (compareIds.size >= 3) { checkbox.checked = false; alert("En fazla 3 aracı karşılaştırabilirsin."); return; }
        compareIds.add(item.id);
      } else compareIds.delete(item.id);
      $("#compareCount").textContent = compareIds.size;
    });
    compare.append(checkbox, "Karşılaştır");
    card.querySelector(".car-info").append(compare);
    const ratingButton = document.createElement("button");
    ratingButton.className = "btn btn-outline rating-open";
    ratingButton.textContent = "Satıcı profili ve puanı";
    ratingButton.addEventListener("click", () => openSellerProfile(item.owner_id));
    card.querySelector(".car-info").append(ratingButton);
    if (user?.app_metadata?.role === "admin") {
      const featureButton = document.createElement("button");
      featureButton.className = "btn btn-outline";
      featureButton.style.marginTop = "8px";
      featureButton.textContent = activeFeatured(item) ? "Öne çıkarmayı kaldır" : "7 gün öne çıkar";
      featureButton.addEventListener("click", async () => {
        const until = activeFeatured(item) ? null : new Date(Date.now() + 7 * 86400000).toISOString();
        const { error } = await db.from("listings").update({ featured_until: until }).eq("id", item.id);
        if (error) alert("Öne çıkarma değiştirilemedi: " + error.message);
        else { item.featured_until = until; alert("İlanın öne çıkarma durumu güncellendi."); sortFeatured(); }
      });
      card.querySelector(".car-info").append(featureButton);
    }
  }
}
async function showFavorites() {
  if (!user) { alert("Favoriler için giriş yapmalısın."); $("#loginBtn").click(); return; }
  favoritesDialog.showModal();
  const box = $("#favoritesBody");
  box.textContent = "Favoriler yükleniyor…";
  const { data, error } = await db.from("favorites").select("listing_id,listings(title,price,status)").eq("user_id", user.id);
  box.replaceChildren();
  if (error) { box.textContent = "Favoriler yüklenemedi: " + error.message; return; }
  const items = (data || []).filter((x) => x.listings?.status === "published");
  if (!items.length) { box.textContent = "Henüz favorin yok."; return; }
  items.forEach((entry) => {
    const item = document.createElement("article");
    item.className = "management-item";
    const info = document.createElement("div");
    const title = document.createElement("strong");
    title.textContent = entry.listings.title;
    const price = document.createElement("small");
    price.textContent = Number(entry.listings.price).toLocaleString("tr-TR") + " CP";
    info.append(title, price);
    const find = document.createElement("button");
    find.className = "btn btn-outline";
    find.textContent = "İlanı bul";
    find.addEventListener("click", () => {
      favoritesDialog.close();
      $("#fQuery").value = entry.listings.title;
      applyFilters();
      $("#ilanlar").scrollIntoView({ behavior: "smooth" });
    });
    item.append(info, find);
    box.append(item);
  });
}
async function showOffers() {
  if (!user) { alert("Takas teklifleri için giriş yapmalısın."); $("#loginBtn").click(); return; }
  offersDialog.showModal();
  const box = $("#offersBody");
  box.textContent = "Teklifler yükleniyor…";
  const { data, error } = await db.from("trade_offers")
    .select("id,listing_id,buyer_id,seller_id,offer_description,status,created_at,listings(title)")
    .or("buyer_id.eq." + user.id + ",seller_id.eq." + user.id)
    .order("created_at", { ascending: false });
  box.replaceChildren();
  if (error) { box.textContent = "Teklifler yüklenemedi: " + error.message; return; }
  if (!data?.length) { box.textContent = "Henüz takas teklifi yok."; return; }
  for (const offer of data) {
    const row = document.createElement("article");
    row.className = "management-item";
    const info = document.createElement("div");
    const title = document.createElement("strong");
    title.textContent = (offer.listings?.title || "İlan") + (offer.buyer_id === user.id ? " · Gönderdiğin teklif" : " · Gelen teklif");
    const detail = document.createElement("small");
    detail.textContent = offer.offer_description + " · " + ({ pending:"Bekliyor", accepted:"Kabul edildi", rejected:"Reddedildi" }[offer.status] || offer.status);
    info.append(title, detail);
    row.append(info);
    if (offer.seller_id === user.id && offer.status === "pending") {
      for (const [label, status] of [["Kabul et","accepted"],["Reddet","rejected"]]) {
        const button = document.createElement("button");
        button.className = "btn " + (status === "accepted" ? "btn-primary" : "btn-outline");
        button.textContent = label;
        button.addEventListener("click", async () => {
          const { error: updateError } = await db.from("trade_offers").update({ status }).eq("id", offer.id);
          if (updateError) alert("Teklif güncellenemedi: " + updateError.message);
          else showOffers();
        });
        row.append(button);
      }
    }
    box.append(row);
  }
}
function renderComparison() {
  const selected = rows.filter((item) => compareIds.has(item.id));
  if (selected.length < 2) { alert("Karşılaştırmak için en az 2 araç seç."); return; }
  const fields = [
    ["Araç", (x) => x.title],
    ["Model", (x) => x.vehicle_model || "Belirtilmemiş"],
    ["Fiyat", (x) => Number(x.price).toLocaleString("tr-TR") + " CP"],
    ["Renk", (x) => x.color || "Belirtilmemiş"],
    ["Takas", (x) => x.trade_status ? "Olur · " + (x.trade_for || "Tekliflere açık") : "Olmaz"],
    ["Satıcı", (x) => x.profiles?.username || "Oyuncu"]
  ];
  $("#compareBody").innerHTML = '<table class="compare-table"><thead><tr><th>Özellik</th>' +
    selected.map((x) => '<th>' + escapeHTML(x.title) + '</th>').join("") + '</tr></thead><tbody>' +
    fields.map(([label, value]) => '<tr><th>' + label + '</th>' + selected.map((x) => '<td>' + escapeHTML(value(x)) + '</td>').join("") + '</tr>').join("") +
    '</tbody></table>';
  compareDialog.showModal();
}
async function updateNotifications() {
  if (!user) { $("#unreadBadge").hidden = true; return; }
  const [{ count: messagesCount }, { count: offersCount }] = await Promise.all([
    db.from("messages").select("id", { count:"exact", head:true }).neq("sender_id", user.id).is("read_at", null),
    db.from("trade_offers").select("id", { count:"exact", head:true }).eq("seller_id", user.id).eq("status", "pending")
  ]);
  const count = (messagesCount || 0) + (offersCount || 0);
  $("#unreadBadge").hidden = !count;
  $("#unreadBadge").textContent = count + " yeni mesaj / takas";
}
async function renderAdminExtras() {
  if (user?.app_metadata?.role !== "admin") return;
  const dialog = $("#adminDialog");
  if (!dialog) return;
  let panel = $("#adminExtras");
  if (!panel) {
    panel = document.createElement("section");
    panel.id = "adminExtras";
    panel.innerHTML = '<h3>Genel istatistikler</h3><div class="admin-metrics" id="adminMetrics"><div class="admin-metric">Yükleniyor…</div></div><h3>Bekleyen ilan fotoğrafları · Manuel inceleme</h3><p class="enhance-note">Fotoğrafları kontrol et; uygun ilanı yayınla, uygun olmayanı reddet.</p><div class="management-list" id="photoReviewList">Yükleniyor…</div><h3>Satıcı doğrulama</h3><div class="management-list" id="verifySellerList">Yükleniyor…</div>';
    dialog.append(panel);
  }
  const [users, published, pending, reports, trades] = await Promise.all([
    db.from("profiles").select("id", { count:"exact", head:true }),
    db.from("listings").select("id", { count:"exact", head:true }).eq("status","published"),
    db.from("listings").select("id", { count:"exact", head:true }).eq("status","pending"),
    db.from("reports").select("id", { count:"exact", head:true }).in("status",["open","reviewing"]),
    db.from("trade_offers").select("id", { count:"exact", head:true })
  ]);
  $("#adminMetrics").innerHTML = [
    ["Üyeler", users.count], ["Yayındaki ilan", published.count],
    ["İnceleme bekleyen", pending.count], ["Açık şikâyet", reports.count],
    ["Takas teklifi", trades.count]
  ].map(([label, count]) => '<div class="admin-metric"><strong>' + (count ?? "—") + '</strong><small>' + label + '</small></div>').join("");

  const photoBox = $("#photoReviewList");
  photoBox.textContent = "Fotoğraflar yükleniyor…";
  const { data: pendingListings, error: pendingError } = await db.from("listings")
    .select("id,title,price,owner_id,listing_photos(storage_path),profiles(username)")
    .eq("status","pending").order("created_at",{ascending:true}).limit(50);
  photoBox.replaceChildren();
  if (pendingError) photoBox.textContent = "İnceleme listesi alınamadı: " + pendingError.message;
  else if (!pendingListings?.length) photoBox.textContent = "İnceleme bekleyen ilan yok.";
  else for (const listing of pendingListings) {
    const card = document.createElement("article");
    card.className = "management-item";
    const info = document.createElement("div");
    const title = document.createElement("strong");
    title.textContent = listing.title + " · " + Number(listing.price).toLocaleString("tr-TR") + " CP";
    const seller = document.createElement("small");
    seller.textContent = "Satıcı: " + (listing.profiles?.username || "Oyuncu");
    info.append(title, seller);
    card.append(info);
    for (const photo of (listing.listing_photos || [])) {
      const img = document.createElement("img");
      img.className = "review-photo";
      img.src = photoURL(photo.storage_path);
      img.alt = "İncelenecek ilan fotoğrafı";
      card.append(img);
    }
    for (const [label, status] of [["Yayınla","published"],["Reddet","rejected"]]) {
      const button = document.createElement("button");
      button.className = "btn " + (status === "published" ? "btn-primary" : "btn-outline");
      button.textContent = label;
      button.addEventListener("click", async () => {
        const { error } = await db.from("listings").update({ status }).eq("id", listing.id);
        if (error) alert("İlan durumu değiştirilemedi: " + error.message);
        else { alert("İlan durumu güncellendi."); await renderAdminExtras(); }
      });
      card.append(button);
    }
    photoBox.append(card);
  }

  const verifyBox = $("#verifySellerList");
  const { data: sellers, error: sellerError } = await db.from("profiles")
    .select("id,username,is_verified").order("created_at",{ascending:false}).limit(50);
  verifyBox.replaceChildren();
  if (sellerError) verifyBox.textContent = "Satıcılar alınamadı: " + sellerError.message;
  else (sellers || []).forEach((seller) => {
    const row = document.createElement("article");
    row.className = "management-item";
    const name = document.createElement("strong");
    name.textContent = seller.username + (seller.is_verified ? " · Doğrulanmış" : "");
    const button = document.createElement("button");
    button.className = "btn btn-outline";
    button.textContent = seller.is_verified ? "Rozeti kaldır" : "Doğrula";
    button.addEventListener("click", async () => {
      const { error } = await db.from("profiles").update({ is_verified: !seller.is_verified }).eq("id", seller.id);
      if (error) alert("Rozet değiştirilemedi: " + error.message);
      else renderAdminExtras();
    });
    row.append(name, button);
    verifyBox.append(row);
  });
}

$("#showFavorites").addEventListener("click", showFavorites);
$("#showOffers").addEventListener("click", showOffers);
$("#compareCars").addEventListener("click", renderComparison);
$("#offerForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!selectedListing || !user) return;
  const description = event.currentTarget.elements.offer.value.trim();
  const { error } = await db.from("trade_offers").insert({
    listing_id:selectedListing.id, buyer_id:user.id, seller_id:selectedListing.owner_id, offer_description:description
  });
  if (error) alert("Teklif gönderilemedi: " + error.message);
  else { offerDialog.close(); alert("Takas teklifin gönderildi."); updateNotifications(); }
});
$("#ratingForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!selectedListing?.owner_id || !user) return;
  const form = event.currentTarget;
  const { error } = await db.from("seller_ratings").insert({
    seller_id:selectedListing.owner_id, reviewer_id:user.id,
    rating:Number(form.elements.rating.value), comment:form.elements.comment.value.trim()
  });
  if (error) alert(error.code === "23505" ? "Bu satıcıyı daha önce puanlamışsın." : "Puan gönderilemedi: " + error.message);
  else { ratingDialog.close(); sellerDialog.close(); alert("Puanın kaydedildi."); }
});
for (const id of ["fQuery","fColor","fMin","fMax"]) $("#" + id).addEventListener("input", applyFilters);
$("#fTrade").addEventListener("change", applyFilters);

const grid = $("#listingGrid");
const observer = new MutationObserver(() => {
  decorateCards();
  applyFilters();
  if ([...grid.children].some((child) => child.classList?.contains("car-card"))) arrangeCardRows();
});
observer.observe(grid, { childList:true });
db.auth.onAuthStateChange(async () => {
  await loadUser();
  await refreshRows();
  decorateCards();
  arrangeCardRows();
  updateNotifications();
});
await loadUser();
await refreshRows();
updateNotifications();
setInterval(updateNotifications, 45000);

const adminButton = $("#adminBtn");
if (adminButton) adminButton.addEventListener("click", () => setTimeout(renderAdminExtras, 250));
const adminDialog = $("#adminDialog");
if (adminDialog) adminDialog.addEventListener("close", () => {
  const extra = $("#adminExtras");
  if (extra) extra.remove();
});
