import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Maneapp — Cronograma Capilar Masculino Personalizado" },
      {
        name: "description",
        content:
          "Descubra como cuidar do seu cabelo do jeito certo. Responda o diagnóstico, mande 1 foto e receba um cronograma capilar feito pro seu tipo. R$ 29,90, pronto na hora.",
      },
      { property: "og:title", content: "Maneapp — Cronograma Capilar Masculino" },
      {
        property: "og:description",
        content:
          "Cronograma capilar masculino personalizado. Pronto na hora por R$ 29,90.",
      },
    ],
    links: [
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Oswald:wght@300;400;500;600;700&family=Barlow:ital,wght@0,300;0,400;0,500;0,600;1,400&display=swap",
      },
    ],
  }),
  component: LandingPage,
});

const LANDING_CSS = `
.landing-root {
  --bg: #0c0b0a;
  --bg-2: #100e0c;
  --surface: #16140f;
  --line: rgba(214,184,128,.16);
  --line-soft: rgba(255,255,255,.07);
  --ink: #ECE7DD;
  --ink-dim: #a8a297;
  --ink-mute: #726c61;
  --gold: #CBA258;
  --gold-bright: #E3BF77;
  --maxw: 680px;

  background: var(--bg);
  color: var(--ink);
  font-family: 'Barlow', system-ui, sans-serif;
  font-size: 17px;
  line-height: 1.7;
  font-weight: 400;
  -webkit-font-smoothing: antialiased;
  overflow-x: hidden;
  position: relative;
  min-height: 100vh;
}
.landing-root * { margin: 0; padding: 0; box-sizing: border-box; }
.landing-root::before {
  content: ""; position: fixed; inset: 0; z-index: 0; pointer-events: none;
  background:
    radial-gradient(80% 50% at 50% 0%, rgba(203,162,88,.13), transparent 60%),
    radial-gradient(100% 100% at 50% 120%, rgba(203,162,88,.05), transparent 55%);
}
.landing-root::after {
  content: ""; position: fixed; inset: 0; z-index: 1; pointer-events: none; opacity: .035; mix-blend-mode: overlay;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='1.1' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E");
}
.landing-root .wrap { position: relative; z-index: 2; max-width: var(--maxw); margin: 0 auto; padding: 0 26px; }
.landing-root section { position: relative; z-index: 2; }
.landing-root .head, .landing-root .label, .landing-root .roman, .landing-root .logo, .landing-root .nav-cta, .landing-root .btn, .landing-root .step .n, .landing-root .card h3, .landing-root .price-num, .landing-root .seal b, .landing-root .seal span { font-family: 'Oswald', sans-serif; text-transform: uppercase; }
.landing-root .head { font-weight: 500; letter-spacing: .04em; line-height: 1.1; }
.landing-root .gold { color: var(--gold); }
.landing-root .label { font-weight: 500; letter-spacing: .34em; font-size: 12.5px; color: var(--gold); }
.landing-root .roman { font-weight: 300; font-size: 14px; letter-spacing: .3em; color: var(--gold); }
.landing-root .orn { display: flex; align-items: center; justify-content: center; gap: 16px; margin: 0 auto; max-width: var(--maxw); padding: 0 26px; }
.landing-root .orn::before, .landing-root .orn .l, .landing-root .orn::after { content: ""; height: 1px; background: linear-gradient(90deg, transparent, var(--line), transparent); flex: 1; }
.landing-root .orn .d { width: 6px; height: 6px; border: 1px solid var(--gold); transform: rotate(45deg); flex: 0 0 auto; }
.landing-root .urgency {
  position: relative; z-index: 3; text-align: center; padding: 12px 16px; border-bottom: 1px solid var(--line);
  font-family: 'Oswald', sans-serif; text-transform: uppercase; letter-spacing: .16em; font-size: 12.5px; font-weight: 400; color: var(--gold);
  background: rgba(203,162,88,.04);
}
.landing-root .nav { display: flex; align-items: center; justify-content: space-between; padding: 22px 0; }
.landing-root .logo { font-weight: 600; letter-spacing: .16em; font-size: 20px; }
.landing-root .logo span { color: var(--gold); font-weight: 300; }
.landing-root .nav .logo { font-size: 13px; letter-spacing: .06em; white-space: nowrap; }
.landing-root .nav-cta { letter-spacing: .1em; font-size: 13px; color: var(--ink-dim); text-decoration: none; border-bottom: 1px solid var(--line); padding-bottom: 3px; transition: .2s; }
.landing-root .nav-cta:hover { color: var(--gold); border-color: var(--gold); }
.landing-root .hero { text-align: center; padding: 56px 0 60px; }
.landing-root .hero .label { display: block; margin-bottom: 26px; }
.landing-root .hero h1 { font-family: 'Oswald', sans-serif; font-weight: 500; text-transform: uppercase; font-size: clamp(34px, 8.4vw, 52px); line-height: 1.12; letter-spacing: .01em; }
.landing-root .hero h1 .lt { font-weight: 300; color: var(--ink-dim); }
.landing-root .hero h1 em { font-style: normal; color: var(--gold); }
.landing-root .hero .rule { width: 54px; height: 1px; background: var(--gold); margin: 30px auto; }
.landing-root .hero p.sub { color: var(--ink-dim); font-size: 18px; max-width: 50ch; margin: 0 auto; font-weight: 400; }
.landing-root .hero p.sub b { color: var(--ink); font-weight: 600; }
.landing-root .btn {
  display: inline-flex; align-items: center; justify-content: center; gap: 12px;
  font-weight: 500; letter-spacing: .12em; font-size: 16px;
  color: #15120a; background: var(--gold); border: none; padding: 18px 38px; text-decoration: none; cursor: pointer;
  transition: .25s; position: relative;
}
.landing-root .btn:hover { background: var(--gold-bright); letter-spacing: .16em; }
.landing-root .btn .arr { font-size: 17px; }
.landing-root .cta-wrap { margin-top: 38px; }
.landing-root .cta-support { margin-top: 18px; font-family: 'Oswald', sans-serif; text-transform: uppercase; letter-spacing: .14em; font-size: 12px; color: var(--ink-mute); display: flex; gap: 18px; justify-content: center; flex-wrap: wrap; }
.landing-root .car { position: relative; border: 1px solid var(--line); background: var(--bg-2); overflow: hidden; }
.landing-root .car-track {
  display: flex; overflow-x: auto; scroll-snap-type: x mandatory; -webkit-overflow-scrolling: touch;
  scrollbar-width: none; height: min(76vh, 560px); cursor: grab; scroll-behavior: smooth;
}
.landing-root .car-track::-webkit-scrollbar { display: none; }
.landing-root .car-track.drag { cursor: grabbing; scroll-behavior: auto; scroll-snap-type: none; }
.landing-root .car-slide { flex: 0 0 100%; scroll-snap-align: center; display: flex; align-items: center; justify-content: center; padding: 24px; }
.landing-root .car-slide img {
  max-width: 100%; max-height: 100%; object-fit: contain; user-select: none; -webkit-user-drag: none;
  box-shadow: 0 22px 60px -24px rgba(0,0,0,.85); border: 1px solid rgba(255,255,255,.06);
}
.landing-root .car-nav {
  position: absolute; top: 50%; transform: translateY(-50%); width: 44px; height: 44px; border-radius: 50%;
  border: 1px solid var(--line); background: rgba(12,11,10,.72); backdrop-filter: blur(6px);
  display: grid; place-items: center; cursor: pointer; color: var(--gold); font-size: 24px; line-height: 1;
  font-family: 'Oswald', sans-serif; z-index: 3; transition: .2s; padding-bottom: 3px;
}
.landing-root .car-nav:hover { border-color: var(--gold); background: rgba(12,11,10,.95); }
.landing-root .car-nav:disabled { opacity: .3; cursor: default; }
.landing-root .car-nav.prev { left: 14px; }
.landing-root .car-nav.next { right: 14px; }
.landing-root .car-foot { display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 18px 2px 0; }
.landing-root .dots { display: flex; gap: 9px; }
.landing-root .dots .dot { width: 8px; height: 8px; border-radius: 50%; border: 1px solid var(--gold); background: transparent; cursor: pointer; padding: 0; transition: .25s; }
.landing-root .dots .dot.on { background: var(--gold); transform: scale(1.15); }
.landing-root .car-hint { font-family: ui-monospace, monospace; font-size: 11px; letter-spacing: .08em; color: var(--ink-mute); text-transform: uppercase; white-space: nowrap; }
.landing-root .car-hint b { color: var(--gold); font-weight: 600; }
.landing-root .sec { padding: 72px 0; }
.landing-root .sec-head { text-align: center; margin-bottom: 44px; }
.landing-root .sec-head .roman { display: block; margin-bottom: 16px; }
.landing-root .sec-head h2 { font-family: 'Oswald', sans-serif; font-weight: 500; text-transform: uppercase; font-size: clamp(28px, 6.6vw, 40px); line-height: 1.12; letter-spacing: .02em; }
.landing-root .sec-head h2 em { font-style: normal; color: var(--gold); }
.landing-root .sec-head .lead { color: var(--ink-dim); margin-top: 18px; max-width: 50ch; margin-left: auto; margin-right: auto; }
.landing-root .pain-list { list-style: none; max-width: 560px; margin: 0 auto; }
.landing-root .pain-list li { text-align: center; padding: 24px 0; border-bottom: 1px solid var(--line-soft); font-size: 18px; color: var(--ink-dim); transition: color .25s; }
.landing-root .pain-list li:first-child { border-top: 1px solid var(--line-soft); }
.landing-root .pain-list li:hover { color: var(--ink); }
.landing-root .pain-close { text-align: center; margin-top: 34px; font-size: 19px; color: var(--ink); font-weight: 400; max-width: 48ch; margin-left: auto; margin-right: auto; }
.landing-root .pain-close b { color: var(--gold); font-weight: 600; }
.landing-root .virada { background: var(--bg-2); border-top: 1px solid var(--line); border-bottom: 1px solid var(--line); }
.landing-root .virada .quote { font-family: 'Oswald', sans-serif; font-weight: 300; text-transform: uppercase; font-size: clamp(26px, 6.4vw, 38px); line-height: 1.18; text-align: center; letter-spacing: .02em; }
.landing-root .virada .quote em { font-style: normal; color: var(--gold); font-weight: 500; }
.landing-root .virada p { color: var(--ink-dim); font-size: 18px; text-align: center; max-width: 54ch; margin: 28px auto 0; }
.landing-root .virada p b { color: var(--ink); font-weight: 600; }
.landing-root .steps { max-width: 520px; margin: 0 auto; position: relative; }
.landing-root .step { text-align: center; padding: 34px 0; position: relative; }
.landing-root .step:not(:last-child)::after { content: ""; position: absolute; left: 50%; bottom: 0; width: 1px; height: 34px; background: var(--line); transform: translate(-50%, 50%); }
.landing-root .step .n { font-weight: 300; font-size: 40px; color: var(--gold); line-height: 1; margin-bottom: 14px; }
.landing-root .step .n span { display: block; font-size: 11px; letter-spacing: .3em; color: var(--ink-mute); margin-top: 8px; }
.landing-root .step h3 { font-family: 'Oswald', sans-serif; font-weight: 500; text-transform: uppercase; font-size: 23px; letter-spacing: .04em; line-height: 1.15; }
.landing-root .step p { color: var(--ink-dim); margin-top: 10px; font-size: 16.5px; max-width: 42ch; margin-left: auto; margin-right: auto; }
.landing-root .cards { display: flex; flex-direction: column; gap: 0; border-top: 1px solid var(--line); }
.landing-root .card { padding: 28px 4px; border-bottom: 1px solid var(--line); display: grid; grid-template-columns: auto 1fr; gap: 20px; align-items: baseline; transition: .25s; }
.landing-root .card:hover { padding-left: 12px; }
.landing-root .card .ci { font-family: 'Oswald', sans-serif; font-weight: 300; color: var(--gold); font-size: 18px; letter-spacing: .1em; }
.landing-root .card h3 { font-weight: 500; font-size: 21px; letter-spacing: .03em; line-height: 1.15; }
.landing-root .card p { color: var(--ink-dim); margin-top: 8px; font-size: 16.5px; }
.landing-root .fit { display: flex; flex-direction: column; gap: 36px; max-width: 560px; margin: 0 auto; }
.landing-root .fit-col h3 { font-family: 'Oswald', sans-serif; font-weight: 500; text-transform: uppercase; font-size: 20px; letter-spacing: .06em; margin-bottom: 18px; display: flex; align-items: center; gap: 12px; justify-content: center; line-height: 1.1; }
.landing-root .fit-col h3 .tick { font-family: 'Oswald', sans-serif; font-weight: 300; }
.landing-root .fit-col ul { list-style: none; display: flex; flex-direction: column; gap: 15px; }
.landing-root .fit-col li { display: flex; gap: 13px; align-items: flex-start; font-size: 16.5px; color: var(--ink); }
.landing-root .fit-col li .ic { flex: 0 0 auto; width: 20px; color: var(--gold); font-weight: 600; text-align: center; }
.landing-root .fit-col.no li { color: var(--ink-dim); }
.landing-root .fit-col.no li .ic { color: var(--ink-mute); }
.landing-root .price-box {
  max-width: 480px; margin: 0 auto; text-align: center; border: 1px solid var(--line); padding: 46px 28px;
  background: radial-gradient(110% 80% at 50% 0%, rgba(203,162,88,.1), transparent 60%), var(--surface); position: relative;
}
.landing-root .price-box .corners::before, .landing-root .price-box .corners::after { content: ""; position: absolute; width: 14px; height: 14px; border: 1px solid var(--gold); }
.landing-root .price-box .corners::before { top: 14px; left: 14px; border-right: 0; border-bottom: 0; }
.landing-root .price-box .corners::after { bottom: 14px; right: 14px; border-left: 0; border-top: 0; }
.landing-root .price-box .anchor { color: var(--ink-mute); font-size: 16px; max-width: 38ch; margin: 0 auto 18px; }
.landing-root .price-box .anchor s { color: var(--ink-dim); }
.landing-root .price-num { font-weight: 300; font-size: clamp(58px, 17vw, 86px); line-height: .95; letter-spacing: .01em; }
.landing-root .price-num small { font-size: .3em; vertical-align: super; color: var(--gold); font-weight: 400; }
.landing-root .price-box .once { font-family: 'Oswald', sans-serif; text-transform: uppercase; letter-spacing: .12em; font-size: 13px; color: var(--ink-dim); margin-top: 6px; }
.landing-root .price-box .btn { margin-top: 30px; }
.landing-root .guarantee { max-width: 520px; margin: 0 auto; text-align: center; border: 1px solid var(--line-soft); padding: 38px 26px; }
.landing-root .seal { width: 84px; height: 84px; border: 1px solid var(--gold); border-radius: 50%; display: grid; place-items: center; margin: 0 auto 22px; background: rgba(203,162,88,.06); }
.landing-root .seal b { font-weight: 300; font-size: 30px; color: var(--gold); line-height: .8; }
.landing-root .seal span { display: block; font-size: 9.5px; letter-spacing: .24em; color: var(--gold); }
.landing-root .guarantee h3 { font-family: 'Oswald', sans-serif; font-weight: 500; text-transform: uppercase; font-size: 22px; letter-spacing: .05em; line-height: 1.15; }
.landing-root .guarantee p { color: var(--ink-dim); font-size: 16.5px; margin-top: 12px; max-width: 46ch; margin-left: auto; margin-right: auto; }
.landing-root .faqs { max-width: 600px; margin: 0 auto; }
.landing-root details.faq { border-bottom: 1px solid var(--line-soft); }
.landing-root details.faq summary {
  list-style: none; cursor: pointer; padding: 24px 0; display: flex; gap: 16px; align-items: center; justify-content: space-between;
  font-family: 'Oswald', sans-serif; font-weight: 400; text-transform: uppercase; letter-spacing: .04em; font-size: 18px; color: var(--ink); transition: color .2s; line-height: 1.2;
}
.landing-root details.faq summary::-webkit-details-marker { display: none; }
.landing-root details.faq summary:hover { color: var(--gold); }
.landing-root details.faq summary .pm { flex: 0 0 auto; width: 18px; height: 18px; position: relative; }
.landing-root details.faq summary .pm::before, .landing-root details.faq summary .pm::after { content: ""; position: absolute; background: var(--gold); transition: .25s; }
.landing-root details.faq summary .pm::before { left: 0; right: 0; top: 8px; height: 1px; }
.landing-root details.faq summary .pm::after { top: 0; bottom: 0; left: 8px; width: 1px; }
.landing-root details.faq[open] summary .pm::after { transform: rotate(90deg); opacity: 0; }
.landing-root details.faq .ans { padding: 0 0 26px; color: var(--ink-dim); font-size: 16.5px; max-width: 54ch; }
.landing-root .final { text-align: center; padding: 90px 0 50px; }
.landing-root .final h2 { font-family: 'Oswald', sans-serif; font-weight: 500; text-transform: uppercase; font-size: clamp(28px, 7vw, 44px); line-height: 1.14; letter-spacing: .01em; }
.landing-root .final h2 em { font-style: normal; color: var(--gold); }
.landing-root .final p { color: var(--ink-dim); font-size: 18px; max-width: 46ch; margin: 24px auto 36px; }
.landing-root footer { border-top: 1px solid var(--line); padding: 40px 0 64px; text-align: center; }
.landing-root footer .logo { font-size: 18px; margin-bottom: 14px; }
.landing-root footer p { color: var(--ink-mute); font-size: 13px; letter-spacing: .04em; line-height: 1.8; }
.landing-root [data-reveal] { opacity: 0; transform: translateY(20px); transition: opacity .8s ease, transform .8s cubic-bezier(.2,.7,.2,1); }
.landing-root [data-reveal].in { opacity: 1; transform: none; }
@media (prefers-reduced-motion: reduce) {
  .landing-root [data-reveal] { opacity: 1; transform: none; transition: none; }
}
@media (min-width: 640px) {
  .landing-root .fit { flex-direction: row; gap: 48px; max-width: 620px; }
  .landing-root .fit-col { flex: 1; }
  .landing-root .fit-col h3 { justify-content: flex-start; }
}
`;

