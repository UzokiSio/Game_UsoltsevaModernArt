/* =====================================================================
   ЭТАП 3. Блоки-слова падают в контейнеры по частям речи.
   У каждого слова своё случайное время жизни (DIFFS[...].life): не успели -
   слово рассыпается на пиксели. Чем меньше осталось времени -
   тем прозрачнее блок. Пока блок держат мышью, таймер стоит, после
   отпускания идёт дальше. Перенесённый блок падает вниз по прямой.
   ===================================================================== */
function makeLevel3() {
  const posList = ["n", "v", "a", "r", "c"].slice(0, DIFFS[diffKey].cats);
  const speedMul = DIFFS[diffKey].speed;
  const FALL_MIN = 28 * speedMul;
  const FALL_RANGE = 36 * speedMul;
  const SIDE_ENTER = 1.5; /* блок сбоку летит так, чтобы целиком показаться не дольше чем за столько секунд */
  const MIN_OPACITY = 0.25;
  const CHIP_LIFE = 6000;
  const CHIP_FADE = 400;

  let bins = [];
  let blocks = [];
  let queue = [];
  let spawnTimer = 0;
  let caught = 0;
  let total = 0;
  let drag = null;
  let field = null;
  let binsBox = null;

  function start() {
    bins = [];
    blocks = [];
    caught = 0;
    drag = null;
    let text = "Блоки-слова падают сверху. Направьте каждое слово в контейнер с его частью речи.";
    if (diffKey === "easy") text += " В контейнерах написаны примеры.";
    $("question-text").textContent = text;

    field = el("div", "field");
    stage.appendChild(field);
    binsBox = el("div", "bins");
    posList.forEach((pos) => {
      const box = el("div", "bin");
      box.appendChild(el("span", "bin-pos", POS_TITLES[pos]));
      if (diffKey === "easy") box.appendChild(el("span", "bin-example", "напр.: " + POS_EXAMPLES[pos]));
      const chips = el("div", "bin-chips");
      box.appendChild(chips);
      binsBox.appendChild(box);
      bins.push({ el: box, chips, pos });
    });
    field.appendChild(binsBox);

    const used = [];
    queue = [];
    posList.forEach((pos) => {
      wordsFor(pos, diffKey, 2, used).forEach((w) => {
        used.push(w);
        queue.push({ word: w, pos });
      });
    });
    queue = shuffle(queue);
    total = queue.length;
    spawnTimer = 0.4;
  }

  function spawn() {
    const info = queue.shift();
    const node = el("div", "float-item", info.word);
    node.dataset.pos = info.pos;
    node.style.opacity = "1";
    field.appendChild(node);
    const b = { el: node, info, state: "fall" };
    b.w = node.offsetWidth;
    b.h = node.offsetHeight;
    b.vy = FALL_MIN + rand(FALL_RANGE);
    b.vx = 0;
    b.entered = false; /* таймер пойдёт, когда блок целиком окажется на поле */

    const side = rand(3);
    if (side === 0) {
      b.x = rand(Math.max(1, field.clientWidth - b.w));
      b.y = -b.h;
    } else {
      b.y = rand(Math.max(1, Math.round(field.clientHeight * 0.3)));
      b.vx = (side === 1 ? 1 : -1) * Math.max(30 + rand(40), b.w / SIDE_ENTER);
      b.x = side === 1 ? -b.w : field.clientWidth;
    }

    b.ttl0 = wordLife();
    b.ttl = b.ttl0;
    place(b);
    node.addEventListener("pointerdown", (e) => grab(b, e));
    blocks.push(b);
  }

  function place(b) {
    b.el.style.transform = "translate(" + b.x + "px," + b.y + "px)";
  }

  function grab(b, e) {
    if (!active() || b.state !== "fall" || drag) return;
    e.preventDefault();
    const fr = field.getBoundingClientRect();
    drag = { b, dx: e.clientX - fr.left - b.x, dy: e.clientY - fr.top - b.y };
    b.state = "drag";
    b.el.classList.add("dragging");
    b.el.style.opacity = "1";
  }

  /* время слова вышло: рассыпается на пиксели, слово возвращается в очередь */
  function lose(b) {
    b.state = "lost";
    const fr = field.getBoundingClientRect();
    FX.crumble(b.el, { left: fr.left, top: fr.top, right: fr.right, bottom: binsBox.getBoundingClientRect().top });
    b.el.remove();
    penalty(
      b.x + b.w / 2,
      b.y - 10,
      diffKey === "hard" ? "" : "Слово «" + b.info.word + "» пропало: время вышло. Оно упадёт снова.",
      0.5
    );
    queue.push(b.info);
  }

  function move(e) {
    if (!drag) return;
    const b = drag.b;
    b.vx = 0; /* блок перенесли: дальше он падает только вниз */
    const fr = field.getBoundingClientRect();
    b.x = Math.max(0, Math.min(e.clientX - fr.left - drag.dx, fr.width - b.w));
    b.y = Math.max(-b.h, Math.min(e.clientY - fr.top - drag.dy, fr.height - b.h));
    place(b);
    const near = binUnder(b);
    bins.forEach((bin, k) => bin.el.classList.toggle("over", k === near));
  }

  function up() {
    if (!drag) return;
    const b = drag.b;
    drag = null;
    bins.forEach((bin) => bin.el.classList.remove("over"));
    if (b.state === "drag") {
      b.state = "fall";
      b.el.classList.remove("dragging");
    }
  }

  function binUnder(b) {
    const cx = b.x + b.w / 2;
    let best = 0;
    let bestDist = Infinity;
    bins.forEach((bin, k) => {
      const center = binsBox.offsetLeft + bin.el.offsetLeft + bin.el.offsetWidth / 2;
      const dist = Math.abs(cx - center);
      if (dist < bestDist) {
        bestDist = dist;
        best = k;
      }
    });
    return best;
  }

  function landing(b) {
    const bin = bins[binUnder(b)];
    if (bin.pos === b.info.pos) {
      b.state = "in";
      caught++;
      const chip = el("span", "bin-chip", b.info.word);
      bin.chips.appendChild(chip);
      setTimeout(() => {
        chip
          .animate([{ opacity: 1 }, { opacity: 0 }], { duration: CHIP_FADE, fill: "forwards" })
          .finished.then(() => chip.remove());
      }, CHIP_LIFE);
      b.el.remove();
      reward(b.x + b.w / 2, b.y - 20);
      setStatus("«" + b.info.word + "» - " + POS_TITLES[b.info.pos].toLowerCase() + ". Верно!");
      if (caught === total) questionDone();
    } else {
      b.state = "bad";
      b.el.classList.add("bad");
      penalty(
        b.x + b.w / 2,
        b.y - 20,
        diffKey === "hard" ? "" : "«" + b.info.word + "» - это " + POS_TITLES[b.info.pos].toLowerCase() + ". Слово упадёт снова."
      );
      setTimeout(() => b.el.remove(), 500);
      queue.push(b.info);
    }
  }

  function update(dt) {
    if (!field) return;
    spawnTimer -= dt;
    if (queue.length > 0 && spawnTimer <= 0) {
      spawn();
      spawnTimer = 2.3 + Math.random() * 0.8;
    }
    const floor = field.clientHeight - binsBox.offsetHeight;
    blocks.forEach((b) => {
      if (b.state !== "fall") return;
      const W = field.clientWidth;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (!b.entered) {
        b.entered = b.y >= 0 && b.x >= 0 && b.x <= W - b.w;
      } else if (b.x < 0 || b.x > W - b.w) {
        b.x = Math.max(0, Math.min(b.x, W - b.w));
        b.vx = -b.vx;
      }
      place(b);
      if (b.y + b.h >= floor) return landing(b);
      if (b.entered) {
        b.ttl -= dt;
        const ratio = Math.max(0, b.ttl / b.ttl0);
        b.el.style.opacity = String(MIN_OPACITY + (1 - MIN_OPACITY) * ratio);
        if (b.ttl <= 0) lose(b);
      }
    });
  }

  return { start, update, move, up, destroy() { drag = null; } };
}