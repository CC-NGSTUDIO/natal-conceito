// Natal no estilo Noel · conceito NG STUDIO. JS puro, sem build.
const reduzido = matchMedia("(prefers-reduced-motion: reduce)").matches;
const celular = matchMedia("(max-width: 760px)").matches;
const mouse = matchMedia("(hover: hover) and (pointer: fine)").matches;
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];

const palco = $(".palco");

/* 1. Entrada do hero, uma vez só */
if (!reduzido) {
  document.documentElement.classList.add("js-anima");
  const entrar = () => requestAnimationFrame(() => requestAnimationFrame(() => palco.classList.add("entrou")));
  // com a abertura da marca na tela, espera ela sair
  const cg = document.getElementById("carregando");
  if (cg) new MutationObserver((_, o) => { if (!document.getElementById("carregando") || cg.classList.contains("fora")) { o.disconnect(); entrar(); } }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["class"] });
  else entrar();
}

/* 2. Palco: o Noel gira 360° com a rolagem.
   94 quadros recortados de um clipe de giro (Veo, 9:16), cortados na barra da calça.
   O boneco é desenhado com a base no rodapé da tela, como se a tela cortasse a figura. */
const TOTAL = 94, INICIO = 0.04, FIM = 0.96;
const CORTES = [3, 33, 63];       // quadro em que começa cada capítulo (1, 2, 3)
const CHAVES = [0, 22, 47, 72];   // movimento reduzido: um quadro parado por capítulo
const PROP = 1076 / 597;          // altura / largura dos quadros
class Quadros {
  constructor(canvas, molde) {
    this.c = canvas; this.ctx = canvas.getContext("2d"); this.molde = molde; this.img = []; this.atual = -1;
    new ResizeObserver(() => { this.ajustar(); if (this.atual >= 0) this.desenhar(this.atual, true); }).observe(canvas);
  }
  carregar(i) {
    if (!this.img[i]) { const im = new Image(); im.decoding = "async"; im.src = this.molde.replace("{n}", String(i + 1).padStart(4, "0")); im.onload = () => { if (i === this.alvo) this.desenhar(i, true); }; this.img[i] = im; }
    return this.img[i];
  }
  pronto(i) { const im = this.img[i]; return !!(im?.complete && im.naturalWidth); }
  ajustar() {
    const r = this.c.getBoundingClientRect(), d = Math.min(devicePixelRatio, 1.5);
    this.c.width = Math.round(r.width * d); this.c.height = Math.round(r.height * d); this.d = d;
    // celular: o texto fica em cima, o Noel ocupa a metade de baixo
    const H = celular ? Math.min(r.height * 0.6, r.width * 1.25) : Math.min(r.height * 0.9, r.width * 0.95), W = H / PROP;
    this.geo = { x: r.width / 2 - W / 2, y: r.height - H, W, H };
  }
  desenhar(i, forcar = false) {
    this.alvo = i; if (i === this.atual && !forcar) return true;
    let im = this.carregar(i);
    if (!this.pronto(i)) { im = null; for (let k = 1; k < 24; k++) { if (this.pronto(i - k)) { im = this.img[i - k]; break; } if (this.pronto(i + k)) { im = this.img[i + k]; break; } } if (!im) return false; }
    const { x, y, W, H } = this.geo, d = this.d;
    this.ctx.clearRect(0, 0, this.c.width, this.c.height); this.ctx.drawImage(im, x * d, y * d, W * d, H * d); this.atual = i;
    return true;
  }
}
const q = new Quadros($(".noel-tela", palco), `assets/frames/noel/${celular ? "mobile" : "desktop"}/f_{n}.webp?v=1`);
q.ajustar(); q.desenhar(0);
const gigas = $$(".giga-cap", palco), caps = $$(".cap", palco), trilho = $$(".trilho li", palco);
let cap = -1, baixando = false;
function baixar() { // 1 a cada 8 primeiro (a abertura já pediu esses), depois o resto em ordem, 4 de cada vez
  if (baixando) return; baixando = true;
  if (reduzido) return CHAVES.forEach((k) => q.carregar(k));
  const ordem = []; for (let k = 0; k < TOTAL; k += 8) ordem.push(k); for (let k = 0; k < TOTAL; k++) if (k % 8) ordem.push(k);
  let j = 0; const proximo = () => { if (j >= ordem.length) return; const k = ordem[j++], im = q.carregar(k); if (q.pronto(k)) return proximo(); im.addEventListener("load", proximo, { once: true }); im.addEventListener("error", proximo, { once: true }); };
  for (let n = 0; n < 4; n++) proximo();
}
addEventListener("scroll", baixar, { passive: true, once: true });
addEventListener("pointerdown", baixar, { once: true });

