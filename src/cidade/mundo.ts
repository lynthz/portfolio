import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CatmullRomCurve3,
  Color,
  Group,
  InstancedBufferAttribute,
  InstancedMesh,
  LineSegments,
  Mesh,
  Object3D,
  PlaneGeometry,
  QuadraticBezierCurve3,
  ShaderMaterial,
  SphereGeometry,
  TubeGeometry,
  Vector3,
  type Scene,
} from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { letreiros, telao } from './letreiros';
import { Malha, sorteio, type V3 } from './malha';
import { acender, comuns, fachada, GLSL, solido } from './materiais';
import { barraca, cadeado, carro, pessoa } from './modelos';

/** Objetos nesta camada não aparecem no reflexo do asfalto. */
export const SEM_REFLEXO = 1;

/** Terraço dos servidores. */
const TERRACO = { x: 17, z: -104, l: 18, p: 20, y: 26 } as const;

function predios(): InstancedMesh {
  const r = sorteio(11);
  const lista: { pos: V3; tam: V3; tipo: V3 }[] = [];
  const por = (
    x: number,
    z: number,
    l: number,
    p: number,
    a: number,
    acesas: number,
    tipo = -1,
  ) => {
    lista.push({
      pos: [x, a / 2, z],
      tam: [l, a, p],
      tipo: [r(1, 90), acesas, tipo < 0 ? Math.floor(r(0, 3)) : tipo],
    });
  };
  por(TERRACO.x, TERRACO.z, TERRACO.l, TERRACO.p, TERRACO.y, 0.3, 1);
  for (const lado of [-1, 1]) {
    let z = 34;
    while (z > -136) {
      const p = r(8, 14);
      const meio = z - p / 2;
      z -= p;
      if (meio < -26 && meio > -41) continue; // cruzamento
      const noTerraco = lado > 0 && meio < -88 && meio > -121;
      if (!noTerraco) {
        const l = r(12, 17);
        const a = r(17, 40);
        por(lado * (8 + l / 2), meio, l, p, a, r(0.18, 0.42));
        if (r() > 0.5)
          por(lado * (10.5 + l / 2), meio, l * 0.7, p * 0.7, a + r(4, 9), r(0.15, 0.3));
      }
      if (r() > 0.25)
        por(lado * r(34, 42), meio, r(12, 18), p, noTerraco ? r(16, 24) : r(38, 76), r(0.2, 0.45));
    }
  }
  // Horizonte, com um clarão livre em volta da praça.
  for (let i = 0; i < 620; i++) {
    const x = r(-300, 300);
    const z = r(-470, -20);
    if (Math.abs(x) < 52 && z > -232) continue;
    if (Math.abs(x) < 60 && z > -160) continue;
    const longe = z < -260;
    por(x, z, r(11, 24), r(11, 24), longe ? r(20, 105) * r(0.6, 1) : r(12, 48), r(0.18, 0.5));
  }
  // Altino Arantes: o prédio em degraus do centro.
  for (const [l, a] of [
    [34, 44],
    [25, 66],
    [17, 88],
    [10, 102],
    [6, 110],
  ] as const)
    por(-27, -262, l, l, a, 0.5, 2);

  const geo = new BoxGeometry(1, 1, 1);
  const dados = new Float32Array(lista.length * 3);
  const malha = new InstancedMesh(geo, fachada, lista.length);
  const o = new Object3D();
  lista.forEach((p, i) => {
    o.position.set(...p.pos);
    o.scale.set(...p.tam);
    o.updateMatrix();
    malha.setMatrixAt(i, o.matrix);
    dados.set(p.tipo, i * 3);
  });
  geo.setAttribute('aPredio', new InstancedBufferAttribute(dados, 3));
  malha.frustumCulled = false;
  return malha;
}

