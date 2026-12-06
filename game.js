"use strict";
const $ = id => document.getElementById(id);

function restore() {
  const empty = { date: today, mode: "classic", rounds: {} };
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    if (saved?.date !== today || !Object.hasOwn(modes, saved.mode)) return empty;
    empty.mode = saved.mode;
    for (const mode of Object.keys(modes)) {
      const r = saved.rounds?.[mode];
      if (!r || !eligible(mode).some(h => h.key === r.target) || !Array.isArray(r.guesses)) continue;
      const round = { target: r.target, guesses: [], daily: r.daily === true };
      for (const key of r.guesses) submitGuess(round, key);
      empty.rounds[mode] = round;
    }
  } catch { /* Private browsing can disable storage. */ }
  return empty;
}
const state = restore();
function save() {
  try { localStorage.setItem(storageKey, JSON.stringify(state)); } catch { /* The round still works in memory. */ }
}
function node(tag, text, cls) {
  const el = document.createElement(tag);
  if (text !== undefined) el.textContent = text;
  if (cls) el.className = cls;
  return el;
}
function picture(hero, folder = "heroes") {
  const img = node("img");
  img.src = "assets/" + folder + "/" + hero.key + ".png";
  img.alt = "";
  return img;
}

let matches = [], active = -1;
let englishQuoteRound;
function closeOptions() {
  matches = [];
  active = -1;
  $("options").hidden = true;
  $("query").setAttribute("aria-expanded", "false");
  $("query").removeAttribute("aria-activedescendant");
}
function choose(hero) {
  const round = state.rounds[state.mode];
  if (!submitGuess(round, hero.key)) {
    $("message").textContent = "Этот герой уже есть в истории.";
    return;
  }
  $("query").value = "";
  render();
  if (round.target === hero.key) $("next").focus();
  else {
    $("message").textContent = hero.name + " — мимо. Можно пробовать дальше.";
    $("query").focus();
  }
}
function normalize(s) { return s.toLowerCase().replace(/[^a-zа-яё0-9]/gu, ""); }
function suggestions() {
  closeOptions();
  const q = normalize($("query").value);
  if (!q) return;
  const guesses = state.rounds[state.mode].guesses;
  matches = HEROES.filter(h => !guesses.includes(h.key) &&
    [h.name, h.key, ...(h.aliases || [])].some(name => normalize(name).includes(q)));
  matches.sort((a, b) => Number(normalize(b.name).startsWith(q)) - Number(normalize(a.name).startsWith(q)));
  const list = $("options");
  list.replaceChildren();
  if (!matches.length) list.append(node("div", "Герой не найден среди оставшихся", "option"));
  matches.forEach((hero, i) => {
    const option = node("div", undefined, "option");
    option.id = "option-" + i;
    option.setAttribute("role","option");
    option.setAttribute("aria-selected","false");
    option.append(picture(hero), hero.name);
    option.onmousedown = e => e.preventDefault();
    option.onclick = () => choose(hero);
    list.append(option);
  });
  list.hidden = false;
  $("query").setAttribute("aria-expanded","true");
}
function drawClue(hero, round, won) {
  const clue = $("clue");
  clue.replaceChildren();
  clue.hidden = state.mode === "classic";
  if (state.mode === "quote") {
    const quote = node("blockquote");
    quote.id = "quote-text";
    quote.setAttribute("aria-live", "polite");
    const toggle = node("button", undefined, "quiet quote-language");
    toggle.type = "button";
    toggle.hidden = !hero.quoteRu;
    toggle.setAttribute("aria-controls", quote.id);
    function updateQuote() {
      const russian = hero.quoteRu && englishQuoteRound !== round;
      quote.lang = russian ? "ru" : "en";
      quote.textContent = "«" + (russian ? hero.quoteRu : hero.quote) + "»";
      toggle.textContent = russian ? "Показать оригинал" : "Показать перевод";
    }
    toggle.onclick = () => {
      englishQuoteRound = englishQuoteRound === round ? undefined : round;
      updateQuote();
    };
    updateQuote();
    clue.append(quote, toggle);
  }
  if (state.mode === "ability") {
    const img = picture(hero, "abilities");
    img.alt = "Иконка загаданной способности";
    img.className = "ability";
    clue.append(img);
    if (won) clue.append(hero.ability);
  }
  if (state.mode === "portrait") {
    const crop = node("div", undefined, "crop");
    const img = picture(hero);
    img.alt = "Фрагмент портрета загаданного героя";
    img.style.transform = "scale(" + (won ? 1 : Math.max(1, 4 - round.guesses.length * 0.4)) + ")";
    crop.append(img);
    clue.append(crop);
  }
}
function drawBoard(round, answer) {
  const board = $("board");
  board.replaceChildren();
  if (!round.guesses.length) {
    board.append(node("p", "Здесь появится твоя первая попытка.", "empty"));
    return;
  }
  const table = node("table");
  const header = table.createTHead().insertRow();
  const classic = state.mode === "classic";
  const headings = classic ? ["Герой", ...classicHeadings] : ["Герой", "Результат"];
  for (const title of headings) header.append(node("th", title));
  const body = table.createTBody();
  for (const key of [...round.guesses].reverse()) {
    const hero = byKey.get(key);
    const row = body.insertRow();
    const name = node("span", undefined, "guess-name");
    name.append(picture(hero), hero.name);
    row.insertCell().append(name);
    const cells = classic ? compare(hero, answer) : [[key === answer.key ? "Угадано" : "Мимо", key === answer.key ? "yes" : "no"]];
    for (const [value, match, mark] of cells) {
      const sign = mark || { yes: "✓", some: "≈", no: "×" }[match];
      const badge = node("span", sign + " " + value, "cell " + match);
      if (sign === "↑" || sign === "↓") badge.title = sign === "↑" ? "Загаданный герой вышел позже" : "Загаданный герой вышел раньше";
      row.insertCell().append(badge);
    }
  }
  board.append(table);
}
function render() {
  const mode = state.mode;
  const round = state.rounds[mode] ||= freshRound(mode);
  const hero = byKey.get(round.target);
  const won = round.guesses.includes(hero.key);
  closeOptions();
  document.querySelectorAll("[data-mode]").forEach(button => button.setAttribute("aria-pressed", String(button.dataset.mode === mode)));
  $("round-kind").textContent = round.daily ? "Герой дня" : "Свободный раунд";
  $("prompt").textContent = won ? "Угадано! Это " + hero.name : modes[mode];
  $("count").textContent = round.guesses.length;
  $("form").hidden = won;
  $("next").hidden = !won;
  $("starters").hidden = round.guesses.length > 0;
  $("message").textContent = won ? "Победа! Попыток: " + round.guesses.length + "." : "";
  $("legend").hidden = mode !== "classic";
  drawClue(hero, round, won);
  drawBoard(round, hero);
  save();
}

