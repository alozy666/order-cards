/* طلبيّة العيد: six questions, one at a time, feedback after each answer, then how many of the six and what to do next.
   The right answer is not shown after a wrong one: the pupil goes back to the solid, counts again and repeats.
   No sign-in, no data sent anywhere, nothing stored: everything stays on this page. */
(function () {
  "use strict";
  var G = window.GOAL, ui = G.ui;
  var LET = ["أ", "ب", "ج", "د"];
  var CHECK = '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
  var CROSS = '<svg viewBox="0 0 24 24"><path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/></svg>';
  var ORDER = ["pyramid", "cylinder"], PARTS = ["faces", "edges", "vertices"];
  var $ = function (id) { return document.getElementById(id); };
  var state = { i: 0, answers: [] };
  var calm = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;

  function ar(n) { return String(n).replace(/[0-9]/g, function (d) { return "٠١٢٣٤٥٦٧٨٩"[d]; }); }
  function show(id) {
    ["start", "quiz", "result"].forEach(function (s) { $(s).hidden = s !== id; });
    window.scrollTo(0, 0);
  }
  function text(id, s) { $(id).textContent = s; }

  /* ---------- the voice ----------
     With the recorded clips: one player, so a new sentence stops the one before it, and a button that turns the voice off.
     Without them: the listen button reads the question with the device's own Arabic voice, if it has one. */
  var player = new Audio(), soundOn = true, device = null;
  player.preload = "auto";
  function say(src, always) {
    player.pause();
    if (!G.voice || !src || (!soundOn && !always)) return;
    player.src = src;
    var p = player.play();
    if (p && p.catch) p.catch(function () {});
  }
  function hush() { player.pause(); if ("speechSynthesis" in window) window.speechSynthesis.cancel(); }
  $("sound").hidden = !G.voice;
  $("sound").setAttribute("aria-label", ui.sound);
  $("sound").addEventListener("click", function () {
    soundOn = !soundOn;
    this.setAttribute("aria-pressed", soundOn ? "true" : "false");
    if (!soundOn) player.pause();
  });
  function pickDevice() {
    device = window.speechSynthesis.getVoices().filter(function (v) { return /^ar/i.test(v.lang); })[0] || null;
    $("listen").hidden = !device;
  }
  if (!G.voice) {
    $("listen").hidden = true;
    if ("speechSynthesis" in window) { pickDevice(); window.speechSynthesis.onvoiceschanged = pickDevice; }
  }
  $("listen").addEventListener("click", function () {
    if (G.voice) return say(G.questions[state.i].audio.stem, true);
    if (!device) return;
    window.speechSynthesis.cancel();
    var u = new SpeechSynthesisUtterance($("stem").textContent);
    u.voice = device; u.lang = device.lang; u.rate = 0.85;
    window.speechSynthesis.speak(u);
  });
  /* the welcome sentence: a browser lets a page speak only after a touch, so it plays on arrival when allowed,
     otherwise on the first touch of the welcome screen (the start button goes straight to the first question) */
  var greeted = false;
  if (G.voice && G.hello_audio) {
    player.src = G.hello_audio;
    var first = player.play();
    if (first && first.then) first.then(function () { greeted = true; }, function () {});
    $("start").addEventListener("pointerdown", function (e) {
      if (greeted || e.target.closest("#go")) return;
      greeted = true; say(G.hello_audio);
    });
  }

  /* ---------- start ---------- */
  text("t-kicker", ui.kicker); text("t-title", ui.title); text("t-hello", ui.hello); text("t-steps", ui.steps);
  text("t-start", ui.start); text("t-next", ui.next); text("t-listen", ui.listen); text("t-again", ui.again);
  G.steps.forEach(function (s, k) {
    var li = document.createElement("li");
    li.innerHTML = '<span class="n">' + ar(k + 1) + "</span><span></span>";
    li.lastChild.textContent = s;
    $("steps").appendChild(li);
  });
  ORDER.forEach(function (key) {
    var leg = document.createElement("div");
    leg.className = "leg"; leg.dataset.solid = key;
    leg.innerHTML = '<img src="' + G.solids[key].img + '" alt=""><ol><li></li><li></li><li></li></ol>';
    $("track").appendChild(leg);
  });
  $("go").addEventListener("click", function () { state = { i: 0, answers: [] }; show("quiz"); render(); });

  /* ---------- question ---------- */
  function render() {
    var q = G.questions[state.i], total = G.questions.length;
    $("count").innerHTML = ui.card + " <b>" + ar(state.i + 1) + "</b> " + ui.of + " " + ar(total);
    var legs = $("track").children;
    for (var s = 0; s < legs.length; s++) {
      legs[s].classList.toggle("on", legs[s].dataset.solid === q.solid);
      var dots = legs[s].querySelectorAll("li");
      for (var d = 0; d < dots.length; d++) {
        var at = s * PARTS.length + d;
        dots[d].className = at < state.i ? "done" : at === state.i ? "now" : "";
      }
    }
    text("stem", q.stem);
    var before = $("pic-img").getAttribute("src");
    $("pic-img").src = q.img; $("pic-img").alt = q.alt;
    var box = $("options"); box.innerHTML = "";
    q.options.forEach(function (o, k) {
      var b = document.createElement("button");
      b.type = "button"; b.className = "opt";
      b.innerHTML = '<span class="letter">' + LET[k] + '</span><span class="mark" aria-hidden="true"></span><span class="num">' + o + "</span>";
      b.setAttribute("aria-label", LET[k] + "، " + o);
      b.addEventListener("click", function () { choose(k); });
      box.appendChild(b);
    });
    $("feedback").hidden = true;
    document.body.classList.remove("has-fb");
    var card = $("card");
    card.classList.toggle("swap", before !== q.img);          // the picture lands again only when the solid changes
    card.style.animation = "none"; void card.offsetWidth; card.style.animation = "";
    $("stem").focus({ preventScroll: true });
    say(q.audio.stem);
  }

  function choose(k) {
    var q = G.questions[state.i];
    if (state.answers.length > state.i) return;
    var ok = k === q.correct;
    state.answers.push({ n: q.n, solid: q.solid, part: q.part, chosen: k, ok: ok });
    var opts = $("options").children;
    for (var j = 0; j < opts.length; j++) {
      var b = opts[j];
      b.disabled = true;
      if (j === k) {
        b.classList.add(ok ? "right" : "wrong");
        b.querySelector(".mark").innerHTML = ok ? CHECK : CROSS;
      } else {
        b.classList.add("dim");
      }
    }
    var fb = $("feedback");
    fb.className = "feedback " + (ok ? "is-right" : "is-wrong");
    $("fb-buddy").src = ok ? "img/ui/ulba-joy.webp" : "img/ui/ulba-think.webp";
    text("fb-text", ok ? q.right : q.wrong[String(k)]);
    text("t-next", state.i === G.questions.length - 1 ? ui.finish : ui.next);
    fb.hidden = false;
    document.body.classList.add("has-fb");
    // on a phone the feedback is a panel fixed to the bottom of the screen: no scrolling needed
    if (getComputedStyle(fb).position !== "fixed") fb.scrollIntoView({ behavior: calm ? "auto" : "smooth", block: "end" });
    $("next").focus({ preventScroll: true });
    say(ok ? q.audio.right : q.audio.wrong[String(k)]);
  }

  $("next").addEventListener("click", function () {
    if (state.answers.length <= state.i) return;
    hush();
    if (state.i < G.questions.length - 1) { state.i += 1; render(); window.scrollTo(0, 0); }
    else result();
  });

  /* ---------- result: the objective is reached with all six, and only then ---------- */
  function result() {
    var right = state.answers.filter(function (a) { return a.ok; }).length;
    var r = G.results.filter(function (x) { return right >= x.from && right <= x.to; })[0];
    var won = right === G.questions.length;
    text("r-score-label", ui.score); text("r-score", ar(right)); text("r-of", ui.outof);
    text("r-say", r.text);
    $("r-buddy").src = "img/ui/ulba-" + r.pose + ".webp";
    $("glory").classList.toggle("won", won);
    var marks = $("marks"); marks.innerHTML = "";
    ORDER.forEach(function (key) {
      var mine = state.answers.filter(function (a) { return a.solid === key; });
      var card = document.createElement("div");
      card.className = "mark-card" + (mine.every(function (a) { return a.ok; }) ? "" : " miss");
      var img = document.createElement("img"); img.src = G.solids[key].img; img.alt = "";
      var h = document.createElement("h3"); h.textContent = G.solids[key].name;
      var ul = document.createElement("ul");
      mine.forEach(function (a) {
        var li = document.createElement("li");
        var name = document.createElement("span"); name.textContent = G.parts[a.part];
        var m = document.createElement("span"); m.className = "m " + (a.ok ? "y" : "n"); m.innerHTML = a.ok ? CHECK : CROSS;
        m.setAttribute("role", "img"); m.setAttribute("aria-label", a.ok ? ui.yes : ui.no);
        li.appendChild(name); li.appendChild(m); ul.appendChild(li);
      });
      card.appendChild(img); card.appendChild(h); card.appendChild(ul); marks.appendChild(card);
    });
    document.body.classList.remove("has-fb");
    show("result");
    say(r.audio);
    if (won) confetti();
  }
  $("again").addEventListener("click", function () { hush(); stopConfetti(); show("start"); });

  /* ---------- paper confetti for a full score (the workshop's colours; none of the three concept colours) ---------- */
  var raf = 0;
  function stopConfetti() { cancelAnimationFrame(raf); $("confetti").style.display = "none"; }
  function confetti() {
    if (calm) return;
    var c = $("confetti"), x = c.getContext("2d"), dpr = Math.min(window.devicePixelRatio || 1, 2);
    var W = c.width = window.innerWidth * dpr, H = c.height = window.innerHeight * dpr;
    var colours = ["#F6C453", "#FFF4E0", "#C2413B", "#14806F", "#FFE9A8", "#E3BE8C"];
    var bits = [], n = Math.min(170, Math.round(window.innerWidth / 5) + 60);
    for (var i = 0; i < n; i++) {
      bits.push({ x: Math.random() * W, y: -Math.random() * H * 0.9 - 20, w: (7 + Math.random() * 9) * dpr, h: (4 + Math.random() * 6) * dpr,
        vx: (Math.random() - 0.5) * 1.6 * dpr, vy: (2.2 + Math.random() * 3.2) * dpr, a: Math.random() * 6.3, va: (Math.random() - 0.5) * 0.24,
        sway: Math.random() * 6.3, col: colours[i % colours.length], round: i % 5 === 0 });
    }
    c.style.display = "block";
    var t0 = performance.now();
    cancelAnimationFrame(raf);
    (function frame(now) {
      var t = (now - t0) / 1000, alive = 0;
      x.clearRect(0, 0, W, H);
      x.globalAlpha = t > 5 ? Math.max(0, 1 - (t - 5) / 1.5) : 1;
      for (var i = 0; i < bits.length; i++) {
        var b = bits[i];
        b.sway += 0.05; b.x += b.vx + Math.sin(b.sway) * 0.9 * dpr; b.y += b.vy; b.a += b.va;
        if (b.y < H + 30) alive++;
        x.save(); x.translate(b.x, b.y); x.rotate(b.a); x.scale(1, Math.cos(b.sway * 1.7)); x.fillStyle = b.col;
        if (b.round) { x.beginPath(); x.arc(0, 0, b.h * 0.7, 0, 6.3); x.fill(); } else x.fillRect(-b.w / 2, -b.h / 2, b.w, b.h);
        x.restore();
      }
      if (alive && t < 6.5) raf = requestAnimationFrame(frame); else stopConfetti();
    })(t0);
  }
})();
