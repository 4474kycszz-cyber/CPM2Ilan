import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
const SUPABASE_URL = "https://gcamafqsiytfnryiidid.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_OeqMBJMzUae_zZiQLvBkJw_MCWLALjS";
const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);

const $ = (s) => document.querySelector(s);
const grid = $("#listingGrid"), search = $("#searchInput"), sort = $("#sortSelect");
const empty = $("#emptyState"), listingDialog = $("#listingDialog"), loginDialog = $("#loginDialog");
let listings = [], authMode = "login";

function message(text) { alert(text); }
function escapeHTML(value) { return String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c])); }
function renderListings() {
  const query = search.value.trim().toLocaleLowerCase("tr");
  const rows = listings.filter(x => (x.title + " " + (x.vehicle_model || "")).toLocaleLowerCase("tr").includes(query));
  rows.sort((a,b) => sort.value === "low" ? Number(a.price)-Number(b.price) : sort.value === "high" ? Number(b.price)-Number(a.price) : new Date(b.created_at)-new Date(a.created_at));
  grid.replaceChildren();
  for (const item of rows) {
    const photo = item.listing_photos?.[0]?.url || "https://images.unsplash.com/photo-1503376780353-7e6692767b70?auto=format&fit=crop&w=900&q=80";
    const card = document.createElement("article"); card.className = "car-card";
    card.innerHTML = '<div class="car-image"><img loading="lazy" alt="Araç fotoğrafı"><span class="car-condition">ONAYLI İLAN</span></div><div class="car-info"><div class="car-meta"><span>CPM2 TOPLULUĞU</span><span></span></div><h3></h3><div class="car-bottom"><strong></strong><span class="seller"></span></div></div>';
    card.querySelector("img").src = photo;
    card.querySelector(".car-meta span:last-child").textContent = new Date(item.created_at).toLocaleDateString("tr-TR");
    card.querySelector("h3").textContent = item.title + (item.vehicle_model ? " · " + item.vehicle_model : "");
    const metaLine = card.querySelector(".car-meta span:first-child");
    metaLine.textContent = [item.color, "CPM2 TOPLULUĞU"].filter(Boolean).join(" · ");
    card.querySelector(".car-bottom strong").textContent = Number(item.price).toLocaleString("tr-TR") + " CP";
    card.querySelector(".seller").textContent = "Satıcı: " + (item.profiles?.username || "Oyuncu");
    grid.append(card);
  }
  empty.hidden = rows.length > 0;
  if (!rows.length) empty.textContent = query ? "Bu aramayla eşleşen ilan bulunamadı." : "Henüz yayınlanmış ilan yok. İlk ilanı sen ekleyebilirsin!";
}
async function loadListings() {
  const { data, error } = await supabase.from("listings")
    .select("id,title,price,description,vehicle_model,color,created_at,profiles(username),listing_photos(storage_path)")
    .eq("status","published").order("created_at",{ascending:false});
  if (error) { console.error(error); $("#listingStatus").textContent = "BAĞLANTI BEKLENİYOR"; return; }
  listings = (data || []).map(item => ({...item, listing_photos:(item.listing_photos || []).map(p => ({...p,url:supabase.storage.from("vehicle-photos").getPublicUrl(p.storage_path).data.publicUrl}))}));
  $("#listingStatus").textContent = "CANLI İLANLAR";
  renderListings();
}
async function refreshAuth() {
  const { data:{session} } = await supabase.auth.getSession();
  $("#loginBtn").textContent = session ? "Hesabım" : "Giriş yap";
  $("#logoutBtn").hidden = !session;
}
function showAuth() { loginDialog.showModal(); }
$("#loginBtn").addEventListener("click", showAuth);
$("#closeLogin").addEventListener("click", () => loginDialog.close());
$("#openListing").addEventListener("click", () => openListing());
$("#heroSell").addEventListener("click", () => openListing());
$("#closeListing").addEventListener("click", () => listingDialog.close());
function openListing() {
  supabase.auth.getSession().then(({data}) => {
    if (!data.session) { message("İlan vermek için önce giriş yapmalısın."); showAuth(); return; }
    listingDialog.showModal();
  });
}
function setAuthMode(mode) {
  authMode = mode;
  $("#authTitle").textContent = mode === "signup" ? "Hesap oluştur" : "Giriş yap";
  $("#authSubmit").textContent = mode === "signup" ? "Üye ol" : "Giriş yap";
  $("#authToggle").textContent = mode === "signup" ? "Zaten hesabım var" : "Hesap oluştur";
  $("#usernameWrap").hidden = mode !== "signup";
  $("#authNote").textContent = mode === "signup" ? "E-posta adresinle ücretsiz hesap oluştur." : "Hesabına giriş yap.";
}
$("#authToggle").addEventListener("click", () => setAuthMode(authMode === "login" ? "signup" : "login"));
$("#authForm").addEventListener("submit", async e => {
  e.preventDefault();
  const form = e.currentTarget, email = form.elements.email.value.trim(), password = form.elements.password.value;
  const button = $("#authSubmit"); button.disabled = true;
  try {
    if (authMode === "signup") {
      const username = form.elements.username.value.trim();
      if (username.length < 3) throw new Error("Kullanıcı adı en az 3 karakter olmalı.");
      const { error } = await supabase.auth.signUp({email,password,options:{data:{username}}});
      if (error) throw error;
      message("Kayıt isteği alındı. E-posta doğrulaması açıksa gelen kutunu kontrol et.");
    } else {
      const { error } = await supabase.auth.signInWithPassword({email,password});
      if (error) throw error;
      message("Giriş başarılı!");
      loginDialog.close();
    }
    await refreshAuth();
  } catch (err) { message(err.message || "İşlem tamamlanamadı."); }
  finally { button.disabled = false; }
});
$("#forgotPassword").addEventListener("click", async () => {
  const email = $("#authForm").elements.email.value.trim();
  if (!email) return message("Önce e-posta adresini yaz.");
  const { error } = await supabase.auth.resetPasswordForEmail(email,{redirectTo:location.origin + location.pathname});
  message(error ? error.message : "Şifre yenileme bağlantısı e-posta adresine gönderildiyse gelen kutunu kontrol et.");
});
$("#logoutBtn").addEventListener("click", async () => {
  const {error} = await supabase.auth.signOut();
  if (error) message(error.message); else message("Çıkış yapıldı.");
  refreshAuth();
});
$("#listingForm").addEventListener("submit", async e => {
  e.preventDefault();
  const form = e.currentTarget, name = form.elements.name.value.trim(), price = Number(form.elements.price.value);
  const files = Array.from(form.elements.photo.files || []), description = form.elements.description.value.trim();
  const model = form.elements.model.value.trim(), color = form.elements.color.value.trim();
  if (!files.length || files.length > 5) return message("1 ile 5 arasında fotoğraf seç.");
  if (files.some(file => !["image/jpeg","image/png","image/webp"].includes(file.type))) return message("Yalnızca JPG, PNG veya WEBP fotoğrafları kabul edilir.");
  if (files.some(file => file.size > 5 * 1024 * 1024)) return message("Her fotoğraf en fazla 5 MB olabilir.");
  const {data:{user}} = await supabase.auth.getUser();
  if (!user) { listingDialog.close(); showAuth(); return; }
  const button = form.querySelector('button[type="submit"]'); button.disabled = true;
  try {
    const {data:listing,error:listingError} = await supabase.from("listings").insert({owner_id:user.id,title:name,price,description,vehicle_model:model,color,status:"pending"}).select("id").single();
    if (listingError) throw listingError;
    const photoRows = [];
    for (const file of files) {
      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g,"_").slice(-80);
      const path = user.id + "/" + listing.id + "/" + crypto.randomUUID() + "-" + safeName;
      const {error:uploadError} = await supabase.storage.from("vehicle-photos").upload(path,file,{contentType:file.type,upsert:false});
      if (uploadError) throw uploadError;
      photoRows.push({listing_id:listing.id,owner_id:user.id,storage_path:path});
    }
    const {error:photoError} = await supabase.from("listing_photos").insert(photoRows);
    if (photoError) throw photoError;
    form.reset(); listingDialog.close();
    message("İlanın ve " + files.length + " fotoğrafın incelemeye gönderildi. Yönetici onayından sonra yayına alınacak.");
  } catch(err) { message(err.message || "İlan gönderilemedi."); }
  finally { button.disabled = false; }
});
search.addEventListener("input",renderListings); sort.addEventListener("change",renderListings);
$("#menuBtn").addEventListener("click", () => $(".topbar").classList.toggle("menu-open"));
supabase.auth.onAuthStateChange(() => { refreshAuth(); });
setAuthMode("login");
await refreshAuth();
await loadListings();
