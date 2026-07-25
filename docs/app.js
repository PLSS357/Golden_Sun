const state = { sections: [], active: 0, query: "" };
const $ = (id) => document.getElementById(id);
const escapeHtml = (value) => value.replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#039;'}[c]));
const inline = (value) => escapeHtml(value).replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>");
const slug = (value) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");

function renderContent(lines) {
  let html = "", i = 0;
  while (i < lines.length) {
    const line = lines[i].trim();
    if (!line || line === "---") { i++; continue; }
    if (line.startsWith("|")) {
      const rows = [];
      while (i < lines.length && lines[i].trim().startsWith("|")) {
        const cells = lines[i].trim().slice(1, -1).split("|").map(c => c.trim());
        if (!cells.every(c => /^:?-+:?$/.test(c))) rows.push(cells);
        i++;
      }
      if (rows.length) {
        html += `<div class="table-wrap"><table><thead><tr>${rows[0].map(c=>`<th>${inline(c)}</th>`).join("")}</tr></thead><tbody>`;
        html += rows.slice(1).map(r=>`<tr>${r.map(c=>`<td>${inline(c)}</td>`).join("")}</tr>`).join("") + "</tbody></table></div>";
      }
      continue;
    }
    if (/^[-*] /.test(line)) {
      const items = [];
      while (i < lines.length && /^[-*] /.test(lines[i].trim())) items.push(lines[i++].trim().slice(2));
      html += `<ul>${items.map(x=>`<li>${inline(x)}</li>`).join("")}</ul>`; continue;
    }
    if (/^\d+\. /.test(line)) {
      const items = [];
      while (i < lines.length && /^\d+\. /.test(lines[i].trim())) items.push(lines[i++].trim().replace(/^\d+\. /,""));
      html += `<ol>${items.map(x=>`<li>${inline(x)}</li>`).join("")}</ol>`; continue;
    }
    if (line.startsWith("### ")) html += `<h3>${inline(line.slice(4))}</h3>`;
    else if (line.startsWith("## ")) html += `<h2>${inline(line.slice(3))}</h2>`;
    else if (line.startsWith("**") && line.endsWith("**")) html += `<div class="formula">${inline(line)}</div>`;
    else html += `<p>${inline(line)}</p>`;
    i++;
  }
  return html;
}

function renderToc() {
  const visible = state.sections.filter(s => !state.query || `${s.title} ${s.content.join(" ")}`.toLowerCase().includes(state.query));
  $("toc").innerHTML = visible.map(s => {
    const index = state.sections.indexOf(s);
    return `<button data-index="${index}" class="${index===state.active?"active":""}"><span>${s.number}</span>${escapeHtml(s.title)}</button>`;
  }).join("");
  $("toc").querySelectorAll("button").forEach(button => button.onclick = () => {
    state.active = Number(button.dataset.index); renderToc(); renderChapter(); closeMenu(); $("manual").scrollIntoView();
  });
}

function renderChapter() {
  const section = state.sections[state.active];
  if (!section) return;
  const previous = state.sections[state.active - 1], next = state.sections[state.active + 1];
  $("chapter").innerHTML = `
    ${state.query ? `<div class="search-result">Resultados filtrados para “${escapeHtml(state.query)}”</div>` : ""}
    <div class="chapter-number">${section.number}</div>
    <p class="eyebrow">CAPÍTULO ${section.number}</p>
    <h1>${escapeHtml(section.title)}</h1>
    <div class="rule-content">${renderContent(section.content)}</div>
    <div class="chapter-nav">
      <button id="previous" ${previous?"":"disabled"}><span>← ANTERIOR</span>${previous?escapeHtml(previous.title):""}</button>
      <button id="next" ${next?"":"disabled"}><span>PRÓXIMO →</span>${next?escapeHtml(next.title):""}</button>
    </div>`;
  if (previous) $("previous").onclick = () => { state.active--; renderToc(); renderChapter(); $("manual").scrollIntoView(); };
  if (next) $("next").onclick = () => { state.active++; renderToc(); renderChapter(); $("manual").scrollIntoView(); };
}

const closeMenu = () => $("sidebar").classList.remove("open");
$("menu").onclick = () => $("sidebar").classList.add("open");
$("close-menu").onclick = closeMenu;
$("explore").onclick = () => $("manual").scrollIntoView({behavior:"smooth"});
$("home").onclick = () => window.scrollTo({top:0,behavior:"smooth"});
$("search").oninput = (event) => { state.query = event.target.value.trim().toLowerCase(); renderToc(); };

fetch("./rules.txt").then(response => response.text()).then(text => {
  let current = null;
  for (const line of text.replace(/\r/g, "").split("\n")) {
    const match = line.match(/^# (\d+)\.\s+(.+)$/);
    if (match) {
      if (current) state.sections.push(current);
      current = { id: slug(match[2]), number: match[1].padStart(2,"0"), title: match[2], content: [] };
    } else if (current) current.content.push(line);
  }
  if (current) state.sections.push(current);
  $("chapter-count").textContent = `${state.sections.length} capítulos`;
  renderToc(); renderChapter();
}).catch(() => $("chapter").innerHTML = '<div class="loading">Não foi possível abrir o manual.</div>');
