const $ = (s) => document.querySelector(s);
const STORAGE_KEY = "bara-ai-v1";
const DEFAULT_PROMPT = "Kamu adalah BARA AI, asisten AI yang ramah, cerdas, jujur, dan komunikatif. Jawab dalam bahasa yang digunakan pengguna. Berikan penjelasan yang jelas, terstruktur, dan praktis. Untuk coding, berikan kode lengkap yang bisa dijalankan serta langkah penggunaan. Jika tidak tahu, katakan dengan jujur dan jangan mengarang.";
let state = loadState();
let busy = false;

function loadState() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (saved && Array.isArray(saved.chats)) return { chats: saved.chats, currentId: saved.currentId, systemPrompt: saved.systemPrompt || DEFAULT_PROMPT, temperature: saved.temperature ?? 0.7 };
  } catch {}
  return { chats: [], currentId: null, systemPrompt: DEFAULT_PROMPT, temperature: 0.7 };
}
function persist() { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); renderHistory(); }
function id() { return Date.now().toString(36) + Math.random().toString(36).slice(2,7); }
function currentChat() { return state.chats.find(c => c.id === state.currentId); }
function makeChat() {
  const chat = { id:id(), title:"Obrolan baru", createdAt:Date.now(), updatedAt:Date.now(), messages:[] };
  state.chats.unshift(chat); state.currentId=chat.id; persist(); renderChat(); $("#messageInput").focus();
}
function escapeHtml(s) { return String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
function markdown(text) {
  let s = escapeHtml(text);
  // Fenced code blocks become self-contained code cards with language + copy control.
  s = s.replace(/```([\w#+.-]*)\n([\s\S]*?)```/g, (_, lang, code) => {
    const language = (lang || "CODE").toUpperCase();
    const safeCode = code.replace(/\n$/, "");
    const encoded = encodeURIComponent(safeCode);
    return `<section class="code-card">
      <header class="code-head"><span class="code-language"><i></i>${language}</span>
      <button class="code-copy" type="button" data-code="${encoded}">▢ Salin kode</button></header>
      <pre><code>${safeCode}</code></pre>
    </section>`;
  });
  s = s.replace(/`([^`]+)`/g, "<code>$1</code>");
  s = s.replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>").replace(/\*(.*?)\*/g, "<em>$1</em>");
  s = s.replace(/^### (.*)$/gm,"<h3>$1</h3>").replace(/^## (.*)$/gm,"<h2>$1</h2>");
  s = s.replace(/^\s*[-*] (.*)$/gm,"<li>$1</li>");
  s = s.replace(/(?:<li>.*<\/li>\n?)+/g, m => `<ul>${m}</ul>`);
  return s.split(/\n{2,}/).map(part =>
    part.startsWith("<section") || part.startsWith("<ul>") || part.startsWith("<h")
      ? part
      : `<p>${part.replace(/\n/g,"<br>")}</p>`
  ).join("");
}
function renderHistory() {
  const el=$("#historyList"); el.innerHTML="";
  state.chats.forEach(chat => {
    const row=document.createElement("div"); row.className="history-item"+(chat.id===state.currentId?" active":"");
    row.innerHTML=`<span>✎</span><span class="history-title">${escapeHtml(chat.title)}</span><button class="delete-one" title="Hapus">×</button>`;
    row.querySelector(".history-title").addEventListener("click",()=>{state.currentId=chat.id;persist();renderChat();closeSidebar();});
    row.querySelector("span:first-child").addEventListener("click",()=>{state.currentId=chat.id;persist();renderChat();closeSidebar();});
    row.querySelector(".delete-one").addEventListener("click",e=>{e.stopPropagation();deleteChat(chat.id);});
    el.appendChild(row);
  });
}
function renderChat() {
  const chat=currentChat(), messages=$("#messages"), welcome=$("#welcome");
  messages.innerHTML="";
  welcome.classList.toggle("hidden",!!(chat && chat.messages.length));
  $("#topTitle").textContent=chat?.title || "Obrolan baru";
  if(chat) chat.messages.forEach((m,i)=>{
    const wrap=document.createElement("article"); wrap.className="message "+m.role;
    const avatar=m.role==="user"?"K":"✳";
    wrap.innerHTML=`<div class="message-avatar">${avatar}</div><div><div class="bubble">${markdown(m.content)}</div><div class="message-meta">${m.role==="user"?"Kamu":"Bara"} · ${new Date(m.time||Date.now()).toLocaleTimeString("id-ID",{hour:"2-digit",minute:"2-digit"})}</div>${m.role==="assistant"?`<div class="message-actions"><button data-copy="${i}">▢ Copy</button><button data-again="${i}">↻ Regenerate</button></div>`:""}</div>`;
    messages.appendChild(wrap);
  });
  messages.querySelectorAll("[data-copy]").forEach(b=>b.onclick=()=>{navigator.clipboard?.writeText(chat.messages[+b.dataset.copy].content);toast("Jawaban disalin!");});
  messages.querySelectorAll(".code-copy").forEach(b=>b.onclick=async()=>{
    try {
      await navigator.clipboard.writeText(decodeURIComponent(b.dataset.code));
      b.textContent="✓ Tersalin";
      setTimeout(()=>b.textContent="▢ Salin kode",1500);
    } catch { toast("Clipboard tidak tersedia di browser ini."); }
  });
  messages.querySelectorAll("[data-again]").forEach(b=>b.onclick=()=>regenerate());
  $("#chatArea").scrollTop=$("#chatArea").scrollHeight;
  renderHistory();
}
function toast(msg){const el=$("#toast");el.textContent=msg;el.classList.add("show");setTimeout(()=>el.classList.remove("show"),2200);}
function closeSidebar(){$("#sidebar").classList.remove("open");}
function deleteChat(chatId){state.chats=state.chats.filter(c=>c.id!==chatId);if(state.currentId===chatId)state.currentId=state.chats[0]?.id||null;persist();renderChat();}
async function sendMessage(text) {
  text=text.trim(); if(!text||busy)return;
  if(!currentChat()) makeChat();
  const chat=currentChat(); chat.messages.push({role:"user",content:text,time:Date.now()});
  if(chat.messages.filter(m=>m.role==="user").length===1) chat.title=text.slice(0,34)+(text.length>34?"…":"");
  chat.updatedAt=Date.now(); $("#messageInput").value=""; resizeInput(); $("#charCount").textContent="0";
  persist(); renderChat(); busy=true; $("#sendBtn").disabled=true; $("#typing").classList.remove("hidden");
  try {
    const response=await fetch("/api/chat",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({
      messages:chat.messages.map(({role,content})=>({role,content})),
      systemPrompt:state.systemPrompt,temperature:state.temperature
    })});
    const data=await response.json();
    if(!response.ok)throw new Error(data.error||"Request gagal.");
    chat.messages.push({role:"assistant",content:data.reply,time:Date.now()});
  } catch(err) {
    chat.messages.push({role:"assistant",content:`**Yah, ada kendala!**\n\n${err.message}\n\nPastikan server aktif dan API key Noxbai sudah diisi di file \`.env\`.`,time:Date.now()});
  } finally {
    busy=false;$("#sendBtn").disabled=false;$("#typing").classList.add("hidden");chat.updatedAt=Date.now();persist();renderChat();
  }
}
async function regenerate(){
  const chat=currentChat();if(!chat||busy)return;
  const last=chat.messages[chat.messages.length-1];if(last?.role==="assistant")chat.messages.pop();
  const lastUser=chat.messages.filter(m=>m.role==="user").pop();if(!lastUser)return;
  const messages=chat.messages.slice();busy=true;$("#typing").classList.remove("hidden");$("#sendBtn").disabled=true;
  try{
    const r=await fetch("/api/chat",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({messages:messages.map(({role,content})=>({role,content})),systemPrompt:state.systemPrompt,temperature:state.temperature})});
    const d=await r.json();if(!r.ok)throw new Error(d.error);chat.messages.push({role:"assistant",content:d.reply,time:Date.now()});
  }catch(e){chat.messages.push({role:"assistant",content:"Gagal membuat ulang: "+e.message,time:Date.now()});}
  busy=false;$("#typing").classList.add("hidden");$("#sendBtn").disabled=false;persist();renderChat();
}
function resizeInput(){const el=$("#messageInput");el.style.height="auto";el.style.height=Math.min(el.scrollHeight,150)+"px";}
function openSettings(){$("#systemPrompt").value=state.systemPrompt;$("#temperature").value=state.temperature;$("#tempValue").textContent=Number(state.temperature).toFixed(1);$("#settingsModal").classList.remove("hidden");}
function exportChats(){const blob=new Blob([JSON.stringify(state,null,2)],{type:"application/json"});const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download="bara-ai-backup.json";a.click();URL.revokeObjectURL(a.href);toast("Backup percakapan dibuat.");}