function rua(m: Malha) {
  const r = sorteio(5);
  for (const lado of [-1, 1]) {
    for (const [z0, z1] of [
      [36, -26],
      [-41, -140],
    ] as const) {
      m.caixa([lado * 6.6, 0.09, (z0 + z1) / 2], [3, 0.18, z0 - z1], '#6d7472');
      m.caixa([lado * 5.08, 0.1, (z0 + z1) / 2], [0.16, 0.21, z0 - z1], '#a9aba4');
    }
    for (let z = 20; z > -134; z -= r(2.2, 4.4)) {
      if (z < -25 && z > -42) continue; // cruzamento
      if (lado < 0 && z < -55 && z > -76) continue; // telão
      // Ar-condicionado, toldo e canos nas fachadas.
      const y = 5.4 + Math.floor(r(0, 6)) * 3.1;
      m.caixa([lado * 7.75, y, z], [0.5, 0.62, 0.95], '#8e9896');
      m.caixa([lado * 7.48, y, z - 0.12], [0.04, 0.46, 0.5], '#252c2e');
      if (r() > 0.55)
        m.tubo([lado * 7.88, 0.2, z + 1], [lado * 7.88, r(9, 17), z + 1], 0.07, '#59625f');
      if (r() > 0.5) {
        const cor = ['#8d2f2a', '#255f5c', '#a56b2b', '#4b5550'][Math.floor(r(0, 4))] ?? '#4b5550';
        m.caixa([lado * 7.35, 3.7, z], [1.5, 0.07, 3], cor, 0, [0, 0, lado * 0.32]);
      }
      if (r() > 0.72) {
        const by = 8.4 + Math.floor(r(0, 3)) * 3.1;
        m.caixa([lado * 7.5, by, z], [1, 0.12, 2.8], '#747c79');
        for (let k = 0; k <= 8; k++)
          m.caixa([lado * 7.03, by + 0.5, z - 1.35 + k * 0.337], [0.035, 0.95, 0.035], '#4b5552');
        m.caixa([lado * 7.03, by + 1, z], [0.06, 0.06, 2.8], '#4b5552');
      }
    }
    for (const z of [10, -8, -24, -52, -72, -92, -112, -130]) {
      if (lado > 0 && z === -52) continue; // a câmera passa aqui
      const x = lado * 5.5;
      m.tubo([x, 0.18, z], [x, 7.6, z], 0.09, '#4a5351');
      m.tubo([x, 7.6, z], [x - lado * 1.9, 7.9, z], 0.06, '#4a5351');
      m.caixa([x - lado * 2, 7.88, z], [0.95, 0.12, 0.34], '#4a5351');
      m.caixa([x - lado * 2, 7.8, z], [0.8, 0.05, 0.26], '#ffbd73', 7);
    }
  }
  for (const z of [10, -24, -52, -92]) acender(new Vector3(0, 7.2, z), new Color('#ff9c48'), 3);
  // Fios de poste a poste e atravessando a rua, longe do caminho da câmera.
  const fio = (a: V3, b: V3, queda: number) => {
    const p0 = new Vector3(...a);
    const p1 = new Vector3(...b);
    const c = p0.clone().lerp(p1, 0.5);
    c.y -= queda;
    m.add(
      new TubeGeometry(new QuadraticBezierCurve3(p0, c, p1), 14, 0.022, 4),
      [0, 0, 0],
      '#0b0f10',
    );
  };
  for (const lado of [-1, 1])
    for (const [a, b] of [
      [24, 10],
      [10, -8],
      [-8, -24],
      [-52, -72],
      [-72, -92],
      [-92, -112],
    ] as const)
      for (let k = lado > 0 && a === -52 ? 4 : 0; k < 4; k++)
        fio([lado * 5.5, 7.1 - k * 0.27, a], [lado * 5.5, 7.1 - k * 0.27, b], 0.9 + k * 0.17);
  for (const [z, y] of [
    [2, 9.5],
    [-11, 11],
    [-18, 12.4],
    [-22, 9.8],
  ] as const)
    for (let k = 0; k < 3; k++)
      fio([-8, y + k * 0.5, z + k], [8, y + 1.2 - k * 0.7, z - 2 + k], 1.6 + k * 0.4);

  barraca(m, 6.5, -6);
  acender(new Vector3(6, 2.3, -6), new Color('#ffb45e'), 3.4);
  // Máquinas de bebida.
  for (const [x, z, cor] of [
    [-7.5, -7, '#3fe6d2'],
    [-7.5, -8.3, '#ff5a52'],
    [7.5, -50, '#3fe6d2'],
  ] as const) {
    const s = Math.sign(x);
    m.caixa([x, 1.1, z], [0.8, 1.85, 1.1], cor);
    m.caixa([x - s * 0.41, 1.3, z], [0.02, 1.1, 0.9], '#e9f7f2', 0.9);
    for (let i = 0; i < 15; i++)
      m.caixa(
        [x - s * 0.44, 0.92 + Math.floor(i / 5) * 0.36, z - 0.34 + (i % 5) * 0.17],
        [0.03, 0.24, 0.09],
        ['#c2372f', '#2b8f86', '#d69a4a'][i % 3] ?? '#c2372f',
        0.5,
      );
  }
  // Moldura do telão.
  m.caixa([-7.86, 11, -66], [0.5, 9.2, 15.2], '#262d2f');
  acender(new Vector3(-3.5, 10, -66), new Color('#35c9bd'), 7);
}

