import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import {
  CatmullRomCurve3,
  HalfFloatType,
  PerspectiveCamera,
  Scene,
  Vector2,
  Vector3,
  WebGLRenderer,
  WebGLRenderTarget,
  ACESFilmicToneMapping,
} from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import './cidade.css';
import { FONTE } from './letreiros';
import { montar, SEM_REFLEXO } from './mundo';

const v = (x: number, y: number, z: number) => new Vector3(x, y, z);

/** Uma parada por seção, com um ponto de passagem entre elas. `lado` é onde fica o texto. */
const PARADAS = [
  { pos: v(-0.7, 1.55, 11.4), alvo: v(0.5, 2.35, 0), lado: -1 },
  { pos: v(-0.9, 2.3, -2), alvo: v(0, 5.4, -30), lado: 0 },
  { pos: v(0.6, 3, -18.5), alvo: v(0, 6.9, -33), lado: 1 },
  { pos: v(2.6, 3.8, -36), alvo: v(-4, 8.2, -62), lado: 0.6 },
  { pos: v(5.6, 7.4, -51), alvo: v(-7.6, 10.3, -65), lado: 1 },
  { pos: v(-1.5, 19, -68), alvo: v(9, 24, -96), lado: 0 },
  { pos: v(4.5, 32.5, -83), alvo: v(16, 29.6, -103), lado: -1 },
  { pos: v(0, 46, -84), alvo: v(-2, 34, -170), lado: -1 },
  { pos: v(-1, 58, -78), alvo: v(-15, 53, -215), lado: -1 },
];
const trajeto = new CatmullRomCurve3(PARADAS.map((p) => p.pos));
const olhar = new CatmullRomCurve3(PARADAS.map((p) => p.alvo));
const ULTIMA = (PARADAS.length - 1) / 2;

const parado = matchMedia('(prefers-reduced-motion: reduce)').matches;
const leve = matchMedia('(max-width: 900px), (pointer: coarse)').matches;

