import React, { useState } from 'react';
import {
  BookOpen,
  GitBranch,
  Plus,
  Search,
  ThumbsUp
} from 'lucide-react';
import { CATEGORY_CATALOG } from '../data/seedData';
import { Badge, Modal, PageTitle } from './UI';

export default function KBBrowser({
  user,
  articles,
  onCreateArticle,
  problems,
  onCreateProblem,
  flash
}) {
  const [tab, setTab] = useState('kb');
  const [query, setQuery] = useState('');
  const [catFilter, setCatFilter] = useState('Todas');
  const [selectedArt, setSelectedArt] = useState(null);
  const [openNewKb, setOpenNewKb] = useState(false);
  const [openNewPrb, setOpenNewPrb] = useState(false);

  const isTech = user.role !== 'Usuario clínico';

  const visibleArticles = articles.filter((a) => {
    if (!isTech && a.level !== 'Público') return false;
    if (catFilter !== 'Todas' && a.category !== catFilter) return false;
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return [a.title, a.body, a.symptom, a.category].filter(Boolean).join(' ').toLowerCase().includes(q);
  });

  return (
    <>
      <PageTitle
        title={isTech ? 'Guías de solución' : 'Soluciones rápidas'}
        description={
          isTech
            ? undefined
            : 'Pasos sencillos para resolver problemas frecuentes en menos de un minuto.'
        }
        action={
          isTech && (
            <div className="action-group wrap-actions">
              {tab === 'problems' ? (
                <button type="button" className="primary-btn" onClick={() => setOpenNewPrb(true)}>
                  <Plus size={16} /> Registrar falla frecuente
                </button>
              ) : (
                <button type="button" className="primary-btn" onClick={() => setOpenNewKb(true)}>
                  <Plus size={16} /> Nueva guía
                </button>
              )}
            </div>
          )
        }
      />

      {isTech && (
        <div className="subtabs" role="tablist" aria-label="Guías y fallas recurrentes">
          <button
            type="button"
            id="kb-tab-articles"
            role="tab"
            aria-selected={tab === 'kb'}
            className="subtab"
            onClick={() => setTab('kb')}
          >
            <BookOpen size={16} aria-hidden="true" />
            <span>Guías paso a paso ({visibleArticles.length})</span>
          </button>
          <button
            type="button"
            id="kb-tab-problems"
            role="tab"
            aria-selected={tab === 'problems'}
            className="subtab"
            onClick={() => setTab('problems')}
          >
            <GitBranch size={16} aria-hidden="true" />
            <span>Fallas recurrentes ({problems.length})</span>
          </button>
        </div>
      )}

      <div
        role={isTech ? 'tabpanel' : undefined}
        aria-labelledby={isTech ? 'kb-tab-articles' : undefined}
        hidden={tab !== 'kb'}
      >
        <search aria-label="Buscar guías de ayuda">
          <div className="toolbar">
            <div className="search-box">
              <Search size={18} aria-hidden="true" />
              <input
                type="search"
                placeholder="Buscar guía (ej. sesión bloqueada, impresora, recetas)..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>

            <select
              aria-label="Filtrar por tema"
              value={catFilter}
              onChange={(e) => setCatFilter(e.target.value)}
            >
              <option value="Todas">Todos los temas</option>
              {Object.keys(CATEGORY_CATALOG).map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
        </search>

        <div className="knowledge-grid">
          {visibleArticles.map((art) => (
            <article
              className="panel knowledge-card click-card"
              key={art.id}
              onClick={() => setSelectedArt(art)}
            >
              <div className="kb-card-top">
                <div className="kb-icon">
                  <BookOpen size={20} />
                </div>
                {art.category && <Badge tone="blue">{art.category}</Badge>}
              </div>
              <h3>{art.title}</h3>
              <p>{art.symptom || art.body.slice(0, 100) + '…'}</p>
              <div className="kb-card-foot">
                <button
                  type="button"
                  className="text-btn"
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedArt(art);
                  }}
                >
                  Ver pasos →
                </button>
              </div>
            </article>
          ))}
        </div>

        {!visibleArticles.length && (
          <div className="panel empty">No encontramos guías con esa palabra.</div>
        )}
      </div>

      {isTech && (
        <div role="tabpanel" aria-labelledby="kb-tab-problems" hidden={tab !== 'problems'}>
          <div className="problems-stack">
            {problems.map((prb) => (
              <section className="panel problem-card" key={prb.id}>
                <div className="problem-head">
                  <div>
                    <Badge tone="blue">{prb.category}</Badge>
                    <h3>{prb.title}</h3>
                  </div>
                  <Badge tone="orange" dot>
                    {prb.status}
                  </Badge>
                </div>

                <div className="problem-grid">
                  <div className="rfc-box">
                    <small>CAUSA DETECTADA</small>
                    <p>{prb.rootCause}</p>
                  </div>
                  <div className="rfc-box">
                    <small>SOLUCIÓN RÁPIDA TEMPORAL</small>
                    <p>{prb.workaround}</p>
                  </div>
                  <div className="rfc-box rollback">
                    <small>SOLUCIÓN DEFINITIVA</small>
                    <p>{prb.permanentFix}</p>
                  </div>
                </div>
              </section>
            ))}
          </div>
        </div>
      )}

      {selectedArt && (
        <Modal
          title={selectedArt.title}
          subtitle={selectedArt.category}
          size="md"
          onClose={() => setSelectedArt(null)}
        >
          <div className="detail-body">
            {selectedArt.symptom && (
              <div className="rfc-box" style={{ marginBottom: 12 }}>
                <small>¿CUÁNDO USAR ESTA GUÍA?</small>
                <p>{selectedArt.symptom}</p>
              </div>
            )}

            <div className="rfc-box rollback">
              <small>PASOS A SEGUIR</small>
              <p style={{ whiteSpace: 'pre-line' }}>{selectedArt.body}</p>
            </div>

            <div className="form-actions">
              <button
                type="button"
                className="secondary-btn"
                onClick={() => {
                  flash?.('¡Qué bueno que te sirvió!');
                  setSelectedArt(null);
                }}
              >
                <ThumbsUp size={16} /> Me sirvió
              </button>
              <button type="button" className="primary-btn" onClick={() => setSelectedArt(null)}>
                Cerrar
              </button>
            </div>
          </div>
        </Modal>
      )}

      {openNewKb && (
        <NewArticleModal
          onClose={() => setOpenNewKb(false)}
          onSave={(data) => {
            onCreateArticle(data);
            setOpenNewKb(false);
          }}
        />
      )}

      {openNewPrb && (
        <NewProblemModal
          onClose={() => setOpenNewPrb(false)}
          onSave={(data) => {
            onCreateProblem(data);
            setOpenNewPrb(false);
          }}
        />
      )}
    </>
  );
}

