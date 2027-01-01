/* A viagem: uma parada por vez, uma informacao por vez. */
(function () {
  "use strict";
  var $ = function (s) { return document.querySelector(s); };
  var paradas = [].slice.call(document.querySelectorAll(".parada"));
  var segue = $("#segue"), volta = $("#volta"), rotulo = $("#segue span"), carga = $("#segue i"), onde = $("#onde"), andado = $("#andado"), trilha = $("#trilha");
  var atual = -1, relogios = [], pendentes = [], viajando = false, cenario = null, fila = null;

  /* titulo entra palavra por palavra */
  document.querySelectorAll(".titulo").forEach(function (h) {
    var frase = h.textContent.trim(); h.setAttribute("aria-label", frase); h.textContent = "";
    frase.split(" ").forEach(function (p, i) {
      var s = document.createElement("span"), d = document.createElement("i"); s.className = "p"; s.setAttribute("aria-hidden", "true"); s.style.setProperty("--n", i); d.textContent = p; s.appendChild(d); h.appendChild(s); h.appendChild(document.createTextNode(" "));
    });
  });

  var pontos = paradas.map(function (p, i) {
    var b = document.createElement("button"); b.type = "button"; b.style.left = i / (paradas.length - 1) * 100 + "%"; b.setAttribute("aria-label", "Ir para " + p.dataset.nome);
    b.addEventListener("click", function () { ir(i); }); trilha.appendChild(b); return b;
  });

  function conta(b) {
    var fim = +b.dataset.conta, antes = b.dataset.antes || "", t0 = performance.now();
    (function roda(t) { var k = Math.min(1, Math.max(0, (t - t0) / 1100)), v = Math.round(fim * (1 - Math.pow(1 - k, 4))); b.textContent = antes + v.toLocaleString("pt-BR"); if (k < 1) requestAnimationFrame(roda); })(t0);
  }
  function mostra(e) { e.classList.add("veio"); e.querySelectorAll("[data-conta]").forEach(conta); }
  function depois(ms, f) { relogios.push(setTimeout(f, ms)); }

  function pronto() { pendentes = []; segue.classList.add("pronto"); carga.style.transition = "none"; carga.style.transform = "scaleX(0)"; }
  function adianta() { relogios.forEach(clearTimeout); relogios = []; pendentes.forEach(mostra); pronto(); }

  /* o objeto 3D ocupa o espaco que o texto deixa livre */
  function enquadra(direto) {
    if (!cenario) return;
    var W = innerWidth, H = innerHeight;
    if (W > 820 && W > H) { cenario.enquadrar({ x: .74, y: .5, w: .47, h: .84 }, direto); return; }
    var topo = (atual ? $("#topo") : $("#som")).getBoundingClientRect().bottom + 6, base = paradas[atual].getBoundingClientRect().top - 12, h = Math.max(150, base - topo);
    document.body.style.setProperty("--base", base + "px");
    cenario.enquadrar({ x: .5, y: (topo + h / 2) / H, w: .97, h: h / H }, direto);
  }

  function ir(i, direto) {
    if (i < 0 || i >= paradas.length || i === atual) return;
    if (viajando && !direto) { fila = i; return; }
    relogios.forEach(clearTimeout); relogios = []; pendentes = [];
    var sai = paradas[atual], entra = paradas[i];
    if (sai) { sai.classList.remove("viva"); sai.classList.add("sai"); setTimeout(function () { sai.classList.remove("sai"); sai.querySelectorAll(".passo").forEach(function (e) { e.classList.remove("veio"); }); }, 390); }
    atual = i; viajando = true;
    segue.classList.remove("pronto"); document.body.classList.toggle("fim", i === paradas.length - 1);
    volta.disabled = i === 0;
    rotulo.textContent = i === 0 ? "Começar a viagem" : i === paradas.length - 1 ? "Viajar de novo" : i === paradas.length - 2 ? "Chegar" : "Seguir para " + paradas[i + 1].dataset.nome;
    onde.textContent = i === 0 ? "" : "Parada " + i + " de " + (paradas.length - 1);
    andado.style.transform = "scaleX(" + i / (paradas.length - 1) + ")";
    pontos.forEach(function (b, k) { b.className = k < i ? "foi" : k === i ? "aqui" : ""; });
    if (cenario) cenario.ir(i, direto);
    document.body.classList.toggle("inicio", i === 0);
    if (window.Som) window.Som.vai(entra.dataset.obj, direto ? 0 : 1.085);
    enquadra(direto);

    var passos = [].slice.call(entra.querySelectorAll(".passo")), espera = direto ? 350 : cenario ? 1180 : 420;
    depois(espera - 40, function () { entra.classList.add("viva"); });
    pendentes = passos.slice(); var t = espera, total;
    passos.forEach(function (e) {
      depois(t, function () { mostra(e); pendentes.shift(); });
      t += e.classList.contains("selo") ? 260 : e.classList.contains("titulo") ? 1050 : 620 + Math.min(1300, e.textContent.trim().length * 13);
    });
    total = t - 350; depois(total, pronto);
    carga.style.transition = "none"; carga.style.transform = "scaleX(0)"; carga.offsetWidth; carga.style.transition = "transform " + total + "ms linear"; carga.style.transform = "scaleX(1)";
    setTimeout(function () { viajando = false; if (fila !== null) { var f = fila; fila = null; ir(f); } }, direto ? 200 : 950);
  }

  /* primeiro toque completa o texto, o seguinte leva adiante */
  function avanca() {
    if (viajando) return;
    if (pendentes.length) { adianta(); return; }
    ir(atual === paradas.length - 1 ? 0 : atual + 1);
  }
  segue.addEventListener("click", avanca);
  volta.addEventListener("click", function () { ir(atual - 1); });
  addEventListener("keydown", function (e) {
    if (e.target.closest && e.target.closest("a, button") && (e.key === " " || e.key === "Enter")) return;
    if (["ArrowRight", "ArrowDown", " ", "Enter", "PageDown"].indexOf(e.key) >= 0) { e.preventDefault(); avanca(); }
    if (["ArrowLeft", "ArrowUp", "PageUp"].indexOf(e.key) >= 0) { e.preventDefault(); ir(atual - 1); }
  });
  var dedo = null, roda = 0;
  addEventListener("touchstart", function (e) { dedo = e.touches.length === 1 ? [e.touches[0].clientX, e.touches[0].clientY] : null; }, { passive: true });
  addEventListener("touchend", function (e) {
    if (!dedo) return; var x = e.changedTouches[0].clientX - dedo[0], y = e.changedTouches[0].clientY - dedo[1]; dedo = null;
    var d = Math.abs(x) > Math.abs(y) ? x : y; if (Math.abs(d) < 48) return;
    if (d < 0) { if (atual < paradas.length - 1) avanca(); } else ir(atual - 1);
  }, { passive: true });
  addEventListener("wheel", function (e) { var t = Date.now(); if (t - roda < 1100 || Math.abs(e.deltaY) < 12) return; roda = t; if (e.deltaY > 0) { if (atual < paradas.length - 1) avanca(); } else ir(atual - 1); }, { passive: true });
  addEventListener("resize", function () { if (atual >= 0) enquadra(true); });

  function comeca() {
    cenario = window.criarCenario ? window.criarCenario($("#ceu"), paradas.map(function (p) { return p.dataset.obj; })) : null;
    if (!cenario) document.body.classList.add("sem3d");
    var p = parseInt(location.hash.slice(1), 10); ir(p > 0 && p < paradas.length ? p : 0, true);
  }
  /* espera a letra chegar, no maximo 1,2 s, porque ela entra nas placas 3D */
  var foi = false, uma = function () { if (!foi) { foi = true; comeca(); } };
  if (document.fonts && document.fonts.load) Promise.all([document.fonts.load("600 20px Montserrat"), document.fonts.load("800 20px Montserrat")]).then(uma, uma);
  setTimeout(uma, 1200);
})();
