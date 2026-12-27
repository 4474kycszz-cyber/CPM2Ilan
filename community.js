import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
const db=createClient("https://gcamafqsiytfnryiidid.supabase.co","sb_publishable_OeqMBJMzUae_zZiQLvBkJw_MCWLALjS");
const $=s=>document.querySelector(s);
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
let me=null,blocked=new Set();
const feed=$("#communityFeed"),form=$("#communityPostForm");
async function load(){
 const {data:{user}}=await db.auth.getUser();me=user;
 if(!me){feed.innerHTML='<p class="community-empty">Gönderileri görmek için giriş yapabilirsin. Paylaşım yapmak için üyelik gerekir.</p>';return;}
 const {data:blocks}=await db.from("user_blocks").select("blocked_id").eq("blocker_id",me.id);
 blocked=new Set((blocks||[]).map(x=>x.blocked_id));
 const {data:posts,error}=await db.from("community_posts").select("id,author_id,body,created_at,community_comments(id,author_id,body,created_at),community_likes(user_id)").order("created_at",{ascending:false}).limit(60);
 if(error){feed.textContent="Topluluk yüklenemedi. Veritabanı kurulumu tamamlanmış mı kontrol et.";return;}
 const authorIds=[...new Set((posts||[]).map(p=>p.author_id))];
 const {data:profiles}=authorIds.length?await db.from("profiles").select("id,username").in("id",authorIds):{data:[]};
 const profileMap=new Map((profiles||[]).map(p=>[p.id,p.username]));
 feed.replaceChildren();
 const visible=(posts||[]).filter(p=>!blocked.has(p.author_id));
 if(!visible.length){feed.innerHTML='<p class="community-empty">Henüz gönderi yok. İlk paylaşımı sen yap!</p>';return;}
 for(const p of visible){
  const card=document.createElement("article");card.className="community-post";
  const head=document.createElement("div");head.className="community-post-head";
  const who=document.createElement("strong");who.textContent=profileMap.get(p.author_id)||"CPM2 oyuncusu";
  const date=document.createElement("small");date.textContent=new Date(p.created_at).toLocaleString("tr-TR");
  head.append(who,date);
  const body=document.createElement("p");body.textContent=p.body;
  const actions=document.createElement("div");actions.className="community-actions";
  const like=document.createElement("button");like.className="btn btn-outline";const liked=(p.community_likes||[]).some(x=>x.user_id===me.id);like.textContent=(liked?"♥ Beğenildi":"♡ Beğen")+" · "+(p.community_likes||[]).length;
  like.addEventListener("click",async()=>{const q=liked?db.from("community_likes").delete().eq("post_id",p.id).eq("user_id",me.id):db.from("community_likes").insert({post_id:p.id,user_id:me.id});const {error}=await q;if(error)alert("İşlem yapılamadı: "+error.message);else load();});
  const commentToggle=document.createElement("button");commentToggle.className="btn btn-outline";commentToggle.textContent="Yorumlar · "+(p.community_comments||[]).length;
  actions.append(like,commentToggle);
  if(p.author_id===me.id||me.app_metadata?.role==="admin"){const del=document.createElement("button");del.className="btn btn-ghost";del.textContent="Gönderiyi sil";del.addEventListener("click",async()=>{if(!confirm("Bu gönderi silinsin mi?"))return;const {error}=await db.from("community_posts").delete().eq("id",p.id);if(error)alert(error.message);else load();});actions.append(del);}
  else {const block=document.createElement("button");block.className="btn btn-ghost";block.textContent="Kullanıcıyı engelle";block.addEventListener("click",async()=>{if(!confirm("Bu kullanıcının topluluk gönderilerini gizlemek istiyor musun?"))return;const {error}=await db.from("user_blocks").insert({blocker_id:me.id,blocked_id:p.author_id});if(error)alert(error.message);else load();});actions.append(block);}
  const comments=document.createElement("div");comments.className="community-comments";comments.hidden=true;
  for(const c of p.community_comments||[]){const row=document.createElement("p");row.textContent=(c.author_id===me.id?"Sen": "Üye")+": "+c.body;comments.append(row);}
  const commentForm=document.createElement("form");commentForm.className="community-comment-form";commentForm.innerHTML='<input name="body" maxlength="500" placeholder="Yorum yaz..." required><button class="btn btn-primary" type="submit">Gönder</button>';
  commentForm.addEventListener("submit",async e=>{e.preventDefault();const value=commentForm.elements.body.value.trim();if(!value)return;const {error}=await db.from("community_comments").insert({post_id:p.id,author_id:me.id,body:value});if(error)alert(error.message);else load();});
  comments.append(commentForm);commentToggle.addEventListener("click",()=>comments.hidden=!comments.hidden);
  card.append(head,body,actions,comments);feed.append(card);
 }
}
form.addEventListener("submit",async e=>{e.preventDefault();const {data:{user}}=await db.auth.getUser();if(!user){alert("Paylaşım yapmak için giriş yapmalısın.");$("#loginBtn").click();return;}const body=form.elements.body.value.trim();if(!body)return;const button=form.querySelector("button[type=submit]");button.disabled=true;const {error}=await db.from("community_posts").insert({author_id:user.id,body});button.disabled=false;if(error)alert("Gönderi paylaşılamadı: "+error.message);else{form.reset();load();}});
$("#communityRefresh").addEventListener("click",load);
db.auth.onAuthStateChange(()=>load());
load();