function NewArticleModal({ onClose, onSave }) {
  const [form, setForm] = useState({
    title: '',
    category: 'Sistema HCE',
    level: 'Público',
    symptom: '',
    body: ''
  });
  const set = (k, v) => setForm((p) => ({ ...p, [k]: v }));

  return (
    <Modal title="Nueva guía de ayuda" size="md" onClose={onClose}>
      <form
        className="simple-stack-form"
        onSubmit={(e) => {
          e.preventDefault();
          onSave(form);
        }}
      >
        <div className="field">
          <label htmlFor="kb-title">Título sencillo</label>
          <input
            id="kb-title"
            type="text"
            required
            autoFocus
            placeholder="Ej. Cómo destrabar la impresora de recetas"
            value={form.title}
            onChange={(e) => set('title', e.target.value)}
          />
        </div>

        <div className="form-grid">
          <div className="field">
            <label htmlFor="kb-cat">Tema</label>
            <select id="kb-cat" value={form.category} onChange={(e) => set('category', e.target.value)}>
              {Object.keys(CATEGORY_CATALOG).map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="kb-level">¿Quién puede verla?</label>
            <select id="kb-level" value={form.level} onChange={(e) => set('level', e.target.value)}>
              <option value="Público">Todo el personal</option>
              <option value="Equipo técnico">Solo soporte TI</option>
            </select>
          </div>
        </div>

        <div className="field">
          <label htmlFor="kb-symptom">¿Qué problema resuelve?</label>
          <input
            id="kb-symptom"
            type="text"
            required
            placeholder="Ej. Cuando las recetas quedan en cola sin salir"
            value={form.symptom}
            onChange={(e) => set('symptom', e.target.value)}
          />
        </div>

        <div className="field">
          <label htmlFor="kb-body">Pasos a seguir</label>
          <textarea
            id="kb-body"
            rows="4"
            required
            placeholder="1. Revisar...\n2. Cerrar y abrir..."
            value={form.body}
            onChange={(e) => set('body', e.target.value)}
          />
        </div>

        <div className="form-actions">
          <button type="button" className="secondary-btn" onClick={onClose}>
            Cancelar
          </button>
          <button type="submit" className="primary-btn">
            Publicar guía
          </button>
        </div>
      </form>
    </Modal>
  );
}

function NewProblemModal({ onClose, onSave }) {
  const [form, setForm] = useState({
    title: '',
    category: 'Sistema HCE',
    rootCause: '',
    workaround: '',
    permanentFix: ''
  });
  const set = (k, v) => setForm((p) => ({ ...p, [k]: v }));

  return (
    <Modal title="Registrar falla frecuente" size="md" onClose={onClose}>
      <form
        className="simple-stack-form"
        onSubmit={(e) => {
          e.preventDefault();
          onSave(form);
        }}
      >
        <div className="field">
          <label htmlFor="prb-title">Problema detectado</label>
          <input
            id="prb-title"
            type="text"
            required
            autoFocus
            value={form.title}
            onChange={(e) => set('title', e.target.value)}
          />
        </div>

        <div className="field">
          <label htmlFor="prb-cat">Tema</label>
          <select id="prb-cat" value={form.category} onChange={(e) => set('category', e.target.value)}>
            {Object.keys(CATEGORY_CATALOG).map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        <div className="field">
          <label htmlFor="prb-root">¿Por qué ocurre?</label>
          <textarea
            id="prb-root"
            rows="2"
            required
            value={form.rootCause}
            onChange={(e) => set('rootCause', e.target.value)}
          />
        </div>

        <div className="field">
          <label htmlFor="prb-work">Solución temporal</label>
          <input
            id="prb-work"
            type="text"
            required
            value={form.workaround}
            onChange={(e) => set('workaround', e.target.value)}
          />
        </div>

        <div className="field">
          <label htmlFor="prb-fix">Solución definitiva</label>
          <input
            id="prb-fix"
            type="text"
            required
            value={form.permanentFix}
            onChange={(e) => set('permanentFix', e.target.value)}
          />
        </div>

        <div className="form-actions">
          <button type="button" className="secondary-btn" onClick={onClose}>
            Cancelar
          </button>
          <button type="submit" className="primary-btn">
            Guardar
          </button>
        </div>
      </form>
    </Modal>
  );
}