const RACK = new Vector3(TERRACO.x, TERRACO.y, TERRACO.z);

function terraco(m: Malha) {
  const r = sorteio(8);
  const { x, y, z } = RACK;
  const l = TERRACO.l / 2;
  const p = TERRACO.p / 2;
  for (const s of [-1, 1]) {
    m.caixa([x + s * l, y + 0.5, z], [0.3, 1, TERRACO.p], '#7b8380');
    m.caixa([x, y + 0.5, z + s * p], [TERRACO.l, 1, 0.3], '#7b8380');
  }
  // Fileiras de racks, com as portas viradas para a câmera.
  for (let f = 0; f < 3; f++)
    for (let c = 0; c < 6; c++) {
      const cx = x - 6 + c * 2;
      const cz = z + 6.2 - f * 4.2;
      m.caixa([cx, y + 1.75, cz], [1.75, 3.5, 1.7], '#252d30');
      for (let u = 0; u < 11; u++) {
        const uy = y + 0.38 + u * 0.28;
        m.caixa([cx, uy, cz + 0.87], [1.5, 0.23, 0.06], u % 4 === 3 ? '#59666a' : '#3b474b');
        for (let k = 0; k < 5; k++)
          if (r() > 0.3)
            m.caixa(
              [cx - 0.62 + k * 0.13, uy, cz + 0.91],
              [0.07, 0.07, 0.02],
              r() > 0.86 ? '#ff5a52' : r() > 0.35 ? '#43e8d3' : '#ffc36b',
              r(3, 7),
            );
        m.caixa([cx + 0.4, uy, cz + 0.91], [0.5, 0.025, 0.02], '#43e8d3', r(0.3, 2));
      }
      m.caixa([cx, y + 3.56, cz + 0.8], [1.6, 0.06, 0.06], '#43e8d3', 3.4);
      m.tubo([cx, y + 3.5, cz - 0.4], [cx, y + 4.1, cz - 0.4], 0.07, '#59666a');
    }
  for (let f = 0; f < 3; f++) {
    m.caixa([x - 1, y + 4.15, z + 5.8 - f * 4.2], [12, 0.12, 0.5], '#6b7775');
    acender(new Vector3(x - 1, y + 2.2, z + 8.2 - f * 4.2), new Color('#39cfc0'), 3);
  }
  // Torre treliçada, como as da Paulista.
  const [tx, tz] = [x + 5.4, z - 7];
  let ant = 1.5;
  for (let i = 0; i < 9; i++) {
    const y0 = y + i * 2.6;
    const larg = 1.5 * (1 - (i + 1) / 10);
    const c: readonly [number, number][] = [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ];
    c.forEach(([a, b], k) => {
      const [d, e] = c[(k + 1) % 4] ?? [0, 0];
      const cor = i % 2 ? '#e8e4da' : '#d2382f';
      m.tubo(
        [tx + a * ant, y0, tz + b * ant],
        [tx + a * larg, y0 + 2.6, tz + b * larg],
        0.075,
        cor,
        0.25,
      );
      m.tubo(
        [tx + a * ant, y0, tz + b * ant],
        [tx + d * larg, y0 + 2.6, tz + e * larg],
        0.04,
        cor,
        0.2,
      );
      m.tubo(
        [tx + a * larg, y0 + 2.6, tz + b * larg],
        [tx + d * larg, y0 + 2.6, tz + e * larg],
        0.04,
        cor,
        0.2,
      );
    });
    ant = larg;
  }
  m.tubo([tx, y + 23, tz], [tx, y + 28, tz], 0.05, '#e8e4da', 0.3);
  m.add(new SphereGeometry(0.22, 12, 10), [tx, y + 28, tz], '#ff3a30', 9);
}

