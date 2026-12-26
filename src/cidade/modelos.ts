import {
  BufferGeometry,
  CapsuleGeometry,
  CylinderGeometry,
  ExtrudeGeometry,
  Group,
  LatheGeometry,
  Mesh,
  Shape,
  SphereGeometry,
  TorusGeometry,
  Vector2,
  Color,
} from 'three';
import { Malha } from './malha';
import { holograma, solido } from './materiais';

/** Pessoa de capa e guarda-chuva, de costas para a câmera. */
export function pessoa(): Group {
  const m = new Malha();
  const capa = '#39474d';
  const perfil = [
    [0.36, 0.5],
    [0.33, 0.8],
    [0.27, 1.05],
    [0.29, 1.3],
    [0.27, 1.43],
    [0.13, 1.52],
    [0.09, 1.56],
  ].map(([x, y]) => new Vector2(x, y));
  m.add(new LatheGeometry(perfil, 28), [0, 0, 0], capa, 0, [0, 0, 0], [1, 1, 0.68]);
  for (const x of [-0.13, 0.13]) {
    m.add(new CapsuleGeometry(0.085, 0.55, 4, 12), [x, 0.4, 0], '#1b2327');
    m.add(new CapsuleGeometry(0.075, 0.16, 4, 12), [x, 0.07, -0.05], '#14191b', 0, [
      Math.PI / 2,
      0,
      0,
    ]);
  }
  // Braço solto e braço dobrado segurando o cabo.
  m.add(new CapsuleGeometry(0.075, 0.52, 4, 12), [-0.33, 1.08, 0], capa, 0, [0, 0, -0.14]);
  m.add(new CapsuleGeometry(0.075, 0.26, 4, 12), [0.33, 1.2, -0.04], capa, 0, [0.35, 0, 0.2]);
  m.add(new CapsuleGeometry(0.065, 0.24, 4, 12), [0.31, 1.12, -0.24], capa, 0, [-1.1, 0, -0.15]);
  // Capuz e mochila com fita de luz.
  m.add(new SphereGeometry(0.165, 24, 18), [0, 1.68, 0.01], capa, 0, [0, 0, 0], [1, 1.14, 1.08]);
  m.add(
    new CapsuleGeometry(0.17, 0.24, 6, 18),
    [0, 1.2, 0.24],
    '#20282b',
    0,
    [0, 0, 0],
    [1.05, 1, 0.62],
  );
  m.caixa([0, 1.12, 0.355], [0.2, 0.17, 0.02], '#2f3a3e');
  m.caixa([0, 1.3, 0.35], [0.22, 0.02, 0.02], '#ff5a52', 5);
  // Guarda-chuva: oito gomos com a borda recortada.
  const gomos = new SphereGeometry(0.86, 64, 12, 0, Math.PI * 2, 0, Math.PI * 0.4);
  const p = gomos.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const a = Math.atan2(p.getZ(i), p.getX(i));
    const r = Math.hypot(p.getX(i), p.getZ(i)) / 0.86;
    const seio = Math.abs(Math.cos(a * 4));
    const k = 1 - (1 - seio) * 0.07 * r;
    p.setXYZ(i, p.getX(i) * k, p.getY(i) * 0.62 + (1 - seio) * 0.05 * r, p.getZ(i) * k);
  }
  gomos.computeVertexNormals();
  m.add(gomos, [0.27, 1.62, -0.2], '#b8342f', 0.05);
  m.tubo([0.27, 1.05, -0.34], [0.27, 2.24, -0.2], 0.014, '#aab4b4');
  const g = new Group();
  g.add(new Mesh(m.unir(), solido));
  return g;
}

/** Carro de rua ou voador, com o perfil lateral extrudado. */
export function carro(cor: string, voa: boolean): BufferGeometry {
  const m = new Malha();
  const lado = (pontos: [number, number][], largura: number) => {
    const s = new Shape(pontos.map(([x, y]) => new Vector2(x, y)));
    const g = new ExtrudeGeometry(s, {
      depth: largura,
      bevelEnabled: true,
      bevelSize: 0.07,
      bevelThickness: 0.09,
      bevelSegments: 3,
    });
    g.translate(0, 0, -largura / 2);
    g.rotateY(Math.PI / 2);
    return g;
  };
  const base = lado(
    [
      [-2.1, 0.35],
      [2.05, 0.35],
      [2.12, 0.62],
      [1.95, 0.84],
      [0.95, 0.94],
      [-1.9, 0.96],
      [-2.14, 0.8],
    ],
    1.6,
  );
  const cabine = lado(
    [
      [-1.6, 0.96],
      [0.98, 0.94],
      [0.32, 1.38],
      [-0.95, 1.42],
    ],
    1.26,
  );
  m.add(base, [0, 0, 0], cor);
  m.add(cabine, [0, 0, 0], '#10191d');
  m.caixa([0, 1.45, 0.3], [1.25, 0.06, 1.15], cor);
  // Depois do giro, a frente aponta para -z.
  m.caixa([0, 0.76, 2.2], [1.5, 0.06, 0.06], '#ff2a22', 6);
  for (const x of [-0.62, 0.62]) m.caixa([x, 0.68, -2.17], [0.36, 0.09, 0.06], '#fff0cf', 6);
  m.caixa([0, 0.5, 2.22], [0.5, 0.13, 0.03], '#c9cfca', 0.12);
  if (voa) {
    for (const x of [-0.55, 0.55]) m.caixa([x, 0.24, 0], [0.32, 0.05, 2.9], '#43e0cf', 3);
  } else {
    const roda = new CylinderGeometry(0.35, 0.35, 0.24, 24);
    const calota = new CylinderGeometry(0.21, 0.21, 0.26, 12);
    for (const x of [-0.82, 0.82])
      for (const z of [-1.3, 1.3]) {
        m.add(roda, [x, 0.35, z], '#0d1011', 0, [0, 0, Math.PI / 2]);
        m.add(calota, [x, 0.35, z], '#8d9696', 0, [0, 0, Math.PI / 2]);
      }
  }
  return m.unir();
}

