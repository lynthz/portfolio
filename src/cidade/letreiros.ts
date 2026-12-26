import {
  BoxGeometry,
  CanvasTexture,
  Color,
  Group,
  Mesh,
  PlaneGeometry,
  SRGBColorSpace,
  Vector3,
} from 'three';
import { acender, emissivo } from './materiais';
import type { Malha } from './malha';

export const FONTE = "'Saira Variable', 'Arial Narrow', sans-serif";

export function tela(largura: number, altura: number) {
  const canvas = document.createElement('canvas');
  canvas.width = largura;
  canvas.height = altura;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D indisponível');
  const textura = new CanvasTexture(canvas);
  textura.colorSpace = SRGBColorSpace;
  textura.anisotropy = 8;
  return { ctx, textura };
}

interface Letreiro {
  texto: string;
  cor: string;
  /** Lado da rua: -1 esquerda, 1 direita. */
  lado: -1 | 1;
  z: number;
  y: number;
  l: number;
  a: number;
  emPe?: boolean;
  /** Caixa de acrílico iluminada, em vez de tubo de neon. */
  caixa?: boolean;
  falha?: number;
}

const LETREIROS: Letreiro[] = [
  { texto: 'PADARIA', cor: '#ffb04a', lado: -1, z: -3, y: 6.6, l: 1.5, a: 6.6, emPe: true },
  { texto: 'PASTEL', cor: '#ff4b45', lado: 1, z: -9, y: 5, l: 2.6, a: 1.2, caixa: true },
  { texto: 'LAN HOUSE', cor: '#3fe6d2', lado: 1, z: -15, y: 9.6, l: 1.5, a: 8.4, emPe: true },
  { texto: 'CHAVEIRO 24H', cor: '#ffe08a', lado: -1, z: -13, y: 4.7, l: 2.7, a: 0.9, caixa: true },
  { texto: 'HOTEL', cor: '#ff4b6b', lado: -1, z: -20, y: 13, l: 1.9, a: 8, emPe: true, falha: 0.7 },
  { texto: 'CAFÉ', cor: '#ffb04a', lado: 1, z: -23, y: 4.8, l: 2.2, a: 1.1 },
  { texto: 'FARMÁCIA', cor: '#4df0a8', lado: 1, z: -45, y: 7.6, l: 1.5, a: 7, emPe: true },
  { texto: 'CONSERTO DE PC', cor: '#3fe6d2', lado: -1, z: -44, y: 4.8, l: 2.8, a: 1, caixa: true },
  { texto: 'RAMEN', cor: '#ff4b45', lado: 1, z: -56, y: 5.2, l: 2.4, a: 1.2 },
  { texto: 'CINEMA', cor: '#ff4b6b', lado: 1, z: -68, y: 11, l: 1.8, a: 8, emPe: true },
  { texto: 'ELETRÔNICOS', cor: '#ffe08a', lado: -1, z: -80, y: 8, l: 1.5, a: 9, emPe: true },
  { texto: 'KARAOKÊ', cor: '#ff4b6b', lado: 1, z: -84, y: 5.4, l: 2.7, a: 1.1, falha: 0.8 },
  { texto: 'METRÔ', cor: '#5c9dff', lado: -1, z: -100, y: 5, l: 2.5, a: 1.1, caixa: true },
];

function desenhar(l: Letreiro) {
  const px = 150;
  const { ctx, textura } = tela(Math.round(l.l * px), Math.round(l.a * px));
  const { width: w, height: h } = ctx.canvas;
  ctx.fillStyle = l.caixa ? l.cor : '#0a0e10';
  ctx.fillRect(0, 0, w, h);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const letras = l.emPe ? Array.from(l.texto.replace(' ', '')) : [l.texto];
  const passo = (h * 0.94) / letras.length;
  let corpo = l.emPe ? Math.min(passo * 1.12, w * 0.95) : h * 0.86;
  ctx.font = `800 ${String(corpo)}px ${FONTE}`;
  const largura = Math.max(...letras.map((t) => ctx.measureText(t).width));
  corpo *= Math.min(1, (w * 0.86) / largura);
  ctx.font = `800 ${String(corpo)}px ${FONTE}`;
  letras.forEach((t, i) => {
    const y = h * 0.03 + passo * (i + 0.5) + corpo * 0.06;
    if (l.caixa) {
      ctx.fillStyle = '#190b08';
      ctx.fillText(t, w / 2, y);
      return;
    }
    ctx.lineJoin = 'round';
    ctx.strokeStyle = l.cor;
    ctx.shadowColor = l.cor;
    ctx.shadowBlur = corpo * 0.25;
    ctx.lineWidth = corpo * 0.075;
    ctx.strokeText(t, w / 2, y);
    ctx.shadowBlur = 0;
    ctx.globalAlpha = 0.18;
    ctx.fillStyle = l.cor;
    ctx.fillText(t, w / 2, y);
    ctx.globalAlpha = 1;
  });
  if (!l.caixa) {
    ctx.strokeStyle = l.cor;
    ctx.lineWidth = 7;
    ctx.strokeRect(12, 12, w - 24, h - 24);
  }
  return textura;
}