function praca(m: Malha) {
  // MASP: dois pórticos vermelhos segurando a caixa de vidro.
  const z = -186;
  m.caixa([0, 0.05, z], [104, 0.1, 88], '#3d4443');
  for (const s of [-1, 1]) {
    for (const x of [-37, 37]) m.caixa([x, 13, z + s * 11], [3.4, 26, 2.8], '#e02a20', 0.32);
    m.caixa([0, 25, z + s * 11], [77.4, 2.9, 2.8], '#e02a20', 0.32);
  }
  m.caixa([0, 16.5, z], [71, 12.4, 19], '#1c2628');
  for (const s of [-1, 1])
    for (let i = 0; i < 44; i++)
      for (let k = 0; k < 2; k++)
        m.caixa(
          [-34.4 + i * 1.6, 13.4 + k * 6, z + s * 9.55],
          [1.42, 5.1, 0.1],
          '#ffd59a',
          0.35 + ((i * 7 + k * 3) % 5) * 0.12,
        );
  m.caixa([0, 10.2, z], [66, 0.1, 15], '#ffe2b4', 0.7);
  // Coroamento e bandeira do Altino Arantes.
  m.caixa([-27, 111, -262], [6.6, 2, 6.6], '#ffe3b0', 1.8);
  for (const [l, y] of [
    [17.6, 88],
    [10.6, 102],
    [25.6, 66],
  ] as const)
    m.caixa([-27, y, -262], [l, 0.7, l], '#ffd08a', 1.8);
  m.tubo([-27, 112, -262], [-27, 128, -262], 0.22, '#d8dcd8', 0.4);
  for (let i = 0; i < 7; i++)
    m.caixa([-22.6, 121 + i * 0.75, -262], [8.4, 0.75, 0.2], i % 2 ? '#1c1f20' : '#f4f1ea', 0.7);
}

