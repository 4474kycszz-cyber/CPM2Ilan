import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
const db=createClient("https://gcamafqsiytfnryiidid.supabase.co","sb_publishable_OeqMBJMzUae_zZiQLvBkJw_MCWLALjS");
const $=s=>document.querySelector(s);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
let user=null, saved=new Set(), allRows=[], filters={q:"",color:"",min:"",max:"",trade:false}, lightboxIndex=0, lightboxPhotos=[];
const style=document.createElement("style");
style.textContent=`
.enhance-filters{display:grid;grid-template-columns:2fr 1fr 1fr 1fr auto;gap:9px;margin:10px 0 20px}
.enhance-filters input,.enhance-filters select{min-width:0;background:#101a14;border:1px solid #304436;border-radius:8px;color:#f3f7f2;padding:12px;font:12px "DM Sans"}
.enhance-filters label{display:flex;align-items:center;gap:7px;color:#cbd8ce;font-size:11px}
.favorite-btn{position:absolute;right:12px;top:12px;z-index:2;border:1px solid #ffffff70;background:#07100cdd;color:#fff;border-radius:30px;padding:8px 11px;font-size:18px;cursor:pointer}
.favorite-btn.active{color:#a6ff5f;border-color:#a6ff5f}
.profile-link{background:none;border:0;color:#a6ff5f;text-decoration:underline;padding:0;cursor:pointer;font:inherit}
.featured-tag{position:absolute;right:12px;bottom:12px;background:#a6ff5f;color:#07100c;border-radius:5px;padding:6px 8px;font-size:9px;font-weight:800}
.card-gallery{display:flex;gap:6px;overflow:auto;padding:8px 0}
.card-gallery img{width:54px;height:42px;object-fit:cover;border-radius:5px;cursor:pointer;border:1px solid #405544}
.trade-offer-btn{width:100%;margin-top:9px}
.enhance-dialog{width:min(620px,calc(100% - 22px));max-height:88dvh;overflow:auto;background:#101b15;color:#f3f7f2;border:1px solid #38513c;border-radius:14px;padding:22px}
.enhance-dialog::backdrop{background:#000b;backdrop-filter:blur(4px)}
.enhance-dialog input,.enhance-dialog textarea,.enhance-dialog select{display:block;width:100%;margin:8px 0 14px;background:#09120d;color:white;border:1px solid #304436;border-radius:7px;padding:11px;font:13px "DM Sans"}
.enhance-dialog .btn{margin:4px 5px 4px 0}
.gallery-main{width:100%;max-height:62vh;object-fit:contain;background:#050906;border-radius:9px}
.gallery-thumbs{display:flex;gap:8px;overflow:auto;margin-top:10px}
.gallery-thumbs img{width:76px;height:58px;object-fit:cover;border-radius:6px;cursor:pointer}
.enhance-note{color:#9ba99f;font-size:12px;line-height:1.6}
@media(max-width:700px){.enhance-filters{grid-template-columns:1fr 1fr}.enhance-filters input:first-child{grid-column:1/-1}.enhance-filters label{grid-column:1/-1}}
`;
document.head.append(style);
function dialog(id,title,body){let d=document.getElementById(id);if(d)return d;d=document.createElement("dialog");d.id=id;d.className="enhance-dialog";d.innerHTML='<button class="close-modal" type="button" data-close>×</button><div class="eyebrow">CPM2İLAN</div><h2>'+title+'</h2>'+body;document.body.append(d);d.querySelector("[data-close]").onclick=()=>d.close();return d}
const profileDlg=dialog("profileEnhance","Satıcı profili",'<div id="profileBody" class="enhance-note">Yükleniyor…</div>');
const galleryDlg=dialog("galleryEnhance","Araç fotoğrafları",'<img id="galleryMain" class="gallery-main" alt="Araç fotoğrafı"><div id="galleryThumbs" class="gallery-thumbs"></div>');
const offerDlg=dialog("offerEnhance","Takas teklifi",'<form id="offerForm"><p class="enhance-note">Takas teklifini yaz. Satıcı teklifi kabul veya reddedebilir.</p><label>Teklif ettiğin araç / açıklama<textarea name="offer" rows="4" maxlength="500" required placeholder="Örn. BMW M4 + ek CP"></textarea></label><button class="btn btn-primary" type="submit">Teklif gönder</button></form>');
const offersDlg=dialog("offersEnhance","Takas tekliflerim",'<div id="offersBody" class="management-list"></div>');
const favoritesDlg=dialog("favoritesEnhance","Favorilerim",'<div id="favoritesBody" class="management-list"></div>');
const filters=document.createElement("div");filters.className="enhance-filters";filters.innerHTML='<input id="fQuery" placeholder="Marka / model ara"><input id="fColor" placeholder="Renk"><input id="fMin" type="number" min="0" placeholder="Min. CP"><input id="fMax" type="number" min="0" placeholder="Maks. CP"><label><input id="fTrade" type="checkbox"> Takaslı ilanlar</label>';
$("#ilanlar .filters").after(filters);
const toolbar=document.createElement("div");toolbar.style.cssText="display:flex;gap:8px;flex-wrap:wrap;margin:0 0 14px";
toolbar.innerHTML='<button class="btn btn-outline" id="showFavorites">♥ Favorilerim</button><button class="btn btn-outline" id="showOffers">⇄ Takas tekliflerim</button><span id="unreadBadge" class="demo-pill" style="display:none">Yeni bildirim</span>';
filters.after(toolbar);
for(const id of ["fQuery","fColor","fMin","fMax"])$("#"+id).addEventListener("input",applyFilters);
$("#fTrade").addEventListener("change",applyFilters);
function applyFilters(){
 filters.q=$("#fQuery").value.trim().toLocaleLowerCase("tr");filters.color=$("#fColor").value.trim().toLocaleLowerCase("tr");filters.min=$("#fMin").value;filters.max=$("#fMax").value;filters.trade=$("#fTrade").checked;
 const rows=allRows.filter(x=>(x.title+" "+(x.vehicle_model||"")).toLocaleLowerCase("tr").includes(filters.q)&&(!filters.color||(x.color||"").toLocaleLowerCase("tr").includes(filters.color))&&(!filters.min||Number(x.price)>=Number(filters.min))&&(!filters.max||Number(x.price)<=Number(filters.max))&&(!filters.trade||x.trade_status));
 document.querySelectorAll("#listingGrid .car-card").forEach(card=>{const id=card.dataset.enhanceId;card.hidden=!!id&&!rows.some(x=>x.id===id)});
}
async function loadUser(){const {data}=await db.auth.getUser();user=data.user||null;if(user){const {data:f}=await db.from("favorites").select("listing_id").eq("user_id",user.id);saved=new Set((f||[]).map(x=>x.listing_id));}}
async function refreshRows(){const {data,error}=await db.from("listings").select("id,owner_id,title,price,vehicle_model,color,trade_status,trade_for,featured_until,created_at,profiles(id,username,created_at),listing_photos(storage_path)").eq("status","published").order("created_at",{ascending:false});if(error){console.warn("Enhancements listings",error.message);return}allRows=data||[];decorateCards();applyFilters();sortFeatured();}
function photoUrl(path){return db.storage.from("vehicle-photos").getPublicUrl(path).data.publicUrl}
function decorateCards(){
 const cards=[...document.querySelectorAll("#listingGrid .car-card")];
 for(const card of cards){if(card.dataset.enhanced==="1")continue;
 const title=card.querySelector("h3")?.textContent||"";
 const item=allRows.find(x=>title===x.title+(x.vehicle_model?" · "+x.vehicle_model:""));
 if(!item)continue;card.dataset.enhanced="1";card.dataset.enhanceId=item.id;
 const image=card.querySelector(".car-image");image.style.position="relative";
 const fav=document.createElement("button");fav.className="favorite-btn"+(saved.has(item.id)?" active":"");fav.textContent=saved.has(item.id)?"♥":"♡";fav.title="Favorilere ekle";fav.onclick=()=>toggleFavorite(item.id,fav);image.append(fav);
 if(item.featured_until&&new Date(item.featured_until)>new Date()){const tag=document.createElement("span");tag.className="featured-tag";tag.textContent="ÖNE ÇIKAN";image.append(tag)}
 const seller=card.querySelector(".seller");if(seller&&item.profiles?.id){seller.textContent="";seller.append("Satıcı: ");const b=document.createElement("button");b.className="profile-link";b.textContent=item.profiles.username||"Oyuncu";b.onclick=()=>showProfile(item.owner_id);seller.append(b)}
 const photos=(item.listing_photos||[]).map(p=>photoUrl(p.storage_path));
 if(photos.length>1){const row=document.createElement("div");row.className="card-gallery";photos.forEach((src,i)=>{const im=document.createElement("img");im.src=src;im.alt="Araç fotoğrafı "+(i+1);im.onclick=()=>openGallery(photos,i);row.append(im)});card.querySelector(".car-info").append(row)}
 const open=card.querySelector(".car-image img");if(open){open.style.cursor="zoom-in";open.onclick=()=>openGallery(photos.length?photos:[open.src],0)}
 if(item.trade_status){const b=document.createElement("button");b.className="btn btn-outline trade-offer-btn";b.textContent="Takas teklifi gönder";b.onclick=()=>startOffer(item);card.querySelector(".car-info").append(b)}
 if(user?.app_metadata?.role==="admin"){const b=document.createElement("button");b.className="btn btn-outline";b.textContent=item.featured_until&&new Date(item.featured_until)>new Date()?"Öne çıkarmayı kaldır":"Öne çıkar (7 gün)";b.style.marginTop="8px";b.onclick=()=>setFeatured(item,b);card.querySelector(".car-info").append(b)}
 }
}
async function toggleFavorite(id,btn){if(!user){alert("Favori kaydetmek için giriş yapmalısın.");$("#loginBtn").click();return}if(saved.has(id)){const {error}=await db.from("favorites").delete().eq("user_id",user.id).eq("listing_id",id);if(error)return alert(error.message);saved.delete(id);btn.classList.remove("active");btn.textContent="♡"}else{const {error}=await db.from("favorites").insert({user_id:user.id,listing_id:id});if(error)return alert(error.message);saved.add(id);btn.classList.add("active");btn.textContent="♥"}}
function openGallery(photos,index){lightboxPhotos=photos;lightboxIndex=index;renderGallery();galleryDlg.showModal()}
function renderGallery(){$("#galleryMain").src=lightboxPhotos[lightboxIndex];$("#galleryThumbs").replaceChildren();lightboxPhotos.forEach((src,i)=>{const im=document.createElement("img");im.src=src;im.onclick=()=>{lightboxIndex=i;renderGallery()};$("#galleryThumbs").append(im)})}
async function showProfile(id){profileDlg.showModal();const box=$("#profileBody");box.textContent="Profil yükleniyor…";const [{data:p,error},{data:l}]=await Promise.all([db.from("profiles").select("id,username,created_at").eq("id",id).single(),db.from("listings").select("id,title,price").eq("owner_id",id).eq("status","published").order("created_at",{ascending:false}).limit(20)]);if(error){box.textContent="Profil yüklenemedi.";return}box.innerHTML='<h3>'+esc(p.username)+'</h3><p>Üyelik: '+new Date(p.created_at).toLocaleDateString("tr-TR")+'</p><p>Yayındaki ilan sayısı: '+(l||[]).length+'</p><div class="management-list">'+(l||[]).map(x=>'<div class="management-item"><div><strong>'+esc(x.title)+'</strong><small>'+Number(x.price).toLocaleString("tr-TR")+' CP</small></div></div>').join("")+'</div>'}
let selectedListing=null;
function startOffer(item){if(!user){alert("Takas teklifi için giriş yapmalısın.");$("#loginBtn").click();return}if(user.id===item.owner_id)return alert("Kendi ilanına takas teklifi gönderemezsin.");selectedListing=item;$("#offerForm").reset();offerDlg.showModal()}
$("#offerForm").addEventListener("submit",async e=>{e.preventDefault();if(!selectedListing||!user)return;const description=e.currentTarget.elements.offer.value.trim();if(description.length<3)return alert("Teklif açıklaması en az 3 karakter olmalı.");const {error}=await db.from("trade_offers").insert({listing_id:selectedListing.id,buyer_id:user.id,seller_id:selectedListing.owner_id,offer_description:description});if(error)alert("Teklif gönderilemedi: "+error.message);else{offerDlg.close();alert("Takas teklifin satıcıya gönderildi.")}});
async function showOffers(){if(!user){alert("Takas teklifleri için giriş yapmalısın.");$("#loginBtn").click();return}offersDlg.showModal();const box=$("#offersBody");box.textContent="Teklifler yükleniyor…";const {data,error}=await db.from("trade_offers").select("id,listing_id,buyer_id,seller_id,offer_description,status,created_at,listings(title),buyer:profiles!trade_offers_buyer_id_fkey(username),seller:profiles!trade_offers_seller_id_fkey(username)").or("buyer_id.eq."+user.id+",seller_id.eq."+user.id).order("created_at",{ascending:false});box.replaceChildren();if(error){box.textContent="Teklifler yüklenemedi: "+error.message;return}if(!data?.length){box.textContent="Henüz takas teklifi yok.";return}for(const x of data){const row=document.createElement("article");row.className="management-item";const info=document.createElement("div");const title=document.createElement("strong");title.textContent=(x.listings?.title||"İlan")+" · "+(x.buyer_id===user.id?"Gönderdiğin teklif":"Gelen teklif");const meta=document.createElement("small");meta.textContent=x.offer_description+" · "+({pending:"Bekliyor",accepted:"Kabul edildi",rejected:"Reddedildi",cancelled:"İptal edildi"}[x.status]||x.status);info.append(title,meta);row.append(info);if(x.seller_id===user.id&&x.status==="pending"){for(const [label,status] of [["Kabul et","accepted"],["Reddet","rejected"]]){const b=document.createElement("button");b.className="btn "+(status==="accepted"?"btn-primary":"btn-outline");b.textContent=label;b.onclick=async()=>{const {error}=await db.from("trade_offers").update({status}).eq("id",x.id);if(error)alert(error.message);else showOffers()};row.append(b)}}box.append(row)}}
async function setFeatured(item,btn){const active=item.featured_until&&new Date(item.featured_until)>new Date();const until=active?null:new Date(Date.now()+7*86400000).toISOString();const {error}=await db.from("listings").update({featured_until:until}).eq("id",item.id);if(error)alert("Öne çıkarma değiştirilemedi: "+error.message);else{item.featured_until=until;btn.textContent=active?"Öne çıkar (7 gün)":"Öne çıkarmayı kaldır";alert(active?"Öne çıkarma kaldırıldı.":"İlan 7 gün öne çıkarıldı.");sortFeatured()}}
function sortFeatured(){const cards=[...document.querySelectorAll("#listingGrid .car-card")];cards.sort((a,b)=>{const ia=allRows.find(x=>x.id===a.dataset.enhanceId),ib=allRows.find(x=>x.id===b.dataset.enhanceId);return Number(!!(ib?.featured_until&&new Date(ib.featured_until)>new Date()))-Number(!!(ia?.featured_until&&new Date(ia.featured_until)>new Date()))});cards.forEach(c=>$("#listingGrid").append(c))}
async function showFavorites(){if(!user){alert("Favoriler için giriş yapmalısın.");$("#loginBtn").click();return}favoritesDlg.showModal();const box=$("#favoritesBody");box.textContent="Favoriler yükleniyor…";const {data,error}=await db.from("favorites").select("listing_id,listings(title,price,status)").eq("user_id",user.id);box.replaceChildren();if(error){box.textContent="Favoriler alınamadı: "+error.message;return}const rows=(data||[]).filter(x=>x.listings?.status==="published");if(!rows.length){box.textContent="Henüz favorin yok.";return}rows.forEach(x=>{const row=document.createElement("article");row.className="management-item";row.innerHTML='<div><strong>'+esc(x.listings.title)+'</strong><small>'+Number(x.listings.price).toLocaleString("tr-TR")+' CP</small></div><button class="btn btn-outline">İlanı bul</button>';row.querySelector("button").onclick=()=>{favoritesDlg.close();$("#fQuery").value=x.listings.title;applyFilters();$("#ilanlar").scrollIntoView({behavior:"smooth"})};box.append(row)})}
$("#showFavorites").onclick=showFavorites;$("#showOffers").onclick=showOffers;
const observer=new MutationObserver(()=>{decorateCards();applyFilters()});observer.observe($("#listingGrid"),{childList:true});
db.auth.onAuthStateChange(async()=>{await loadUser();await refreshRows();updateUnread()});
async function updateUnread(){if(!user)return;const [{count:a},{count:b}]=await Promise.all([db.from("messages").select("id",{count:"exact",head:true}).neq("sender_id",user.id).is("read_at",null),db.from("trade_offers").select("id",{count:"exact",head:true}).eq("seller_id",user.id).eq("status","pending")]);const n=(a||0)+(b||0);$("#unreadBadge").style.display=n?"inline-flex":"none";$("#unreadBadge").textContent=n+" yeni mesaj / takas teklifi"}
await loadUser();await refreshRows();updateUnread();setInterval(updateUnread,45000);