const LANDING_HTML = `
<div class="urgency">Cabelo bom não é sorte. É saber o que fazer.</div>

<div class="wrap">
  <nav class="nav">
    <img src="/brand/wordmark.svg" alt="Mane" class="logo" style="height:44px;width:auto;display:block;" />
    <a href="#preco" class="nav-cta">R$ 29,90</a>
  </nav>
</div>

<header class="hero wrap">
  <span class="label" data-reveal>Cronograma Capilar Masculino</span>
  <h1 data-reveal>Seu cabelo não tá ruim.<br><span class="lt">Você só nunca</span> <em>soube cuidar dele.</em></h1>
  <div class="rule" data-reveal></div>
  <p class="sub" data-reveal>Oleoso de tarde, caindo mais do que devia, ressecado, sem forma — e ninguém nunca te explicou o que fazer. <b>A gente explica.</b> Responde umas perguntas, manda 1 foto, e recebe um cronograma feito pro SEU cabelo.</p>
  <div class="cta-wrap" data-reveal>
    <a href="/comecar" data-cta class="btn">Quero meu cronograma <span class="arr">→</span></a>
    <div class="cta-support"><span>Pronto na hora</span><span>Feito pro seu tipo</span><span>R$ 29,90</span></div>
  </div>
</header>

<div class="orn"><span class="d"></span></div>

<section class="sec wrap" id="dor">
  <div class="sec-head" data-reveal>
    <span class="roman">I — A dor</span>
    <h2>Olha se não <em>é você</em>:</h2>
  </div>
  <ul class="pain-list" data-reveal>
    <li>Lava todo dia e do meio da tarde em diante o cabelo já tá <span class="gold">oleoso</span> e grudado.</li>
    <li>Tá <span class="gold">caindo</span> mais do que costumava e você finge que não reparou.</li>
    <li>Cabelo <span class="gold">seco</span>, sem brilho, armado — você passa a mão e já sente.</li>
    <li>Entra na farmácia, olha <span class="gold">20 shampoos</span> e compra o mesmo de sempre, no chute.</li>
    <li>Sabe que dava pra ser melhor, mas <span class="gold">ninguém nunca</span> sentou e te explicou como.</li>
  </ul>
  <p class="pain-close" data-reveal>Não é frescura. É que cuidado de cabelo masculino nunca te foi ensinado — <b>sobra dica de mulher e falta a sua.</b></p>
</section>

<section class="sec virada">
  <div class="wrap">
    <p class="quote" data-reveal>A real: não é sobre produto caro.<br><em>É sobre ordem certa.</em></p>
    <p data-reveal>A maioria dos caras erra não por falta de produto, mas por usar do jeito errado, na hora errada. Lavar demais, condicionador na raiz, zero hidratação. O cronograma capilar arruma isso. <b>Não é mágica — é método.</b> O mesmo que cabeleireiro bom usa, só que montado pro seu caso e na sua mão.</p>
  </div>
</section>

<section class="sec wrap" id="como">
  <div class="sec-head" data-reveal>
    <span class="roman">II — Como funciona</span>
    <h2>Funciona <em>assim</em>:</h2>
  </div>
  <div class="steps" data-reveal>
    <div class="step">
      <div class="n">01<span>Diagnóstico</span></div>
      <h3>Responde o diagnóstico</h3>
      <p>Perguntas rápidas sobre seu cabelo, sua rotina e o que te incomoda.</p>
    </div>
    <div class="step">
      <div class="n">02<span>1 foto</span></div>
      <h3>Manda 1 foto</h3>
      <p>Só o topo da cabeça, visto de cima. Guardada de forma privada só durante a análise e apagada logo depois.</p>
    </div>
    <div class="step">
      <div class="n">03<span>Cronograma</span></div>
      <h3>Recebe seu cronograma</h3>
      <p>Um PDF completo, na hora: o que fazer em cada dia, como aplicar e quais produtos usar.</p>
    </div>
  </div>
</section>

<div class="orn"><span class="d"></span></div>

<section class="sec wrap" id="recebe">
  <div class="sec-head" data-reveal>
    <span class="roman">III — Entregáveis</span>
    <h2>O que vem no <em>seu cronograma</em></h2>
  </div>
  <div class="cards" data-reveal>
    <div class="card"><span class="ci">01</span><div><h3>Diagnóstico do seu cabelo</h3><p>O que você tem, o que tá causando o problema e por quê. Sem enrolação.</p></div></div>
    <div class="card"><span class="ci">02</span><div><h3>Sua semana montada</h3><p>Dia a dia, o que fazer em cada um. Pensado pra caber na sua rotina, não na de quem tem 1 hora de banho.</p></div></div>
    <div class="card"><span class="ci">03</span><div><h3>O jeito certo de aplicar</h3><p>A técnica que faz o produto funcionar. A maioria erra aqui.</p></div></div>
    <div class="card"><span class="ci">04</span><div><h3>Os produtos certos pra você</h3><p>Opção mais cara e opção mais em conta pra cada etapa. Você escolhe pelo bolso, sabendo que tá certo.</p></div></div>
  </div>
</section>

<section class="sec wrap" id="fit" style="background:var(--bg-2);border-top:1px solid var(--line);border-bottom:1px solid var(--line)">
  <div class="sec-head" data-reveal>
    <span class="roman">IV — Pra quem é</span>
    <h2>Vou ser sincero <em>com você</em>:</h2>
  </div>
  <div class="fit">
    <div class="fit-col yes" data-reveal>
      <h3><span class="tick gold">✓</span> É pra você se</h3>
      <ul>
        <li><span class="ic">›</span>Nunca soube cuidar do cabelo e quer parar de errar no chute.</li>
        <li><span class="ic">›</span>Gasta com produto sem saber se é o certo pro seu tipo.</li>
        <li><span class="ic">›</span>Oleosidade, queda, ressecamento ou frizz já tão te incomodando.</li>
        <li><span class="ic">›</span>Quer resultado sem ter que virar especialista nem morar no espelho.</li>
      </ul>
    </div>
    <div class="fit-col no" data-reveal>
      <h3><span class="tick">✕</span> Não é pra você se</h3>
      <ul>
        <li><span class="ic">›</span>Quer milagre da noite pro dia. Cabelo responde a rotina, não a mágica.</li>
        <li><span class="ic">›</span>Não tá disposto a seguir nem uma rotina simples.</li>
        <li><span class="ic">›</span>Tá com calvície avançada — nesse caso é médico, e a gente vai te falar isso na cara.</li>
      </ul>
    </div>
  </div>
</section>

<section class="sec wrap" id="preco">
  <div class="sec-head" data-reveal>
    <span class="roman">V — Preço</span>
    <h2>Quanto custa <em>pra parar de errar</em></h2>
  </div>
  <div class="price-box" data-reveal>
    <span class="corners"></span>
    <p class="anchor">Uma consulta com profissional sai de <s>R$ 150</s> pra cima. O seu cronograma sai por:</p>
    <div class="price-num"><small>R$</small> 29,90</div>
    <p class="once">Uma vez só · Sem assinatura · Acesso na hora</p>
    <a href="/comecar" data-cta class="btn">Quero meu cronograma agora <span class="arr">→</span></a>
    <div class="cta-support"><span>Pix ou cartão</span><span>Pagamento seguro</span></div>
  </div>
</section>

<section class="sec wrap" style="padding-top:0">
  <div class="guarantee" data-reveal>
    <div class="seal"><div><b>7</b><span>Dias</span></div></div>
    <h3>Garantia de 7 dias</h3>
    <p>Seguiu o que tá no cronograma e achou que não foi pra você? Devolve. A gente paga de volta, sem discussão. O risco é nosso, não seu.</p>
  </div>
</section>

<div class="orn"><span class="d"></span></div>

<section class="sec wrap" id="faq">
  <div class="sec-head" data-reveal>
    <span class="roman">VI — Dúvidas</span>
    <h2>O que todo mundo <em>pergunta antes</em></h2>
  </div>
  <div class="faqs" data-reveal>
    <details class="faq"><summary>Preciso entender de cabelo?<span class="pm"></span></summary><p class="ans">Zero. É feito justamente pra quem não faz ideia por onde começar.</p></details>
    <details class="faq"><summary>Minha foto fica guardada?<span class="pm"></span></summary><p class="ans">Não. Ela é guardada de forma privada só durante a análise e apagada logo depois. Ninguém vê.</p></details>
    <details class="faq"><summary>Quanto tempo até receber?<span class="pm"></span></summary><p class="ans">Na hora. Pagou, respondeu, recebeu o PDF. Simples.</p></details>
    <details class="faq"><summary>Serve pro meu tipo de cabelo?<span class="pm"></span></summary><p class="ans">Serve. Liso, ondulado, cacheado ou crespo — o cronograma é montado pelo seu perfil.</p></details>
    <details class="faq"><summary>E se eu não gostar?<span class="pm"></span></summary><p class="ans">Tem 7 dias de garantia. Não rolou, devolve o dinheiro.</p></details>
  </div>
</section>

<section class="final wrap">
  <span class="label" data-reveal style="display:block;margin-bottom:22px">A decisão</span>
  <h2 data-reveal>Daqui a um mês seu cabelo<br>pode tá melhor.<br><em>Ou exatamente igual.</em></h2>
  <p data-reveal>A única diferença é parar de tentar no escuro e seguir um caminho que funciona. Custa menos que um lanche e fica com você pra sempre.</p>
  <div class="cta-wrap" data-reveal style="margin-top:8px">
    <a href="/comecar" data-cta class="btn">Quero meu cronograma <span class="arr">→</span></a>
    <div class="cta-support"><span>Pronto na hora</span><span>R$ 29,90</span><span>Garantia de 7 dias</span></div>
  </div>
</section>

<footer>
  <div class="wrap">
    <img src="/brand/wordmark.svg" alt="Mane" class="logo" style="height:44px;width:auto;display:block;margin-bottom:14px;" />
    <p>Cronograma capilar masculino personalizado.<br>Pronto na hora · R$ 29,90.</p>
  </div>
</footer>
`;

function LandingPage() {
  const navigate = useNavigate();

  useEffect(() => {
    // Reveal-on-scroll
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("in");
            io.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.1, rootMargin: "0px 0px -7% 0px" },
    );
    document.querySelectorAll("[data-reveal]").forEach((el) => io.observe(el));

    // Intercept CTA clicks → SPA navigate to /comecar
    const onClick = (e: MouseEvent) => {
      const target = (e.target as HTMLElement)?.closest<HTMLAnchorElement>("a[data-cta]");
      if (!target) return;
      e.preventDefault();
      navigate({ to: "/comecar" as never });
    };
    document.addEventListener("click", onClick);

    return () => {
      io.disconnect();
      document.removeEventListener("click", onClick);
    };
  }, [navigate]);

  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: LANDING_CSS }} />
      <div className="landing-root" dangerouslySetInnerHTML={{ __html: LANDING_HTML }} />
    </>
  );
}
