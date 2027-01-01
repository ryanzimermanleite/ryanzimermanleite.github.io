/* Trilha e efeitos da viagem, criados por codigo: nenhum arquivo de audio, nenhuma musica de terceiros.
   motorDeSom(ctx) serve ao som ao vivo e ao teste de volume (OfflineAudioContext). */
(function () {
  "use strict";

  var PENTA = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.51, 1567.98, 1760];
  var ACORDES = [[261.63, 329.63, 392, 493.88], [220, 329.63, 392, 523.25], [174.61, 261.63, 349.23, 440], [196, 293.66, 392, 440]];
  var COMPASSO = 8;

  function motorDeSom(ctx) {
    var geral = ctx.createGain(), limite = ctx.createDynamicsCompressor();
    limite.threshold.value = -14; limite.ratio.value = 8; limite.attack.value = .004; limite.release.value = .2;
    geral.gain.value = .9; geral.connect(limite); limite.connect(ctx.destination);

    var chiado = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), c = chiado.getChannelData(0);
    for (var i = 0; i < c.length; i++) c[i] = Math.random() * 2 - 1;

    /* sala grande, para os sons flutuarem */
    var sala = ctx.createConvolver(), L = Math.floor(ctx.sampleRate * 2.6), ir = ctx.createBuffer(2, L, ctx.sampleRate);
    for (var k = 0; k < 2; k++) { var d = ir.getChannelData(k); for (i = 0; i < L; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / L, 3.2); }
    sala.buffer = ir; var volta = ctx.createGain(); volta.gain.value = .55; sala.connect(volta); volta.connect(geral);

    function canal(v) { var g = ctx.createGain(), eco = ctx.createGain(); g.gain.value = v; eco.gain.value = .5; g.connect(geral); g.connect(eco); eco.connect(sala); return g; }
    var musica = canal(.0001), efeitos = canal(1), cena = canal(1.7);

    function nota(para, t, f, dur, vol, o) {
      o = o || {}; var s = ctx.createOscillator(), g = ctx.createGain(), a = o.ataque || .008, fim = g;
      s.type = o.tipo || "sine"; s.frequency.setValueAtTime(f, t); if (o.ate) s.frequency.exponentialRampToValueAtTime(o.ate, t + dur); if (o.desafina) s.detune.value = o.desafina;
      g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + a); if (o.segura) g.gain.setValueAtTime(vol, t + Math.max(a, dur - o.segura)); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
      s.connect(g); if (o.corta) { fim = ctx.createBiquadFilter(); fim.type = "lowpass"; fim.frequency.value = o.corta; g.connect(fim); }
      fim.connect(para); s.start(t); s.stop(t + dur + .03);
    }
    function sopro(para, t, dur, vol, tipo, f0, f1, q, pico) {
      var s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), p = pico === undefined ? .1 : pico;
      s.buffer = chiado; s.loop = true; f.type = tipo; f.Q.value = q || 1; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
      g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + dur * p); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
      s.connect(f); f.connect(g); g.connect(para); s.start(t, Math.random()); s.stop(t + dur + .03);
    }
    function sino(para, t, f, vol, dur) { nota(para, t, f, dur || 1.4, vol); nota(para, t, f * 2.01, (dur || 1.4) * .6, vol * .3); }
    function sorteia(l) { return l[Math.floor(Math.random() * l.length)]; }

    /* cada parada: uma(t) toca na chegada; laco(t, i) repete a cada `cada` segundos */
    var CENAS = {
      partida: { uma: function (t) { [0, 2, 4, 5].forEach(function (n, i) { sino(cena, t + .1 + i * .14, PENTA[n], .11); }); } },
      familia: { /* o mesmo compasso do coracao na tela */
        cada: 1.496, espera: 1.87, laco: function (t, i) {
          [[0, .5], [.2, .34]].forEach(function (b) { nota(cena, t + b[0], 150, .2, b[1], { ate: 52, ataque: .006 }); nota(cena, t + b[0], 300, .09, b[1] * .3, { ate: 120, tipo: "triangle" }); });
          sino(cena, t + .75, PENTA[[2, 4, 5, 4, 3, 2, 1, 0][i % 8]], .075, 1.8);
        } },
      barbearia: { cada: 1.366, espera: .7, laco: function (t) { [0, .1].forEach(function (a, n) { sopro(cena, t + a, .07, .2, "bandpass", 5200 + n * 1500, 7600, 1.4); nota(cena, t + a, 3900 + n * 700, .09, .025, { tipo: "triangle" }); }); } },
      computador: { cada: .118, espera: .9, laco: function (t, i) { if (i % 62 > 42 || Math.random() < .12) return; var x = t + Math.random() * .035; sopro(cena, x, .035, .13 + Math.random() * .07, "bandpass", 2300 + Math.random() * 1500, 1500, 1.2); nota(cena, x, 240 + Math.random() * 60, .035, .05, { tipo: "triangle" }); } },
      robos: { uma: function (t) { for (var n = 0; n < 16; n++) nota(cena, t + .5 + n * .1, PENTA[n % 10] * (n > 9 ? 2 : 1), .07, .03, { tipo: "square", corta: 3600 }); },
        cada: 1.7, espera: 2.4, laco: function (t) { var q = 2 + Math.floor(Math.random() * 3); for (var n = 0; n < q; n++) { var f = sorteia(PENTA); nota(cena, t + n * .13, f, .1, .045, { tipo: "square", corta: 2600, ate: f * (Math.random() < .5 ? 1.25 : .8) }); } } },
      rede: { cada: .42, espera: .4, laco: function (t, i) { if (i % 4 === 3) return; sino(cena, t, sorteia(PENTA), .06, 1.5); } },
      ezr: { /* o motor da impressora para quando o foguete fica pronto */
        cada: .2, espera: 0, laco: function (t, i) {
          var c = (Math.max(0, i * .2 - .5) + .6) % 9;
          if (c < 6) nota(cena, t, [196, 220, 261.63, 246.94, 293.66, 220, 329.63][(i * 3) % 7], .19, .05, { tipo: "sawtooth", corta: 1300, segura: .05, ataque: .02 });
          else if (c < 6.2) { sino(cena, t, 1046.5, .13); sino(cena, t + .14, 1567.98, .13); sopro(cena, t + .3, 1.1, .1, "bandpass", 400, 2600, .8, .6); }
        } },
      hub: { uma: function (t) { for (var n = 0; n < 12; n++) sino(cena, t + .5 + n * .1, PENTA[n % 10] * (n > 9 ? 2 : 1) * .5, .09, .9); nota(cena, t + 1.9, 523.25, 1.6, .09); nota(cena, t + 1.9, 783.99, 1.6, .08); },
        cada: 2.6, espera: 4.5, laco: function (t) { sino(cena, t, sorteia(PENTA), .05); } },
      globalrh: { cada: 1.3333, espera: .667, laco: function (t) { nota(cena, t - .2 > 0 ? t - .2 : t, 380, .24, .055, { tipo: "triangle", ate: 1250 }); sino(cena, t + .12, 1318.51, .09, .6); } },
      projetos: { uma: function (t) { [0, 2, 4].forEach(function (n, i) { nota(cena, t + i * .2, PENTA[n] / 2, .4, .12, { tipo: "triangle" }); sino(cena, t + i * .2, PENTA[n], .08); }); }, cada: 2.2, espera: 2.4, laco: function (t) { sino(cena, t, sorteia(PENTA), .05); } },
      sites: { uma: function (t) { for (var n = 0; n < 4; n++) { sopro(cena, t + n * .22, .4, .1, "bandpass", 500, 2400, .9, .5); nota(cena, t + .35 + n * .22, PENTA[n * 2 % 7], .16, .11, { tipo: "triangle" }); } }, cada: 2.6, espera: 3, laco: function (t) { sino(cena, t, sorteia(PENTA), .045); } },
      bagagem: { uma: function (t) { for (var n = 0; n < 24; n++) nota(cena, t + .3 + n * .05, PENTA[(n * 3) % 10], .18, .05, { tipo: "triangle" }); }, cada: .95, espera: 2.2, laco: function (t) { sino(cena, t, sorteia(PENTA), .045); } },
      chegada: { uma: function (t) {
          [261.63, 392, 523.25, 659.25, 783.99, 1046.5].forEach(function (f, n) { nota(cena, t + n * .11, f, 2.8 - n * .11, .1, { tipo: "triangle", ataque: .02 }); sino(cena, t + n * .11, f * 2, .05, 2); });
          for (var n = 0; n < 14; n++) sino(cena, t + .8 + Math.random() * 1.6, sorteia(PENTA) * 2, .03, .8);
        }, cada: 1.1, espera: 3.4, laco: function (t) { sino(cena, t, sorteia(PENTA), .05); } }
    };

    /* nivela uma parada com a outra */
    var FORCA = { familia: .65, barbearia: 1.6, computador: 1.7, robos: 2.3, rede: 1.1, ezr: .9, globalrh: 1.5, projetos: 1.1, sites: 1.6, bagagem: 2, chegada: .8 };
    var compasso = 0, proxMusica = 0, atual = null, proxLaco = 0, volta_ = 0;

    function acorde(t, n) {
      var a = ACORDES[n % 4];
      a.forEach(function (f, i) { [-5, 6].forEach(function (x) { nota(musica, t, f, COMPASSO + 2.6, .07, { tipo: i % 2 ? "sine" : "triangle", ataque: 2.4, segura: 3, desafina: x, corta: 1500 }); }); });
      nota(musica, t, a[0] / 2, COMPASSO + 1, .1, { ataque: 1.2, segura: 2 });
      [0, 1, 2.5, 3, 4, 5.5, 6, 7].forEach(function (b, i) { var f = a[(i * 3 + n) % 4] * 2; nota(musica, t + b, f, 1.5, .055, { ataque: .012 }); nota(musica, t + b + .375, f, 1.1, .018, { ataque: .012 }); });
    }

    return {
      comeca: function (t) { proxMusica = t; compasso = 0; musica.gain.cancelScheduledValues(t); musica.gain.setValueAtTime(.0001, t); musica.gain.exponentialRampToValueAtTime(.24, t + 2.5); },
      cala: function (t) { geral.gain.cancelScheduledValues(t); geral.gain.setValueAtTime(geral.gain.value, t); geral.gain.linearRampToValueAtTime(0, t + .25); },
      toque: function (t) { nota(efeitos, t, 620, .09, .12, { tipo: "triangle", ate: 880 }); },
      /* decolagem e pouso, no tempo do voo da camera */
      voo: function (t) { sopro(efeitos, t, 1.75, .85, "bandpass", 260, 2100, .7, .5); sopro(efeitos, t + .15, 1.5, .16, "highpass", 2500, 6500, .5, .55); nota(efeitos, t, 90, 1.5, .16, { tipo: "triangle", ate: 260, ataque: .5 }); },
      parada: function (nome, t) {
        cena.gain.setTargetAtTime(0, Math.max(0, ctx.currentTime), .09); cena = canal(1.7 * (FORCA[nome] || 1));
        atual = CENAS[nome] || null; volta_ = 0; if (!atual) return;
        if (atual.uma) atual.uma(t); proxLaco = t + (atual.espera || 0);
      },
      agenda: function (ate) {
        while (proxMusica < ate) { acorde(proxMusica, compasso++); proxMusica += COMPASSO; }
        if (atual && atual.laco) while (proxLaco < ate) { atual.laco(proxLaco, volta_++); proxLaco += atual.cada; }
      }
    };
  }
  window.motorDeSom = motorDeSom;

  /* ---------- botao e ligacao com a viagem ----------
     O som ja vem ligado. O navegador so libera audio depois do primeiro toque,
     entao ele comeca sozinho quando pode e, se nao puder, no primeiro toque ou tecla. */
  var Contexto = window.AudioContext || window.webkitAudioContext, botao = document.getElementById("som");
  if (!Contexto) { botao.hidden = true; return; }
  var ctx = null, motor = null, relogio = 0, quer = true, ultima = { nome: "partida", voo: 0, hora: 0 };

  function mostra() { botao.classList.toggle("ligado", quer); botao.setAttribute("aria-pressed", quer); botao.setAttribute("aria-label", quer ? "Desligar o som" : "Ligar o som"); botao.querySelector("span").textContent = quer ? "Som ligado" : "Ligar o som"; }
  function bate() { if (motor && ctx.state === "running") motor.agenda(ctx.currentTime + 1.2); }
  function comeca() {
    if (!quer || motor || ctx.state !== "running") return;
    motor = motorDeSom(ctx); var t = ctx.currentTime + .05, falta = ultima.voo - (performance.now() - ultima.hora) / 1000;
    motor.comeca(t); if (falta > .5) motor.voo(t); motor.parada(ultima.nome, t + Math.max(.15, falta));
    bate(); clearInterval(relogio); relogio = setInterval(bate, 250);
  }
  function tenta() { if (!quer || motor) return; ctx = ctx || new Contexto(); var p = ctx.resume(); if (p && p.then) p.then(comeca, function () {}); comeca(); }
  function desliga() { clearInterval(relogio); var m = motor; motor = null; if (m) m.cala(ctx.currentTime); setTimeout(function () { if (ctx && !motor) ctx.suspend(); }, 320); }

  window.Som = {
    /* voo = segundos ate o objeto aparecer; 0 quando a pagina abre direto na parada */
    vai: function (nome, voo) { ultima = { nome: nome, voo: voo, hora: performance.now() }; if (!motor) return; var t = ctx.currentTime + .03; if (voo) motor.voo(t); motor.parada(nome, t + voo); }
  };

  ["touchend", "pointerup", "click", "keydown"].forEach(function (e) { document.addEventListener(e, function (ev) { if (ev.target.closest && ev.target.closest("#som")) return; tenta(); }, true); });
  botao.addEventListener("click", function () { quer = !quer; if (quer) tenta(); else desliga(); mostra(); });
  document.addEventListener("visibilitychange", function () { if (!ctx || !motor) return; if (document.hidden) ctx.suspend(); else ctx.resume(); });
  mostra(); tenta();
})();
