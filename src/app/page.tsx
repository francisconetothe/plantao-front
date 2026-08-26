'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  CalendarDays,
  ShieldAlert,
  Users,
  Plus,
  Trash2,
  RefreshCw,
  Wand2,
} from 'lucide-react';
import {
  api,
  fmtData,
  Analista,
  Plantao,
  Conflito,
  Nivel,
  StatusPlantao,
} from '@/lib/api';

const statusOptions: { valor: StatusPlantao; label: string }[] = [
  { valor: 'FUTURO', label: 'Agendado' },
  { valor: 'ATUAL', label: 'Esta semana' },
  { valor: 'FEITO', label: 'Concluído' },
];

export default function Home() {
  const [analistas, setAnalistas] = useState<Analista[]>([]);
  const [plantoes, setPlantoes] = useState<Plantao[]>([]);
  const [conflitos, setConflitos] = useState<Conflito[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);

  const [novoNome, setNovoNome] = useState('');
  const [novoNivel, setNovoNivel] = useState<Nivel>('N2');

  async function carregar() {
    setErro(null);
    try {
      const [a, p, c] = await Promise.all([
        api.analistas(),
        api.plantoes(),
        api.conflitos(),
      ]);
      setAnalistas(a);
      setPlantoes(p);
      setConflitos(c);
    } catch {
      setErro('Não foi possível carregar. O backend está rodando na porta 3333?');
    } finally {
      setCarregando(false);
    }
  }

  useEffect(() => {
    carregar();
  }, []);

  const n2 = useMemo(() => analistas.filter((a) => a.nivel === 'N2'), [analistas]);
  const n3 = useMemo(() => analistas.filter((a) => a.nivel === 'N3'), [analistas]);

  const semanasComConflito = useMemo(
    () =>
      new Set(conflitos.map((c) => new Date(c.semanaInicio).toISOString())),
    [conflitos],
  );

  // ---- ações ----
  async function adicionarAnalista() {
    if (!novoNome.trim()) return;
    try {
      await api.criarAnalista(novoNome.trim(), novoNivel);
      setNovoNome('');
      await carregar();
    } catch (e) {
      alert('Erro ao adicionar analista: ' + (e as Error).message);
    }
  }

  async function removerAnalista(id: string) {
    if (!confirm('Remover este analista?')) return;
    try {
      await api.removerAnalista(id);
      await carregar();
    } catch {
      alert('Não foi possível remover (ele pode estar escalado em alguma semana).');
    }
  }

  async function adicionarSemana() {
    // Próxima semana começa no fim da última; se não houver, começa hoje
    const ultima = plantoes[plantoes.length - 1];
    const inicio = ultima ? new Date(ultima.fim) : new Date();
    inicio.setHours(0, 0, 0, 0);
    const fim = new Date(inicio);
    fim.setDate(fim.getDate() + 7);
    try {
      await api.criarPlantao(inicio.toISOString(), fim.toISOString());
      await carregar();
    } catch (e) {
      alert('Erro ao criar semana: ' + (e as Error).message);
    }
  }

  async function mudarPlantao(
    id: string,
    patch: Parameters<typeof api.atualizarPlantao>[1],
  ) {
    // otimista
    setPlantoes((prev) =>
      prev.map((p) => (p.id === id ? { ...p, ...patch } : p)),
    );
    try {
      await api.atualizarPlantao(id, patch);
      const c = await api.conflitos();
      setConflitos(c);
    } catch {
      await carregar(); // reverte se falhar
    }
  }

  async function removerSemana(id: string) {
    if (!confirm('Remover esta semana da escala?')) return;
    await api.removerPlantao(id);
    await carregar();
  }

  async function limparEscala() {
    if (!confirm('Isso apaga TODAS as semanas da escala. Confirma?')) return;
    await Promise.all(plantoes.map((p) => api.removerPlantao(p.id)));
    await carregar();
  }

  async function gerarAutomatico() {
    const qtd = prompt('Gerar quantas semanas automaticamente? (rodízio justo)', '12');
    if (!qtd) return;
    const inicio = plantoes.length
      ? new Date(plantoes[plantoes.length - 1].fim)
      : new Date();
    await api.gerarAutomatico(inicio.toISOString(), Number(qtd));
    await carregar();
  }

  return (
    <main style={{ maxWidth: 1080, margin: '0 auto', padding: '2.5rem 1.5rem' }}>
      <header style={headerRow}>
        <div>
          <p style={kicker}>Sustentação · CD2</p>
          <h1 style={{ fontSize: 30, fontWeight: 700, margin: '0.25rem 0 0' }}>
            Escala de plantão
          </h1>
        </div>
        <button onClick={carregar} style={btnGhost}>
          <RefreshCw size={16} /> Atualizar
        </button>
      </header>

      {erro && <div style={{ ...card, ...alertaBox, marginBottom: 20 }}>{erro}</div>}

      {/* Analistas */}
      <section style={{ ...card, marginBottom: 20 }}>
        <div style={rowHeader}>
          <Users size={18} color="var(--color-primary)" />
          <span style={eyebrow}>Time</span>
        </div>

        <div style={{ display: 'flex', gap: 24, flexWrap: 'wrap', marginTop: 14 }}>
          <ColunaTime titulo="N2" lista={n2} onRemove={removerAnalista} />
          <ColunaTime titulo="N3" lista={n3} onRemove={removerAnalista} />
        </div>

        <div style={{ display: 'flex', gap: 8, marginTop: 18, flexWrap: 'wrap' }}>
          <input
            value={novoNome}
            onChange={(e) => setNovoNome(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && adicionarAnalista()}
            placeholder="Nome do analista"
            style={input}
          />
          <select
            value={novoNivel}
            onChange={(e) => setNovoNivel(e.target.value as Nivel)}
            style={select}
          >
            <option value="N2">N2</option>
            <option value="N3">N3</option>
          </select>
          <button onClick={adicionarAnalista} style={btnPrimary}>
            <Plus size={16} /> Adicionar
          </button>
        </div>
      </section>

      {/* Conflitos */}
      {conflitos.length > 0 && (
        <section style={{ ...card, ...alertaBox, marginBottom: 20 }}>
          <div style={rowHeader}>
            <ShieldAlert size={18} color="var(--color-alerta)" />
            <span style={{ ...eyebrow, color: 'var(--color-alerta)' }}>
              {conflitos.length} conflito{conflitos.length > 1 ? 's' : ''}
            </span>
          </div>
          <ul style={{ margin: '10px 0 0', paddingLeft: 18, lineHeight: 1.7 }}>
            {conflitos.map((c, i) => (
              <li key={i}>
                <strong>{c.nome}</strong> escalado em {fmtData(c.semanaInicio)}–
                {fmtData(c.semanaFim)}, mas está de{' '}
                {c.tipo === 'FERIAS' ? 'férias' : 'day-off'}.
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Escala editável */}
      <section style={card}>
        <div style={{ ...rowHeader, justifyContent: 'space-between' }}>
          <div style={rowHeader}>
            <CalendarDays size={18} color="var(--color-primary)" />
            <span style={eyebrow}>Escala</span>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button onClick={adicionarSemana} style={btnPrimary}>
              <Plus size={16} /> Adicionar semana
            </button>
            <button onClick={gerarAutomatico} style={btnGhost} title="Preenche por rodízio justo">
              <Wand2 size={16} /> Gerar
            </button>
            {plantoes.length > 0 && (
              <button onClick={limparEscala} style={btnDanger}>
                <Trash2 size={16} /> Limpar
              </button>
            )}
          </div>
        </div>

        {carregando ? (
          <p style={{ color: 'var(--color-ink-soft)', marginTop: 14 }}>Carregando…</p>
        ) : plantoes.length === 0 ? (
          <p style={{ color: 'var(--color-ink-soft)', marginTop: 14 }}>
            Nenhuma semana ainda. Clique em “Adicionar semana” para começar a montar a
            escala.
          </p>
        ) : (
          <div style={{ overflowX: 'auto', marginTop: 14 }}>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr>
                  {['Semana', 'N2', 'N3', 'Status', ''].map((h, i) => (
                    <th key={i} style={th}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {plantoes.map((p) => {
                  const conflito = semanasComConflito.has(
                    new Date(p.inicio).toISOString(),
                  );
                  return (
                    <tr
                      key={p.id}
                      style={{
                        background: conflito ? 'var(--color-alerta-soft)' : 'transparent',
                      }}
                    >
                      <td style={{ ...td, fontFamily: 'var(--font-mono)', whiteSpace: 'nowrap' }}>
                        {fmtData(p.inicio)} – {fmtData(p.fim)}
                      </td>
                      <td style={td}>
                        <SelectAnalista
                          valor={p.analistaN2Id}
                          opcoes={n2}
                          onChange={(v) => mudarPlantao(p.id, { analistaN2Id: v })}
                        />
                      </td>
                      <td style={td}>
                        <SelectAnalista
                          valor={p.analistaN3Id}
                          opcoes={n3}
                          onChange={(v) => mudarPlantao(p.id, { analistaN3Id: v })}
                        />
                      </td>
                      <td style={td}>
                        <select
                          value={p.status}
                          onChange={(e) =>
                            mudarPlantao(p.id, {
                              status: e.target.value as StatusPlantao,
                            })
                          }
                          style={select}
                        >
                          {statusOptions.map((s) => (
                            <option key={s.valor} value={s.valor}>
                              {s.label}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td style={{ ...td, textAlign: 'right' }}>
                        <button
                          onClick={() => removerSemana(p.id)}
                          style={iconBtn}
                          aria-label="Remover semana"
                        >
                          <Trash2 size={16} />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}

function ColunaTime({
  titulo,
  lista,
  onRemove,
}: {
  titulo: string;
  lista: Analista[];
  onRemove: (id: string) => void;
}) {
  return (
    <div style={{ minWidth: 180 }}>
      <p style={miniLabel}>{titulo}</p>
      {lista.length === 0 ? (
        <p style={{ fontSize: 13, color: 'var(--color-ink-soft)', margin: '6px 0 0' }}>
          Ninguém ainda
        </p>
      ) : (
        <ul style={{ listStyle: 'none', margin: '6px 0 0', padding: 0 }}>
          {lista.map((a) => (
            <li
              key={a.id}
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                padding: '4px 0',
                fontSize: 14,
              }}
            >
              {a.nome}
              <button onClick={() => onRemove(a.id)} style={iconBtn} aria-label="Remover">
                <Trash2 size={14} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function SelectAnalista({
  valor,
  opcoes,
  onChange,
}: {
  valor: string | null;
  opcoes: Analista[];
  onChange: (v: string) => void;
}) {
  return (
    <select
      value={valor ?? ''}
      onChange={(e) => onChange(e.target.value)}
      style={{ ...select, minWidth: 160 }}
    >
      <option value="">—</option>
      {opcoes.map((a) => (
        <option key={a.id} value={a.id}>
          {a.nome}
        </option>
      ))}
    </select>
  );
}

// ---- estilos ----
const headerRow: React.CSSProperties = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'flex-start',
  marginBottom: '1.5rem',
};
const kicker: React.CSSProperties = {
  fontFamily: 'var(--font-mono)',
  fontSize: 12,
  letterSpacing: '0.15em',
  textTransform: 'uppercase',
  color: 'var(--color-ink-soft)',
  margin: 0,
};
const card: React.CSSProperties = {
  background: 'var(--color-surface)',
  border: '1px solid var(--color-line)',
  borderRadius: 14,
  padding: '1.25rem 1.5rem',
};
const alertaBox: React.CSSProperties = {
  background: 'var(--color-alerta-soft)',
  border: '1px solid #fecaca',
  color: '#991b1b',
};
const rowHeader: React.CSSProperties = { display: 'flex', alignItems: 'center', gap: 8 };
const eyebrow: React.CSSProperties = {
  fontFamily: 'var(--font-mono)',
  fontSize: 12,
  letterSpacing: '0.12em',
  textTransform: 'uppercase',
  fontWeight: 600,
};
const miniLabel: React.CSSProperties = {
  fontFamily: 'var(--font-mono)',
  fontSize: 11,
  letterSpacing: '0.1em',
  color: 'var(--color-ink-soft)',
  margin: 0,
};
const th: React.CSSProperties = {
  textAlign: 'left',
  fontFamily: 'var(--font-mono)',
  fontSize: 11,
  letterSpacing: '0.08em',
  textTransform: 'uppercase',
  color: 'var(--color-ink-soft)',
  padding: '8px 12px',
  borderBottom: '1px solid var(--color-line)',
};
const td: React.CSSProperties = {
  padding: '8px 12px',
  borderBottom: '1px solid var(--color-line)',
  fontSize: 14,
};
const input: React.CSSProperties = {
  border: '1px solid var(--color-line)',
  borderRadius: 10,
  padding: '0.5rem 0.75rem',
  fontSize: 14,
  flex: 1,
  minWidth: 180,
};
const select: React.CSSProperties = {
  border: '1px solid var(--color-line)',
  borderRadius: 10,
  padding: '0.45rem 0.6rem',
  fontSize: 14,
  background: 'var(--color-surface)',
  cursor: 'pointer',
};
const btnBase: React.CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: 6,
  borderRadius: 10,
  padding: '0.5rem 0.9rem',
  fontSize: 14,
  cursor: 'pointer',
  border: '1px solid var(--color-line)',
};
const btnGhost: React.CSSProperties = {
  ...btnBase,
  background: 'var(--color-surface)',
  color: 'var(--color-ink)',
};
const btnPrimary: React.CSSProperties = {
  ...btnBase,
  background: 'var(--color-primary)',
  border: '1px solid var(--color-primary)',
  color: '#fff',
};
const btnDanger: React.CSSProperties = {
  ...btnBase,
  background: 'var(--color-surface)',
  border: '1px solid #fecaca',
  color: 'var(--color-alerta)',
};
const iconBtn: React.CSSProperties = {
  background: 'transparent',
  border: 'none',
  color: 'var(--color-ink-soft)',
  cursor: 'pointer',
  padding: 4,
  display: 'inline-flex',
};
