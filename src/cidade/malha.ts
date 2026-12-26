import {
  BoxGeometry,
  BufferAttribute,
  Color,
  CylinderGeometry,
  Euler,
  Matrix4,
  Quaternion,
  Vector3,
  type BufferGeometry,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export type V3 = readonly [number, number, number];

/** Junta muitas peças em uma geometria só, com cor e emissão por vértice. */
export class Malha {
  private partes: BufferGeometry[] = [];

  add(
    geo: BufferGeometry,
    pos: V3,
    cor: string,
    luz = 0,
    giro: V3 = [0, 0, 0],
    escala: V3 = [1, 1, 1],
  ) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    g.deleteAttribute('uv');
    g.applyMatrix4(
      new Matrix4().compose(
        new Vector3(...pos),
        new Quaternion().setFromEuler(new Euler(...giro)),
        new Vector3(...escala),
      ),
    );
    const c = new Color(cor);
    const n = g.getAttribute('position').count;
    const dados = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) dados.set([c.r, c.g, c.b, luz], i * 4);
    g.setAttribute('aCor', new BufferAttribute(dados, 4));
    this.partes.push(g);
    return this;
  }

  caixa(pos: V3, tam: V3, cor: string, luz = 0, giro: V3 = [0, 0, 0]) {
    return this.add(new BoxGeometry(...tam), pos, cor, luz, giro);
  }

  tubo(de: V3, ate: V3, raio: number, cor: string, luz = 0) {
    const a = new Vector3(...de);
    const d = new Vector3(...ate).sub(a);
    const g = new CylinderGeometry(raio, raio, d.length(), 8);
    g.applyQuaternion(
      new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), d.clone().normalize()),
    );
    const m = a.addScaledVector(d, 0.5);
    return this.add(g, [m.x, m.y, m.z], cor, luz);
  }

  unir(): BufferGeometry {
    return mergeGeometries(this.partes);
  }
}

/** Sorteio com semente: a cidade é igual em toda visita. */
export function sorteio(semente: number) {
  let s = semente;
  return (min = 0, max = 1) => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return min + (((t ^ (t >>> 14)) >>> 0) / 4294967296) * (max - min);
  };
}
