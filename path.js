/* The assessment of a path (one page for each of the three paths, one data file each): five questions, one at a
   time, feedback after each answer, then how many of the five, the part of the activity to go back to (a station of
   the game, a task of the tour, a step of the WebAR activity), and after a pass (four of the five) the place to go
   next in the book.
   The right answer is not shown after a wrong one: the pupil goes back to the activity, tries again and repeats.
   No sign-in, no data sent anywhere, nothing stored: everything stays on this page. */
(function () {
  "use strict";
  var P = window.PATH, ui = P.ui;
  var LET = ["أ", "ب", "ج", "د"];
  var CHECK = '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
  var CROSS = '<svg viewBox="0 0 24 24"><path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/></svg>';
  // the sign of each part. The third path: something that rolls, a riddle, two things side by side; the other pages bring their own
  var GLYPH = {
    roll: '<svg viewBox="0 0 24 24"><circle cx="14.5" cy="12" r="6.5"/><path d="M2.5 8h3.5M1.5 12h3.5M2.5 16h3.5"/></svg>',
    riddle: "؟",
    compare: '<svg viewBox="0 0 24 24"><circle cx="8.5" cy="12" r="5.8"/><circle cx="15.5" cy="12" r="5.8"/></svg>'
  };
  var $ = function (id) { return document.getElementById(id); };
  var state = { i: 0, answers: [] };
  var calm = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;

  function ar(n) { return String(n).replace(/[0-9]/g, function (d) { return "٠١٢٣٤٥٦٧٨٩"[d]; }); }
  function show(id) {
    ["start", "quiz", "result"].forEach(function (s) { $(s).hidden = s !== id; });
    window.scrollTo(0, 0);
  }
  function text(id, s) { $(id).textContent = s; }
  // digits stay in the book's style but a little larger, so the small ٠ is not missed
  function digits(id, s) {
    var box = $(id); box.innerHTML = "";
    s.split(/([٠-٩]+)/).forEach(function (part, k) {
      if (!part) return;
      if (k % 2) { var d = document.createElement("b"); d.className = "d"; d.textContent = part; box.appendChild(d); }
      else box.appendChild(document.createTextNode(part));
    });
  }
  var ICON = {};
  P.groups.forEach(function (g) { ICON[g.key] = g.glyph || GLYPH[g.key] || ""; });
  function glyph(key) { var g = document.createElement("span"); g.className = "glyph"; g.setAttribute("aria-hidden", "true"); g.innerHTML = ICON[key]; return g; }
  function of(group) { return P.questions.filter(function (q) { return q.group === group; }); }

  /* ---------- the voice ----------
     With the recorded clips: one player, so a new sentence stops the one before it, and a button that turns the voice off.
     Without them: the listen button reads the question with the device's own Arabic voice, if it has one. */
  var player = new Audio(), soundOn = true, device = null;
  player.preload = "auto";
  function say(src, always) {
    player.pause();
    if (!P.voice || !src || (!soundOn && !always)) return;
    player.src = src;
    var p = player.play();
    if (p && p.catch) p.catch(function () {});
  }
  function hush() { player.pause(); if ("speechSynthesis" in window) window.speechSynthesis.cancel(); }
  $("sound").hidden = !P.voice;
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
  if (!P.voice) {
    $("listen").hidden = true;
    if ("speechSynthesis" in window) { pickDevice(); window.speechSynthesis.onvoiceschanged = pickDevice; }
  }
  $("listen").addEventListener("click", function () {
    if (P.voice) return say(P.questions[state.i].audio.stem, true);
    if (!device) return;
    window.speechSynthesis.cancel();
    var u = new SpeechSynthesisUtterance($("stem").textContent);
    u.voice = device; u.lang = device.lang; u.rate = 0.85;
    window.speechSynthesis.speak(u);
  });
  /* the welcome sentence: a browser lets a page speak only after a touch, so it plays on arrival when allowed,
     otherwise on the first touch of the welcome screen (the start button goes straight to the first question) */
  var greeted = false;
  if (P.voice && P.hello_audio) {
    player.src = P.hello_audio;
    var first = player.play();
    if (first && first.then) first.then(function () { greeted = true; }, function () {});
    $("start").addEventListener("pointerdown", function (e) {
      if (greeted || e.target.closest("#go")) return;
      greeted = true; say(P.hello_audio);
    });
  }

  /* ---------- start ---------- */
  text("t-kicker", ui.kicker); text("t-title", ui.title); text("t-hello", ui.hello); text("t-steps", ui.steps);
  text("t-start", ui.start); text("t-next", ui.next); text("t-listen", ui.listen); text("t-again", ui.again);
  P.steps.forEach(function (s, k) {
    var li = document.createElement("li");
    li.innerHTML = '<span class="n">' + ar(k + 1) + "</span><span></span>";
    li.lastChild.textContent = s;
    $("steps").appendChild(li);
  });
  P.groups.forEach(function (g) {
    var leg = document.createElement("div"), ol = document.createElement("ol"), n = of(g.key).length;
    leg.className = "leg"; leg.dataset.group = g.key; leg.style.setProperty("--n", n);
    for (var k = 0; k < n; k++) ol.appendChild(document.createElement("li"));
    leg.appendChild(glyph(g.key)); leg.appendChild(ol);
    $("track").appendChild(leg);
  });
  // a part with two questions gets a wider place on the bar than a part with one
  $("track").style.gridTemplateColumns = P.groups.map(function (g) { return of(g.key).length > 1 ? "1.55fr" : "1fr"; }).join(" ");
  $("go").addEventListener("click", function () { state = { i: 0, answers: [] }; show("quiz"); render(); });

  /* ---------- question ---------- */
  function preload(i) {
    var q = P.questions[i];
    if (!q) return;
    [q.img, q.hidden && q.hidden.img].concat(q.options.map(function (o) { return o.img; })).forEach(function (src) { if (src) { var im = new Image(); im.src = src; } });
  }

  function render() {
    var q = P.questions[state.i], total = P.questions.length;
    $("count").innerHTML = ui.card + " <b>" + ar(state.i + 1) + "</b> " + ui.of + " " + ar(total);
    var legs = $("track").children, at = 0;
    for (var s = 0; s < legs.length; s++) {
      legs[s].classList.toggle("on", legs[s].dataset.group === q.group);
      var dots = legs[s].querySelectorAll("li");
      for (var d = 0; d < dots.length; d++, at++) dots[d].className = at < state.i ? "done" : at === state.i ? "now" : "";
    }
    digits("stem", q.stem);
    $("pic").hidden = !q.img;
    $("pic").className = "pic" + (q.frame ? " frame" : "") + (q.tall ? " tall" : "");
    if (q.img) { $("pic-img").src = q.img; $("pic-img").alt = q.alt; }
    var stage = $("stage");                                   // only the page of the third path has one
    if (stage) {
      stage.hidden = !q.hidden;
      stage.classList.remove("open");
      if (q.hidden) {
        $("stage-img").src = q.hidden.img; $("stage-img").alt = "";
        stage.setAttribute("role", "img"); stage.setAttribute("aria-label", ui.curtain);
      }
    }
    var box = $("options"); box.innerHTML = "";
    box.className = "options " + q.layout;
    q.options.forEach(function (o, k) {
      var b = document.createElement("button");
      b.type = "button"; b.className = "opt";
      var inner = '<span class="letter">' + LET[k] + '</span><span class="mark" aria-hidden="true"></span>';
      inner += o.img ? '<img src="' + o.img + '" alt="">' : o.num ? '<span class="num"></span>' : '<span class="txt"></span>';
      b.innerHTML = inner;
      if (o.text) b.querySelector(".txt").textContent = o.text;
      if (o.num) b.querySelector(".num").textContent = o.num;
      b.setAttribute("aria-label", LET[k] + "، " + (o.text || o.num || o.alt));
      b.addEventListener("click", function () { choose(k); });
      box.appendChild(b);
    });
    $("feedback").hidden = true;
    document.body.classList.remove("has-fb");
    var card = $("card");
    card.style.animation = "none"; void card.offsetWidth; card.style.animation = "";
    $("stem").focus({ preventScroll: true });
    preload(state.i + 1);
    say(q.audio.stem);
  }

  function choose(k) {
    var q = P.questions[state.i];
    if (state.answers.length > state.i) return;
    var ok = k === q.correct;
    state.answers.push({ n: q.n, group: q.group, chosen: k, ok: ok });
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
    if (ok && q.hidden) {                                    // the curtain opens on the hidden solid, and only now
      $("stage").classList.add("open");
      $("stage").setAttribute("aria-label", q.hidden.alt);
    }
    var fb = $("feedback");
    fb.className = "feedback " + (ok ? "is-right" : "is-wrong");
    $("fb-buddy").src = ok ? "img/ui/ulba-joy.webp" : "img/ui/ulba-think.webp";
    digits("fb-text", ok ? q.right : q.wrong[String(k)]);
    text("t-next", state.i === P.questions.length - 1 ? ui.finish : ui.next);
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
    if (state.i < P.questions.length - 1) { state.i += 1; render(); window.scrollTo(0, 0); }
    else result();
  });

  /* ---------- result ---------- */
  function result() {
    var right = state.answers.filter(function (a) { return a.ok; }).length;
    var r = P.results.filter(function (x) { return right >= x.from && right <= x.to; })[0];
    text("r-score-label", ui.score); text("r-score", ar(right)); text("r-of", ui.outof);
    text("r-say", r.text);
    $("r-buddy").src = "img/ui/ulba-" + r.pose + ".webp";
    $("glory").classList.toggle("won", r.pass);
    var marks = $("marks"); marks.innerHTML = "";
    P.groups.forEach(function (g) {
      var mine = state.answers.filter(function (a) { return a.group === g.key; });
      var miss = !mine.every(function (a) { return a.ok; });
      var card = document.createElement("div");
      card.className = "mark-card" + (miss ? " miss" : "");
      var h = document.createElement("h3"); h.textContent = g.name;
      var ul = document.createElement("ul");
      mine.forEach(function (a) {
        var li = document.createElement("li");
        var name = document.createElement("span"); name.textContent = ui.card + " " + ar(a.n);
        var m = document.createElement("span"); m.className = "m " + (a.ok ? "y" : "n"); m.innerHTML = a.ok ? CHECK : CROSS;
        m.setAttribute("role", "img"); m.setAttribute("aria-label", a.ok ? ui.yes : ui.no);
        li.appendChild(name); li.appendChild(m); ul.appendChild(li);
      });
      card.appendChild(glyph(g.key)); card.appendChild(h); card.appendChild(ul);
      if (miss && !r.pass) {                                 // the part of the activity to do again, by its own words (only when the pupil goes back)
        var redo = document.createElement("p"); redo.className = "redo";
        var b = document.createElement("b"); b.textContent = ui.redo;
        redo.appendChild(b); redo.appendChild(document.createTextNode(g.step));
        card.appendChild(redo);
      }
      marks.appendChild(card);
    });
    $("r-next").hidden = !r.pass;
    if (r.pass) {
      $("r-next-img").src = P.next.img;
      text("r-next-label", ui.after); text("r-next-name", P.next.name);
      $("r-goto").innerHTML = "";
      $("r-goto").appendChild(document.createTextNode(ui.goto + " "));
      var qn = document.createElement("q"); qn.textContent = P.next.name; $("r-goto").appendChild(qn);
    }
    document.body.classList.remove("has-fb");
    show("result");
    say(r.audio);
    if (r.pass) confetti();
  }
  $("again").addEventListener("click", function () { hush(); stopConfetti(); show("start"); });

  /* ---------- paper confetti for a pass (the workshop's colours; none of the three concept colours) ---------- */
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
