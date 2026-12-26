import {
  AdditiveBlending,
  Color,
  DoubleSide,
  ShaderMaterial,
  Vector3,
  type IUniform,
  type Texture,
} from 'three';

const MAX_LUZES = 24;

/** Uniforms compartilhados por referência: mudar aqui muda em todos os materiais. */
export const comuns = {
  uTempo: { value: 0 },
  uLuzPos: { value: Array.from({ length: MAX_LUZES }, () => new Vector3(0, -999, 0)) },
  uLuzCor: { value: Array.from({ length: MAX_LUZES }, () => new Color(0)) },
} satisfies Record<string, IUniform>;

let usadas = 0;

/** Os letreiros iluminam o que está em volta por aqui, sem as luzes do Three.js. */
export function acender(posicao: Vector3, cor: Color, forca: number) {
  const pos = comuns.uLuzPos.value[usadas];
  const c = comuns.uLuzCor.value[usadas];
  if (!pos || !c) return;
  pos.copy(posicao);
  c.copy(cor).multiplyScalar(forca);
  usadas += 1;
}

export const GLSL = /* glsl */ `
  uniform float uTempo;
  uniform vec3 uLuzPos[${String(MAX_LUZES)}];
  uniform vec3 uLuzCor[${String(MAX_LUZES)}];

  float hash(vec2 p) {
    vec3 q = fract(vec3(p.xyx) * 0.1031);
    q += dot(q, q.yzx + 33.33);
    return fract((q.x + q.y) * q.z);
  }
  float ruido(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x),
               mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
  }
  vec3 luzes(vec3 p, vec3 n) {
    vec3 soma = vec3(0.016, 0.03, 0.036) * (0.7 + 0.3 * n.y);
    for (int i = 0; i < ${String(MAX_LUZES)}; i++) {
      vec3 d = uLuzPos[i] - p;
      float q = dot(d, d);
      soma += uLuzCor[i] * max(0.0, dot(n, d / sqrt(q + 0.01)) * 0.75 + 0.25) / (1.0 + q * 0.09);
    }
    return soma;
  }
  vec3 ceu(vec3 dir) {
    float h = clamp(dir.y, -0.1, 1.0);
    vec3 alto = vec3(0.004, 0.012, 0.018);
    vec3 baixo = vec3(0.022, 0.066, 0.075);
    vec3 cor = mix(baixo, alto, smoothstep(-0.05, 0.55, h));
    float frente = pow(max(0.0, dot(normalize(vec3(dir.x, 0.0, dir.z)), vec3(0, 0, -1))), 3.0);
    return cor + vec3(0.16, 0.042, 0.03) * frente * exp(-max(h, 0.0) * 6.0);
  }
  vec3 neblina(vec3 cor, vec3 p) {
    vec3 v = p - cameraPosition;
    float d = length(v);
    return mix(ceu(v / d), cor, exp(-d * 0.0075 - d * d * 0.000006));
  }
`;

const uniforms = (extras: Record<string, IUniform> = {}) => ({ ...comuns, ...extras });

/** Material dos objetos: cor e emissão vêm dos vértices. */
export const solido = new ShaderMaterial({
  uniforms: uniforms(),
  side: DoubleSide,
  vertexShader: /* glsl */ `
    attribute vec4 aCor;
    varying vec4 vCor;
    varying vec3 vPos, vNor;
    void main() {
      mat4 m = modelMatrix;
      #ifdef USE_INSTANCING
        m = m * instanceMatrix;
      #endif
      vec4 p = m * vec4(position, 1.0);
      vPos = p.xyz;
      vNor = mat3(m) * normal;
      vCor = aCor;
      gl_Position = projectionMatrix * viewMatrix * p;
    }`,
  fragmentShader: /* glsl */ `
    ${GLSL}
    varying vec4 vCor;
    varying vec3 vPos, vNor;
    void main() {
      vec3 n = normalize(vNor) * (gl_FrontFacing ? 1.0 : -1.0);
      vec3 v = normalize(cameraPosition - vPos);
      vec3 cor = vCor.rgb * luzes(vPos, n);
      // Brilho de superfície molhada nas bordas.
      float borda = pow(1.0 - max(dot(n, v), 0.0), 3.0);
      cor += borda * 0.22 * luzes(vPos, reflect(-v, n)) * (1.0 - step(0.01, vCor.a));
      cor += vCor.rgb * vCor.a;
      gl_FragColor = vec4(neblina(cor, vPos), 1.0);
    }`,
});