palco.atualizar = () => {
  const r = palco.getBoundingClientRect(), curso = r.height - innerHeight;
  if (r.bottom < 0) return;
  const p = Math.min(1, Math.max(0, -r.top / curso));
  let c = 0, f = 0;
  if (p >= INICIO) {
    if (reduzido) { c = p < 0.35 ? 1 : p < 0.66 ? 2 : 3; f = CHAVES[c]; }
    else { f = Math.round(Math.min(1, (p - INICIO) / (FIM - INICIO)) * (TOTAL - 1)); c = f < CORTES[0] ? 0 : f < CORTES[1] ? 1 : f < CORTES[2] ? 2 : 3; }
  }
  q.desenhar(f);
  if (c !== cap) {
    cap = c; palco.dataset.cap = c;
    gigas.forEach((w) => w.classList.toggle("ativa", +w.dataset.c === c));
    caps.forEach((w) => { const on = +w.dataset.c === c; w.classList.toggle("ativo", on); w.inert = !on; });
    trilho.forEach((w, k) => { w.classList.toggle("cheio", k < c); w.classList.toggle("atual", k === c); });
  }
};

/* 3. Neve e confete flutuando o tempo todo (só transform; para fora da tela, com a aba oculta ou movimento reduzido) */
const camada = $(".flocos", palco);
const N = celular ? 14 : 22, sorte = (i, k) => ((Math.sin(i * 12.9898 + k * 78.233) * 43758.5453) % 1 + 1) % 1;
const flocos = Array.from({ length: N }, (_, i) => {
  const d = 0.25 + sorte(i, 1) * 1.35, conf = i % 4 === 3;
  const el = document.createElement("span");
  el.className = `floco ${conf ? "confete" : ""} ${d > 1.25 ? "perto" : d < 0.5 ? "longe" : ""}`;
  el.style.cssText = `--x:${(sorte(i, 2) * 100).toFixed(1)}%;--y:${(sorte(i, 3) * 92).toFixed(1)}%;--t:${Math.round(10 + d * (conf ? 14 : 22))}`;
  if (!conf) el.innerHTML = '<svg><use href="#i-floco"/></svg>';
  camada.appendChild(el);
  return { el, d, op: d > 1.25 ? 0.8 : d < 0.5 ? 0.55 : 1, fase: i * 1.73, vel: 0.35 + sorte(i, 4) * 0.5, amp: 8 + d * 14, queda: 10 + d * 22, giro: (i % 2 ? 1 : -1) * (10 + d * 14) };
});
let mx = 0, my = 0, laco = 0, naTela = true;
const rodando = () => !reduzido && naTela && !document.hidden;
function flutuar(t) {
  laco = 0;
  const s = t / 1000, alt = palco.firstElementChild.clientHeight || innerHeight;
  // no celular o texto fica em cima: a neve cai só da metade para baixo
  const topo = celular ? alt * 0.3 : -alt * 0.05, curso = celular ? alt * 0.42 : alt * 1.08; // celular: só a faixa do meio (texto em cima e embaixo)
  for (const g of flocos) {
    const dx = Math.sin(s * g.vel + g.fase) * g.amp + mx * g.d * 26;
    const pos = (s * g.queda + g.fase * 60) % curso; // cai devagar e volta pelo topo
    const dy = topo + pos + my * g.d * 14;
    g.el.style.opacity = (g.op * Math.min(1, pos / 60, (curso - pos) / 60)).toFixed(2); // nasce e some suave
    g.el.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0) rotate(${(s * g.giro).toFixed(1)}deg)`;
  }
  if (rodando()) laco = requestAnimationFrame(flutuar);
}
const ligar = () => { if (!laco && rodando()) laco = requestAnimationFrame(flutuar); };
for (const g of flocos) g.el.style.top = "0"; // a posição vertical vem do laço
new IntersectionObserver((e) => { naTela = e[0].isIntersecting; ligar(); }).observe(palco);
document.addEventListener("visibilitychange", ligar);
if (mouse && !reduzido) palco.addEventListener("pointermove", (e) => { mx = e.clientX / innerWidth - 0.5; my = e.clientY / innerHeight - 0.5; });
if (reduzido) flocos.forEach((g, i) => { // neve parada, longe do texto (à esquerda no computador, na faixa do meio no celular)
  const x = sorte(i, 2), y = sorte(i, 3);
  if (!celular && x < 0.4) return (g.el.hidden = true);
  g.el.style.transform = `translate3d(0, ${((celular ? 0.32 + y * 0.38 : 0.08 + y * 0.84) * innerHeight).toFixed(0)}px, 0)`;
});
ligar();

/* 4. Rolagem: palco e faixa (um só rAF por quadro) */
const faixa = $(".faixa-texto");
let pedido = 0;
function rolar() {
  pedido = 0;
  if (faixa && !reduzido) {
    const r = faixa.parentElement.getBoundingClientRect();
    if (r.bottom > 0 && r.top < innerHeight) { const p = (innerHeight - r.top) / (innerHeight + r.height); faixa.style.transform = `translate3d(${-p * 30}%, 0, 0)`; }
  }
  palco.atualizar();
}
const agendar = () => { if (!pedido) pedido = requestAnimationFrame(rolar); };
addEventListener("scroll", agendar, { passive: true });
addEventListener("resize", () => { q.ajustar(); q.atual = -1; agendar(); });
rolar();

/* 5. Varal: no toque a etiqueta balança (no mouse, o :hover já faz) */
$$(".tag-corpo").forEach((t) => t.addEventListener("click", () => {
  if (reduzido) return;
  t.classList.remove("balanca"); void t.offsetWidth; t.classList.add("balanca");
}));

/* 6. Contagem para o Natal (25/12, 00:00 no horário do aparelho). Depois do Natal, conta para o próximo. */
const relogio = { d: $('[data-u="d"]'), h: $('[data-u="h"]'), m: $('[data-u="m"]'), s: $('[data-u="s"]') };
const curta = $("[data-contagem-curta] b"), titulo = $("[data-contagem-titulo]"), nota = $("[data-contagem-nota]");
const dois = (n) => String(n).padStart(2, "0");
function alvoNatal(agora) {
  const ano = agora.getFullYear(), natal = new Date(ano, 11, 25);
  const fimDoDia = new Date(ano, 11, 26);
  if (agora >= natal && agora < fimDoDia) return { hoje: true };
  return { data: agora < natal ? natal : new Date(ano + 1, 11, 25) };
}
function contar() {
  const agora = new Date(), a = alvoNatal(agora);
  if (a.hoje) {
    titulo.textContent = "Feliz Natal!"; nota.textContent = "Hoje é dia de mesa cheia. Volte amanhã para a contagem do próximo.";
    Object.values(relogio).forEach((b) => (b.textContent = "00")); curta.textContent = "Hoje!";
    $("[data-contagem-curta]").firstElementChild.textContent = "É"; return;
  }
  let s = Math.max(0, Math.floor((a.data - agora) / 1000));
  const d = Math.floor(s / 86400); s -= d * 86400; const h = Math.floor(s / 3600); s -= h * 3600; const m = Math.floor(s / 60); s -= m * 60;
  relogio.d.textContent = dois(d); relogio.h.textContent = dois(h); relogio.m.textContent = dois(m); relogio.s.textContent = dois(s);
  curta.textContent = d >= 1 ? `${d} ${d === 1 ? "dia" : "dias"}` : `${h}h ${dois(m)}min`;
}
// teste rápido das datas-limite (só aparece no console se algo estiver errado)
console.assert(alvoNatal(new Date(2026, 11, 24, 23, 59)).data?.getDate() === 25, "véspera → dia 25");
console.assert(alvoNatal(new Date(2026, 11, 25, 10)).hoje, "dia 25 → hoje");
console.assert(alvoNatal(new Date(2026, 11, 26)).data?.getFullYear() === 2027, "dia 26 → próximo ano");
contar(); setInterval(contar, 1000);

/* 6b. Árvore: as luzes só piscam com a árvore na tela (com movimento reduzido ficam acesas e paradas) */
const arvore = $(".arvore");
if (arvore && !reduzido) new IntersectionObserver((e) => arvore.classList.toggle("ligada", e[0].isIntersecting)).observe(arvore);

/* 7. Compartilhar (Web Share; sem ele, copia o link) */
const aviso = $(".aviso"); let avisoT = 0;
const avisar = (txt) => { aviso.textContent = txt; aviso.classList.add("mostra"); clearTimeout(avisoT); avisoT = setTimeout(() => aviso.classList.remove("mostra"), 2400); };
$("[data-partilhar]").addEventListener("click", async () => {
  const dados = { title: "Natal no estilo Noel", text: "O Noel gira e conta a história do Natal. Conceito da NG STUDIO.", url: location.href.split("#")[0] };
  try {
    if (navigator.share) await navigator.share(dados);
    else { await navigator.clipboard.writeText(dados.url); avisar("Link copiado. É só colar e mandar."); }
  } catch (e) { if (e?.name !== "AbortError") avisar("Não deu para compartilhar. Copie o endereço da barra do navegador."); }
});