/** Asfalto molhado: reflexo nítido nas poças e borrado no resto. */
function asfalto(resolucao: number) {
  const chao = new Reflector(new PlaneGeometry(700, 700), {
    textureWidth: resolucao,
    textureHeight: resolucao,
    multisample: 0,
    clipBias: 0.001,
    shader: {
      name: 'Asfalto',
      uniforms: {
        color: { value: null },
        tDiffuse: { value: null },
        textureMatrix: { value: null },
        ...comuns,
      },
      vertexShader: /* glsl */ `
        uniform mat4 textureMatrix;
        varying vec4 vRef;
        varying vec3 vPos;
        void main() {
          vRef = textureMatrix * vec4(position, 1.0);
          vec4 p = modelMatrix * vec4(position, 1.0);
          vPos = p.xyz;
          gl_Position = projectionMatrix * viewMatrix * p;
        }`,
      fragmentShader: /* glsl */ `
        ${GLSL}
        uniform sampler2D tDiffuse;
        varying vec4 vRef;
        varying vec3 vPos;
        vec2 gota(vec2 p) {
          vec2 id = floor(p), f = fract(p) - 0.5;
          float h = hash(id);
          float t = fract(uTempo * 0.9 + h * 7.0);
          vec2 c = f - (vec2(hash(id + 3.0), hash(id + 5.0)) - 0.5) * 0.5;
          float d = length(c);
          return c / (d + 0.001) * sin((d - t * 0.35) * 60.0) * smoothstep(0.06, 0.0, abs(d - t * 0.35)) * (1.0 - t);
        }
        void main() {
          vec2 p = vPos.xz;
          vec3 v = vPos - cameraPosition;
          float dist = length(v);
          float poca = smoothstep(0.47, 0.6, ruido(p * vec2(0.42, 0.2)) * 0.72 + ruido(p * 1.5) * 0.28);
          float grao = ruido(p * 34.0);
          vec2 onda = (vec2(ruido(p * 3.0 + uTempo * 0.5), ruido(p * 3.0 - uTempo * 0.45 + 9.0)) - 0.5) * 0.012;
          onda += (gota(p * 2.3) + gota(p * 3.7 + 0.4)) * 0.012 * exp(-dist * 0.06);
          onda += (vec2(grao, ruido(p * 31.0 + 4.0)) - 0.5) * 0.022 * (1.0 - poca);
          vec2 uv = vRef.xy / vRef.w + onda / (1.0 + dist * 0.04);
          float espalha = mix(0.075, 0.008, poca);
          vec3 ref = vec3(0.0);
          float soma = 0.0;
          for (int i = -4; i <= 4; i++) {
            float k = float(i) + hash(gl_FragCoord.xy) - 0.5;
            float peso = exp(-k * k * 0.11);
            ref += min(texture2D(tDiffuse, uv + vec2(0.0, k * espalha * 0.25)).rgb, vec3(3.0)) * peso;
            soma += peso;
          }
          ref /= soma;
          float rasante = pow(1.0 - clamp(-v.y / dist, 0.0, 1.0), 2.5);
          vec3 cor = vec3(0.075, 0.085, 0.088) * (0.5 + 0.7 * grao);
          // Faixa central e faixa de pedestres, gastas.
          float gasto = smoothstep(0.25, 0.6, ruido(p * 5.0));
          float tinta = step(abs(p.x), 0.08) * step(0.45, fract(p.y / 5.0)) * step(-138.0, p.y);
          float zebra = step(abs(p.x), 4.6) * step(0.5, fract(p.x / 1.15)) *
            (step(abs(p.y + 23.8), 1.5) + step(abs(p.y + 43.2), 1.5));
          cor = mix(cor, vec3(0.62, 0.6, 0.54), max(tinta, zebra) * gasto * 0.75);
          cor *= luzes(vPos, vec3(0, 1, 0));
          cor = mix(cor, ref, mix(0.38, 0.85, poca) * mix(0.3, 1.0, rasante));
          gl_FragColor = vec4(neblina(cor, vPos), 1.0);
        }`,
    },
  });
  // O Reflector clona os uniforms; aqui eles voltam a ser os compartilhados.
  const mat = chao.material as ShaderMaterial;
  Object.assign(mat.uniforms, comuns);
  chao.rotation.x = -Math.PI / 2;
  chao.position.z = -150;
  return chao;
}

