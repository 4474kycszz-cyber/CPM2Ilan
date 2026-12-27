import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
const SUPABASE_URL = "https://gcamafqsiytfnryiidid.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_OeqMBJMzUae_zZiQLvBkJw_MCWLALjS";
const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });

const $ = (s) => document.querySelector(s);
const grid = $("#listingGrid"), search = $("#searchInput"), sort = $("#sortSelect");
const empty = $("#emptyState"), listingDialog = $("#listingDialog"), loginDialog = $("#loginDialog");
let listings = [], authMode = "login", activeConversation = null;

function message(text) { alert(text); }
function setMenuUnreadCount(count) { const badge=$("#unreadMenuCount"); if(!badge)return; badge.textContent=String(count); badge.hidden=!count; }
async function refreshUnreadCount() { const {data:{user}}=await supabase.auth.getUser(); if(!user){setMenuUnreadCount(0);return;} const {count,error}=await supabase.from("messages").select("id",{count:"exact",head:true}).neq("sender_id",user.id).is("read_at",null); if(!error)setMenuUnreadCount(count||0); }
function escapeHTML(value) { return String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c])); }
function renderListings() {
  const query = search.value.trim().toLocaleLowerCase("tr");
  const rows = listings.filter(x => (x.title + " " + (x.vehicle_model || "")).toLocaleLowerCase("tr").includes(query));
  rows.sort((a,b) => sort.value === "low" ? Number(a.price)-Number(b.price) : sort.value === "high" ? Number(b.price)-Number(a.price) : new Date(b.created_at)-new Date(a.created_at));
  grid.replaceChildren();
  for (const item of rows) {
    const photo = item.listing_photos?.[0]?.url || "https://images.unsplash.com/photo-1503376780353-7e6692767b70?auto=format&fit=crop&w=900&q=80";
    const card = document.createElement("article"); card.className = "car-card"; card.dataset.listingId = item.id;
    card.innerHTML = '<div class="car-image"><img loading="lazy" alt="Araç fotoğrafı"><span class="car-condition">ONAYLI İLAN</span></div><div class="car-info"><div class="car-meta"><span>CPM2 TOPLULUĞU</span><span></span></div><h3></h3><div class="car-bottom"><strong></strong><span class="seller"></span></div></div>';

    card.querySelector("img").src = photo;
    card.querySelector(".car-meta span:last-child").textContent = new Date(item.created_at).toLocaleDateString("tr-TR");
    card.querySelector("h3").textContent = item.title + (item.vehicle_model ? " · " + item.vehicle_model : "");
    const metaLine = card.querySelector(".car-meta span:first-child");
    metaLine.textContent = [item.color, "CPM2 TOPLULUĞU"].filter(Boolean).join(" · ");
    card.querySelector(".car-bottom strong").textContent = Number(item.price).toLocaleString("tr-TR") + " CP";
    card.querySelector(".seller").textContent = "Satıcı: " + (item.profiles?.username || "Oyuncu");
    const contact = document.createElement("button"); contact.className = "btn btn-outline contact-seller"; contact.textContent = "Satıcıya mesaj gönder"; contact.dataset.listing = item.id; contact.dataset.seller = item.profiles?.id || ""; contact.dataset.sellername = item.profiles?.username || "Satıcı"; card.querySelector(".car-info").append(contact);
    const trade = document.createElement("p"); trade.className = "trade-info"; trade.textContent = item.trade_status ? "🔁 Takas olur: " + (item.trade_for || "Tekliflere açık") : "Satış · Takas yok"; card.querySelector(".car-info").append(trade);
    grid.append(card);
  }
  empty.hidden = rows.length > 0;
  if (!rows.length) empty.textContent = query ? "Bu aramayla eşleşen ilan bulunamadı." : "Henüz yayınlanmış ilan yok. İlk ilanı sen ekleyebilirsin!";
}
async function loadListings() {
  const { data, error } = await supabase.from("listings")
    .select("id,owner_id,title,price,description,vehicle_model,color,trade_status,trade_for,created_at,profiles(id,username),listing_photos(storage_path)")
    .eq("status","published").gte("created_at", new Date(Date.now() - 7 * 86400000).toISOString()).order("created_at",{ascending:false});
  if (error) { console.error(error); $("#listingStatus").textContent = "BAĞLANTI BEKLENİYOR"; return; }
  listings = (data || []).map(item => ({...item, listing_photos:(item.listing_photos || []).map(p => ({...p,url:supabase.storage.from("vehicle-photos").getPublicUrl(p.storage_path).data.publicUrl}))}));
  $("#listingStatus").textContent = "CANLI İLANLAR";
  renderListings();
}
async function refreshAuth() {
  const { data:{session} } = await supabase.auth.getSession();
  $("#loginBtn").textContent = session ? "Hesabım" : "Giriş yap";
  $("#logoutBtn").hidden = !session;
  $("#messagesBtn").hidden = !session;
  $("#myListingsBtn").hidden = !session;
  const {data:{user}} = await supabase.auth.getUser();
  const isAdmin = user?.app_metadata?.role === "admin";
  if ($("#adminBtn")) $("#adminBtn").hidden = !isAdmin;
  if ($("#hamburgerAdminReportsBtn")) $("#hamburgerAdminReportsBtn").hidden = !isAdmin;
}
function showAuth() { loginDialog.showModal(); }
async function openProfile() {
  const {data:{user}} = await supabase.auth.getUser();
  if (!user) { setAuthMode("login"); showAuth(); return; }
  const box = $("#profileDetails");
  box.textContent = "Profil yükleniyor…";
  $("#profileDialog").showModal();
  const {data:profile,error} = await supabase.from("profiles").select("username,created_at").eq("id",user.id).single();
  if (error) { box.textContent = "Profil bilgileri yüklenemedi: " + error.message; return; }
  box.replaceChildren();
  for (const [label,value] of [["Kullanıcı adı",profile.username || "Belirtilmemiş"],["E-posta",user.email || "Gizli"],["Üyelik tarihi",profile.created_at ? new Date(profile.created_at).toLocaleDateString("tr-TR") : "—"]]) {
    const row=document.createElement("div"); row.className="profile-detail-row";
    const name=document.createElement("small"); name.textContent=label;
    const val=document.createElement("strong"); val.textContent=value;
    row.append(name,val); box.append(row);
  }
}

