const grid = document.querySelector("#listingGrid");
const search = document.querySelector("#searchInput");
const sort = document.querySelector("#sortSelect");
const empty = document.querySelector("#emptyState");
const listingDialog = document.querySelector("#listingDialog");
const loginDialog = document.querySelector("#loginDialog");

function filterListings() {
  const query = search.value.trim().toLocaleLowerCase("tr");
  const cards = [...grid.querySelectorAll(".car-card")];
  cards.sort((a, b) => {
    if (sort.value === "low") return Number(a.dataset.price) - Number(b.dataset.price);
    if (sort.value === "high") return Number(b.dataset.price) - Number(a.dataset.price);
    return Number(b.dataset.date) - Number(a.dataset.date);
  });
  cards.forEach(card => {
    const match = card.dataset.name.toLocaleLowerCase("tr").includes(query);
    card.hidden = !match;
    grid.appendChild(card);
  });
  empty.hidden = cards.some(card => !card.hidden);
}
search.addEventListener("input", filterListings);
sort.addEventListener("change", filterListings);

document.querySelectorAll(".heart").forEach(button => {
  button.addEventListener("click", () => {
    button.classList.toggle("saved");
    button.textContent = button.classList.contains("saved") ? "♥" : "♡";
  });
});

function showListingDialog() { listingDialog.showModal(); }
document.querySelector("#openListing").addEventListener("click", showListingDialog);
document.querySelector("#heroSell").addEventListener("click", showListingDialog);
document.querySelector("#closeListing").addEventListener("click", () => listingDialog.close());
document.querySelector("#loginBtn").addEventListener("click", () => loginDialog.showModal());
document.querySelector("#closeLogin").addEventListener("click", () => loginDialog.close());

document.querySelector("#listingForm").addEventListener("submit", event => {
  event.preventDefault();
  const form = event.currentTarget;
  const name = form.elements.name.value.trim();
  const price = Number(form.elements.price.value);
  const file = form.elements.photo.files[0];
  if (!file || !["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
    alert("Lütfen JPG, PNG veya WEBP formatında bir araç fotoğrafı seç.");
    return;
  }
  if (file.size > 5 * 1024 * 1024) {
    alert("Fotoğraf en fazla 5 MB olabilir.");
    return;
  }
  const url = URL.createObjectURL(file);
  const card = document.createElement("article");
  card.className = "car-card";
  card.dataset.name = name.toLocaleLowerCase("tr");
  card.dataset.price = String(price);
  card.dataset.date = String(Date.now());
  const imageWrap = document.createElement("div");
  imageWrap.className = "car-image";
  const img = document.createElement("img");
  img.src = url; img.alt = name;
  const label = document.createElement("span");
  label.className = "car-condition"; label.textContent = "YENİ İLAN";
  imageWrap.append(img, label);
  const info = document.createElement("div");
  info.className = "car-info";
  const meta = document.createElement("div"); meta.className = "car-meta";
  const brand = document.createElement("span"); brand.textContent = "TOPLULUK İLANI";
  const date = document.createElement("span"); date.textContent = "Şimdi";
  meta.append(brand, date);
  const title = document.createElement("h3"); title.textContent = name;
  const bottom = document.createElement("div"); bottom.className = "car-bottom";
  const amount = document.createElement("strong"); amount.textContent = price.toLocaleString("tr-TR") + " ";
  const unit = document.createElement("small"); unit.textContent = "CP"; amount.append(unit);
  const seller = document.createElement("span"); seller.className = "seller"; seller.textContent = "Önizleme";
  bottom.append(amount, seller);
  info.append(meta, title, bottom);
  card.append(imageWrap, info);
  grid.prepend(card);
  form.reset();
  listingDialog.close();
  search.value = "";
  sort.value = "new";
  filterListings();
  alert("İlan önizlemeye eklendi. Bu ilan sunucuya kaydedilmedi ve yalnızca bu sayfada görünür.");
});

document.querySelector("#menuBtn").addEventListener("click", () => {
  const nav = document.querySelector(".topbar");
  nav.classList.toggle("menu-open");
});