/* بطاقات الطلبيات: one question at a time, feedback after each answer, score out of 100 and the path.
   No sign-in, no data sent anywhere, nothing stored: everything stays on this page. */
(function () {
  "use strict";
  var Q = window.QUIZ, ui = Q.ui;
  var LET = ["أ", "ب", "ج", "د"];
  var CHECK = '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
  var CROSS = '<svg viewBox="0 0 24 24"><path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/></svg>';
  var $ = function (id) { return document.getElementById(id); };
  var state = { i: 0, answers: [] };
  var voice = null;

  function ar(n) { return String(n).replace(/[0-9]/g, function (d) { return "٠١٢٣٤٥٦٧٨٩"[d]; }); }
  function show(id) {
    ["start", "quiz", "result"].forEach(function (s) { $(s).hidden = s !== id; });
    window.scrollTo(0, 0);
  }
  function text(id, s) { $(id).textContent = s; }

  /* ---------- start ---------- */
  text("t-kicker", ui.kicker); text("t-title", ui.title); text("t-hello", ui.hello); text("t-steps", ui.steps);
  text("t-start", ui.start); text("t-next", ui.next); text("t-listen", ui.listen); text("t-again", ui.again);
  // on the site itself the first step (open the link) is done and the last (back to the book) comes with the result
  Q.steps.slice(1, 5).forEach(function (s, k) {
    var li = document.createElement("li");
    li.innerHTML = '<span class="n">' + ar(k + 1) + "</span><span></span>";
    li.lastChild.textContent = s;
    $("steps").appendChild(li);
  });
  $("go").addEventListener("click", function () { state = { i: 0, answers: [] }; show("quiz"); render(); });

  /* ---------- the voice ----------
     With the recorded clips: every sentence is spoken as it appears (welcome, question, feedback, path), one player so
     a new sentence stops the one before it, and a button that turns the voice off; "listen" repeats the question.
     Without them: "listen" reads the question with the device's own Arabic voice, if it has one. */
  var player = new Audio(), soundOn = true;
  player.preload = "auto";
  function say(src, always) {
    player.pause();
    if (!Q.voice || !src || (!soundOn && !always)) return;
    player.src = src;
    var p = player.play();
    if (p && p.catch) p.catch(function () {});
  }
  $("sound").hidden = !Q.voice;
  $("sound").setAttribute("aria-label", "الصوت");
  $("sound").addEventListener("click", function () {
    soundOn = !soundOn;
    this.setAttribute("aria-pressed", soundOn ? "true" : "false");
    if (!soundOn) player.pause();
  });
  function pickVoice() {
    if (Q.voice || !("speechSynthesis" in window)) return;
    var vs = window.speechSynthesis.getVoices().filter(function (v) { return /^ar/i.test(v.lang); });
    voice = vs[0] || null;
    $("listen").hidden = !voice;
  }
  if (Q.voice) $("listen").hidden = false;
  else if ("speechSynthesis" in window) { pickVoice(); window.speechSynthesis.onvoiceschanged = pickVoice; }
  $("listen").addEventListener("click", function () {
    if (Q.voice) return say(Q.questions[state.i].audio.stem, true);
    if (!voice) return;
    window.speechSynthesis.cancel();
    var u = new SpeechSynthesisUtterance($("stem").textContent);
    u.voice = voice; u.lang = voice.lang; u.rate = 0.85;
    window.speechSynthesis.speak(u);
  });
  /* the welcome sentence: a browser lets a page speak only after a touch, so it plays on arrival when allowed,
     otherwise on the first touch of the welcome screen (the start button goes straight to the first question) */
  var greeted = false;
  if (Q.voice && Q.hello_audio) {
    player.src = Q.hello_audio;
    var first = player.play();
    if (first && first.then) first.then(function () { greeted = true; }, function () {});
    $("start").addEventListener("pointerdown", function (e) {
      if (greeted || e.target.closest("#go")) return;
      greeted = true; say(Q.hello_audio);
    });
  }

  /* ---------- question ---------- */
  function render() {
    var q = Q.questions[state.i];
    $("count").innerHTML = ui.card + " <b>" + ar(state.i + 1) + "</b> " + ui.of + " " + ar(Q.questions.length);
    var dots = $("dots"); dots.innerHTML = "";
    Q.questions.forEach(function (_, k) {
      var li = document.createElement("li");
      if (k < state.i) li.className = "done"; else if (k === state.i) li.className = "now";
      dots.appendChild(li);
    });
    // digits stay in the book's style but a little larger, so the small ٠ is not missed
    $("stem").innerHTML = "";
    q.stem.split(/([٠-٩]+)/).forEach(function (part, k) {
      if (!part) return;
      if (k % 2) { var d = document.createElement("b"); d.className = "d"; d.textContent = part; $("stem").appendChild(d); }
      else $("stem").appendChild(document.createTextNode(part));
    });
    var pic = $("pic");
    pic.hidden = !q.img;
    pic.className = "pic" + (q.frame ? " frame" : "");
    if (q.img) { $("pic-img").src = q.img; $("pic-img").alt = "صورة السؤال"; }
    var box = $("options"); box.innerHTML = "";
    q.options.forEach(function (o, k) {
      var b = document.createElement("button");
      b.type = "button"; b.className = "opt"; b.dataset.k = k;
      var inner = '<span class="letter">' + LET[k] + '</span><span class="mark" aria-hidden="true"></span>';
      if (o.img) inner += '<img src="' + o.img + '" alt="">';
      else if (o.num) inner += '<span class="num">' + o.num + "</span>";
      else inner += '<span class="txt"></span>' + (o.digit ? '<span class="dg">' + o.digit + "</span>" : "");
      b.innerHTML = inner;
      if (o.text) b.querySelector(".txt").textContent = o.text;
      b.setAttribute("aria-label", LET[k] + (o.text ? "، " + o.text : o.num ? "، " + o.num : ""));
      if (o.digit) b.classList.add("word");
      b.addEventListener("click", function () { choose(k); });
      box.appendChild(b);
    });
    $("feedback").hidden = true;
    document.body.classList.remove("has-fb");
    var card = $("card"); card.style.animation = "none"; void card.offsetWidth; card.style.animation = "";
    $("stem").focus({ preventScroll: true });
    preload(state.i + 1);
    say(q.audio.stem);
  }

  function choose(k) {
    var q = Q.questions[state.i];
    if (state.answers.length > state.i) return;
    var ok = k === q.correct;
    state.answers.push({ n: q.n, unit: q.unit, chosen: k, ok: ok });
    var opts = $("options").children;
    for (var j = 0; j < opts.length; j++) {
      var b = opts[j];
      b.disabled = true;
      if (j === k) {
        b.classList.add(ok ? "right" : "wrong");
        b.querySelector(".mark").innerHTML = ok ? CHECK : CROSS;
      } else if (!ok && j === q.correct) {
        b.classList.add("reveal");
        b.querySelector(".mark").innerHTML = CHECK;
        var tag = document.createElement("span"); tag.className = "tag"; tag.textContent = ui.answer; b.appendChild(tag);
      } else {
        b.classList.add("dim");
      }
    }
    var fb = $("feedback");
    fb.className = "feedback " + (ok ? "is-right" : "is-wrong");
    $("fb-buddy").src = ok ? "img/ui/ulba-joy.webp" : "img/ui/ulba-think.webp";
    text("fb-text", ok ? q.right : q.wrong[String(k)]);
    say(ok ? q.audio.right : q.audio.wrong[String(k)]);
    text("t-next", state.i === Q.questions.length - 1 ? ui.finish : ui.next);
    fb.hidden = false;
    document.body.classList.add("has-fb");
    // on a phone the feedback is a panel fixed to the bottom of the screen: no scrolling needed
    if (getComputedStyle(fb).position !== "fixed") fb.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "end" });
    $("next").focus({ preventScroll: true });
  }

  $("next").addEventListener("click", function () {
    if (state.answers.length <= state.i) return;
    if (state.i < Q.questions.length - 1) { state.i += 1; render(); window.scrollTo(0, 0); }
    else result();
  });

  function preload(i) {
    var q = Q.questions[i];
    if (!q) return;
    [q.img].concat(q.options.map(function (o) { return o.img; })).forEach(function (src) { if (src) { var im = new Image(); im.src = src; } });
  }

  /* ---------- result ---------- */
  function pathFor(score) {
    for (var k = 0; k < Q.paths.length; k++) if (score >= Q.paths[k].from && score <= Q.paths[k].to) return Q.paths[k];
    return Q.paths[score < 25 ? 0 : score <= 75 ? 1 : 2];
  }
  function result() {
    var right = state.answers.filter(function (a) { return a.ok; }).length;
    var score = right * Q.points;
    var p = pathFor(score);
    text("r-score-label", ui.score); text("r-score", ar(score)); text("r-of", ui.outof);
    text("r-path-label", ui.path); text("r-path-name", p.name); text("r-say", p.say);
    $("r-path-img").src = p.img;
    $("r-goto").innerHTML = "";
    $("r-goto").appendChild(document.createTextNode(ui.goto + " "));
    var qn = document.createElement("q"); qn.textContent = p.name; $("r-goto").appendChild(qn);
    var missed = {};
    state.answers.forEach(function (a) { if (!a.ok) missed[a.unit] = true; });
    var list = $("r-practice"); list.innerHTML = "";
    var keys = Object.keys(Q.units).filter(function (u) { return missed[u]; });
    if (keys.length) {
      text("r-practice-title", ui.practice);
      keys.forEach(function (u) { var li = document.createElement("li"); li.textContent = Q.units[u]; list.appendChild(li); });
    } else {
      text("r-practice-title", ui.allright);
    }
    document.body.classList.remove("has-fb");
    show("result");
    say(p.audio);
  }
  $("again").addEventListener("click", function () { player.pause(); show("start"); });
})();