const menuBtn = $("#menuBtn");
function closeMainMenu() {
  $("#hamburgerMenu").hidden = true;
  menuBtn.setAttribute("aria-expanded", "false");
  menuBtn.setAttribute("aria-label", "Menüyü aç");
}

$("#menuProfileBtn").addEventListener("click", () => {
  closeMainMenu();
  $("#loginBtn").click();
});
$("#menuMyListingsBtn").addEventListener("click", async () => {
  closeMainMenu();
  const {data:{session}} = await supabase.auth.getSession();
  if (!session) { setAuthMode("login"); showAuth(); return; }
  $("#myListingsBtn").click();
});
$("#menuCommunityBtn").addEventListener("click", () => { closeMainMenu(); $("#topluluk").scrollIntoView({behavior:"smooth",block:"start"}); });
$("#hamburgerMessagesBtn").addEventListener("click", async () => {
  closeMainMenu();
  await openMessagesPage();
});
$("#hamburgerReportBtn").addEventListener("click", async () => {
  closeMainMenu();
  await openReportDialog();
});
$("#hamburgerAdminReportsBtn").addEventListener("click", async () => {
  closeMainMenu();
  await loadAdminPanel();
  document.querySelector("#adminReports")?.scrollIntoView({behavior:"smooth",block:"start"});
});

menuBtn.addEventListener("click", (event) => {
  event.stopPropagation();
  const menu = $("#hamburgerMenu");
  menu.hidden = !menu.hidden;
  menuBtn.setAttribute("aria-expanded", String(!menu.hidden));
  menuBtn.setAttribute("aria-label", menu.hidden ? "Menüyü aç" : "Menüyü kapat");
});
$("#hamburgerMenu").addEventListener("click", event => event.stopPropagation());
document.addEventListener("click", () => closeMainMenu());

$("#loginBtn").addEventListener("click", async () => { const {data:{session}} = await supabase.auth.getSession(); if (session) { await openProfile(); } else { setAuthMode("login"); showAuth(); } });