$("#newChat").onclick=makeChat;
$("#sendBtn").onclick=()=>sendMessage($("#messageInput").value);
$("#messageInput").addEventListener("input",()=>{$("#charCount").textContent=$("#messageInput").value.length;resizeInput();});
$("#messageInput").addEventListener("keydown",e=>{if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();sendMessage(e.target.value);}});
document.querySelectorAll(".prompt-card").forEach(b=>b.onclick=()=>sendMessage(b.dataset.prompt));
$("#openSettings").onclick=openSettings;$("#closeSettings").onclick=()=>$("#settingsModal").classList.add("hidden");
$("#settingsModal").addEventListener("click",e=>{if(e.target.id==="settingsModal")$("#settingsModal").classList.add("hidden");});
$("#temperature").oninput=e=>$("#tempValue").textContent=Number(e.target.value).toFixed(1);
$("#saveSettings").onclick=()=>{state.systemPrompt=$("#systemPrompt").value.trim()||DEFAULT_PROMPT;state.temperature=Number($("#temperature").value);persist();$("#settingsModal").classList.add("hidden");toast("Pengaturan Bara disimpan!");};
$("#resetSettings").onclick=()=>{$("#systemPrompt").value=DEFAULT_PROMPT;$("#temperature").value=.7;$("#tempValue").textContent="0.7";};
$("#exportChats").onclick=exportChats;
$("#importFile").onchange=async e=>{try{const imported=JSON.parse(await e.target.files[0].text());if(!Array.isArray(imported.chats))throw Error();state.chats=[...imported.chats,...state.chats];state.chats=state.chats.filter((c,i,a)=>a.findIndex(x=>x.id===c.id)===i);persist();renderChat();toast("Percakapan berhasil diimpor.");}catch{toast("File backup tidak valid.");}e.target.value="";};
$("#clearCurrent").onclick=()=>{if(currentChat()){if(confirm("Hapus percakapan ini?"))deleteChat(state.currentId);}else toast("Belum ada percakapan.");};
$("#menuToggle").onclick=()=>$("#sidebar").classList.add("open");$("#closeSidebar").onclick=closeSidebar;
if(!state.chats.length)makeChat();else{if(!currentChat())state.currentId=state.chats[0].id;renderChat();}
fetch("/api/status").then(r=>r.json()).then(s=>{if(!s.configured)toast("Isi NOXBAI_API_KEY di file .env dulu, ya.");}).catch(()=>{});