function chuva(quantidade: number) {
  const r = sorteio(3);
  const pos = new Float32Array(quantidade * 6);
  const fim = new Float32Array(quantidade * 2);
  for (let i = 0; i < quantidade; i++) {
    const p = [r(0, 36), r(0, 24), r(0, 36)];
    pos.set([...p, ...p], i * 6);
    fim.set([0, 1], i * 2);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(pos, 3));
  g.setAttribute('aFim', new BufferAttribute(fim, 1));
  const mat = new ShaderMaterial({
    uniforms: comuns,
    transparent: true,
    depthWrite: false,
    vertexShader: /* glsl */ `
      attribute float aFim;
      uniform float uTempo;
      varying float vA;
      void main() {
        vec3 caixa = vec3(36.0, 24.0, 36.0);
        vec3 p = position;
        p.y -= uTempo * (19.0 + fract(position.x * 7.0) * 7.0);
        vec3 canto = cameraPosition - caixa * 0.5;
        p = canto + mod(p - canto, caixa);
        p += vec3(0.03, 0.62, 0.0) * aFim;
        float d = distance(p, cameraPosition);
        vA = (1.0 - aFim) * smoothstep(1.2, 4.0, d) * (1.0 - smoothstep(9.0, 18.0, d)) * step(0.0, p.y);
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      varying float vA;
      void main() { gl_FragColor = vec4(vec3(0.6, 0.8, 0.82), vA * 0.3); }`,
  });
  const linhas = new LineSegments(g, mat);
  linhas.frustumCulled = false;
  linhas.layers.set(SEM_REFLEXO);
  return linhas;
}

function abobada() {
  const mat = new ShaderMaterial({
    uniforms: comuns,
    side: 1,
    depthWrite: false,
    vertexShader: /* glsl */ `
      varying vec3 vPos;
      void main() {
        vPos = position;
        vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0);
        gl_Position = p.xyww;
      }`,
    fragmentShader: /* glsl */ `
      ${GLSL}
      varying vec3 vPos;
      void main() {
        vec3 d = normalize(vPos);
        vec2 q = d.xz / (abs(d.y) + 0.22);
        float n = ruido(q * 1.6 + uTempo * 0.012) * 0.6 + ruido(q * 4.1) * 0.4;
        vec3 cor = ceu(d) * (0.75 + n * 0.75 * smoothstep(0.02, 0.3, d.y));
        gl_FragColor = vec4(cor, 1.0);
      }`,
  });
  const m = new Mesh(new SphereGeometry(500, 32, 24), mat);
  m.frustumCulled = false;
  m.renderOrder = -1;
  return m;
}

function trafego() {
  const r = sorteio(21);
  const grupo = new Group();
  const vias = [
    { eixo: 'z', fixo: -2.6, y: 19, de: 40, ate: -260, vel: -13, n: 9 },
    { eixo: 'z', fixo: 2.8, y: 23.5, de: 40, ate: -260, vel: 11, n: 9 },
    { eixo: 'x', fixo: -33, y: 15, de: -130, ate: 130, vel: 14, n: 7 },
    { eixo: 'x', fixo: -148, y: 40, de: -200, ate: 200, vel: -17, n: 12 },
    { eixo: 'x', fixo: -224, y: 56, de: -200, ate: 200, vel: 15, n: 12 },
  ] as const;
  const cores = ['#a63a33', '#2d6d69', '#c2923f', '#a9b1ae'];
  const carros = vias.flatMap((via) =>
    Array.from({ length: via.n }, (_, i) => ({
      via,
      fase: (i + r(0.1, 0.8)) / via.n,
      dy: r(-0.7, 0.7),
    })),
  );
  const malhas = cores.map((c, k) => {
    const n = carros.filter((_, i) => i % cores.length === k).length;
    const m = new InstancedMesh(carro(c, true), solido, n);
    m.frustumCulled = false;
    grupo.add(m);
    return m;
  });
  const o = new Object3D();
  const mover = (tempo: number) => {
    carros.forEach(({ via, fase, dy }, i) => {
      const compr = Math.abs(via.ate - via.de);
      const andou = (((fase * compr + tempo * via.vel) % compr) + compr) % compr;
      const s = Math.min(via.de, via.ate) + andou;
      const y = via.y + dy + Math.sin(tempo * 1.3 + i) * 0.15;
      if (via.eixo === 'z') o.position.set(via.fixo, y, s);
      else o.position.set(s, y, via.fixo);
      const frente = via.vel < 0 ? 0 : Math.PI;
      o.rotation.y = via.eixo === 'z' ? frente : frente + Math.PI / 2;
      o.updateMatrix();
      malhas[i % cores.length]?.setMatrixAt(Math.floor(i / cores.length), o.matrix);
    });
    for (const m of malhas) m.instanceMatrix.needsUpdate = true;
  };
  return { grupo, mover };
}

