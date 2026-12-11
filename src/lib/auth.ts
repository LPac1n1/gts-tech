import { env } from 'cloudflare:workers';
import type { AstroCookies } from 'astro';

// Login do painel: uma senha (segredo ADMIN_PASSWORD) e um cookie assinado com HMAC.
// Trocar a senha ou o SESSION_SECRET derruba todos os logins abertos.

export const COOKIE_ADMIN = 'gts_admin';
const DURACAO_S = 60 * 60 * 24 * 7; // 7 dias
const MAX_FALHAS = 5;
const JANELA_S = 15 * 60; // 15 minutos

const codificador = new TextEncoder();

function segredosConfigurados(): boolean {
  return Boolean(env.ADMIN_PASSWORD && env.SESSION_SECRET && env.SESSION_SECRET.length >= 32);
}

async function chave(): Promise<CryptoKey> {
  const material = await crypto.subtle.digest(
    'SHA-256',
    codificador.encode(`${env.SESSION_SECRET}\u0000${env.ADMIN_PASSWORD}`),
  );
  return crypto.subtle.importKey('raw', material, { name: 'HMAC', hash: 'SHA-256' }, false, [
    'sign',
    'verify',
  ]);
}

function paraBase64Url(bytes: ArrayBuffer): string {
  let binario = '';
  for (const b of new Uint8Array(bytes)) binario += String.fromCharCode(b);
  return btoa(binario).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function deBase64Url(texto: string): Uint8Array | null {
  try {
    const normal = texto.replace(/-/g, '+').replace(/_/g, '/');
    const binario = atob(normal + '='.repeat((4 - (normal.length % 4)) % 4));
    return Uint8Array.from(binario, (c) => c.charCodeAt(0));
  } catch {
    return null;
  }
}

async function criarToken(): Promise<string> {
  const expira = String(Math.floor(Date.now() / 1000) + DURACAO_S);
  const assinatura = await crypto.subtle.sign('HMAC', await chave(), codificador.encode(expira));
  return `${expira}.${paraBase64Url(assinatura)}`;
}

export async function tokenValido(token: string | undefined): Promise<boolean> {
  if (!token || !segredosConfigurados()) return false;
  const [expira, assinatura] = token.split('.');
  if (!expira || !assinatura || !/^\d+$/.test(expira)) return false;
  if (Number(expira) < Date.now() / 1000) return false;
  const bytes = deBase64Url(assinatura);
  if (!bytes) return false;
  return crypto.subtle.verify('HMAC', await chave(), bytes, codificador.encode(expira));
}

async function senhaConfere(digitada: string): Promise<boolean> {
  const [a, b] = await Promise.all([
    crypto.subtle.digest('SHA-256', codificador.encode(digitada)),
    crypto.subtle.digest('SHA-256', codificador.encode(env.ADMIN_PASSWORD)),
  ]);
  const x = new Uint8Array(a);
  const y = new Uint8Array(b);
  let diferenca = 0;
  for (let i = 0; i < x.length; i++) diferenca |= x[i]! ^ y[i]!;
  return diferenca === 0;
}

export type ResultadoLogin =
  | { ok: true }
  | { ok: false; motivo: 'nao-configurado' | 'bloqueado' | 'senha-errada' };

export async function tentarLogin(senha: string, ip: string, cookies: AstroCookies): Promise<ResultadoLogin> {
  if (!segredosConfigurados()) return { ok: false, motivo: 'nao-configurado' };

  const agora = Math.floor(Date.now() / 1000);
  const registro = await env.DB.prepare('SELECT falhas, inicio FROM login_tentativas WHERE ip = ?1')
    .bind(ip)
    .first<{ falhas: number; inicio: number }>();
  const dentroDaJanela = registro !== null && agora - registro.inicio < JANELA_S;
  if (dentroDaJanela && registro.falhas >= MAX_FALHAS) return { ok: false, motivo: 'bloqueado' };

  if (!(await senhaConfere(senha))) {
    if (dentroDaJanela) {
      await env.DB.prepare('UPDATE login_tentativas SET falhas = falhas + 1 WHERE ip = ?1').bind(ip).run();
    } else {
      await env.DB.prepare(
        `INSERT INTO login_tentativas (ip, falhas, inicio) VALUES (?1, 1, ?2)
         ON CONFLICT (ip) DO UPDATE SET falhas = 1, inicio = excluded.inicio`,
      )
        .bind(ip, agora)
        .run();
    }
    return { ok: false, motivo: 'senha-errada' };
  }

  await env.DB.prepare('DELETE FROM login_tentativas WHERE ip = ?1 OR inicio < ?2')
    .bind(ip, agora - JANELA_S)
    .run();
  cookies.set(COOKIE_ADMIN, await criarToken(), {
    httpOnly: true,
    secure: true,
    sameSite: 'strict',
    path: '/admin',
    maxAge: DURACAO_S,
  });
  return { ok: true };
}

export function sair(cookies: AstroCookies): void {
  cookies.delete(COOKIE_ADMIN, { path: '/admin' });
}

export function ipDaRequisicao(request: Request): string {
  return request.headers.get('cf-connecting-ip') ?? 'local';
}
