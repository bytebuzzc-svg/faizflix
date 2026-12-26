const $ = id => document.getElementById(id);
const PICKS = ["Night of the Living Dead","Nosferatu","His Girl Friday","The General","Charade","Carnival of Souls"];
let query = "", page = 1, searchNo = 0;

function el(tag, text){ const e = document.createElement(tag); if(text) e.textContent = text; return e; }

async function load(reset){
  const mine = ++searchNo;
  if(reset){ page = 1; $("grid").replaceChildren(); }
  $("rows").hidden = true;
  $("status").textContent = "Loading films…";
  $("more").hidden = true;
  const words = query.replace(/[^\p{L}\p{N} ]/gu, " ").trim().toLowerCase();
  const q = "collection:feature_films AND mediatype:movies" + (words ? ` AND title:(${words})` : "");
  const params = new URLSearchParams({q, rows:24, page, output:"json"});
  ["identifier","title","year"].forEach(f => params.append("fl[]", f));
  params.append("sort[]", $("sort").value);
  try{
    const res = await fetch("https://archive.org/advancedsearch.php?" + params);
    if(!res.ok) throw new Error(res.status);
    const data = (await res.json()).response;
    if(mine !== searchNo) return;
    data.docs.forEach(m => addCard(m));
    $("status").textContent = data.numFound ? `${data.numFound} results` : "No films found. Try a shorter title.";
    $("more").hidden = page * 24 >= data.numFound;
  }catch(e){
    if(mine !== searchNo) return;
    $("status").textContent = "Couldn't reach archive.org. Check your internet connection and search again.";
  }
}

function addCard(m, box = $("grid")){
  const card = el("article"); card.className = "movie";
  const img = el("img"); img.loading = "lazy"; img.alt = "";
  img.src = "https://archive.org/services/img/" + encodeURIComponent(m.identifier);
  const body = el("div");
  const btn = el("button", "Watch or download");
  btn.onclick = () => openMovie(m);
  body.append(el("h2", m.title), el("p", m.year ? String(m.year) : ""), btn);
  card.append(img, body);
  box.append(card);
}

const join = v => [].concat(v || []).join(", ");

function showInfo(d){
  [["Year", d.year || String(join(d.date)).slice(0,4)], ["Director", d.director], ["Runtime", d.runtime], ["Language", d.language]]
    .forEach(([label, v]) => { if(join(v)) $("info").append(el("dt", label), el("dd", join(v))); });
  const doc = new DOMParser().parseFromString(join(d.description), "text/html");
  $("desc").textContent = doc.body.textContent.trim() || "No description available.";
}

let openId = "";
async function openMovie(m){
  const id = openId = m.identifier;
  const enc = encodeURIComponent(id);
  $("title").textContent = m.title;
  $("page").href = "https://archive.org/details/" + enc;
  $("player").removeAttribute("src"); $("player").load();
  $("files").replaceChildren(el("li", "Finding files…"));
  $("info").replaceChildren();
  $("desc").textContent = "";
  $("box").showModal();
  try{
    const data = await (await fetch("https://archive.org/metadata/" + enc)).json();
    if(id !== openId) return;
    showInfo(data.metadata || {});
    const videos = (data.files || []).filter(f => /\.(mp4|mkv|avi|ogv|mpeg|mpg)$/i.test(f.name) && f.private !== "true");
    const url = f => `https://archive.org/download/${enc}/` + f.name.split("/").map(encodeURIComponent).join("/");
    $("files").replaceChildren(...videos.map(f => {
      const li = el("li"), a = el("a", `Download ${f.name}` + (f.size ? ` (${Math.round(f.size/1048576)} MB)` : ""));
      a.href = url(f); a.target = "_blank"; a.rel = "noopener";
      li.append(a); return li;
    }));
    if(!videos.length) $("files").replaceChildren(el("li", "No video files here. Open the film details page below."));
    const playable = videos.find(f => /\.mp4$/i.test(f.name));
    if(playable) $("player").src = url(playable);
  }catch(e){
    if(id === openId) $("files").replaceChildren(el("li", "Couldn't load the files. Close this and try again."));
  }
}

$("search").onsubmit = e => { e.preventDefault(); query = $("q").value; load(true); };
PICKS.forEach(t => { const b = el("button", t); b.onclick = () => { $("q").value = query = t; load(true); }; $("picks").append(b); });
$("sort").onchange = () => load(true);
$("more").onclick = () => { page++; load(false); };
$("close").onclick = () => $("box").close();
$("box").onclose = () => { openId = ""; $("player").pause(); };

const ROWS = [["Popular on Faiz Flix",""],["Horror","horror"],["Comedy","comedy"],["Mystery","mystery"],["Westerns","western"]];
async function addRow([label, subject], i){
  const title = el("h2", label), row = el("div"); row.className = "row";
  const wrap = el("div"); wrap.append(title, row); $("rows").append(wrap);
  const q = "collection:feature_films AND mediatype:movies" + (subject ? ` AND subject:(${subject})` : "");
  const params = new URLSearchParams({q, rows:15, output:"json"});
  ["identifier","title","year"].forEach(f => params.append("fl[]", f));
  params.append("sort[]", "downloads desc");
  try{
    const docs = (await (await fetch("https://archive.org/advancedsearch.php?" + params)).json()).response.docs;
    docs.forEach(m => addCard(m, row));
    if(i === 0 && docs.length){
      const m = docs[0];
      $("heroTitle").textContent = m.title;
      $("hero").style.setProperty("--poster", `url("https://archive.org/services/img/${encodeURIComponent(m.identifier)}")`);
      $("heroPlay").hidden = false;
      $("heroPlay").onclick = () => openMovie(m);
    }
  }catch(e){
    row.append(el("p", "Couldn't load these films. Check your connection and reload the page."));
  }
}
ROWS.forEach(addRow);
