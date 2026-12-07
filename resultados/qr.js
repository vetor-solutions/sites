/* Gerador de QR code (modo byte, correção M, versões 1 a 10). Sem dependências.
   QR.matriz(texto[, mascara]) devolve um array de linhas (true = escuro).
   QR.desenhar(canvas, texto, tamanhoPx) desenha com 4 módulos de margem. */
(function (g) {
  'use strict';
  // [total de codewords, ec por bloco, blocos grupo 1, dados g1, blocos grupo 2, dados g2]
  var TAB = [null,
    [26, 10, 1, 16, 0, 0], [44, 16, 1, 28, 0, 0], [70, 26, 1, 44, 0, 0], [100, 18, 2, 32, 0, 0],
    [134, 24, 2, 43, 0, 0], [172, 16, 4, 27, 0, 0], [196, 18, 4, 31, 0, 0], [242, 22, 2, 38, 2, 39],
    [292, 22, 3, 36, 2, 37], [346, 26, 4, 43, 1, 44]];
  var ALIN = [null, [], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50]];

  var EXP = new Array(512), LOG = new Array(256);
  (function () { var x = 1; for (var i = 0; i < 255; i++) { EXP[i] = x; LOG[x] = i; x <<= 1; if (x & 256) x ^= 0x11D; } for (i = 255; i < 512; i++) EXP[i] = EXP[i - 255]; })();
  function mul(a, b) { return (a === 0 || b === 0) ? 0 : EXP[LOG[a] + LOG[b]]; }
  function gerador(grau) {
    var p = [1];
    for (var i = 0; i < grau; i++) {
      var n = new Array(p.length + 1).fill(0);
      for (var j = 0; j < p.length; j++) { n[j] ^= p[j]; n[j + 1] ^= mul(p[j], EXP[i]); }
      p = n;
    }
    return p;
  }
  function resto(dados, gen) {
    var grau = gen.length - 1, r = new Array(grau).fill(0);
    for (var i = 0; i < dados.length; i++) {
      var f = dados[i] ^ r[0]; r.shift(); r.push(0);
      for (var j = 0; j < grau; j++) r[j] ^= mul(gen[j + 1], f);
    }
    return r;
  }
  function utf8(s) {
    var b = [], t = unescape(encodeURIComponent(s));
    for (var i = 0; i < t.length; i++) b.push(t.charCodeAt(i));
    return b;
  }
  function codewords(bytes, v) {
    var t = TAB[v], ndados = t[2] * t[3] + t[4] * t[5], bits = [];
    function por(val, n) { for (var i = n - 1; i >= 0; i--) bits.push((val >>> i) & 1); }
    por(4, 4); por(bytes.length, v < 10 ? 8 : 16);
    bytes.forEach(function (b) { por(b, 8); });
    var cap = ndados * 8;
    for (var i = 0; i < 4 && bits.length < cap; i++) bits.push(0);
    while (bits.length % 8) bits.push(0);
    var dados = [];
    for (i = 0; i < bits.length; i += 8) { var x = 0; for (var j = 0; j < 8; j++) x = (x << 1) | bits[i + j]; dados.push(x); }
    for (var k = 0; dados.length < ndados; k++) dados.push(k % 2 ? 0x11 : 0xEC);
    var blocos = [], ecs = [], pos = 0, gen = gerador(t[1]);
    for (i = 0; i < t[2] + t[4]; i++) {
      var tam = i < t[2] ? t[3] : t[5], bl = dados.slice(pos, pos + tam); pos += tam;
      blocos.push(bl); ecs.push(resto(bl, gen));
    }
    var saida = [], max = Math.max(t[3], t[5]);
    for (i = 0; i < max; i++) blocos.forEach(function (bl) { if (i < bl.length) saida.push(bl[i]); });
    for (i = 0; i < t[1]; i++) ecs.forEach(function (e) { saida.push(e[i]); });
    return saida;
  }
  function versao(n) {
    for (var v = 1; v <= 10; v++) {
      var t = TAB[v], cap = t[2] * t[3] + t[4] * t[5];
      if (4 + (v < 10 ? 8 : 16) + n * 8 <= cap * 8) return v;
    }
    throw new Error('Texto grande demais para o QR');
  }
  function mascara(m, x, y) {
    switch (m) {
      case 0: return (x + y) % 2 === 0;
      case 1: return y % 2 === 0;
      case 2: return x % 3 === 0;
      case 3: return (x + y) % 3 === 0;
      case 4: return (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0;
      case 5: return x * y % 2 + x * y % 3 === 0;
      case 6: return (x * y % 2 + x * y % 3) % 2 === 0;
      default: return ((x + y) % 2 + x * y % 3) % 2 === 0;
    }
  }
  function montar(cw, v, m) {
    var n = v * 4 + 17, mod = [], fun = [], x, y, i;
    for (y = 0; y < n; y++) { mod.push(new Array(n).fill(false)); fun.push(new Array(n).fill(false)); }
    function fixa(x, y, c) { mod[y][x] = c; fun[y][x] = true; }
    for (i = 0; i < n; i++) { fixa(6, i, i % 2 === 0); fixa(i, 6, i % 2 === 0); }
    function finder(cx, cy) {
      for (var dy = -4; dy <= 4; dy++) for (var dx = -4; dx <= 4; dx++) {
        var xx = cx + dx, yy = cy + dy, d = Math.max(Math.abs(dx), Math.abs(dy));
        if (xx >= 0 && xx < n && yy >= 0 && yy < n) fixa(xx, yy, d !== 2 && d !== 4);
      }
    }
    finder(3, 3); finder(n - 4, 3); finder(3, n - 4);
    var al = ALIN[v];
    for (i = 0; i < al.length; i++) for (var j = 0; j < al.length; j++) {
      if ((i === 0 && j === 0) || (i === 0 && j === al.length - 1) || (i === al.length - 1 && j === 0)) continue;
      for (var dy = -2; dy <= 2; dy++) for (var dx = -2; dx <= 2; dx++) fixa(al[i] + dx, al[j] + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
    }
    function formato(m) {
      var d = (0 << 3) | m, r = d; // correção M = 00
      for (var k = 0; k < 10; k++) r = (r << 1) ^ ((r >>> 9) * 0x537);
      var b = ((d << 10) | r) ^ 0x5412;
      function bit(k) { return ((b >>> k) & 1) !== 0; }
      for (k = 0; k <= 5; k++) fixa(8, k, bit(k));
      fixa(8, 7, bit(6)); fixa(8, 8, bit(7)); fixa(7, 8, bit(8));
      for (k = 9; k < 15; k++) fixa(14 - k, 8, bit(k));
      for (k = 0; k < 8; k++) fixa(n - 1 - k, 8, bit(k));
      for (k = 8; k < 15; k++) fixa(8, n - 15 + k, bit(k));
      fixa(8, n - 8, true);
    }
    formato(0);
    if (v >= 7) {
      var r = v;
      for (i = 0; i < 12; i++) r = (r << 1) ^ ((r >>> 11) * 0x1F25);
      var bits = (v << 12) | r;
      for (i = 0; i < 18; i++) {
        var c = ((bits >>> i) & 1) !== 0, a = n - 11 + i % 3, b = Math.floor(i / 3);
        fixa(a, b, c); fixa(b, a, c);
      }
    }
    i = 0;
    for (var dir = n - 1; dir >= 1; dir -= 2) {
      if (dir === 6) dir = 5;
      for (var vert = 0; vert < n; vert++) for (var k = 0; k < 2; k++) {
        x = dir - k; var sobe = ((dir + 1) & 2) === 0; y = sobe ? n - 1 - vert : vert;
        if (!fun[y][x] && i < cw.length * 8) { mod[y][x] = ((cw[i >>> 3] >>> (7 - (i & 7))) & 1) !== 0; i++; }
      }
    }
    for (y = 0; y < n; y++) for (x = 0; x < n; x++) if (!fun[y][x] && mascara(m, x, y)) mod[y][x] = !mod[y][x];
    formato(m);
    return mod;
  }
  function penalidade(mod) {
    var n = mod.length, p = 0, x, y, escuros = 0;
    function corridas(get) {
      for (var a = 0; a < n; a++) {
        var cor = get(a, 0), len = 1;
        for (var b = 1; b < n; b++) {
          var c = get(a, b);
          if (c === cor) { len++; if (len === 5) p += 3; else if (len > 5) p++; }
          else { cor = c; len = 1; }
        }
        for (b = 0; b + 10 < n; b++) {
          var s = '';
          for (var k = 0; k < 11; k++) s += get(a, b + k) ? '1' : '0';
          if (s === '10111010000' || s === '00001011101') p += 40;
        }
      }
    }
    corridas(function (a, b) { return mod[a][b]; });
    corridas(function (a, b) { return mod[b][a]; });
    for (y = 0; y < n - 1; y++) for (x = 0; x < n - 1; x++) {
      var c = mod[y][x];
      if (c === mod[y][x + 1] && c === mod[y + 1][x] && c === mod[y + 1][x + 1]) p += 3;
    }
    for (y = 0; y < n; y++) for (x = 0; x < n; x++) if (mod[y][x]) escuros++;
    p += Math.floor(Math.abs(escuros * 100 / (n * n) - 50) / 5) * 10;
    return p;
  }
  function matriz(texto, m) {
    var bytes = utf8(texto), v = versao(bytes.length), cw = codewords(bytes, v);
    if (m !== undefined) return montar(cw, v, m);
    var melhor = null, pm = Infinity;
    for (var k = 0; k < 8; k++) { var mm = montar(cw, v, k), pp = penalidade(mm); if (pp < pm) { pm = pp; melhor = mm; } }
    return melhor;
  }
  function desenhar(canvas, texto, px) {
    var mod = matriz(texto), n = mod.length, total = n + 8, esc = Math.max(1, Math.floor(px / total));
    canvas.width = canvas.height = total * esc;
    var ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#000';
    for (var y = 0; y < n; y++) for (var x = 0; x < n; x++) if (mod[y][x]) ctx.fillRect((x + 4) * esc, (y + 4) * esc, esc, esc);
  }
  g.QR = { matriz: matriz, desenhar: desenhar };
  if (typeof module !== 'undefined') module.exports = g.QR;
})(typeof window !== 'undefined' ? window : globalThis);