export function letreiros(m: Malha): Group {
  const grupo = new Group();
  for (const l of LETREIROS) {
    const x = l.lado * (7.75 - l.l / 2);
    const cor = new Color(l.cor);
    const placa = new Mesh(
      new PlaneGeometry(l.l, l.a),
      emissivo(desenhar(l), l.caixa ? 1.15 : 3.2, l.falha),
    );
    placa.position.set(x, l.y, l.z + 0.16);
    const verso = placa.clone();
    verso.position.z = l.z - 0.16;
    verso.rotation.y = Math.PI;
    grupo.add(placa, verso);
    m.add(new BoxGeometry(l.l + 0.12, l.a + 0.12, 0.28), [x, l.y, l.z], '#30383a');
    for (const dy of [-0.3, 0.3])
      m.caixa([l.lado * 7.9, l.y + dy * l.a, l.z], [0.5, 0.08, 0.08], '#30383a');
    acender(new Vector3(x - l.lado * 0.6, l.y, l.z + 1), cor, l.emPe ? 5 : 3.4);
  }
  return grupo;
}

const CODIGO: [string, string][] = [
  ['const cidade = conectar("sp");', '#f2f5f1'],
  ['', ''],
  ['cidade.aoReceber(async (pedido) => {', '#f2f5f1'],
  ['  if (!(await confiavel(pedido))) {', '#ff7a6e'],
  ['    return bloquear(pedido);', '#ff7a6e'],
  ['  }', '#ff7a6e'],
  ['  const tarefa = await agente.ler(pedido);', '#5ff0de'],
  ['  await testar(tarefa);', '#5ff0de'],
  ['  await publicar(tarefa);', '#5ff0de'],
  ['  await backup.guardar(tarefa);', '#ffc36b'],
  ['});', '#f2f5f1'],
];
const TOTAL = CODIGO.reduce((n, [linha]) => n + linha.length, 0);

/** Telão que digita código conforme a rolagem. */
export function telao(largura: number, altura: number) {
  const { ctx, textura } = tela(1536, Math.round((1536 * altura) / largura));
  let antes = -1;
  const escrever = (fracao: number) => {
    const n = Math.round(TOTAL * Math.min(1, Math.max(0, fracao)));
    if (n === antes) return;
    antes = n;
    const { width: w, height: h } = ctx.canvas;
    ctx.fillStyle = '#06242a';
    ctx.fillRect(0, 0, w, h);
    const passo = (h * 0.88) / CODIGO.length;
    ctx.font = `600 ${String(passo * 0.7)}px ${FONTE}`;
    ctx.textBaseline = 'middle';
    let resta = n;
    CODIGO.forEach(([linha, cor], i) => {
      const y = h * 0.06 + passo * (i + 0.5);
      ctx.fillStyle = '#2b737a';
      ctx.fillText(String(i + 1), w * 0.035, y);
      if (resta <= 0) return;
      const visivel = linha.slice(0, resta);
      resta -= linha.length;
      const recuo = (linha.length - linha.trimStart().length) * passo * 0.35;
      ctx.fillStyle = cor || '#fff';
      ctx.fillText(visivel.trimStart(), w * 0.1 + recuo, y);
      if (resta <= 0) {
        const fim = w * 0.1 + recuo + ctx.measureText(visivel.trimStart()).width;
        ctx.fillRect(fim + 8, y - passo * 0.36, passo * 0.34, passo * 0.66);
      }
    });
    textura.needsUpdate = true;
  };
  escrever(0);
  return { malha: new Mesh(new PlaneGeometry(largura, altura), emissivo(textura, 1.7)), escrever };
}