/** Cadeado de holograma: a haste desce e trava quando a câmera chega. */
export function cadeado() {
  const grupo = new Group();
  const mat = holograma(new Color('#37e6cf').multiplyScalar(1.5));
  const s = new Shape();
  const [l, a, r] = [1.75, 1.4, 0.42];
  s.moveTo(-l + r, -a);
  s.lineTo(l - r, -a).quadraticCurveTo(l, -a, l, -a + r);
  s.lineTo(l, a - r).quadraticCurveTo(l, a, l - r, a);
  s.lineTo(-l + r, a).quadraticCurveTo(-l, a, -l, a - r);
  s.lineTo(-l, -a + r).quadraticCurveTo(-l, -a, -l + r, -a);
  const furo = new Shape();
  furo.absarc(0, 0.2, 0.36, -1.1, Math.PI + 1.1, false);
  furo.lineTo(-0.3, -0.75).lineTo(0.3, -0.75);
  s.holes.push(furo);
  const corpo = new ExtrudeGeometry(s, {
    depth: 0.8,
    bevelSize: 0.12,
    bevelThickness: 0.14,
    bevelSegments: 4,
  });
  corpo.translate(0, 0, -0.4);
  grupo.add(new Mesh(corpo, mat));
  const haste = new Group();
  haste.add(new Mesh(new TorusGeometry(1.05, 0.24, 18, 48, Math.PI), mat));
  for (const x of [-1.05, 1.05]) {
    const perna = new Mesh(new CylinderGeometry(0.24, 0.24, 1.1, 18, 1, true), mat);
    perna.position.set(x, -0.55, 0);
    haste.add(perna);
  }
  grupo.add(haste);
  const aneis: Mesh[] = [];
  for (const [raio, n] of [
    [3.3, 14],
    [3.9, 30],
  ] as const) {
    const m = new Malha();
    const arco = new TorusGeometry(raio, 0.05, 6, 6, (Math.PI * 2 * 0.62) / n);
    for (let i = 0; i < n; i++) m.add(arco, [0, 0, 0], '#fff', 0, [0, 0, (i / n) * Math.PI * 2]);
    const anel = new Mesh(m.unir(), mat);
    aneis.push(anel);
    grupo.add(anel);
  }
  return { grupo, haste, aneis };
}

/** Barraca de pastel na calçada. */
export function barraca(m: Malha, x: number, z: number) {
  m.caixa([x, 0.75, z], [1.4, 1.1, 2.6], '#a8352c');
  m.caixa([x, 1.34, z], [1.6, 0.07, 2.8], '#b9c0bd');
  for (const dz of [-1.25, 1.25])
    for (const dx of [-0.65, 0.65])
      m.tubo([x + dx, 0.2, z + dz], [x + dx, 2.7, z + dz], 0.03, '#8b9492');
  for (let i = 0; i < 7; i++)
    m.caixa(
      [x, 2.78, z - 1.35 + i * 0.45],
      [2.2, 0.07, 0.45],
      i % 2 ? '#e6ded0' : '#c2372f',
      0,
      [0, 0, 0.1],
    );
  for (let i = 0; i < 4; i++) {
    m.add(new SphereGeometry(0.09, 12, 10), [x - 0.3, 2.5, z - 0.95 + i * 0.63], '#ffc36b', 6);
    m.caixa([x, 1.44, z - 0.9 + i * 0.6], [0.7, 0.12, 0.4], '#d69a4a', 0.12);
  }
  for (const dz of [-0.8, 0.1, 0.9]) {
    m.tubo([x - 1.25, 0.2, z + dz], [x - 1.25, 0.75, z + dz], 0.03, '#8b9492');
    m.add(new CylinderGeometry(0.19, 0.19, 0.07, 18), [x - 1.25, 0.77, z + dz], '#c2372f');
  }
}