function iniciar(canvas: HTMLCanvasElement) {
  const renderer = new WebGLRenderer({ canvas, powerPreference: 'high-performance' });
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.4;
  const cena = new Scene();
  const camera = new PerspectiveCamera(48, 1, 0.1, 900);
  camera.layers.enable(SEM_REFLEXO);
  const atualizar = montar(cena, leve);

  const composer = new EffectComposer(
    renderer,
    new WebGLRenderTarget(1, 1, { type: HalfFloatType, samples: leve ? 0 : 4 }),
  );
  composer.addPass(new RenderPass(cena, camera));
  composer.addPass(new UnrealBloomPass(new Vector2(1, 1), 0.36, 0.6, 0.9));
  composer.addPass(new OutputPass());
  const lente = new ShaderPass({
    uniforms: { tDiffuse: { value: null }, uTempo: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D tDiffuse;
      uniform float uTempo;
      varying vec2 vUv;
      void main() {
        vec2 c = vUv - 0.5;
        vec2 d = c * dot(c, c) * 0.009;
        vec3 cor = vec3(texture2D(tDiffuse, vUv + d).r, texture2D(tDiffuse, vUv).g, texture2D(tDiffuse, vUv - d).b);
        cor = mix(cor, cor * cor * (3.0 - 2.0 * cor), 0.55);
        float l = dot(cor, vec3(0.3, 0.6, 0.1));
        cor = mix(cor * vec3(0.86, 1.0, 1.06), cor, smoothstep(0.0, 0.4, l));
        cor *= 1.0 - dot(c, c) * 0.55;
        float g = fract(sin(dot(gl_FragCoord.xy + fract(uTempo) * 61.0, vec2(12.9898, 78.233))) * 43758.5453);
        gl_FragColor = vec4(cor + (g - 0.5) * 0.028, 1.0);
      }`,
  });
  composer.addPass(lente);

  let escala = Math.min(devicePixelRatio, leve ? 1.25 : 1.75);
  let retrato = false;
  const redimensionar = () => {
    // Tamanho do canvas fixo, que não pula quando a barra do celular some.
    const { clientWidth: w, clientHeight: h } = canvas;
    retrato = h >= w;
    camera.aspect = w / h;
    camera.fov = retrato ? 62 : 48;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(escala);
    renderer.setSize(w, h, false);
    composer.setPixelRatio(escala);
    composer.setSize(w, h);
  };
  redimensionar();

  const estado = { p: 0 };
  const mouse = { x: 0, y: 0 };
  const alvo = v(0, 0, 0);
  const raiz = document.documentElement;
  const desenhar = (tempo: number) => {
    const p = estado.p;
    const u = Math.min(1, Math.max(0, p / ULTIMA));
    trajeto.getPoint(u, camera.position);
    olhar.getPoint(u, alvo);
    camera.position.x += mouse.x * 0.35 + Math.sin(tempo * 0.4) * 0.05;
    camera.position.y += -mouse.y * 0.2 + Math.sin(tempo * 0.55) * 0.04;
    camera.lookAt(alvo);
    const i = Math.min(PARADAS.length - 2, Math.floor(u * (PARADAS.length - 1)));
    const f = u * (PARADAS.length - 1) - i;
    const a = PARADAS[i]?.lado ?? 0;
    const lado = a + ((PARADAS[i + 1]?.lado ?? 0) - a) * f;
    // Desloca o quadro para o assunto ficar no lado livre do texto.
    const { clientWidth: w, clientHeight: h } = canvas;
    camera.setViewOffset(w, h, retrato ? 0 : lado * w * 0.19, retrato ? h * 0.17 : 0, w, h);
    raiz.style.setProperty('--direita', String(Math.min(1, Math.max(0, (lado + 1) / 2))));
    atualizar(tempo, p);
    const uTempo = lente.uniforms.uTempo;
    if (uTempo) uTempo.value = tempo;
    composer.render();
  };

  gsap.registerPlugin(ScrollTrigger);
  if (parado) {
    // Sem movimento contínuo: um quadro parado por seção.
    const saltar = (n: number) => {
      estado.p = n;
      desenhar(4);
    };
    gsap.utils.toArray<HTMLElement>('main section').forEach((s, n) => {
      ScrollTrigger.create({
        trigger: s,
        start: 'top 50%',
        end: 'bottom 50%',
        onToggle: (t) => {
          if (t.isActive) saltar(n);
        },
      });
    });
    saltar(estado.p);
    addEventListener('resize', () => {
      redimensionar();
      desenhar(4);
    });
    return;
  }

  addEventListener('resize', redimensionar);
  const linha = gsap.timeline({
    scrollTrigger: { trigger: 'main', start: 'top top', end: 'bottom bottom', scrub: 1.1 },
  });
  // Cada trecho começa quando o texto da seção termina e acaba quando o próximo chega.
  for (let n = 1; n <= ULTIMA; n++) {
    linha.to(estado, { p: n, duration: 1.35, ease: 'sine.inOut' }, n * 2 - 1.5);
  }
  linha.to({}, { duration: 0.01 }, ULTIMA * 2 - 0.01);

  if (matchMedia('(hover: hover)').matches) {
    const x = gsap.quickTo(mouse, 'x', { duration: 1.2, ease: 'power3' });
    const y = gsap.quickTo(mouse, 'y', { duration: 1.2, ease: 'power3' });
    addEventListener('pointermove', (e) => {
      x((e.clientX / innerWidth) * 2 - 1);
      y((e.clientY / innerHeight) * 2 - 1);
    });
  }

  // Máquina lenta: baixa a resolução em degraus até ficar fluido.
  let soma = 0;
  let quadros = 0;
  gsap.ticker.add((tempo, delta) => {
    desenhar(tempo);
    if (delta > 400) return;
    soma += delta;
    quadros += 1;
    if (quadros < 50) return;
    if (soma / quadros > 26 && escala > 0.6) {
      escala = Math.max(0.6, escala * 0.8);
      redimensionar();
    }
    soma = quadros = 0;
  });
}

const canvas = document.querySelector<HTMLCanvasElement>('#cena');
if (canvas) {
  // Os letreiros são desenhados com a fonte do site, então ela precisa chegar antes.
  void document.fonts
    .load(`800 40px ${FONTE}`)
    .catch(() => [])
    .then(() => {
      try {
        iniciar(canvas);
      } catch (erro) {
        // Sem WebGL a página segue legível, só com o fundo escuro.
        console.warn('Cena 3D indisponível', erro);
        canvas.remove();
      }
    });
}