document.querySelectorAll("[data-mode]").forEach(button => button.onclick = () => {
  state.mode = button.dataset.mode;
  $("query").value = "";
  render();
});
$("query").oninput = () => { $("message").textContent = ""; suggestions(); };
$("query").onkeydown = event => {
  if (event.key === "Escape") return closeOptions();
  if (!["ArrowDown","ArrowUp"].includes(event.key) || !matches.length) return;
  event.preventDefault();
  const step = event.key === "ArrowDown" ? 1 : -1;
  active = active < 0 ? (step === 1 ? 0 : matches.length - 1) : (active + step + matches.length) % matches.length;
  const list = $("options");
  Array.from(list.children).forEach((el,i) => el.setAttribute("aria-selected", String(i === active)));
  $("query").setAttribute("aria-activedescendant", list.children[active].id);
  list.children[active].scrollIntoView({block:"nearest"});
};
$("form").onsubmit = event => {
  event.preventDefault();
  const q = normalize($("query").value);
  const exact = q && HEROES.find(h => [h.name,h.key,...(h.aliases || [])].some(name => normalize(name) === q));
  const hero = matches[active] || exact || (matches.length === 1 && matches[0]);
  if (hero) choose(hero);
  else {
    $("message").textContent = "Выбери героя из списка или введи его полное имя.";
    $("query").focus();
  }
};
document.addEventListener("click", event => { if (!$("form").contains(event.target)) closeOptions(); });
$("form").onfocusout = event => { if (!$("form").contains(event.relatedTarget)) closeOptions(); };
$("next").onclick = () => {
  state.rounds[state.mode] = freshRound(state.mode, state.rounds[state.mode].target);
  render();
  $("query").focus();
};
$("help").onclick = () => $("rules").showModal();
for (const key of ["pudge","antimage","invoker","crystal_maiden"]) {
  const hero = byKey.get(key);
  const button = node("button");
  button.append(picture(hero), hero.name);
  button.onclick = () => choose(hero);
  $("picks").append(button);
}
render();
