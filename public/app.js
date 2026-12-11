const API = "";
const $ = id => document.getElementById(id);
let currentStudent = null;
const emoji = { "Electronics":"🎧", "Books & Notes":"📚", "Clothing":"🧥", "Accessories":"⌚", "Keys & Cards":"🔑", "Bags":"🎒", "Other":"📦" };
async function api(url, options={}) {
  const response = await fetch(API + url, { credentials:"include", ...options });
  const data = await response.json().catch(()=>({success:false,message:"Server returned an unreadable response."}));
  if (!response.ok) throw new Error(data.message || "Request failed.");
  return data;
}
function showModal(id){ $(id).classList.remove("hidden"); }
function hideModal(id){ $(id).classList.add("hidden"); }
document.querySelectorAll("[data-close]").forEach(b=>b.addEventListener("click",()=>b.closest(".modal").classList.add("hidden")));
document.querySelectorAll(".modal").forEach(m=>m.addEventListener("click",e=>{if(e.target===m)m.classList.add("hidden")}));

function authMode(mode){
  const signup = mode==="signup";
  $("authTitle").textContent = signup ? "Create your account" : "Welcome back";
  $("authSubmit").textContent = signup ? "Create account" : "Log in";
  $("signupFields").classList.toggle("hidden",!signup);
  $("termsRow").classList.toggle("hidden",!signup);
  $("authSwitch").innerHTML = signup ? 'Already registered? <a href="#" id="switchMode">Log in</a>' : 'New here? <a href="#" id="switchMode">Create an account</a>';
  $("switchMode").onclick=e=>{e.preventDefault();authMode(signup?"login":"signup")};
  $("authMessage").textContent="";
  $("authForm").dataset.mode=mode;
}
$("loginOpen").onclick=()=>{authMode("login");showModal("authModal")};
$("signupOpen").onclick=()=>{authMode("signup");showModal("authModal")};
$("switchMode").onclick=e=>{e.preventDefault();authMode("signup")};
$("termsOpen").onclick=e=>{e.preventDefault();showModal("termsModal")};
$("authForm").onsubmit=async e=>{
  e.preventDefault(); const f=new FormData(e.target), mode=e.target.dataset.mode;
  const body={email:f.get("email"),password:f.get("password")};
  if(mode==="signup") Object.assign(body,{name:f.get("name"),collegeId:f.get("collegeId"),phone:f.get("phone"),acceptedTerms:f.get("acceptedTerms")==="on"});
  try{
    const result=await api(`/api/auth/${mode==="signup"?"register":"login"}`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
    currentStudent=result.student; updateAccount();hideModal("authModal");e.target.reset();await loadItems();
  }catch(err){$("authMessage").textContent=err.message}
};
function updateAccount(){
  $("welcome").textContent=currentStudent?`Hi, ${currentStudent.name.split(" ")[0]}`:"";
  $("loginOpen").classList.toggle("hidden",!!currentStudent);
  $("signupOpen").classList.toggle("hidden",!!currentStudent);
  $("logoutBtn").classList.toggle("hidden",!currentStudent);
}
$("logoutBtn").onclick=async()=>{try{await api("/api/auth/logout",{method:"POST"});currentStudent=null;updateAccount();await loadItems()}catch(e){alert(e.message)}};

$("reportOpen").onclick=$("reportOpen2").onclick=()=>{
  if(!currentStudent){authMode("login");showModal("authModal");$("authMessage").textContent="Please log in before reporting an item.";return}
  $("reportForm").reset();$("reportMessage").textContent="";showModal("reportModal");
};
$("reportForm").onsubmit=async e=>{
  e.preventDefault();const file=e.target.image.files[0];
  if(file && file.size>3*1024*1024){$("reportMessage").textContent="Image must be 3 MB or smaller.";return}
  const fd=new FormData(e.target);
  try{await api("/api/items",{method:"POST",body:fd});hideModal("reportModal");e.target.reset();await loadItems();alert("Your found item has been published!")}
  catch(err){$("reportMessage").textContent=err.message}
};

async function loadItems(){
  const params=new URLSearchParams({q:$("searchInput").value,category:$("categoryFilter").value,sort:$("sortFilter").value});
  try{
    const {items}=await api("/api/items?"+params);
    $("itemsGrid").innerHTML=items.length?items.map(item=>`
      <article class="item-card" data-id="${item.id}">
        <div class="item-image">${item.image?`<img src="${item.image}" alt="">`:emoji[item.category]||"📦"}</div>
        <div class="item-body"><span class="tag">${escapeHTML(item.category)}</span><h3>${escapeHTML(item.name)}</h3>
        <div class="item-meta">📍 ${escapeHTML(item.location)}<br>📅 ${escapeHTML(item.itemDate)}<br>Posted by ${escapeHTML(item.owner?.name||"Campus student")}</div></div>
      </article>`).join(""):`<div class="empty">No items found yet. Be the first to post a discovery ✨</div>`;
    document.querySelectorAll(".item-card").forEach(card=>card.onclick=()=>showDetails(card.dataset.id));
  }catch(err){$("itemsGrid").innerHTML=`<div class="empty">${escapeHTML(err.message)}. Is the backend running?</div>`}
}
function escapeHTML(value){return String(value??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
async function showDetails(id){
  try{
    const {item}=await api("/api/items/"+id);
    $("detailContent").innerHTML=`${item.image?`<img class="detail-photo" src="${item.image}">`:`<div class="item-image">${emoji[item.category]||"📦"}</div>`}
      <span class="tag">${escapeHTML(item.category)}</span><h2>${escapeHTML(item.name)}</h2>
      <p class="detail-text">${escapeHTML(item.description)}</p><p class="detail-text">📍 ${escapeHTML(item.location)}<br>📅 ${escapeHTML(item.itemDate)}<br>Posted by ${escapeHTML(item.owner?.name||"Campus student")}</p>
      ${item.owner?.phone?`<p><b>Finder contact:</b> ${escapeHTML(item.owner.phone)}</p>`:`<p class="detail-text">Log in to see contact details.</p>`}
      ${currentStudent?.id===item.studentId?`<button class="btn btn-primary full" id="deleteItem">Remove my listing</button>`:""}`;
    showModal("detailModal");
    if($("deleteItem"))$("deleteItem").onclick=async()=>{if(!confirm("Remove this listing?"))return;try{await api("/api/items/"+id,{method:"DELETE"});hideModal("detailModal");loadItems()}catch(e){alert(e.message)}};
  }catch(e){alert(e.message)}
}
["searchInput","categoryFilter","sortFilter"].forEach(id=>$(id).addEventListener(id==="searchInput"?"input":"change",loadItems));

$("kikiLaunch").onclick=()=>$("kikiPanel").classList.toggle("hidden");
$("kikiClose").onclick=()=>$("kikiPanel").classList.add("hidden");
function kikiReply(text){
  const t=text.toLowerCase();let answer;
  if(t.includes("report")||t.includes("post"))answer="To report a found item, log in, tap “Report an item”, add its name, category, location, date and description, then publish. A photo is optional (up to 3 MB).";
  else if(t.includes("find")||t.includes("search")||t.includes("lost"))answer="Try the search bar on the Community Board. Search by item name, place or description, then narrow the results using the category filter.";
  else if(t.includes("contact")||t.includes("finder")||t.includes("phone"))answer="Open a listing to see its details. Log in to view the finder's contact number, then arrange a safe handover in a public campus place.";
  else if(t.includes("login")||t.includes("account")||t.includes("sign"))answer="Tap “Create account” and enter your name, college ID, 10-digit phone number, college email and a password of at least 8 characters.";
  else if(t.includes("delete")||t.includes("remove"))answer="Open your own listing and choose “Remove my listing”. You can remove only listings that you posted.";
  else answer="I can help with reporting found items, searching the board, creating an account and contacting a finder. Try one of the quick buttons below! 💙";
  return answer;
}
function addBubble(text,who){const div=document.createElement("div");div.className="bubble "+who;div.textContent=text;$("kikiChat").appendChild(div);$("kikiChat").scrollTop=$("kikiChat").scrollHeight}
function askKiki(text){if(!text.trim())return;addBubble(text,"user");setTimeout(()=>addBubble(kikiReply(text),"bot"),300)}
$("kikiForm").onsubmit=e=>{e.preventDefault();askKiki($("kikiInput").value);$("kikiInput").value=""};
document.querySelectorAll("[data-question]").forEach(b=>b.onclick=()=>askKiki(b.dataset.question));
(async()=>{try{const me=await api("/api/auth/me");currentStudent=me.student;updateAccount()}catch(e){}loadItems()})();
