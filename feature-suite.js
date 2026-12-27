import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
const db=createClient("https://gcamafqsiytfnryiidid.supabase.co","sb_publishable_OeqMBJMzUae_zZiQLvBkJw_MCWLALjS");
const $=s=>document.querySelector(s);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const get=(k,d)=>{try{return JSON.parse(localStorage.getItem("olive-suite:"+k))??d}catch{return d}};
const set=(k,v)=>localStorage.setItem("olive-suite:"+k,JSON.stringify(v));
let items=[],me=null;
const css=document.createElement("style");
css.textContent=`
#oliveSuiteDialog{width:min(780px,calc(100% - 20px));max-height:88dvh;overflow:auto;background:#101b15;color:#f3f7f2;border:1px solid #38513c;border-radius:18px;padding:22px}
#oliveSuiteDialog::backdrop{background:#000b}
.olive-suite-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
.olive-suite-card{padding:14px;border:1px solid #304436;border-radius:12px;background:#0a130e;min-width:0}
.olive-suite-card h3{font-size:14px;color:#baff8b;margin:0 0 7px}
.olive-suite-card p,.olive-suite-note{font-size:12px;line-height:1.55;color:#aebbb1}
.olive-suite-card button{margin-top:8px}
.olive-suite-list{display:grid;gap:8px;margin-top:12px}
.olive-suite-row{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:11px;border:1px solid #304436;border-radius:10px;background:#0a130e}
.olive-suite-row strong{font-size:12px}.olive-suite-row small{display:block;color:#aebbb1;font-size:11px;margin-top:4px}
.olive-suite-row button{flex-shrink:0}
.olive-suite-input{width:100%;margin:7px 0;padding:11px;border:1px solid #38513c;border-radius:9px;background:#09120d;color:#fff}
.olive-privacy-blur #listingGrid .car-image img{filter:blur(9px)}
.olive-night-off{filter:none}
@media(max-width:560px){.olive-suite-grid{grid-template-columns:1fr}.olive-suite-row{align-items:flex-start;flex-direction:column}.olive-suite-row button{width:100%}}
`;
document.head.append(css);
const dlg=document.createElement("dialog");dlg.id="oliveSuiteDialog";
dlg.innerHTML='<button type="button" class="close-modal" id="oliveSuiteClose">×</button><div class="eyebrow">CPM.OLIVE · EK ÖZELLİKLER</div><h2>Keşif ve güvenlik merkezi</h2><p class="olive-suite-note">Kişisel tercihler bu tarayıcıda saklanır. Fiyat analizleri ilan fiyatlarını gösterir; gerçek satış değerini garanti etmez.</p><div id="oliveSuiteBody"></div>';
document.body.append(dlg);
$("#oliveSuiteClose").onclick=()=>dlg.close();
const menu=$("#menuTools");
if(menu){const b=document.createElement("button");b.type="button";b.innerHTML='<span class="menu-icon">✧</span><span><b>Keşif ve güvenlik</b><small>Yeni CPM.OLIVE araçları</small></span>';menu.append(b);b.onclick=()=>{dlg.showModal();home();};}
async function load(){const r=await db.from("listings").select("id,owner_id,title,price,vehicle_model,color,trade_status,trade_for,created_at,featured_until,profiles(username),listing_photos(storage_path)").eq("status","published").gte("created_at",new Date(Date.now()-7*86400000).toISOString()).order("created_at",{ascending:false}).limit(200);if(!r.error)items=r.data||[];const u=await db.auth.getUser();me=u.data.user||null;}
function row(x,action,label){return '<div class="olive-suite-row"><div><strong>'+esc(x.title)+'</strong><small>'+Number(x.price||0).toLocaleString("tr-TR")+' CP · '+esc(x.vehicle_model||x.color||"Araç ilanı")+'</small></div><button class="btn btn-outline" data-action="'+action+'" data-id="'+esc(x.id)+'">'+label+'</button></div>';}
function bindRows(){const body=$("#oliveSuiteBody");body.querySelectorAll("[data-action]").forEach(b=>b.onclick=()=>{const x=items.find(v=>v.id===b.dataset.id);if(!x)return;const action=b.dataset.action;
if(action==="similar"){const m=(x.vehicle_model||"").toLocaleLowerCase("tr");const a=items.filter(v=>v.id!==x.id&&((m&&String(v.vehicle_model||"").toLocaleLowerCase("tr")===m)||Math.abs(Number(v.price)-Number(x.price))<=Math.max(1,Number(x.price)*.2)));renderList(a,"Benzer ilan bulunamadı.");}
if(action==="pin"){let a=get("pinned",[]);a=a.includes(x.id)?a.filter(v=>v!==x.id):[x.id,...a];set("pinned",a);home();}
if(action==="trade"){const a=items.filter(v=>v.id!==x.id&&v.trade_status);renderList(a,"Şu anda takasa açık başka ilan yok.");}
});}
function renderList(a,empty){$("#oliveSuiteBody").innerHTML=a.length?'<div class="olive-suite-list">'+a.map(x=>row(x,"pin",get("pinned",[]).includes(x.id)?"Sabitlemeyi kaldır":"Sabitle")).join("")+'</div>':'<p class="olive-suite-note">'+empty+'</p>';bindRows();}
function home(){
const pinned=get("pinned",[]);
$("#oliveSuiteBody").innerHTML='<div class="olive-suite-grid">'+
'<article class="olive-suite-card"><h3>🛡️ Güvenli alışveriş kontrolü</h3><p>Satıcıdan araç bilgilerini oyun içinde doğrulamasını iste. Şüpheli ödeme/hesap paylaşımı taleplerini kabul etme.</p><button class="btn btn-outline" data-tool="safety">Kontrol listesini aç</button></article>'+
'<article class="olive-suite-card"><h3>🌙 Görünüm modu</h3><p>Site görünümünü tercihine göre değiştir.</p><button class="btn btn-outline" data-tool="theme">Karanlık modu aç/kapat</button></article>'+
'<article class="olive-suite-card"><h3>🔒 Plaka gizlilik modu</h3><p>İlan fotoğraflarını ekranda bulanıklaştırır. Görseli sunucudan silmez veya kalıcı düzenlemez.</p><button class="btn btn-outline" data-tool="plate">Bulanıklaştırmayı aç/kapat</button></article>'+
'<article class="olive-suite-card"><h3>🔎 Benzer araçlar</h3><p>Modeli aynı veya fiyatı yakın ilanları bul.</p><button class="btn btn-outline" data-tool="similar">İlan seç</button></article>'+
'<article class="olive-suite-card"><h3>🔔 Yeni ilan alarmı</h3><p>Bu tarayıcıda son kontrolünden sonra eklenen ilanları gösterir.</p><button class="btn btn-outline" data-tool="new">Yeni ilanları gör</button></article>'+
'<article class="olive-suite-card"><h3>📋 Araç bilgi kartı</h3><p>İlanın girilmiş model, renk ve fiyat bilgilerini tek yerde görüntüle.</p><button class="btn btn-outline" data-tool="specs">İlan seç</button></article>'+
'<article class="olive-suite-card"><h3>🧮 Fiyat karşılaştırma</h3><p>Aynı modeldeki ilan fiyatlarının ortancasını hesaplar; ekspertiz veya gerçek değer değildir.</p><button class="btn btn-outline" data-tool="value">Model seç</button></article>'+
'<article class="olive-suite-card"><h3>🔁 Takas eşleştirme</h3><p>Takas seçeneği açık ilanları listele.</p><button class="btn btn-outline" data-tool="trade">Takas ilanları</button></article>'+
'<article class="olive-suite-card"><h3>📌 Sabitlenen ilanlar</h3><p>Önemli ilanlarını kişisel listenin üstünde tut.</p><button class="btn btn-outline" data-tool="pinned">Sabitlenenleri aç ('+pinned.length+')</button></article>'+
'<article class="olive-suite-card"><h3>🏅 CPM.OLIVE rozetleri</h3><p>Bu tarayıcıdaki favori, garaj ve görüntüleme etkinliğine göre kişisel rozetler.</p><button class="btn btn-outline" data-tool="badges">Rozetlerimi gör</button></article>'+
'<article class="olive-suite-card"><h3>📊 Pazar görünümü</h3><p>Yayındaki ilanların sayısı, ortanca fiyatı ve model dağılımı.</p><button class="btn btn-outline" data-tool="market">Özeti göster</button></article>'+
'<article class="olive-suite-card"><h3>⭐ Editör seçkisi</h3><p>Yönetim tarafından öne çıkarılmış ilanlar.</p><button class="btn btn-outline" data-tool="featured">Seçkiyi gör</button></article>'+
'</div>';
$("#oliveSuiteBody").querySelectorAll("[data-tool]").forEach(b=>b.onclick=()=>run(b.dataset.tool));
}
function choose(title,items2,callback){const body=$("#oliveSuiteBody");body.innerHTML='<h3>'+title+'</h3><div class="olive-suite-list">'+items2.map(x=>row(x,"choose","Seç")).join("")+'</div>';body.querySelectorAll('[data-action="choose"]').forEach(b=>b.onclick=()=>callback(items.find(x=>x.id===b.dataset.id)));}
function run(t){
if(t==="safety"){$("#oliveSuiteBody").innerHTML='<h3>Güvenli alışveriş kontrol listesi</h3><ul class="olive-suite-note"><li>Satıcı profilini ve geçmiş ilanlarını incele.</li><li>Oyun içindeki araç ve özellikleri kendin doğrula.</li><li>Şifre, doğrulama kodu veya hesap erişimi paylaşma.</li><li>Şüpheli kullanıcıyı ve ilanı şikâyet et.</li><li>Site dışı ödeme/ödül vaatlerine temkinli yaklaş.</li></ul>';return;}
if(t==="theme"){document.body.classList.toggle("olive-night-off");set("themeOff",document.body.classList.contains("olive-night-off"));alert("Görünüm tercihi değiştirildi.");return;}
if(t==="plate"){document.body.classList.toggle("olive-privacy-blur");set("blur",document.body.classList.contains("olive-privacy-blur"));alert("Fotoğraf bulanıklaştırma "+(document.body.classList.contains("olive-privacy-blur")?"açıldı":"kapatıldı")+".");return;}
if(t==="similar"||t==="specs"||t==="value"){choose(t==="similar"?"Benzer araç aramak için ilan seç":t==="specs"?"Bilgi kartı için ilan seç":"Karşılaştırma için model ilanı seç",items,x=>{
if(!x)return;
if(t==="similar"){const m=String(x.vehicle_model||"").toLocaleLowerCase("tr");renderList(items.filter(v=>v.id!==x.id&&((m&&String(v.vehicle_model||"").toLocaleLowerCase("tr")===m)||Math.abs(Number(v.price)-Number(x.price))<=Math.max(1,Number(x.price)*.2))),"Benzer ilan bulunamadı.");}
if(t==="specs"){$("#oliveSuiteBody").innerHTML='<h3>'+esc(x.title)+'</h3><p class="olive-suite-note">Model: '+esc(x.vehicle_model||"Belirtilmemiş")+'<br>Renk: '+esc(x.color||"Belirtilmemiş")+'<br>İlan fiyatı: '+Number(x.price).toLocaleString("tr-TR")+' CP<br>İlan tarihi: '+new Date(x.created_at).toLocaleDateString("tr-TR")+'</p>';}
if(t==="value"){const m=String(x.vehicle_model||"").toLocaleLowerCase("tr");const same=items.filter(v=>m&&String(v.vehicle_model||"").toLocaleLowerCase("tr")===m).map(v=>Number(v.price)).filter(v=>v>0).sort((a,b)=>a-b);const median=same.length?same[Math.floor(same.length/2)]:Number(x.price);$("#oliveSuiteBody").innerHTML='<h3>İlan fiyatı karşılaştırması</h3><p class="olive-suite-note">Seçilen ilan: '+esc(x.title)+'<br>İlan fiyatı: '+Number(x.price).toLocaleString("tr-TR")+' CP<br>Aynı model ilan sayısı: '+same.length+'<br>İlan fiyatı ortancası: '+median.toLocaleString("tr-TR")+' CP</p>';}
});return;}
if(t==="new"){const last=get("lastCheck",0),fresh=items.filter(x=>new Date(x.created_at).getTime()>last);set("lastCheck",Date.now());renderList(fresh,"Yeni ilan yok. Bir sonraki kontrolde tekrar bakabilirsin.");return;}
if(t==="trade"){renderList(items.filter(x=>x.trade_status),"Takas ilanı bulunamadı.");return;}
if(t==="pinned"){const ids=get("pinned",[]);renderList(ids.map(id=>items.find(x=>x.id===id)).filter(Boolean),"Henüz sabitlenmiş ilan yok.");return;}
if(t==="featured"){renderList(items.filter(x=>x.featured_until&&new Date(x.featured_until)>new Date()),"Şu anda öne çıkarılmış ilan yok.");return;}
if(t==="market"){const p=items.map(x=>Number(x.price)).filter(x=>x>0).sort((a,b)=>a-b),mid=p.length?p[Math.floor(p.length/2)]:0;const counts={};items.forEach(x=>{const k=x.vehicle_model||"Model belirtilmemiş";counts[k]=(counts[k]||0)+1;});$("#oliveSuiteBody").innerHTML='<h3>Son 7 günün ilan görünümü</h3><p class="olive-suite-note">Yayındaki ilan: '+items.length+'<br>İlan fiyatı ortancası: '+mid.toLocaleString("tr-TR")+' CP<br>En çok listelenen modeller: '+Object.entries(counts).sort((a,b)=>b[1]-a[1]).slice(0,5).map(([k,v])=>esc(k)+" ("+v+")").join(", ")+'</p>';return;}
if(t==="badges"){const favorites=get("olive:favorites",[]),garage=get("garage",[]),recent=get("recent",[]);const earned=[];if(favorites.length)earned.push("Favori avcısı");if(garage.length)earned.push("Garaj koleksiyoncusu");if(recent.length>=5)earned.push("Keşif tutkunu");$("#oliveSuiteBody").innerHTML='<h3>Kişisel rozetlerin</h3><p class="olive-suite-note">'+(earned.length?earned.join(" · "):"Henüz rozet yok. Favori ekle, garaj oluştur veya ilanları keşfet.")+'</p>';return;}
}
if(get("themeOff",false))document.body.classList.add("olive-night-off");
if(get("blur",false))document.body.classList.add("olive-privacy-blur");
const grid=$("#listingGrid");if(grid)new MutationObserver(()=>{}).observe(grid,{childList:true});
load().then(()=>{});