/** Prédios: janelas, lajes e lojas calculadas a partir da posição no mundo. */
export const fachada = new ShaderMaterial({
  uniforms: uniforms(),
  vertexShader: /* glsl */ `
    attribute vec3 aPredio; // semente, proporção de janelas acesas, tipo
    varying vec3 vPos, vNor;
    flat varying vec3 vPredio;
    flat varying float vTopo;
    void main() {
      vec4 p = modelMatrix * instanceMatrix * vec4(position, 1.0);
      vPos = p.xyz;
      vNor = normal;
      vPredio = aPredio;
      vTopo = (modelMatrix * instanceMatrix * vec4(0, 0.5, 0, 1)).y;
      gl_Position = projectionMatrix * viewMatrix * p;
    }`,
  fragmentShader: /* glsl */ `
    ${GLSL}
    varying vec3 vPos, vNor;
    flat varying vec3 vPredio;
    flat varying float vTopo;
    void main() {
      vec3 n = normalize(vNor);
      float s = vPredio.x;
      vec3 base = mix(vec3(0.10, 0.135, 0.145), vec3(0.19, 0.155, 0.14), hash(vec2(s, 3.0)));
      float u = abs(n.x) > 0.5 ? vPos.z : vPos.x;
      float sujeira = ruido(vec2(u * 0.8, vPos.y * 0.25) + s) * 0.6 + ruido(vec2(u * 6.0, vPos.y * 0.7)) * 0.3;
      vec3 luz = luzes(vPos, n);
      vec3 cor = base * (0.45 + sujeira * 0.7) * luz;
      if (abs(n.y) < 0.5) {
        vec2 passo = vPredio.z < 0.5 ? vec2(1.7, 3.1) : (vPredio.z < 1.5 ? vec2(2.6, 3.1) : vec2(1.1, 3.6));
        vec2 g = vec2(u + s * 7.0, vPos.y - 5.0) / passo;
        vec2 id = floor(g), f = fract(g);
        vec2 aa = fwidth(g) * 0.75;
        vec2 a = vPredio.z < 0.5 ? vec2(0.2, 0.25) : (vPredio.z < 1.5 ? vec2(0.08, 0.34) : vec2(0.05, 0.12));
        vec2 b = vec2(1.0 - a.x, 0.86);
        vec2 m = smoothstep(a - aa, a + aa, f) * (1.0 - smoothstep(b - aa, b + aa, f));
        float perto = 1.0 - smoothstep(0.35, 1.1, max(aa.x, aa.y));
        float mascara = mix(0.5, m.x * m.y, perto) * step(5.0, vPos.y) * step(vPos.y, vTopo - 1.2);
        float r = hash(id + s * 13.0);
        float acesa = step(1.0 - vPredio.y, r);
        acesa = mix(vPredio.y * 0.8, acesa, perto);
        float tom = hash(id * 1.7 + s);
        vec3 lampada = tom < 0.62 ? vec3(1.0, 0.55, 0.22) : (tom < 0.86 ? vec3(0.95, 0.85, 0.65) : vec3(0.3, 0.85, 0.8));
        // Cortina, montante e teto dentro da janela.
        float dentro = 0.45 + 0.55 * smoothstep(0.2, 0.9, f.y);
        dentro *= 0.55 + 0.45 * step(0.35 + 0.4 * tom, fract(f.x * 2.0));
        dentro *= 0.35 + 0.65 * smoothstep(0.0, 0.03 + aa.x, abs(f.x - 0.5));
        vec3 vidro = vec3(0.012, 0.025, 0.03) + luz * 0.06;
        vec3 janela = mix(vidro, lampada * dentro * (0.35 + 1.1 * hash(id + 9.0)), acesa);
        cor = mix(cor, janela, mascara);
        // Laje entre andares.
        float laje = smoothstep(0.93 - aa.y, 0.93, f.y) * perto * step(5.0, vPos.y);
        cor += base * luz * laje * 0.7;
        // Lojas no térreo.
        if (vPos.y < 4.2 && vPos.y > 0.35 && abs(vPos.x) < 8.3 && abs(n.x) > 0.5) {
          float vao = (vPos.z + s) / 4.6;
          float loja = floor(vao), x = fract(vao);
          float q = hash(vec2(loja, s));
          float quadro = step(0.06, x) * step(x, 0.94) * step(vPos.y, 3.5);
          if (q > 0.45) {
            vec3 t = q > 0.8 ? vec3(0.5, 1.0, 0.9) : vec3(1.0, 0.66, 0.34);
            float prateleira = step(0.14, fract(vPos.y * 1.6)) * (0.35 + 0.65 * hash(vec2(floor(vPos.z * 7.0), floor(vPos.y * 1.6))));
            float porta = step(0.012, abs(x - 0.36)) * step(0.012, abs(x - 0.66));
            cor = mix(cor, t * prateleira * porta * (0.25 + 0.3 * vPos.y), quadro);
          } else {
            float ondas = 0.5 + 0.5 * sin(vPos.y * 42.0);
            cor = mix(cor, vec3(0.3) * (0.4 + 0.6 * ondas) * luz, quadro);
          }
        }
      }
      gl_FragColor = vec4(neblina(cor, vPos), 1.0);
    }`,
});

