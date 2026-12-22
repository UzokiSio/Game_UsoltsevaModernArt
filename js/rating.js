/* Страница рейтинга: данные берём из хранилища, их сохранила игра */
const users = store.get(KEYS.users, {});
const games = store.get(KEYS.games, []);
const last = games.find((g) => g.id === store.get(KEYS.last, null)) || null;
const player = last ? last.name : store.get(KEYS.player, "");

function addRow(tbody, cells, cls) {
  const tr = el("tr", cls || "");
  cells.forEach((c) => tr.appendChild(el("td", "", String(c))));
  tbody.appendChild(tr);
}


/* Последняя попытка */
if (last) {
  document.getElementById("last-block").hidden = false;
  document.getElementById("last-title").textContent = last.name + ": этап " + last.level + (last.mode === "snake" ? " (змейка)" : "") + (last.passed ? " пройден" : " не пройден");
  const lastText = document.getElementById("last-text");
  lastText.textContent = "Сложность: ";
  lastText.appendChild(diffBadge(last.diff));
  lastText.appendChild(document.createTextNode(" Баллы за попытку: " + last.score + ". Время: " + last.seconds + " с."));
}

/* Таблица лидеров: по умолчанию сумма лучших результатов по этапам, порядок можно менять */
const topBody = document.querySelector("#top-table tbody");
const sorters = {
  total: (x, y) => y.total - x.total,
  1: (x, y) => y.best[1] - x.best[1] || y.total - x.total,
  2: (x, y) => y.best[2] - x.best[2] || y.total - x.total,
  3: (x, y) => y.best[3] - x.best[3] || y.total - x.total,
  name: (x, y) => x.name.localeCompare(y.name, "ru"),
};
const allPlayers = Object.keys(users).map((n) => ({ name: n, best: users[n].best, total: totalScore(users[n]) }));
if (allPlayers.length === 0) {
  document.getElementById("top-empty").hidden = false;
  document.getElementById("top-table").hidden = true;
  document.getElementById("sort-by").parentElement.hidden = true;
}
function renderTop() {
  topBody.innerHTML = "";
  const key = document.getElementById("sort-by").value;
  allPlayers
    .slice()
    .sort(sorters[key])
    .slice(0, 10)
    .forEach((u, i) => {
      addRow(topBody, [i + 1, u.name, u.best[1], u.best[2], u.best[3], u.total], u.name === player ? "me" : "");
    });
}
document.getElementById("sort-by").addEventListener("change", renderTop); /* событие: смена порядка */
renderTop();

/* История игрока */
const mine = games.filter((g) => g.name === player).reverse();
if (player && mine.length > 0) {
  document.getElementById("history-block").hidden = false;
  document.getElementById("history-title").textContent = "Попытки игрока " + player;
  const body = document.querySelector("#history-table tbody");
  mine.forEach((g) => {
    addRow(body, [formatDate(g.date), g.level + (g.mode === "snake" ? " (змейка)" : ""), "", g.score, g.passed ? "Пройден" : "Не пройден"]);
    body.lastChild.children[2].appendChild(diffBadge(g.diff)); /* обозначение сложности */
  });
}

/* Кнопки */
document.getElementById("play").addEventListener("click", (e) => {
  if (!store.get(KEYS.player, "")) {
    e.preventDefault();
    location.href = "index.html";
  }
});
document.getElementById("newname").addEventListener("click", () => {
  store.set(KEYS.player, "");
  store.set(KEYS.session, null);
});
document.getElementById("restart").addEventListener("click", () => {
  const name = store.get(KEYS.player, "");
  if (!name) {
    location.href = "index.html";
    return;
  }
  const u = getUser(name);
  u.unlocked = 1;
  saveUser(name, u);
  store.set(KEYS.session, null); /* игра с начала: открываем список этапов, а не прерванный этап */
  location.href = "game.html";
});
document.getElementById("clear").addEventListener("click", () => {
  if (confirm("Удалить рейтинг и историю всех игроков?")) {
    store.set(KEYS.users, {});
    store.set(KEYS.games, []);
    store.set(KEYS.last, null);
    store.set(KEYS.session, null);
    location.reload();
  }
});