$("#closeProfile").addEventListener("click", () => $("#profileDialog").close());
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
$("#messagesBtn").addEventListener("click", async () => { await openMessagesPage(); });
$("#closeMessages").addEventListener("click", closeMessagesPage);
$("#menuHomeBtn").addEventListener("click", () => { closeMainMenu(); closeMessagesPage(); window.scrollTo({top:0,behavior:"smooth"}); });
$("#logoutBtn").addEventListener("click", async () => {
  const {error} = await supabase.auth.signOut();
  if (error) message(error.message); else message("Çıkış yapıldı.");
  refreshAuth();
});
const tradeStatusSelect = $("#listingForm").elements.trade_status;
const tradeForWrap = $("#tradeForWrap");
tradeStatusSelect.addEventListener("change", () => { tradeForWrap.hidden = tradeStatusSelect.value !== "true"; });

$("#listingForm").addEventListener("submit", async e => {
  e.preventDefault();
  const form = e.currentTarget, name = form.elements.name.value.trim(), price = Number(form.elements.price.value);
  const files = Array.from(form.elements.photo.files || []), description = form.elements.description.value.trim();
  const model = form.elements.model.value.trim(), color = form.elements.color.value.trim();
  const tradeStatus = form.elements.trade_status.value === "true", tradeFor = form.elements.trade_for.value.trim();
  if (tradeStatus && !tradeFor) return message("Takaslı ilan için neyle takas istediğini yaz.");
  if (tradeFor.length > 120) return message("Takas açıklaması en fazla 120 karakter olabilir.");
  if (!files.length || files.length > 5) return message("1 ile 5 arasında fotoğraf seç.");
  if (files.some(file => !["image/jpeg","image/png","image/webp"].includes(file.type))) return message("Yalnızca JPG, PNG veya WEBP fotoğrafları kabul edilir.");
  if (files.some(file => file.size > 5 * 1024 * 1024)) return message("Her fotoğraf en fazla 5 MB olabilir.");
  const {data:{user}} = await supabase.auth.getUser();
  if (!user) { listingDialog.close(); showAuth(); return; }
  const button = form.querySelector('button[type="submit"]'); button.disabled = true;
  try {
    const {data:listing,error:listingError} = await supabase.from("listings").insert({owner_id:user.id,title:name,price,description,vehicle_model:model,color,trade_status:tradeStatus,trade_for:tradeStatus?tradeFor:null,status:"pending"}).select("id").single();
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

async function openMessagesPage() {
  const {data:{session}}=await supabase.auth.getSession();
  if(!session){message("DM kutusunu açmak için önce giriş yapmalısın.");setAuthMode("login");showAuth();return;}
  closeMainMenu(); document.body.classList.add("messages-mode"); $("#messagesPage").hidden=false; await loadConversations();
}
function closeMessagesPage(){ $("#messagesPage").hidden=true; document.body.classList.remove("messages-mode"); }
async function loadConversations() {
  const list = $("#conversationList"); list.replaceChildren(); activeConversation = null;
  $("#threadTitle").textContent = "Bir konuşma seç";
  $("#messageList").textContent = "Bir konuşma seçerek mesajları görüntüle.";
  $("#messageForm").hidden = true;
  const {data:{user}} = await supabase.auth.getUser(); if (!user) return;
  const {data,error} = await supabase.from("conversations")
    .select("id,buyer_id,seller_id,listing_id,created_at,listings(title),buyer:profiles!conversations_buyer_id_fkey(username),seller:profiles!conversations_seller_id_fkey(username)")
    .or("buyer_id.eq."+user.id+",seller_id.eq."+user.id).order("created_at",{ascending:false});
  if (error) { list.textContent = "Konuşmalar yüklenemedi."; console.error(error); return; }
  $("#inboxConversationCount").textContent=String(data?.length||0);
  if (!data?.length) { list.innerHTML = '<div class="inbox-empty"><span>✉</span><strong>Henüz konuşma yok</strong><small>Bir ilanın satıcısına mesaj gönderdiğinde burada görünür.</small></div>'; return; }
  for (const c of data) {
    const peer = c.buyer_id === user.id ? c.seller : c.buyer;
    const b = document.createElement("button"); b.className = "conversation-item"; b.type="button"; b.dataset.conversation=c.id;
    const name=document.createElement("strong"); name.textContent=peer?.username || "Oyuncu";
    const listing=document.createElement("small"); listing.textContent=c.listings?.title || "İlan";
    b.append(name,listing);
    const {count:unread}=await supabase.from("messages").select("id",{count:"exact",head:true}).eq("conversation_id",c.id).neq("sender_id",user.id).is("read_at",null);
    if(unread){const badge=document.createElement("em");badge.className="conversation-unread";badge.textContent=unread>9?"9+":String(unread);b.append(badge);}
    b.addEventListener("click", () => openConversation(c, peer?.username || "Oyuncu"));
    list.append(b);
  }
  await refreshUnreadCount();
}
$("#conversationSearch")?.addEventListener("input", event => {
  const query = event.currentTarget.value.trim().toLocaleLowerCase("tr");
  document.querySelectorAll("#conversationList .conversation-item").forEach(item => {
    item.hidden = !item.textContent.toLocaleLowerCase("tr").includes(query);
  });
});

async function openConversation(c, peerName) {
  activeConversation = c.id; $("#threadTitle").textContent = peerName; $("#threadAvatar").textContent=(peerName||"O").trim().charAt(0).toLocaleUpperCase("tr"); document.querySelectorAll(".conversation-item").forEach(el=>el.classList.toggle("active",el.dataset.conversation===c.id));
  $("#messageForm").hidden = false; await loadMessages();
}
async function loadMessages() {
  if (!activeConversation) return;
  const box = $("#messageList"); box.replaceChildren();
  const {data,error} = await supabase.from("messages").select("id,sender_id,body,created_at,read_at").eq("conversation_id",activeConversation).order("created_at",{ascending:true});
  if (error) { box.textContent = "Mesajlar yüklenemedi."; return; }
  const {data:{user}} = await supabase.auth.getUser();
  if (user) await supabase.from("messages").update({read_at:new Date().toISOString()}).eq("conversation_id",activeConversation).neq("sender_id",user.id).is("read_at",null);
  if (!data?.length) { box.innerHTML = '<div class="message-empty"><span>✉</span><strong>Konuşma başladı</strong><p>İlk mesajı göndererek sohbeti başlat.</p></div>'; return; }
  for (const m of data) {
    const bubble = document.createElement("div"); bubble.className = "message-bubble" + (m.sender_id === user.id ? " mine" : "");
    const body = document.createElement("p"); body.textContent = m.body;
    const time = document.createElement("small"); time.textContent = new Date(m.created_at).toLocaleString("tr-TR");
    bubble.append(body,time);
    if (m.sender_id === user.id) {
      const receipt = document.createElement("small"); receipt.className = "message-read-receipt"; receipt.textContent = m.read_at ? " · Okundu" : " · İletildi"; bubble.append(receipt);
      const remove = document.createElement("button");
      remove.type = "button"; remove.className = "message-delete"; remove.textContent = "Mesajı sil";
      remove.addEventListener("click", async () => {
        if (!confirm("Bu mesajı silmek istiyor musun?")) return;
        const {error:deleteError} = await supabase.from("messages").delete().eq("id",m.id).eq("sender_id",user.id);
        if (deleteError) message("Mesaj silinemedi: " + deleteError.message);
        else await loadMessages();
      });
      bubble.append(remove);
    }
    box.append(bubble);
  }
  box.scrollTop = box.scrollHeight;
  await refreshUnreadCount();
}
grid.addEventListener("click", async e => {
  const button = e.target.closest(".contact-seller"); if (!button) return;
  const {data:{user}} = await supabase.auth.getUser();
  if (!user) { message("Satıcıya mesaj göndermek için önce giriş yapmalısın."); showAuth(); return; }
  if (user.id === button.dataset.seller) return message("Kendi ilanına mesaj gönderemezsin.");
  button.disabled = true;
  try {
    const {data:conversation,error} = await supabase.from("conversations")
      .upsert({listing_id:button.dataset.listing,buyer_id:user.id,seller_id:button.dataset.seller},{onConflict:"listing_id,buyer_id,seller_id",ignoreDuplicates:true})
      .select("id,buyer_id,seller_id,listing_id,listings(title)").maybeSingle();
    if (error) throw error;
    let found = conversation;
    if (!found) {
      const {data,error:readError} = await supabase.from("conversations").select("id,buyer_id,seller_id,listing_id,listings(title)").eq("listing_id",button.dataset.listing).eq("buyer_id",user.id).eq("seller_id",button.dataset.seller).single();
      if (readError) throw readError; found = data;
    }
    await openMessagesPage(); await openConversation(found,button.dataset.sellername);
  } catch(err) { message(err.message || "Konuşma başlatılamadı. Engelleme ayarları kontrol edilmeli."); }
  finally { button.disabled = false; }
});
$("#messageForm").addEventListener("submit", async e => {
  e.preventDefault(); if (!activeConversation) return;
  const form = e.currentTarget, body = form.elements.body.value.trim(); if (!body) return;
  const {data:{user}} = await supabase.auth.getUser();
  const send = form.querySelector("button"); send.disabled = true;
  try {
    const {error} = await supabase.from("messages").insert({conversation_id:activeConversation,sender_id:user.id,body});
    if (error) throw error; form.reset(); await loadMessages();
  } catch(err) { message(err.message || "Mesaj gönderilemedi."); }
  finally { send.disabled = false; }
});


async function loadMyListings() {
  const box = $("#myListingsList"); box.replaceChildren();
  const {data:{user}} = await supabase.auth.getUser(); if (!user) return;
  const {data,error} = await supabase.from("listings").select("id,title,price,description,vehicle_model,color,trade_status,trade_for,status,created_at").eq("owner_id",user.id).order("created_at",{ascending:false});
  if (error) { box.textContent = "İlanların yüklenemedi: " + error.message; return; }
  if (!data?.length) { box.textContent = "Henüz ilan vermedin."; return; }
  for (const item of data) {
    const row = document.createElement("article"); row.className = "management-item";
    const info = document.createElement("div"); const title = document.createElement("strong"); title.textContent = item.title;
    const meta = document.createElement("small"); meta.textContent = Number(item.price).toLocaleString("tr-TR")+" CP · "+(item.trade_status?"Takas: "+(item.trade_for||"Tekliflere açık"):"Takas yok")+" · "+({pending:"İncelemede",published:"Yayında",rejected:"Reddedildi",hidden:"Gizli"}[item.status]||item.status);
    info.append(title,meta); row.append(info);
    const edit = document.createElement("button"); edit.className="btn btn-outline"; edit.textContent="Düzenle";
    edit.addEventListener("click",async()=>{
      const titleValue=prompt("İlan başlığı:",item.title); if(titleValue===null)return;
      const priceValue=prompt("Fiyat (CP):",String(item.price)); if(priceValue===null)return;
      const modelValue=prompt("Model / yıl:",item.vehicle_model||""); if(modelValue===null)return;
      const colorValue=prompt("Renk:",item.color||""); if(colorValue===null)return;
      const descValue=prompt("Açıklama:",item.description||""); if(descValue===null)return;
      const tradeValue=prompt("Takas olsun mu? evet/hayır:",item.trade_status?"evet":"hayır"); if(tradeValue===null)return;
      const tradeStatus=["evet","e","yes","y"].includes(tradeValue.trim().toLocaleLowerCase("tr"));
      const tradeForValue=tradeStatus?prompt("Neyle takaslık?",item.trade_for||""):""; if(tradeForValue===null)return;
      const titleClean=titleValue.trim(), price=Number(priceValue), model=modelValue.trim(), color=colorValue.trim(), description=descValue.trim(), tradeFor=tradeForValue.trim();
      if(titleClean.length<2||titleClean.length>60||!Number.isSafeInteger(price)||price<1||model.length>60||color.length>30||description.length>1200||tradeFor.length>120||(tradeStatus&&!tradeFor))return message("Girdi alanlarından biri geçersiz.");
      const {error}=await supabase.from("listings").update({title:titleClean,price,vehicle_model:model,color,description,trade_status:tradeStatus,trade_for:tradeStatus?tradeFor:null,status:"pending"}).eq("id",item.id).eq("owner_id",user.id);
      if(error)return message(error.message);
      message("İlan düzenlendi ve yeniden incelemeye gönderildi."); await loadMyListings(); await loadListings();
    });
    const del=document.createElement("button"); del.className="btn btn-danger"; del.textContent="Sil";
    del.addEventListener("click",async()=>{
      if(!confirm("Bu ilanı ve fotoğraf kayıtlarını silmek istiyor musun?"))return;
      const {data:photos}=await supabase.from("listing_photos").select("storage_path").eq("listing_id",item.id);
      if(photos?.length) await supabase.storage.from("vehicle-photos").remove(photos.map(p=>p.storage_path));
      const {error}=await supabase.from("listings").delete().eq("id",item.id).eq("owner_id",user.id);
      if(error)return message(error.message);
      await loadMyListings(); await loadListings();
    });
    row.append(edit,del); box.append(row);
  }
}
async function openReportDialog(selectedId="") {
  const {data:{user}}=await supabase.auth.getUser();
  if(!user){setAuthMode("login");showAuth();return;}
  const select=$("#reportListingSelect"); select.replaceChildren(new Option("İlan seç",""));
  for(const item of listings) select.add(new Option(item.title+(item.vehicle_model?" · "+item.vehicle_model:""),String(item.id)));
  if(selectedId && !Array.from(select.options).some(o=>o.value===String(selectedId))){
    const {data:item}=await supabase.from("listings").select("id,title,vehicle_model").eq("id",selectedId).maybeSingle();
    if(item)select.add(new Option(item.title+(item.vehicle_model?" · "+item.vehicle_model:""),String(item.id)));
  }
  select.value=selectedId?String(selectedId):""; $("#reportFormFeedback").textContent=""; $("#reportDialog").showModal();
}
async function submitListingReport(listingId){await openReportDialog(listingId);}
$("#closeReport").addEventListener("click",()=>$("#reportDialog").close());
$("#reportForm").addEventListener("submit",async e=>{
  e.preventDefault(); const form=e.currentTarget, listingId=form.elements.namedItem("listing_id").value;
  const category=form.elements.namedItem("category").value, reason=form.elements.namedItem("reason").value.trim(), feedback=$("#reportFormFeedback");
  if(!listingId){feedback.textContent="Lütfen şikâyet edeceğin ilanı seç.";return;}
  if(!category){feedback.textContent="Lütfen şikâyet konusunu seç.";return;}
  if(reason.length<10||reason.length>450){feedback.textContent="Açıklama 10–450 karakter arasında olmalı.";return;}
  const {data:{user}}=await supabase.auth.getUser(); if(!user){$("#reportDialog").close();setAuthMode("login");showAuth();return;}
  const submit=form.querySelector('button[type="submit"]');submit.disabled=true;feedback.textContent="Şikâyetin gönderiliyor…";
  const {error}=await supabase.from("reports").insert({reporter_id:user.id,listing_id:listingId,reason:category+" — "+reason,status:"open"});
  submit.disabled=false; if(error){feedback.textContent="Gönderilemedi: "+error.message;return;}
  form.reset();feedback.textContent="";$("#reportDialog").close();message("Şikâyetin başarıyla yönetim ekibine iletildi.");
});

async function loadAdminPanel() {
  const {data:{user}}=await supabase.auth.getUser();
  if(user?.app_metadata?.role!=="admin")return message("Bu alana erişim yetkin yok.");
  if (!$("#adminDialog").open) $("#adminDialog").showModal();
  const listingsBox=$("#adminListings"),reportsBox=$("#adminReports");
  listingsBox.textContent="İlanlar yükleniyor…"; reportsBox.textContent="Şikâyetler yükleniyor…";
  const {data:listingsData,error:listError}=await supabase.from("listings").select("id,title,price,status,owner_id").in("status",["pending","published","hidden","rejected"]).order("created_at",{ascending:false}).limit(100);
  listingsBox.replaceChildren();
  const allRows=listingsData||[];
  $("#adminPendingCount").textContent=allRows.filter(x=>x.status==="pending").length;
  $("#adminPublishedCount").textContent=allRows.filter(x=>x.status==="published").length;
  if(listError) listingsBox.textContent="İlanlar alınamadı: "+listError.message;
  else if(!listingsData?.length) listingsBox.textContent="İlan bulunamadı.";
  else for(const item of listingsData){
    const row=document.createElement("article");row.className="management-item";
    const info=document.createElement("div"),title=document.createElement("strong"),meta=document.createElement("small");
    title.textContent=item.title;meta.textContent=Number(item.price).toLocaleString("tr-TR")+" CP · "+item.status;info.append(title,meta);row.append(info);
    for(const [label,status] of [["Yayınla","published"],["Gizle","hidden"],["Reddet","rejected"]]){
      const b=document.createElement("button");b.className="btn "+(status==="published"?"btn-primary":"btn-outline");b.textContent=label;
      b.addEventListener("click",async()=>{
        const {error}=await supabase.from("listings").update({status}).eq("id",item.id);
        if(error)message("Durum değiştirilemedi: "+error.message);else{message("İlan durumu güncellendi.");await loadAdminPanelData();}
      });row.append(b);
    }listingsBox.append(row);
  }
  await loadAdminReports();
}
async function loadAdminReports(){
  const box=$("#adminReports");box.textContent="Şikâyetler yükleniyor…";
  const {data,error}=await supabase.from("reports").select("id,reason,status,listing_id,reported_user_id,created_at").in("status",["open","reviewing"]).order("created_at",{ascending:false}).limit(100);
  box.replaceChildren();
  if(error){box.textContent="Şikâyetler alınamadı: "+error.message;return;}
  $("#adminOpenReportsCount").textContent=(data||[]).length;
  if(!data?.length){box.textContent="Açık şikâyet yok.";return;}
  for(const report of data){
    const row=document.createElement("article");row.className="management-item";
    const info=document.createElement("div"),title=document.createElement("strong"),meta=document.createElement("small");
    title.textContent=report.reason;meta.textContent="İlan: "+(report.listing_id||"—")+" · "+report.status;info.append(title,meta);row.append(info);
    for(const [label,status] of [["İnceleniyor","reviewing"],["Çözüldü","resolved"],["Geçersiz","dismissed"]]){
      const b=document.createElement("button");b.className="btn btn-outline";b.textContent=label;
      b.addEventListener("click",async()=>{
        const {error}=await supabase.from("reports").update({status}).eq("id",report.id);
        if(error)message("Şikâyet güncellenemedi: "+error.message);else await loadAdminReports();
      });row.append(b);
    }box.append(row);
  }
}
async function loadAdminPanelData(){await loadAdminPanel();}
$("#myListingsBtn").addEventListener("click",async()=>{$("#myListingsDialog").showModal();await loadMyListings();});
$("#closeMyListings").addEventListener("click",()=>$("#myListingsDialog").close());
$("#adminBtn").addEventListener("click", () => { closeMainMenu(); loadAdminPanel(); });
$("#closeAdmin").addEventListener("click",()=>$("#adminDialog").close());
$("#adminListingSearch").addEventListener("input",e=>{const q=e.target.value.trim().toLocaleLowerCase("tr");document.querySelectorAll("#adminListings .management-item").forEach(row=>row.hidden=!row.textContent.toLocaleLowerCase("tr").includes(q));});
$("#adminReportSearch").addEventListener("input",e=>{const q=e.target.value.trim().toLocaleLowerCase("tr");document.querySelectorAll("#adminReports .management-item").forEach(row=>row.hidden=!row.textContent.toLocaleLowerCase("tr").includes(q));});

search.addEventListener("input",renderListings); sort.addEventListener("change",renderListings);
supabase.auth.onAuthStateChange(() => { refreshAuth(); refreshUnreadCount(); });
setAuthMode("login");
await refreshAuth();
await refreshUnreadCount();
setInterval(()=>{refreshUnreadCount();if(!$("#messagesPage").hidden){if(activeConversation)loadMessages();else loadConversations();}},30000);
await loadListings();