/** Letreiros e telões: textura que emite luz. */
export function emissivo(mapa: Texture, forca: number, falha = 0) {
  return new ShaderMaterial({
    uniforms: uniforms({
      uMapa: { value: mapa },
      uForca: { value: forca },
      uFalha: { value: falha },
    }),
    side: DoubleSide,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vPos;
      void main() {
        vUv = uv;
        vec4 p = modelMatrix * vec4(position, 1.0);
        vPos = p.xyz;
        gl_Position = projectionMatrix * viewMatrix * p;
      }`,
    fragmentShader: /* glsl */ `
      ${GLSL}
      uniform sampler2D uMapa;
      uniform float uForca, uFalha;
      varying vec2 vUv;
      varying vec3 vPos;
      void main() {
        vec2 uv = gl_FrontFacing ? vUv : vec2(1.0 - vUv.x, vUv.y);
        vec3 cor = texture2D(uMapa, uv).rgb * uForca;
        cor *= 1.0 - uFalha * step(0.82, ruido(vec2(uTempo * 7.0, uFalha * 90.0)));
        gl_FragColor = vec4(neblina(cor, vPos), 1.0);
      }`,
  });
}

/** Holograma: contorno aceso, linhas de varredura e miolo transparente. */
export function holograma(cor: Color) {
  return new ShaderMaterial({
    uniforms: uniforms({ uCor: { value: cor } }),
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    side: DoubleSide,
    vertexShader: /* glsl */ `
      uniform float uTempo;
      varying vec3 vPos, vNor;
      void main() {
        vec4 p = modelMatrix * vec4(position, 1.0);
        p.x += step(0.985, sin(p.y * 1.7 + uTempo * 2.3)) * 0.18;
        vPos = p.xyz;
        vNor = mat3(modelMatrix) * normal;
        gl_Position = projectionMatrix * viewMatrix * p;
      }`,
    fragmentShader: /* glsl */ `
      ${GLSL}
      uniform vec3 uCor;
      varying vec3 vPos, vNor;
      void main() {
        vec3 v = normalize(cameraPosition - vPos);
        float borda = pow(1.0 - abs(dot(normalize(vNor), v)), 1.8);
        float linha = 0.55 + 0.45 * sin(vPos.y * 38.0 - uTempo * 5.0);
        float faixa = smoothstep(0.9, 1.0, sin(vPos.y * 0.9 - uTempo * 1.4));
        float a = (0.10 + borda * 1.3 + faixa * 0.35) * linha;
        a *= exp(-distance(cameraPosition, vPos) * 0.012);
        gl_FragColor = vec4(uCor * a, a);
      }`,
  });
}
