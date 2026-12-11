// Informações da GTS Tech usadas em todo o site.
// Para mudar telefone, horário, região ou garantia, altere só aqui.

export const negocio = {
  nome: 'GTS Tech',
  descricaoCurta: 'Assistência técnica de celulares',
  site: 'https://assistenciagstech.com.br',
  whatsapp: '5511982810941',
  telefone: '(11) 98281-0941',
  googleMaps: 'https://maps.app.goo.gl/Ld25ZTCN9SBtKpCa9',
  instagram: null as string | null,
  cnpj: null as string | null,
  cidade: 'São Paulo',
  estado: 'SP',
  regiaoResumo: 'Zona Leste de São Paulo',
  bairros: ['Fazenda da Juta', 'Sapopemba', 'Jardim Walkíria', 'Santa Adélia', 'São Mateus'],
  horario: 'Segunda a domingo, das 8h às 21h',
  prazoMedio: '7 dias',
  garantiaMeses: 3,
  pagamento: 'Aceitamos todas as formas de pagamento',
} as const;

export const nomesServico = {
  tela: 'Troca de tela',
  bateria: 'Troca de bateria',
  outro: 'Outros serviços',
} as const;

export function linkWhatsapp(texto?: string): string {
  const base = `https://wa.me/${negocio.whatsapp}`;
  return texto ? `${base}?text=${encodeURIComponent(texto)}` : base;
}

export function bairrosPorExtenso(): string {
  const lista = [...negocio.bairros];
  const ultimo = lista.pop();
  return `${lista.join(', ')} e ${ultimo}`;
}