/** Feixes de dados saindo da torre do terraço para outros prédios. */
function feixes() {
  const de = new Vector3(TERRACO.x + 5.4, TERRACO.y + 24, TERRACO.z - 7);
  const mat = new ShaderMaterial({
    uniforms: comuns,
    transparent: true,
    depthWrite: false,
    blending: 2,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform float uTempo;
      varying vec2 vUv;
      void main() {
        float pulso = smoothstep(0.9, 1.0, fract(vUv.x * 3.0 - uTempo * 0.45));
        gl_FragColor = vec4(vec3(0.25, 1.0, 0.88) * (0.22 + pulso * 4.0), 1.0);
      }`,
  });
  const g = new Group();
  for (const [x, y, z] of [
    [-27, 113, -262],
    [-40, 52, -120],
    [70, 48, -190],
    [40, 24, -100],
    [-6, 27, -186],
  ] as const) {
    const ate = new Vector3(x, y, z);
    const meio = de.clone().lerp(ate, 0.5);
    meio.y += de.distanceTo(ate) * 0.14;
    g.add(new Mesh(new TubeGeometry(new CatmullRomCurve3([de, meio, ate]), 60, 0.07, 6), mat));
  }
  g.traverse((o) => {
    o.layers.set(SEM_REFLEXO);
  });
  return g;
}

export function montar(cena: Scene, leve: boolean) {
  const m = new Malha();
  rua(m);
  terraco(m);
  praca(m);
  cena.add(abobada(), predios(), letreiros(m), new Mesh(m.unir(), solido));

  const tela = telao(14.6, 8.6);
  tela.malha.position.set(-7.58, 11, -66);
  tela.malha.rotation.y = Math.PI / 2;
  cena.add(tela.malha);

  const estacionado = new Mesh(carro('#c2923f', false), solido);
  estacionado.position.set(-3.9, 0, 1.5);
  const outro = new Mesh(carro('#2d6d69', false), solido);
  outro.position.set(3.9, 0, -17);
  cena.add(estacionado, outro);

  const figura = pessoa();
  figura.position.set(0.5, 0, 6.6);
  figura.rotation.y = 0.12;
  cena.add(figura);

  const trava = cadeado();
  trava.grupo.position.set(0, 7.4, -33);
  cena.add(trava.grupo);
  acender(new Vector3(0, 6, -33), new Color('#37e6cf'), 9);

  const carros = trafego();
  cena.add(carros.grupo, feixes(), chuva(leve ? 1400 : 4200), asfalto(leve ? 512 : 1024));

  /** `p` vai de 0 a 4: uma unidade por seção. */
  return (tempo: number, p: number) => {
    comuns.uTempo.value = tempo;
    carros.mover(tempo);
    figura.rotation.z = Math.sin(tempo * 1.1) * 0.008;
    const fecha = Math.min(1, Math.max(0, (p - 0.55) / 0.4));
    const queda = fecha * fecha * (3 - 2 * fecha);
    trava.haste.position.y = 3.15 - queda * 0.85;
    trava.haste.rotation.y = (1 - queda) * 0.9;
    trava.grupo.rotation.y = Math.sin(tempo * 0.5) * 0.28;
    trava.aneis.forEach((a, i) => {
      a.rotation.z = tempo * (i ? -0.16 : 0.25);
    });
    tela.escrever((p - 1.4) / 0.75);
  };
}
