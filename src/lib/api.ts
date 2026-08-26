const API = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3333/api';

export type Nivel = 'N2' | 'N3' | 'COORDENACAO';
export type StatusPlantao = 'FUTURO' | 'ATUAL' | 'FEITO';

export interface Analista {
  id: string;
  nome: string;
  nivel: Nivel;
  aniversario: string | null;
  ativo: boolean;
}

export interface Plantao {
  id: string;
  inicio: string;
  fim: string;
  status: StatusPlantao;
  observacao: string | null;
  analistaN2Id: string | null;
  analistaN3Id: string | null;
  analistaN2: Analista | null;
  analistaN3: Analista | null;
}

export interface Conflito {
  semanaInicio: string;
  semanaFim: string;
  analistaId: string;
  nome: string;
  tipo: 'FERIAS' | 'DAY_OFF';
  detalheInicio: string;
  detalheFim: string;
}

async function req<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API}${path}`, {
    cache: 'no-store',
    headers: { 'Content-Type': 'application/json' },
    ...init,
  });
  if (!res.ok) {
    const txt = await res.text().catch(() => '');
    throw new Error(`Falha em ${path}: ${res.status} ${txt}`);
  }
  const t = await res.text();
  return (t ? JSON.parse(t) : null) as T;
}

export const api = {
  plantoes: () => req<Plantao[]>('/plantoes'),
  conflitos: () => req<Conflito[]>('/escala/conflitos'),
  analistas: () => req<Analista[]>('/analistas'),

  criarAnalista: (nome: string, nivel: Nivel) =>
    req<Analista>('/analistas', {
      method: 'POST',
      body: JSON.stringify({ nome, nivel }),
    }),
  removerAnalista: (id: string) =>
    req<void>(`/analistas/${id}`, { method: 'DELETE' }),

  criarPlantao: (inicio: string, fim: string) =>
    req<Plantao>('/plantoes', {
      method: 'POST',
      body: JSON.stringify({ inicio, fim }),
    }),
  atualizarPlantao: (
    id: string,
    patch: Partial<{
      analistaN2Id: string;
      analistaN3Id: string;
      status: StatusPlantao;
      observacao: string;
    }>,
  ) =>
    req<Plantao>(`/plantoes/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),
  removerPlantao: (id: string) =>
    req<void>(`/plantoes/${id}`, { method: 'DELETE' }),

  gerarAutomatico: (inicio: string, quantidadeSemanas: number) =>
    req<unknown>('/escala/gerar', {
      method: 'POST',
      body: JSON.stringify({ inicio, quantidadeSemanas, persistir: true }),
    }),
};

export function fmtData(iso: string): string {
  return new Date(iso).toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
  });
}
