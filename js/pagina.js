{
  const $ = (id) => document.getElementById(id);
  const parado = matchMedia('(prefers-reduced-motion:reduce)').matches;

  // ---------- vídeo do topo
  const vid = $('short'), som = $('som');
  if (parado) { vid.removeAttribute('autoplay'); vid.pause(); som.textContent = 'Tocar com som'; }
  som.onclick = () => {
    vid.muted = !vid.muted && !vid.paused;
    if (!vid.muted) { vid.currentTime = 0; vid.play(); }
    som.textContent = vid.muted ? 'Ligar o som' : 'Desligar o som';
  };

  // o vídeo explicativo silencia o do topo
  $('explicativo').onplay = () => { vid.muted = true; som.textContent = 'Ligar o som'; };

  // ---------- globo (mesma conta do projeto: giro pelo caminho mais curto, centro com centro)
  const paises = topojson.feature(MUNDO, MUNDO.objects.countries).features;
  const pais = (n) => paises.find((f) => f.properties.n === n);
  const br = pais('Brasil'), cBr = d3.geoCentroid(br), areaBr = d3.geoArea(br);
  const alvos = [['Grécia', 'da Grécia'], ['Japão', 'do Japão'], ['Itália', 'da Itália'], ['Egito', 'do Egito'], ['Índia', 'da Índia'], ['Austrália', 'da Austrália']]
    .map(([n, de]) => ({n, de, c: d3.geoCentroid(pais(n)), x: areaBr / d3.geoArea(pais(n))}));
  const cidades = [['São Paulo', -46.63, -23.55, 1], ['Brasília', -47.88, -15.79, -1], ['Manaus', -60.02, -3.12, -1], ['Salvador', -38.5, -12.97, 1], ['Porto Alegre', -51.23, -30.03, -1]];
  const anel = (br.geometry.type === 'Polygon' ? [br.geometry.coordinates] : br.geometry.coordinates).map((p) => p[0]);

  const R = Math.PI / 180;
  const vet = ([o, a]) => [Math.cos(a * R) * Math.cos(o * R), Math.cos(a * R) * Math.sin(o * R), Math.sin(a * R)];
  const ll = ([x, y, z]) => [Math.atan2(y, x) / R, Math.asin(Math.max(-1, Math.min(1, z))) / R];
  const giro = (a, b) => {
    const cr = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    const s = Math.hypot(...cr), c = a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    if (s < 1e-9) return (q) => q;
    const k = cr.map((v) => v / s);
    return (q) => {
      const kq = k[0] * q[0] + k[1] * q[1] + k[2] * q[2];
      const kx = [k[1] * q[2] - k[2] * q[1], k[2] * q[0] - k[0] * q[2], k[0] * q[1] - k[1] * q[0]];
      return q.map((v, i) => v * c + kx[i] * s + k[i] * kq * (1 - c));
    };
  };
  const vBr = vet(cBr), anelV = anel.map((r) => r.map(vet)), cidV = cidades.map((c) => vet([c[1], c[2]]));

  const cv = $('mapa'), gl0 = $('gl'), g = cv.getContext('2d');
  const ESC = 0.74;
  let pos = [...alvos[0].c], sel = 0, S = 0, dpr = 1, desenhaTerra = null, pedido = 0, anim = 0;

  // eixos da câmera olhando para pos, com o norte para cima
  const eixos = () => {
    const [o, a] = [pos[0] * R, pos[1] * R];
    return {l: [-Math.sin(o), Math.cos(o), 0], n: [-Math.sin(a) * Math.cos(o), -Math.sin(a) * Math.sin(o), Math.cos(a)], f: vet(pos)};
  };
  const pt = (e, q) => {
    const d = (u) => u[0] * q[0] + u[1] * q[1] + u[2] * q[2];
    return [S / 2 + d(e.l) * S * ESC, S / 2 - d(e.n) * S * ESC];
  };

  const texto = (t, x, y, px, alinha) => {
    g.font = `800 ${px}px Inter,sans-serif`; g.textAlign = alinha; g.textBaseline = 'middle';
    g.lineWidth = px * 0.3; g.lineJoin = 'round'; g.strokeStyle = '#101a26'; g.strokeText(t, x, y);
    g.fillStyle = '#fff'; g.fillText(t, x, y);
  };
  const desenha = () => {
    pedido = 0;
    if (!S) return;
    const e = eixos(), gira = giro(vBr, e.f);
    desenhaTerra?.(e);
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, S, S);
    if (!desenhaTerra) return;
    g.beginPath();
    for (const r of anelV) { r.forEach((q, i) => { const [x, y] = pt(e, gira(q)); i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.closePath(); }
    g.fillStyle = 'rgba(47,168,79,.62)'; g.fill();
    g.lineJoin = 'round'; g.lineWidth = 7; g.strokeStyle = '#101a26'; g.stroke();
    g.lineWidth = 3.5; g.strokeStyle = '#ffcf3a'; g.stroke();
    // olhos do personagem
    const o = S * 0.026;
    for (const k of [-1, 1]) {
      g.beginPath(); g.arc(S / 2 + k * o * 1.05, S / 2 - o * 1.2, o, 0, 7); g.fillStyle = '#fff'; g.fill(); g.lineWidth = 2.5; g.strokeStyle = '#101a26'; g.stroke();
      g.beginPath(); g.arc(S / 2 + k * o * 0.9, S / 2 - o * 1.1, o * 0.4, 0, 7); g.fillStyle = '#101a26'; g.fill();
    }
    const px = Math.max(13, S * 0.027);
    cidades.forEach((c, i) => {
      const [x, y] = pt(e, gira(cidV[i]));
      g.beginPath(); g.arc(x, y, px * 0.42, 0, 7); g.fillStyle = '#e8493f'; g.fill(); g.lineWidth = 2; g.strokeStyle = '#fff'; g.stroke();
      texto(c[0], x + c[3] * px * 0.8, y, px, c[3] > 0 ? 'left' : 'right');
    });
  };
  const pede = () => { pedido ||= requestAnimationFrame(desenha); };

  const botoes = alvos.map((a, i) => {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = a.n; b.onclick = () => vai(i); $('alvos').append(b); return b;
  });
  const resultado = () => {
    botoes.forEach((b, i) => b.setAttribute('aria-pressed', i === sel));
    const gira = giro(vBr, vet(pos)), a = alvos[sel];
    const num = a && a.x.toLocaleString('pt-BR', {maximumFractionDigits: a.x < 10 ? 1 : 0});
    $('razao').textContent = a ? `O Brasil tem cerca de ${num} ${a.x < 2 ? 'vez' : 'vezes'} a área ${a.de}. E as cidades cairiam aqui:` : 'Você levou o Brasil para passear. As cidades cairiam aqui:';
    $('caiu').replaceChildren(...cidades.slice(0, 4).map((c, i) => {
      const p = ll(gira(cidV[i])), f = paises.find((f) => d3.geoContains(f, p));
      const li = document.createElement('li'), b = document.createElement('b');
      b.textContent = f ? f.properties.n.replace(/ \(.*/, '') : 'no mar'; li.append(c[0], b); return li;
    }));
  };
  const vai = (i) => {
    cancelAnimationFrame(anim); sel = i;
    const de = [...pos], ate = alvos[i].c, dx = ((ate[0] - de[0] + 540) % 360) - 180, t0 = performance.now();
    const passo = (t) => {
      const k = parado ? 1 : Math.min(1, (t - t0) / 900), s = k * k * (3 - 2 * k);
      pos = [de[0] + dx * s, de[1] + (ate[1] - de[1]) * s]; desenha();
      if (k < 1) anim = requestAnimationFrame(passo); else { pos = [...ate]; resultado(); }
    };
    anim = requestAnimationFrame(passo);
  };
  const move = (dx, dy) => {
    sel = -1; const f = 1 / (S * ESC * R);
    pos = [((pos[0] - dx * f / Math.max(0.35, Math.cos(pos[1] * R)) + 540) % 360) - 180, Math.max(-75, Math.min(75, pos[1] + dy * f))]; pede();
  };
  let ult = null;
  cv.onpointerdown = (e) => { cancelAnimationFrame(anim); ult = [e.clientX, e.clientY]; cv.setPointerCapture(e.pointerId); };
  cv.onpointermove = (e) => { if (!ult) return; move(e.clientX - ult[0], e.clientY - ult[1]); ult = [e.clientX, e.clientY]; };
  cv.onpointerup = cv.onpointercancel = () => { if (ult && sel < 0) resultado(); ult = null; };
  cv.onkeydown = (e) => {
    const d = {ArrowLeft: [30, 0], ArrowRight: [-30, 0], ArrowUp: [0, 30], ArrowDown: [0, -30]}[e.key];
    if (d) { e.preventDefault(); move(...d); resultado(); }
  };

  const medida = new ResizeObserver(() => {
    S = cv.clientWidth; dpr = Math.min(2, devicePixelRatio || 1);
    for (const c of [cv, gl0]) c.width = c.height = Math.round(S * dpr);
    pede();
  });
  medida.observe(cv);

  // ---------- satélite em WebGL (a textura só carrega quando o globo se aproxima da tela)
  const liga = (img) => {
    const gl = gl0.getContext('webgl');
    if (!gl) return;
    const W = Math.min(4096, gl.getParameter(gl.MAX_TEXTURE_SIZE)), c2 = document.createElement('canvas');
    c2.width = W; c2.height = W / 2;
    const x = c2.getContext('2d'); x.drawImage(img, 0, 0, W, W / 2);
    const plano = d3.geoEquirectangular().scale(W / (2 * Math.PI)).translate([W / 2, W / 4]);
    x.beginPath(); d3.geoPath(plano, x)(topojson.mesh(MUNDO, MUNDO.objects.countries));
    x.strokeStyle = 'rgba(255,255,255,.75)'; x.lineWidth = W / 2300; x.stroke();
    const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); return o; };
    const p = gl.createProgram();
    gl.attachShader(p, sh(gl.VERTEX_SHADER, 'attribute vec2 a;varying vec2 v;void main(){v=a;gl_Position=vec4(a,0.,1.);}'));
    gl.attachShader(p, sh(gl.FRAGMENT_SHADER, `precision highp float;varying vec2 v;uniform vec3 l,n,f;uniform sampler2D t;
      void main(){vec2 q=v/${(ESC * 2).toFixed(3)};float r=dot(q,q);
      if(r>1.){float h=exp(-(sqrt(r)-1.)*14.);gl_FragColor=vec4(mix(vec3(.012,.08,.165),vec3(.35,.65,1.),h*.7),1.);return;}
      float z=sqrt(1.-r);vec3 w=l*q.x+n*q.y+f*z;
      vec2 u=vec2(atan(w.y,w.x)/6.2831853+.5,.5-asin(clamp(w.z,-1.,1.))/3.1415927);
      vec3 c=texture2D(t,u).rgb*1.18;c=mix(c,vec3(.35,.65,1.),pow(1.-z,3.)*.55);gl_FragColor=vec4(c,1.);}`));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return;
    gl.useProgram(p);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const a = gl.getAttribLocation(p, 'a'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, c2);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    const u = ['l', 'n', 'f'].map((k) => gl.getUniformLocation(p, k));
    desenhaTerra = (e) => {
      gl.viewport(0, 0, gl0.width, gl0.height);
      gl.uniform3fv(u[0], e.l); gl.uniform3fv(u[1], e.n); gl.uniform3fv(u[2], e.f);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    pede();
  };
  const perto = new IntersectionObserver((es) => {
    if (!es.some((e) => e.isIntersecting)) return;
    perto.disconnect();
    const img = new Image(); img.onload = () => liga(img); img.src = 'img/terra.jpg';
  }, {rootMargin: '600px'});
  perto.observe(cv);
  resultado();
  document.fonts?.ready.then(pede);
}
