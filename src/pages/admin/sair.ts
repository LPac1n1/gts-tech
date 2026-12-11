import type { APIRoute } from 'astro';
import { sair } from '../../lib/auth';

export const prerender = false;

export const POST: APIRoute = ({ cookies, redirect }) => {
  sair(cookies);
  return redirect('/admin/login', 303);
};
