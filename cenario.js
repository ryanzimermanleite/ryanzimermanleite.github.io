/* Cenario da viagem: uma estrada de luz no escuro e um objeto por parada.
   window.Cenario = criar(canvas, nomes) -> { ir(i), enquadrar(area), passo } */
(function () {
  "use strict";
  var T = window.THREE;
  if (!T) return;

  var AZUL = 0x2b7bff, CIANO = 0x00d3fb, VERDE = 0x1bfa90, LIMA = 0xa8fa02, BRANCO = 0xf2f6fc, NOITE = 0x0c1220, FUNDO = 0x000106;
  var PI = Math.PI, CORES = [AZUL, CIANO, VERDE, LIMA];
  var carregador = new T.TextureLoader();

  function img(src) { var t = carregador.load(src); t.encoding = T.sRGBEncoding; t.anisotropy = 4; return t; }
  function liso(cor, op) { return new T.MeshBasicMaterial({ color: cor, transparent: op !== undefined, opacity: op === undefined ? 1 : op, toneMapped: false }); }
  function solido(cor, metal, aspero, brilho) { return new T.MeshStandardMaterial({ color: cor, metalness: metal === undefined ? .25 : metal, roughness: aspero === undefined ? .45 : aspero, emissive: brilho || 0 }); }
  function malha(g, m, x, y, z) { var o = new T.Mesh(g, m); o.position.set(x || 0, y || 0, z || 0); return o; }
  function caixa(w, h, d, m, x, y, z) { return malha(new T.BoxGeometry(w, h, d), m, x, y, z); }
  function contorno(w, h, d, cor, op) { return new T.LineSegments(new T.EdgesGeometry(new T.BoxGeometry(w, h, d)), new T.LineBasicMaterial({ color: cor, transparent: true, opacity: op || .8 })); }
  function vaivem(t) { return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  function chega(t) { t = Math.min(1, Math.max(0, t)); return 1 - Math.pow(1 - t, 4); }
  function pulo(t) { t = Math.min(1, Math.max(0, t)); var c = 1.7; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); }

  /* retangulo de cantos redondos, com a imagem encaixada */
  function placa(w, h, r, m) {
    var s = new T.Shape(), x = -w / 2, y = -h / 2;
    s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
    s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
    s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
    var g = new T.ShapeGeometry(s, 8), p = g.attributes.position, u = g.attributes.uv;
    for (var i = 0; i < p.count; i++) u.setXY(i, p.getX(i) / w + .5, p.getY(i) / h + .5);
    return new T.Mesh(g, m);
  }

  function pintura(w, h, desenha) {
    var c = document.createElement("canvas"); c.width = w; c.height = h;
    var x = c.getContext("2d"); desenha(x, w, h);
    var t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 4;
    t.tela = x; return t;
  }

  var luzinha = pintura(64, 64, function (x) {
    var g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(.25, "rgba(255,255,255,.55)"); g.addColorStop(1, "rgba(255,255,255,0)");
    x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  });
  function brilho(cor, tam, op) {
    var s = new T.Sprite(new T.SpriteMaterial({ map: luzinha, color: cor, transparent: true, opacity: op === undefined ? .8 : op, blending: T.AdditiveBlending, depthWrite: false }));
    s.scale.setScalar(tam); return s;
  }

  function palavra(txt, cor, tam) {
    var t = pintura(512, 128, function (x, w, h) {
      x.font = "600 58px Montserrat, system-ui, sans-serif"; x.textAlign = "center"; x.textBaseline = "middle";
      x.fillStyle = cor; x.fillText(txt, w / 2, h / 2 + 2, w - 16);
    });
    var s = new T.Sprite(new T.SpriteMaterial({ map: t, transparent: true, depthWrite: false }));
    s.scale.set(tam * 4, tam, 1); return s;
  }

  function anel(raio, grossura, cores) {
    var g = new T.TorusGeometry(raio, grossura, 12, 120), p = g.attributes.position, c = [], a = new T.Color(), b = new T.Color();
    for (var i = 0; i < p.count; i++) {
      var k = (Math.atan2(p.getY(i), p.getX(i)) / (2 * PI) + .5) * cores.length, n = Math.floor(k) % cores.length;
      a.set(cores[n]).lerp(b.set(cores[(n + 1) % cores.length]), k - Math.floor(k)); c.push(a.r, a.g, a.b);
    }
    g.setAttribute("color", new T.Float32BufferAttribute(c, 3));
    return new T.Mesh(g, new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false }));
  }

  /* ---------- objetos: cada um devolve { g, vive(t) }, com t em segundos desde a chegada ---------- */
  var OBJ = {};

  OBJ.partida = function () {
    var g = new T.Group(), foto = new T.Group();
    foto.add(malha(new T.CircleGeometry(1.95, 64), new T.MeshBasicMaterial({ map: img("img/foto.jpg"), toneMapped: false })));
    var a1 = anel(2.12, .07, [AZUL, CIANO, VERDE, CIANO]), a2 = anel(2.55, .018, [VERDE, AZUL, CIANO]), a3 = anel(2.95, .01, [CIANO, VERDE, AZUL]);
    foto.add(a1); g.add(foto, a2, a3);
    var sat = [0, 1, 2].map(function (i) { var s = brilho(CORES[i], .6); g.add(s); return s; });
    var halo = brilho(AZUL, 9, .35); halo.position.z = -1; g.add(halo);
    return { g: g, vive: function (t) {
      foto.scale.setScalar(Math.max(.001, pulo(t / .9)));
      foto.rotation.y = Math.sin(t * .6) * .16; a1.rotation.z = t * .7; a2.rotation.z = -t * .4;
      a3.rotation.set(Math.sin(t * .5) * .35, Math.cos(t * .4) * .35, t * .2);
      sat.forEach(function (s, i) { var k = t * (.7 + i * .22) + i * 2.1, r = 2.55 + (i % 2) * .4; s.position.set(Math.cos(k) * r, Math.sin(k) * r, .1); });
    } };
  };

  OBJ.familia = function () {
    var g = new T.Group();
    var quadros = [["casal", CIANO, -1], ["filhos", VERDE, 1]].map(function (d) {
      var q = new T.Group(), f = placa(2.72, 3.4, .22, new T.MeshBasicMaterial({ map: img("img/" + d[0] + ".jpg"), toneMapped: false })), b = placa(2.84, 3.52, .27, liso(d[1]));
      b.position.z = -.03; q.add(b, f); var l = brilho(d[1], 6, .22); l.position.z = -.6; q.add(l); q.lado = d[2]; g.add(q); return q;
    });
    /* coracao entre as duas fotos e outros pequenos subindo */
    var s = new T.Shape(); s.moveTo(0, -.9); s.bezierCurveTo(-.35, -.55, -1, -.15, -1, .35); s.bezierCurveTo(-1, .75, -.72, .95, -.48, .95); s.bezierCurveTo(-.24, .95, -.06, .8, 0, .6); s.bezierCurveTo(.06, .8, .24, .95, .48, .95); s.bezierCurveTo(.72, .95, 1, .75, 1, .35); s.bezierCurveTo(1, -.15, .35, -.55, 0, -.9);
    var cg = new T.ExtrudeGeometry(s, { depth: .3, bevelEnabled: true, bevelSize: .09, bevelThickness: .09, bevelSegments: 5, curveSegments: 20 }); cg.center();
    var cor = new T.Mesh(cg, solido(0xa30d28, .1, .35, 0x3a0410)); cor.position.set(0, -1.75, .9); g.add(cor);
    var luz = brilho(0xff4d72, 2.4, .5); luz.position.set(0, -1.75, .6); g.add(luz);
    var pg = new T.ShapeGeometry(s, 10), pequenos = []; for (var i = 0; i < 12; i++) { var m = malha(pg, new T.MeshBasicMaterial({ color: i % 3 ? 0xff5c7f : CIANO, transparent: true, side: T.DoubleSide, toneMapped: false })); m.x0 = ((i * 2.37) % 6) - 3; g.add(m); pequenos.push(m); }
    return { g: g, vive: function (t) {
      quadros.forEach(function (q, i) { var k = chega((t - i * .35) / 1); q.position.set(q.lado * (1.5 + (1 - k) * 5), .15 + q.lado * .1 + Math.sin(t * .9 + i * 2) * .07, (1 - k) * -3); q.rotation.set(0, -q.lado * .14 + Math.sin(t * .6 + i) * .05, -q.lado * .045); });
      var bate = 1 + Math.pow(Math.max(0, Math.sin(t * 4.2)), 8) * .16, e = Math.max(.001, pulo((t - .9) / .8)); cor.scale.setScalar(.5 * e * bate); cor.rotation.y = Math.sin(t * 1.1) * .45; luz.material.opacity = e * (.35 + (bate - 1) * 2);
      pequenos.forEach(function (m, i) { var f = (t * .13 + i / 12) % 1; m.position.set(m.x0 + Math.sin(t + i) * .18, -2.6 + f * 5.4, -.9 + (i % 3) * .2); m.scale.setScalar(.09 + (i % 4) * .025); m.rotation.z = Math.sin(t * 1.3 + i) * .3; m.material.opacity = Math.sin(f * PI) * .8 * chega(t - .8); });
    } };
  };

  OBJ.barbearia = function () {
    var g = new T.Group(), poste = new T.Group();
    var faixas = pintura(256, 256, function (x) {
      x.fillStyle = "#f4f7fb"; x.fillRect(0, 0, 256, 256);
      [["#e02436", 0], ["#1f5bff", 128]].forEach(function (f) {
        x.fillStyle = f[0];
        for (var k = -256; k <= 256; k += 256) { x.beginPath(); x.moveTo(0, f[1] + k); x.lineTo(256, f[1] + k + 256); x.lineTo(256, f[1] + k + 320); x.lineTo(0, f[1] + k + 64); x.fill(); }
      });
    });
    faixas.wrapS = faixas.wrapT = T.RepeatWrapping; faixas.repeat.set(1, 1.5);
    var cromo = solido(0xcfd8e6, .85, .22);
    poste.add(malha(new T.CylinderGeometry(.72, .72, 3, 40, 1, true), new T.MeshStandardMaterial({ map: faixas, roughness: .3, emissive: 0xffffff, emissiveMap: faixas, emissiveIntensity: .45 })));
    [-1, 1].forEach(function (s) {
      poste.add(malha(new T.CylinderGeometry(.92, .92, .3, 40), cromo, 0, s * 1.62, 0));
      poste.add(malha(new T.CylinderGeometry(s > 0 ? .5 : .92, s > 0 ? .92 : .5, .28, 40), cromo, 0, s * 1.9, 0));
      poste.add(malha(new T.SphereGeometry(.34, 24, 16), cromo, 0, s * 2.18, 0));
    });
    g.add(poste);
    /* tesoura aberta e fechando */
    var tes = new T.Group(), laminas = [-1, 1].map(function (s) {
      var l = new T.Group();
      var fio = malha(new T.ConeGeometry(.13, 1.5, 4), cromo, 0, .8, 0); fio.scale.z = .35; l.add(fio);
      l.add(caixa(.11, .8, .07, cromo, 0, -.35, 0));
      l.add(malha(new T.TorusGeometry(.25, .065, 10, 28), solido(CIANO, .2, .4, 0x004a5c), s * .1, -.95, 0));
      tes.add(l); return l;
    });
    tes.add(malha(new T.SphereGeometry(.09, 12, 10), cromo, 0, .02, .05)); tes.position.set(1.95, .25, .5); tes.scale.setScalar(.95); g.add(tes);
    var pente = new T.Group(), mp = solido(VERDE, .1, .5, 0x064a2a); pente.add(caixa(.22, 1.7, .1, mp));
    for (var i = 0; i < 15; i++) pente.add(caixa(.4, .05, .06, mp, .3, -.76 + i * .109, 0));
    pente.position.set(-2.05, .1, .3); g.add(pente);
    var halo = brilho(0xff4d6a, 6, .22); halo.position.z = -1.2; g.add(halo);
    return { g: g, vive: function (t) {
      poste.scale.setScalar(Math.max(.001, pulo(t / .9))); poste.rotation.y = .3; faixas.offset.y = -t * .28;
      var k = chega((t - .35) / .9); tes.position.x = 5 - 3.05 * k; pente.position.x = -5 + 2.95 * k;
      var ab = .12 + .3 * Math.abs(Math.sin(t * 2.3)); laminas[0].rotation.z = ab; laminas[1].rotation.z = -ab;
      tes.rotation.z = -.35 + Math.sin(t) * .12; tes.position.y = .25 + Math.sin(t * 1.3) * .15;
      pente.rotation.z = .25 + Math.sin(t * .9) * .1; pente.position.y = .1 + Math.cos(t * 1.1) * .15;
    } };
  };

  OBJ.computador = function () {
    var g = new T.Group(), note = new T.Group(), corpo = solido(0x1b2740, .6, .35);
    var linhas = [["def ", "#ff7ab8", "ola_mundo():", "#8ab4ff"], ["    nome = ", "#e3e8f0", "\"Ryan\"", "#1bfa90"], ["    cargo = ", "#e3e8f0", "\"estagiário\"", "#1bfa90"],
      ["    while ", "#ff7ab8", "aprende(nome):", "#8ab4ff"], ["        cargo = ", "#e3e8f0", "\"desenvolvedor\"", "#1bfa90"], ["    return ", "#ff7ab8", "cargo", "#e3e8f0"]];
    var total = linhas.reduce(function (s, l) { return s + l[0].length + l[2].length; }, 0), visto = -1;
    function escreve(x, n) {
      x.fillStyle = "#060a14"; x.fillRect(0, 0, 1024, 640);
      ["#ff6159", "#ffbd2e", "#28c941"].forEach(function (c, i) { x.fillStyle = c; x.beginPath(); x.arc(42 + i * 38, 40, 11, 0, 7); x.fill(); });
      x.font = "600 42px Consolas, Menlo, monospace"; x.textBaseline = "middle";
      var falta = n, px = 44, py = 0;
      for (var i = 0; i < linhas.length && falta >= 0; i++) {
        px = 44; py = 130 + i * 80;
        for (var j = 0; j < 4 && falta > 0; j += 2) { var p = linhas[i][j].slice(0, falta); x.fillStyle = linhas[i][j + 1]; x.fillText(p, px, py); px += x.measureText(p).width; falta -= p.length; }
        if (falta <= 0) break;
      }
      x.fillStyle = "#00d3fb"; x.fillRect(px + 5, py - 24, 20, 46);
    }
    var tela = pintura(1024, 640, function (x) { escreve(x, 0); });
    var base = caixa(4, .16, 2.5, corpo, 0, -1.25, .7); note.add(base);
    var teclas = new T.InstancedMesh(new T.BoxGeometry(.22, .05, .2), solido(0x3a4a6b, .2, .6, 0x0a1a3a), 48), m4 = new T.Matrix4();
    for (var i = 0; i < 48; i++) { m4.setPosition(-1.62 + (i % 12) * .295, -1.15, .12 + Math.floor(i / 12) * .29); teclas.setMatrixAt(i, m4); }
    note.add(teclas);
    var tampa = new T.Group(); tampa.position.set(0, -1.18, -.52); tampa.add(caixa(4, 2.6, .12, corpo, 0, 1.3, 0));
    var vidro = placa(3.8, 2.38, .08, new T.MeshBasicMaterial({ map: tela, toneMapped: false })); vidro.position.set(0, 1.3, .07); tampa.add(vidro); note.add(tampa);
    g.add(note); note.rotation.set(.16, -.32, 0);
    var halo = brilho(AZUL, 8, .3); halo.position.z = -1.6; g.add(halo);
    return { g: g, vive: function (t) {
      tampa.rotation.x = 1.5 - 1.66 * chega((t - .15) / 1.1);
      note.rotation.y = -.32 + Math.sin(t * .5) * .1; note.position.y = .1 + Math.sin(t * .9) * .08;
      var n = Math.floor(Math.max(0, t - .9) * 26) % (total + 110); n = Math.min(n, total);
      if (n !== visto) { visto = n; escreve(tela.tela, n); tela.needsUpdate = true; }
    } };
  };

  OBJ.robos = function () {
    var g = new T.Group(), robo = new T.Group(), lata = solido(0x6f86ad, .3, .45), escuro = solido(0x16213a, .4, .4);
    var cabeca = new T.Group(); cabeca.position.y = 1.15;
    cabeca.add(caixa(1.5, 1.05, 1.1, lata), caixa(1.25, .66, .1, liso(0x050a16), 0, 0, .54));
    var olhos = [-1, 1].map(function (s) { var o = malha(new T.CircleGeometry(.15, 24), liso(CIANO), s * .3, .03, .6); cabeca.add(o); return o; });
    cabeca.add(caixa(.06, .4, .06, escuro, 0, .7, 0)); var ponta = malha(new T.SphereGeometry(.12, 16, 12), liso(VERDE), 0, .95, 0); cabeca.add(ponta);
    [-1, 1].forEach(function (s) { cabeca.add(caixa(.14, .45, .45, escuro, s * .82, 0, 0)); });
    robo.add(cabeca, caixa(1.35, 1.2, .95, lata, 0, -.15, 0), caixa(.7, .42, .06, liso(0x0b2a5c), 0, -.05, .5), caixa(.5, .25, .5, escuro, 0, .55, 0));
    var barras = [0, 1, 2].map(function (i) { var b = caixa(.12, .26, .03, liso(CORES[i + 1]), -.2 + i * .2, -.05, .55); robo.add(b); return b; });
    var bracos = [-1, 1].map(function (s) { var b = new T.Group(); b.position.set(s * .86, .25, 0); b.add(caixa(.26, .95, .3, escuro, 0, -.42, 0), malha(new T.SphereGeometry(.22, 16, 12), lata, 0, -.95, 0)); robo.add(b); return b; });
    [-1, 1].forEach(function (s) { robo.add(caixa(.36, .55, .45, escuro, s * .36, -1, 0), caixa(.48, .18, .68, lata, s * .36, -1.34, .1)); });
    robo.position.y = .1; robo.scale.setScalar(.98); g.add(robo);
    /* os outros robos, que acendem um a um */
    var n = 50, corpos = new T.InstancedMesh(new T.BoxGeometry(.36, .34, .3), solido(0x9fb2d2, .3, .4), n), caras = new T.InstancedMesh(new T.PlaneGeometry(.26, .1), liso(0xffffff), n);
    var o = new T.Object3D(), c = new T.Color(), lugar = [];
    for (var i = 0; i < n; i++) { var fila = Math.floor(i / 10), col = i % 10; lugar.push([(col - 4.5) * .62, -1.1 + fila * .78, -2.2 - fila * .7]); caras.setColorAt(i, c.set(NOITE)); }
    g.add(corpos, caras);
    /* documentos que passam */
    var docs = [0, 1, 2, 3].map(function (i) {
      var t = pintura(160, 200, function (x) { x.fillStyle = "#f6f9ff"; x.fillRect(0, 0, 160, 200); x.fillStyle = "#9db4d8"; for (var k = 0; k < 6; k++) x.fillRect(22, 34 + k * 24, k % 3 === 2 ? 70 : 116, 9); x.fillStyle = "#0bbf68"; x.beginPath(); x.arc(122, 168, 17, 0, 7); x.fill(); });
      var d = placa(.5, .62, .05, new T.MeshBasicMaterial({ map: t, side: T.DoubleSide, transparent: true, toneMapped: false })); g.add(d); return d;
    });
    var halo = brilho(CIANO, 7, .25); halo.position.z = -1.5; g.add(halo);
    return { g: g, vive: function (t) {
      robo.position.y = .1 + Math.abs(Math.sin(t * 2.2)) * .1; cabeca.rotation.y = Math.sin(t * 1.1) * .3; cabeca.rotation.z = Math.sin(t * .8) * .05;
      var pisca = (t % 3.1) > 2.95 ? .1 : 1; olhos.forEach(function (k) { k.scale.y = pisca; }); ponta.scale.setScalar(1 + Math.sin(t * 6) * .25);
      bracos[0].rotation.x = -.7 + Math.sin(t * 2.2) * .5; bracos[1].rotation.z = .5 + Math.sin(t * 5) * .28; bracos[1].rotation.x = 0; bracos[1].rotation.z += 1.9 * chega((t - .6) / .7);
      barras.forEach(function (b, k) { b.scale.y = .5 + .5 * Math.abs(Math.sin(t * 3 + k)); });
      for (var i = 0; i < n; i++) {
        var q = pulo((t - .5 - i * .035) / .5), p = lugar[i]; o.position.set(p[0], p[1] + Math.sin(t * 3 + i) * .04, p[2]); o.scale.setScalar(Math.max(.001, q)); o.rotation.y = Math.sin(t + i) * .25; o.updateMatrix(); corpos.setMatrixAt(i, o.matrix);
        o.translateZ(.17); o.updateMatrix(); caras.setMatrixAt(i, o.matrix); caras.setColorAt(i, c.set(t > .9 + i * .035 ? CORES[i % 4] : NOITE));
      }
      corpos.instanceMatrix.needsUpdate = caras.instanceMatrix.needsUpdate = true; caras.instanceColor.needsUpdate = true;
      docs.forEach(function (d, k) { var f = ((t * .22 + k / 4) % 1); d.position.set(-3.2 + f * 6.4, -.35 + Math.sin(f * PI) * .5, 1.05); d.rotation.set(-.15, Math.sin(t + k) * .4, .1); d.material.opacity = Math.min(1, Math.sin(f * PI) * 3) * chega(t - .8); });
    } };
  };

  OBJ.rede = function () {
    var g = new T.Group(), nos = [], fios = [], camadas = [5, 7, 7, 4];
    camadas.forEach(function (n, c) { for (var i = 0; i < n; i++) { var a = i / n * 2 * PI + c * .4, r = .55 + n * .2; nos.push({ c: c, p: new T.Vector3((c - 1.5) * 1.45, Math.cos(a) * r, Math.sin(a) * r * .8) }); } });
    var bolas = nos.map(function (k) { var m = malha(new T.SphereGeometry(.15, 20, 14), liso(CORES[k.c])); m.position.copy(k.p); var b = brilho(CORES[k.c], .85, .55); m.add(b); g.add(m); return m; });
    nos.forEach(function (a, i) { nos.forEach(function (b, j) { if (b.c === a.c + 1) fios.push([i, j]); }); });
    var pts = []; fios.forEach(function (f) { pts.push(nos[f[0]].p, nos[f[1]].p); });
    g.add(new T.LineSegments(new T.BufferGeometry().setFromPoints(pts), new T.LineBasicMaterial({ color: 0x4f86ff, transparent: true, opacity: .2 })));
    var pulsos = []; for (var i = 0; i < 26; i++) { var s = brilho(i % 2 ? VERDE : CIANO, .34, 1); s.fio = fios[(i * 17) % fios.length]; s.fase = i / 26; s.volta = 0; g.add(s); pulsos.push(s); }
    return { g: g, vive: function (t) {
      g.rotation.y = Math.sin(t * .35) * .5; g.rotation.x = Math.sin(t * .25) * .12;
      bolas.forEach(function (b, i) { var q = pulo((t - nos[i].c * .22 - (i % 5) * .05) / .6); b.scale.setScalar(Math.max(.001, q * (1 + Math.sin(t * 2.4 + i) * .12))); });
      pulsos.forEach(function (s, i) { var k = t * .7 + s.fase, v = Math.floor(k); if (v !== s.volta) { s.volta = v; s.fio = fios[(v * 31 + i * 17) % fios.length]; } s.position.lerpVectors(nos[s.fio[0]].p, nos[s.fio[1]].p, k - v); s.material.opacity = t > 1 ? 1 : 0; });
    } };
  };

  OBJ.ezr = function () {
    var g = new T.Group(), maq = new T.Group(), metal = solido(0x2a3a5c, .6, .35), claro = solido(0x6f86ad, .5, .4);
    /* estrutura da impressora */
    [-1, 1].forEach(function (s) { maq.add(caixa(.16, 3, .16, metal, s * 1.35, .1, -.35)); });
    maq.add(caixa(2.86, .16, .2, metal, 0, 1.62, -.35), caixa(3, .34, 1.9, metal, 0, -1.6, 0), caixa(.62, .2, .04, liso(CIANO), .95, -1.6, .96));
    var mesa = new T.Group(); mesa.add(caixa(2, .08, 1.5, claro, 0, -1.28, 0), malha(new T.PlaneGeometry(1.9, 1.4), liso(0x0b1a33), 0, -1.235, 0)); mesa.children[1].rotation.x = -PI / 2; maq.add(mesa);
    var trilho = new T.Group(); trilho.add(caixa(2.8, .12, .14, claro, 0, 0, -.35)); maq.add(trilho);
    var bico = new T.Group(); bico.add(caixa(.42, .44, .44, claro, 0, .36, 0), caixa(.3, .1, .03, liso(VERDE), 0, .38, .23));
    var ponta = malha(new T.ConeGeometry(.12, .2, 20), solido(0xd9932b, .8, .3), 0, .1, 0); ponta.rotation.x = PI; bico.add(ponta);
    var brasa = brilho(0xffb050, .7, .95); bico.add(brasa); trilho.add(bico);
    /* o foguete so existe abaixo do corte, que sobe camada por camada */
    var corte = new T.Plane(new T.Vector3(0, -1, 0), 0), BASE = -1.23, ALTO = 2.3;
    function tinta(cor, luz) { return new T.MeshStandardMaterial({ color: cor, roughness: .5, metalness: .1, emissive: luz, side: T.DoubleSide, clippingPlanes: [corte] }); }
    var fog = new T.Group(), branco = tinta(0x9fb4d6, 0x0c1830), verm = tinta(0xe02436, 0x400810), azul = tinta(0x1f5bff, 0x06186a);
    var perfil = [[.0, .22], [.3, .22], [.4, .5], [.46, .85], [.42, 1.3], [.32, 1.62]].map(function (p) { return new T.Vector2(p[0], p[1]); });
    var ogiva = [[.32, 1.62], [.22, 1.92], [.1, 2.16], [.0, 2.28]].map(function (p) { return new T.Vector2(p[0], p[1]); });
    fog.add(new T.Mesh(new T.LatheGeometry(perfil, 40), branco), new T.Mesh(new T.LatheGeometry(ogiva, 40), verm), malha(new T.CylinderGeometry(.2, .28, .22, 30), azul, 0, .11, 0));
    var asa = new T.Shape(); asa.moveTo(0, .78); asa.lineTo(.48, .28); asa.lineTo(.48, 0); asa.lineTo(0, .3);
    for (var i = 0; i < 3; i++) { var p = new T.Group(), a = new T.Mesh(new T.ExtrudeGeometry(asa, { depth: .08, bevelEnabled: false }), verm); a.position.set(.32, 0, -.04); p.add(a); p.rotation.y = i * 2 * PI / 3 + .5; fog.add(p); }
    [0, PI].forEach(function (r) { var j = new T.Group(), c = malha(new T.TorusGeometry(.15, .045, 10, 28), azul, 0, 1.12, .43); c.rotation.x = -.06; j.add(c, malha(new T.CircleGeometry(.14, 28), new T.MeshBasicMaterial({ color: CIANO, toneMapped: false, clippingPlanes: [corte] }), 0, 1.12, .455)); j.rotation.y = r; fog.add(j); });
    fog.position.y = BASE; maq.add(fog);
    var camada = anel(.5, .018, [0xffb050, 0xffe0a0]); camada.rotation.x = PI / 2; maq.add(camada);
    maq.position.y = -.85; maq.scale.setScalar(.98); maq.rotation.x = .1; g.add(maq);
    var logo = placa(2.5, 1.5, .18, new T.MeshBasicMaterial({ map: img("img/ezr.jpg"), toneMapped: false })); logo.position.set(0, 1.98, .5); g.add(logo);
    var fotos = ["ezr-dragao", "ezr-cachorro"].map(function (n, i) { var f = new T.Group(), s = i ? 1 : -1, m = placa(1.35, 1.8, .14, new T.MeshBasicMaterial({ map: img("img/" + n + ".jpg"), toneMapped: false })); var b = placa(1.43, 1.88, .17, liso(i ? VERDE : CIANO)); b.position.z = -.02; f.add(b, m); f.lado = s; g.add(f); return f; });
    var halo = brilho(AZUL, 8, .3); halo.position.z = -1.6; g.add(halo);
    var v = new T.Vector3();
    return { g: g, vive: function (t) {
      maq.scale.setScalar(Math.max(.001, .98 * chega(t / .9))); logo.scale.setScalar(Math.max(.001, pulo((t - .25) / .8))); logo.rotation.y = Math.sin(t * .8) * .16; logo.position.y = 1.98 + Math.sin(t * 1.1) * .05;
      fotos.forEach(function (f, i) { var q = chega((t - .5 - i * .2) / .9); f.position.set(f.lado * (2.28 + (1 - q) * 4), -.45 + Math.sin(t * .9 + i * 2) * .1, .75); f.rotation.y = -f.lado * .3 + Math.sin(t * .6 + i) * .06; });
      var c = (Math.max(0, t - .5) + .6) % 9, k = Math.min(1, c / 6), y = BASE + k * ALTO, feito = k >= 1;
      fog.rotation.y = feito ? (c - 6) * 1.2 : 0;
      trilho.position.y = feito ? y + .2 + Math.min(.25, (c - 6) * .3) : y; var r = .42 * (1 - Math.max(0, k - .6) * 2.2);
      bico.position.set(feito ? 1 : Math.sin(t * 7) * r, 0, feito ? 0 : Math.cos(t * 7) * r * .5); brasa.material.opacity = feito ? 0 : .7 + Math.random() * .3;
      camada.visible = !feito; camada.position.y = y; camada.scale.setScalar(Math.max(.05, r / .42));
      g.updateMatrixWorld(); v.set(0, y, 0); maq.localToWorld(v); corte.constant = v.y;
    } };
  };

  OBJ.hub = function () {
    var g = new T.Group(), nucleo = new T.Group();
    var areas = [["Diretoria", "#2c3a55"], ["RH", "#6c7c97"], ["Automação", "#f97316"], ["Contábil", "#dc2626"], ["Fiscal", "#c99700"], ["Pessoal", "#db2777"], ["Legalização", "#7c3aed"], ["Tributário", "#a0562a"], ["Financeiro", "#5c9a0c"], ["Interno", "#2563eb"], ["Clientes", "#15803d"], ["Atendimento", "#0e9fd8"]];
    var logo = placa(1.7, 1.7, .26, new T.MeshBasicMaterial({ map: img("img/hub.jpg"), toneMapped: false })); nucleo.add(logo);
    var a = anel(1.35, .03, [CIANO, VERDE, AZUL]); nucleo.add(a); var halo = brilho(0x12b5a6, 5.5, .5); halo.position.z = -.5; nucleo.add(halo); g.add(nucleo);
    var pos = new Float32Array(areas.length * 6), geo = new T.BufferGeometry(); geo.setAttribute("position", new T.BufferAttribute(pos, 3));
    g.add(new T.LineSegments(geo, new T.LineBasicMaterial({ color: CIANO, transparent: true, opacity: .35 })));
    var modulos = areas.map(function (d) {
      var t = pintura(320, 150, function (x) {
        x.fillStyle = d[1]; x.fillRect(0, 0, 320, 150); var b = x.createLinearGradient(0, 0, 0, 150); b.addColorStop(0, "rgba(255,255,255,.28)"); b.addColorStop(1, "rgba(0,0,0,.18)"); x.fillStyle = b; x.fillRect(0, 0, 320, 150);
        x.font = "600 52px Montserrat, system-ui, sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillStyle = "#fff"; x.fillText(d[0], 160, 78, 290);
      });
      var m = placa(1.3, .61, .15, new T.MeshBasicMaterial({ map: t, toneMapped: false, transparent: true })); g.add(m); return m;
    });
    return { g: g, vive: function (t, cam) {
      nucleo.scale.setScalar(Math.max(.001, pulo(t / .8))); a.rotation.z = t; logo.rotation.y = Math.sin(t * .8) * .25;
      modulos.forEach(function (m, i) {
        var q = chega((t - .5 - i * .1) / .8), k = i / 12 * 2 * PI + t * .16, r = (i % 2 ? 2.92 : 2.02) * q;
        m.position.set(Math.cos(k) * r * .92, Math.sin(k) * r * 1.02, Math.sin(k + 1) * .5); m.scale.setScalar(Math.max(.001, q * .96)); m.material.opacity = q;
        pos.set([0, 0, -.1, m.position.x, m.position.y, m.position.z - .05], i * 6);
      });
      geo.attributes.position.needsUpdate = true;
    } };
  };

  OBJ.globalrh = function () {
    var g = new T.Group(), OURO = 0xf4a91c;
    var logo = placa(1.75, 1.75, .3, new T.MeshBasicMaterial({ map: img("img/globalrh.jpg"), toneMapped: false })); logo.position.set(0, 1.75, -.2); g.add(logo);
    var leitor = new T.Group(); leitor.add(anel(1.1, .055, [OURO, 0xffd27a, OURO, AZUL])); var luz = brilho(OURO, 3.4, .35); leitor.add(luz); leitor.position.set(0, -.85, 0); leitor.rotation.y = 1.15; g.add(leitor);
    function curriculo(ok) {
      return pintura(200, 260, function (x) {
        x.fillStyle = "#f7f9fd"; x.fillRect(0, 0, 200, 260); x.fillStyle = ok ? "#1bbd74" : "#8ea3c4"; x.beginPath(); x.arc(52, 56, 28, 0, 7); x.fill();
        x.fillStyle = "#0b2a5c"; x.fillRect(94, 38, 84, 13); x.fillStyle = "#a9b9d3"; x.fillRect(94, 62, 60, 10); for (var k = 0; k < 5; k++) x.fillRect(24, 108 + k * 24, k % 2 ? 110 : 152, 10);
        if (ok) { x.fillStyle = "#1bbd74"; x.beginPath(); x.arc(160, 222, 27, 0, 7); x.fill(); x.strokeStyle = "#fff"; x.lineWidth = 7; x.lineCap = "round"; x.beginPath(); x.moveTo(148, 223); x.lineTo(157, 232); x.lineTo(173, 213); x.stroke(); }
      });
    }
    var antes = curriculo(false), depois = curriculo(true);
    var cvs = [0, 1, 2, 3, 4].map(function (i) { var m = placa(.84, 1.09, .08, new T.MeshBasicMaterial({ map: antes, transparent: true, side: T.DoubleSide, toneMapped: false })); g.add(m); return m; });
    return { g: g, vive: function (t) {
      logo.scale.setScalar(Math.max(.001, pulo(t / .8))); logo.rotation.y = Math.sin(t * .9) * .22; leitor.scale.setScalar(Math.max(.001, pulo((t - .3) / .8))); leitor.children[0].rotation.z = t * 1.2; luz.material.opacity = .25 + .2 * Math.abs(Math.sin(t * 2.4));
      cvs.forEach(function (m, i) { var f = (t * .15 + i / 5) % 1, x = -3.4 + f * 6.8; m.position.set(x, -.85 + Math.sin(f * 2 * PI) * .12, .25); m.rotation.y = .5 - f * .9; var q = x > .05 ? depois : antes; if (m.material.map !== q) m.material.map = q; m.material.opacity = Math.min(1, Math.sin(f * PI) * 3.2) * chega(t - .5); });
    } };
  };

  OBJ.projetos = function () {
    var g = new T.Group(), itens = [["rzl", CIANO], ["signal", AZUL], ["joao", VERDE]].map(function (d) {
      var k = new T.Group(); var c = placa(2, 2, .3, new T.MeshBasicMaterial({ map: img("img/" + d[0] + ".jpg"), toneMapped: false })); c.position.z = .13; k.add(c);
      var v = c.clone(); v.rotation.y = PI; v.position.z = -.13; k.add(v); k.add(caixa(1.72, 1.72, .22, solido(NOITE, .5, .4)));
      var l = brilho(d[1], 4.2, .35); l.position.z = -.5; k.add(l); g.add(k); return k;
    });
    var chao = anel(2.5, .02, [AZUL, CIANO, VERDE]); chao.rotation.x = PI / 2; chao.position.y = -1.7; g.add(chao);
    return { g: g, vive: function (t) {
      itens.forEach(function (k, i) { var q = pulo((t - i * .2) / .8), a = i / 3 * 2 * PI + t * .5; k.position.set(Math.sin(a) * 1.95, .15 + Math.sin(t * 1.2 + i * 2) * .15, Math.cos(a) * 1.5 - .6); k.scale.setScalar(Math.max(.001, q * (.84 + Math.cos(a) * .2))); k.rotation.y = Math.sin(a) * .45; });
      chao.rotation.z = t * .5;
    } };
  };

  OBJ.sites = function () {
    var g = new T.Group(), janelas = ["gomes", "mr", "canton", "vitalli"].map(function (n) {
      var k = new T.Group(), w = 2.72, h = 1.69;
      var barra = pintura(544, 52, function (x) { x.fillStyle = "#1b2740"; x.fillRect(0, 0, 544, 52); ["#ff6159", "#ffbd2e", "#28c941"].forEach(function (c, i) { x.fillStyle = c; x.beginPath(); x.arc(30 + i * 30, 26, 8.5, 0, 7); x.fill(); }); x.fillStyle = "#0c1220"; x.fillRect(140, 12, 370, 28); });
      var b = malha(new T.PlaneGeometry(w, .26), new T.MeshBasicMaterial({ map: barra, toneMapped: false }), 0, h / 2 + .13, .01);
      k.add(malha(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: img("img/" + n + ".jpg"), toneMapped: false })), b, caixa(w + .05, h + .31, .08, solido(0x1b2740, .5, .4), 0, .13, -.05));
      g.add(k); return k;
    });
    var halo = brilho(AZUL, 9, .25); halo.position.z = -2; g.add(halo);
    return { g: g, vive: function (t) {
      janelas.forEach(function (k, i) { var q = chega((t - i * .22) / 1), lx = i % 2 ? 1 : -1, ly = i < 2 ? 1 : -1; k.position.set(lx * (1.42 + (1 - q) * 5), ly * 1.06 - .1 + Math.sin(t * .9 + i * 1.7) * .07, (1 - q) * -4 + Math.sin(t * .7 + i) * .15); k.rotation.y = -lx * .2 + Math.sin(t * .6 + i) * .05; k.rotation.x = ly * .06; });
    } };
  };

  OBJ.bagagem = function () {
    var g = new T.Group(), bola = new T.Group(), nomes = ["Claude", "ChatGPT", "Codex", "Grok", "MCP", "RAG", "LangChain", "CrewAI", "n8n", "Agno", "Python", "RPA", "Selenium", "Django", "Flask", "PostgreSQL", "Supabase", "Vercel", "Docker", "Cloudflare", "GitHub", "WhatsApp API", "Three.js", "HeyGen"];
    var tons = ["#6fb0ff", "#37dcfb", "#3dfba0", "#f2f6fc"], n = nomes.length;
    var etiquetas = nomes.map(function (s, i) { var y = 1 - (i + .5) / n * 2, r = Math.sqrt(1 - y * y), a = i * 2.39996; var e = palavra(s, tons[i % 4], .6); e.lugar = new T.Vector3(Math.cos(a) * r, y, Math.sin(a) * r).multiplyScalar(2.35); bola.add(e); return e; });
    var gaiola = new T.LineSegments(new T.EdgesGeometry(new T.IcosahedronGeometry(1.25, 1)), new T.LineBasicMaterial({ color: CIANO, transparent: true, opacity: .4 })); g.add(bola, gaiola);
    var miolo = brilho(AZUL, 4.5, .6); g.add(miolo);
    var v = new T.Vector3();
    return { g: g, vive: function (t) {
      bola.rotation.y = t * .22; bola.rotation.x = Math.sin(t * .3) * .15; gaiola.rotation.set(t * .2, -t * .3, 0); gaiola.scale.setScalar(Math.max(.001, pulo(t / .8)));
      bola.updateMatrixWorld();
      etiquetas.forEach(function (e, i) { var q = chega((t - .3 - i * .05) / .8); e.position.copy(e.lugar).multiplyScalar(q); v.copy(e.lugar).applyQuaternion(bola.quaternion); e.material.opacity = q * (.22 + .78 * Math.max(0, Math.min(1, v.z / 4.7 + .5))); });
    } };
  };

  OBJ.chegada = function () {
    var g = new T.Group(), R = malha(new T.CircleGeometry(1.84, 64), new T.MeshBasicMaterial({ map: img("img/foto.jpg"), toneMapped: false })); g.add(R);
    var aneis = [1.95, 2.3, 2.62, 2.9].map(function (r, i) { var a = anel(r, .05 - i * .011, i % 2 ? [VERDE, CIANO, AZUL] : [AZUL, CIANO, VERDE, LIMA]); g.add(a); return a; });
    var n = 260, p = new Float32Array(n * 3), c = new Float32Array(n * 3), k = new T.Color(), semente = []; for (var i = 0; i < n; i++) { semente.push([Math.random() * 2 * PI, Math.random(), .4 + Math.random() * .6]); k.set(CORES[i % 4]); c.set([k.r, k.g, k.b], i * 3); }
    var geo = new T.BufferGeometry(); geo.setAttribute("position", new T.BufferAttribute(p, 3)); geo.setAttribute("color", new T.BufferAttribute(c, 3));
    var festa = new T.Points(geo, new T.PointsMaterial({ size: .16, map: luzinha, vertexColors: true, transparent: true, depthWrite: false, blending: T.AdditiveBlending })); festa.frustumCulled = false; g.add(festa);
    var halo = brilho(CIANO, 10, .35); halo.position.z = -1; g.add(halo);
    return { g: g, vive: function (t) {
      R.scale.setScalar(Math.max(.001, pulo(t / .9))); R.rotation.y = Math.sin(t * .7) * .2;
      aneis.forEach(function (a, i) { a.scale.setScalar(Math.max(.001, pulo((t - .2 - i * .12) / .8))); a.rotation.z = t * (.5 - i * .25); a.rotation.x = Math.sin(t * .5 + i) * .12 * i; });
      semente.forEach(function (s, i) { var f = (t * .22 * s[2] + s[1]) % 1, r = 1.5 + f * 4.5; p.set([Math.cos(s[0] + t * .1) * r, Math.sin(s[0] + t * .1) * r, -.4 + f], i * 3); });
      geo.attributes.position.needsUpdate = true;
    } };
  };

  /* ---------- a cena ---------- */
  window.criarCenario = function (canvas, nomes) {
    var render;
    try { render = new T.WebGLRenderer({ canvas: canvas, antialias: true, powerPreference: "high-performance" }); } catch (e) { return null; }
    render.outputEncoding = T.sRGBEncoding; render.setClearColor(FUNDO); render.localClippingEnabled = true;
    var cena = new T.Scene(); cena.fog = new T.Fog(FUNDO, 24, 62);
    var cam = new T.PerspectiveCamera(50, 1, .1, 160), SALTO = 40, MEIO = Math.tan(25 * PI / 180);
    cena.add(new T.HemisphereLight(0xcfe0ff, 0x0a1430, .75));
    var l1 = new T.PointLight(0x6fa8ff, 1.5, 40), l2 = new T.PointLight(0x2dffb0, .9, 40), l3 = new T.DirectionalLight(0xffffff, .75); l3.position.set(1, 2, 3); cena.add(l1, l2, l3);

    var lugares = nomes.map(function (_, i) { return new T.Vector3(i ? (i % 2 ? 7 : -7) : 0, Math.sin(i * 1.7) * 2.2, -i * SALTO); });
    var objetos = nomes.map(function (n, i) { var o = OBJ[n](); o.g.position.copy(lugares[i]); o.g.visible = false; cena.add(o.g); return o; });

    /* estrada de luz por baixo das paradas */
    var curva = new T.CatmullRomCurve3([new T.Vector3(0, -4.5, 26)].concat(lugares.map(function (p) { return new T.Vector3(p.x, p.y - 3.6, p.z); }), [new T.Vector3(0, -3, -nomes.length * SALTO)]));
    var uni = { t: { value: 0 }, perto: { value: 24 }, longe: { value: 70 } };
    function estrada(raio, forca) {
      return new T.Mesh(new T.TubeGeometry(curva, nomes.length * 36, raio, 6), new T.ShaderMaterial({
        uniforms: uni, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
        vertexShader: "varying float u; varying float d; void main(){ u=uv.x; vec4 p=modelViewMatrix*vec4(position,1.); d=-p.z; gl_Position=projectionMatrix*p; }",
        fragmentShader: "uniform float t; uniform float perto; uniform float longe; varying float u; varying float d; void main(){ float k=fract(u*3.); vec3 a=vec3(.04,.33,1.), b=vec3(0.,.83,.98), c=vec3(.1,.98,.56); vec3 cor=k<.5?mix(a,b,k*2.):mix(b,c,k*2.-1.); float onda=pow(fract(u*" + (nomes.length * 2).toFixed(1) + "-t*.55),6.); float f=1.-smoothstep(perto,longe,d); gl_FragColor=vec4(cor*(.55+onda*1.9), f*" + forca + "); }"
      }));
    }
    cena.add(estrada(.045, "1."), estrada(.16, ".22"));

    /* estrelas paradas e riscos de velocidade */
    (function () {
      var n = 2600, p = [], c = [], k = new T.Color(), z = nomes.length * SALTO + 60;
      for (var i = 0; i < n; i++) { var a = Math.random() * 2 * PI, r = 11 + Math.random() * 34; p.push(Math.cos(a) * r, Math.sin(a) * r, 30 - Math.random() * z); k.set(Math.random() < .55 ? BRANCO : CORES[i % 3]).multiplyScalar(.35 + Math.random() * .65); c.push(k.r, k.g, k.b); }
      var g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(p, 3)); g.setAttribute("color", new T.Float32BufferAttribute(c, 3));
      cena.add(new T.Points(g, new T.PointsMaterial({ size: .28, map: luzinha, vertexColors: true, transparent: true, depthWrite: false, blending: T.AdditiveBlending })));
    })();
    var R = 130, rp = new Float32Array(R * 6), rg = new T.BufferGeometry(), rs = []; rg.setAttribute("position", new T.BufferAttribute(rp, 3));
    for (var i = 0; i < R; i++) { var a = Math.random() * 2 * PI, r = 2.5 + Math.random() * 9; rs.push([Math.cos(a) * r, Math.sin(a) * r, -Math.random() * 50]); }
    var riscos = new T.LineSegments(rg, new T.LineBasicMaterial({ color: 0x8fd8ff, transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false, fog: false })); riscos.frustumCulled = false; cam.add(riscos); cena.add(cam);

    var W = 1, H = 1, dist = 12, area = { x: .5, y: .3, w: 1, h: .5 }, alvoArea = null;
    var atual = 0, de = 0, inicio = -1, DURA = 1.75, chegou = 0, agora = 0, vel = 0, antes = new T.Vector3(), tmp = new T.Vector3(), meio = new T.Vector3();

    function longe(a) { return Math.max(3.25 / (MEIO * (W / H) * a.w), 3.15 / (MEIO * a.h)); }
    function ponto(i) { return tmp.copy(lugares[i]).add(new T.Vector3(0, 0, dist)); }

    function tamanho() {
      W = window.innerWidth; H = window.innerHeight; render.setPixelRatio(Math.min(window.devicePixelRatio || 1, W < 821 ? 2 : 1.75)); render.setSize(W, H, false);
      cam.aspect = W / H; cam.updateProjectionMatrix();
    }
    tamanho(); cam.position.copy(ponto(0));

    var fraco = 0, ultimo = performance.now();
    function quadro(ms) {
      requestAnimationFrame(quadro);
      if (document.hidden) { ultimo = ms; return; }
      var dt = Math.min(.05, (ms - ultimo) / 1000); ultimo = ms; agora += dt; uni.t.value = agora;
      if (alvoArea) { ["x", "y", "w", "h"].forEach(function (k) { area[k] += (alvoArea[k] - area[k]) * Math.min(1, dt * 5); }); dist += (longe(alvoArea) - dist) * Math.min(1, dt * 5); }
      antes.copy(cam.position);
      var q = inicio < 0 ? 1 : Math.min(1, (agora - inicio) / DURA), e = vaivem(q);
      var A = ponto(de).clone(), B = ponto(atual).clone();
      if (q < 1) {
        var lado = lugares[de].x > 0 ? -1 : 1; if (!lugares[de].x) lado = -1;
        meio.set(lugares[de].x + lado * 15, (A.y + B.y) / 2 + 1.5, lugares[de].z * .6 + lugares[atual].z * .4);
        if (Math.abs(atual - de) > 1) meio.y += 9;
        cam.position.set(0, 0, 0).addScaledVector(A, (1 - e) * (1 - e)).addScaledVector(meio, 2 * e * (1 - e)).addScaledVector(B, e * e);
        cam.rotation.set(Math.sin(e * PI) * .04, Math.sin(e * 2 * PI) * .16 * lado, Math.sin(e * PI) * -.12 * lado);
      } else { cam.position.copy(B); cam.position.x += Math.sin(agora * .4) * .22; cam.position.y += Math.cos(agora * .5) * .14; cam.rotation.set(0, Math.sin(agora * .4) * .012, 0); }
      var v = antes.distanceTo(cam.position) / Math.max(dt, .001); vel += (v - vel) * Math.min(1, dt * 9);
      var f = 50 + Math.min(20, vel * .32); if (Math.abs(f - cam.fov) > .02) cam.fov = f;
      cam.setViewOffset(W, H, (.5 - area.x) * W, (.5 - area.y) * H, W, H);

      riscos.material.opacity = Math.min(.5, Math.max(0, vel - 4) * .016);
      if (riscos.material.opacity > .005) { rs.forEach(function (s, i) { s[2] += vel * dt * .8; if (s[2] > -1) s[2] = -50; rp.set([s[0], s[1], s[2], s[0], s[1], s[2] - Math.min(7, vel * .1)], i * 6); }); rg.attributes.position.needsUpdate = true; }

      l1.position.set(cam.position.x - 5, cam.position.y + 4, cam.position.z - 2); l2.position.set(cam.position.x + 6, cam.position.y - 3, cam.position.z - 5);
      objetos.forEach(function (o, i) { var ve = i === atual || (q < 1 && i === de); o.g.visible = ve; if (ve) o.vive(Math.max(0, i === atual ? agora - chegou : agora - o.desde)); });
      render.render(cena, cam);

      /* aparelho lento: desenha com menos pontos em vez de engasgar */
      if (q === 1 && dt > .03) { if (++fraco === 50 && render.getPixelRatio() > 1) { render.setPixelRatio(1); render.setSize(W, H, false); } } else if (fraco > 0 && fraco < 50) fraco--;
    }
    requestAnimationFrame(function (ms) { ultimo = ms; quadro(ms); });
    window.addEventListener("resize", tamanho);
    objetos[0].desde = 0;

    return {
      viagem: DURA,
      ir: function (i, direto) { if (i === atual && !direto) return; objetos[atual].desde = chegou; de = direto ? i : atual; atual = i; inicio = direto ? -1 : agora; chegou = agora + (direto ? .15 : DURA * .62); objetos[i].desde = chegou; },
      /* area livre da tela, em fracoes: centro x, y e tamanho w, h */
      enquadrar: function (a, direto) { alvoArea = a; if (direto) { area = { x: a.x, y: a.y, w: a.w, h: a.h }; dist = longe(a); } }
    };
  };
})();
