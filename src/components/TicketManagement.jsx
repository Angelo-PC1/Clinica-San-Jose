import React, { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  BookOpen,
  Check,
  CheckCircle2,
  CreditCard,
  FileSpreadsheet,
  KeyRound,
  Laptop,
  Plus,
  Printer,
  RotateCcw,
  Search,
  Server,
  Star,
  UserPlus,
  Wifi
} from 'lucide-react';
import { CATEGORY_CATALOG, CLINIC_AREAS, TECHNICIANS } from '../data/seedData';
import {
  DONE_STATUSES,
  PRIORITY_TONES,
  SLA_RULES,
  STATUS_TONES,
  TICKET_STATUSES,
  calcPriorityFromMatrix,
  slaInfo
} from '../utils/itsm';
import { Badge, Modal, PageTitle } from './UI';

const CLINICAL_STATUS = {
  Abierto: 'Recibido',
  Asignado: 'Con técnico asignado',
  'En proceso': 'En revisión',
  'En espera': 'Esperando tu respuesta',
  Escalado: 'Con especialista',
  Resuelto: 'Listo para confirmar',
  Cerrado: 'Solucionado'
};

const FRIENDLY_PRIORITY = {
  P1: 'Urgente',
  P2: 'Alta',
  P3: 'Normal',
  P4: 'Baja'
};

export default function TicketManagement({
  tickets,
  query,
  setQuery,
  user,
  onCreate,
  onSelect,
  onQuickTake,
  onQuickResolve,
  onExportExcel
}) {
  const isClinical = user.role === 'Usuario clínico';
  const firstName = user.name.split(' ')[0].toLowerCase();

  const [quickView, setQuickView] = useState('all');
  const [statusFilter, setStatusFilter] = useState('Todos');

  const roleScoped = useMemo(
    () => (isClinical ? tickets.filter((t) => t.user === user.name) : tickets),
    [tickets, isClinical, user.name]
  );

  const quickCounts = useMemo(() => {
    if (isClinical) {
      return {
        all: roleScoped.length,
        active: roleScoped.filter((t) => !DONE_STATUSES.includes(t.status)).length,
        toConfirm: roleScoped.filter((t) => t.status === 'Resuelto').length,
        closed: roleScoped.filter((t) => t.status === 'Cerrado').length
      };
    }
    return {
      all: roleScoped.length,
      unassigned: roleScoped.filter((t) => !DONE_STATUSES.includes(t.status) && t.assignee === 'Sin asignar').length,
      mine: roleScoped.filter(
        (t) => !DONE_STATUSES.includes(t.status) && t.assignee.toLowerCase().includes(firstName)
      ).length,
      urgent: roleScoped.filter(
        (t) => !DONE_STATUSES.includes(t.status) && (t.priority === 'P1' || slaInfo(t).breached)
      ).length
    };
  }, [roleScoped, isClinical, firstName]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return roleScoped.filter((t) => {
      if (quickView === 'active' && DONE_STATUSES.includes(t.status)) return false;
      if (quickView === 'toConfirm' && t.status !== 'Resuelto') return false;
      if (quickView === 'closed' && t.status !== 'Cerrado') return false;
      if (quickView === 'unassigned' && (DONE_STATUSES.includes(t.status) || t.assignee !== 'Sin asignar')) return false;
      if (
        quickView === 'mine' &&
        (DONE_STATUSES.includes(t.status) || !t.assignee.toLowerCase().includes(firstName))
      ) {
        return false;
      }
      if (quickView === 'urgent') {
        if (DONE_STATUSES.includes(t.status)) return false;
        if (t.priority !== 'P1' && !slaInfo(t).breached) return false;
      }
      if (statusFilter !== 'Todos' && t.status !== statusFilter) return false;
      if (!q) return true;
      return [t.id, t.title, t.user, t.category, t.area, t.assignee]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [roleScoped, quickView, query, statusFilter, firstName]);

  const hasActiveFilters = quickView !== 'all' || query.trim() !== '' || statusFilter !== 'Todos';

  const resetFilters = () => {
    setQuickView('all');
    setQuery('');
    setStatusFilter('Todos');
  };

  const quickPills = isClinical
    ? [
        { id: 'all', label: `Todos (${quickCounts.all})` },
        { id: 'active', label: `En curso (${quickCounts.active})` },
        { id: 'toConfirm', label: `Por confirmar (${quickCounts.toConfirm})`, highlight: quickCounts.toConfirm > 0 },
        { id: 'closed', label: `Solucionados (${quickCounts.closed})` }
      ]
    : [
        { id: 'all', label: `Todos (${quickCounts.all})` },
        { id: 'unassigned', label: `Sin asignar (${quickCounts.unassigned})`, highlight: quickCounts.unassigned > 0 },
        { id: 'urgent', label: `Urgentes (${quickCounts.urgent})`, alert: quickCounts.urgent > 0 },
        { id: 'mine', label: `Mis casos (${quickCounts.mine})` }
      ];

  return (
    <>
      <PageTitle
        title={isClinical ? 'Mis pedidos de ayuda' : 'Tickets de soporte'}
        action={
          <div className="action-group wrap-actions">
            {!isClinical && onExportExcel && (
              <button
                type="button"
                className="secondary-btn excel-accent-btn"
                onClick={() => onExportExcel('tickets', filtered)}
                disabled={!filtered.length}
              >
                <FileSpreadsheet size={16} /> Descargar Excel (.xlsx)
              </button>
            )}
            <button type="button" className="primary-btn" onClick={() => onCreate('Incidente')}>
              <Plus size={17} /> {isClinical ? 'Pedir ayuda' : 'Nuevo ticket'}
            </button>
          </div>
        }
      />

      <div className="quick-filter-strip" role="group" aria-label="Filtros rápidos">
        {quickPills.map((pill) => {
          const active = quickView === pill.id;
          return (
            <button
              key={pill.id}
              type="button"
              aria-pressed={active}
              className={`quick-pill ${active ? 'active' : ''} ${pill.alert ? 'has-alert' : ''} ${pill.highlight ? 'has-highlight' : ''}`}
              onClick={() => setQuickView(pill.id)}
            >
              {pill.label}
            </button>
          );
        })}
      </div>

      <search aria-label="Buscar solicitudes">
        <div className="toolbar">
          <div className="search-box">
            <Search size={18} aria-hidden="true" />
            <input
              type="search"
              name="ticket-search"
              aria-label="Buscar pedido"
              placeholder={isClinical ? 'Buscar en mis pedidos...' : 'Buscar por problema, área, usuario o código...'}
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>

          {!isClinical && (
            <select
              aria-label="Filtrar por estado"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="Todos">Todos los estados</option>
              {TICKET_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          )}

          {hasActiveFilters && (
            <button type="button" className="ghost-btn small" onClick={resetFilters}>
              <RotateCcw size={14} /> Limpiar
            </button>
          )}
        </div>
      </search>

      {isClinical ? (
        <section className="panel">
          {filtered.length > 0 ? (
            <div className="simple-card-list">
              {filtered.map((t) => (
                <div
                  key={t.id}
                  className="simple-list-item"
                  onClick={() => onSelect(t)}
                >
                  <div className="sli-main">
                    <b>{t.title}</b>
                    <span>
                      {t.category} ·{' '}
                      {t.assignee === 'Sin asignar'
                        ? 'Asignando técnico...'
                        : `Atiende: ${t.assignee.split(' (')[0]}`}
                    </span>
                  </div>
                  <div className="sli-right" onClick={(e) => e.stopPropagation()}>
                    <Badge tone={STATUS_TONES[t.status] || 'blue'} dot>
                      {CLINICAL_STATUS[t.status] || t.status}
                    </Badge>
                    {t.status === 'Resuelto' ? (
                      <button
                        type="button"
                        className="approve-btn"
                        aria-label={`Confirmar solución de ${t.title}`}
                        onClick={() => onSelect(t)}
                      >
                        <Star size={14} /> Confirmar
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="secondary-btn small"
                        aria-label={`Ver detalle de ${t.title}`}
                        onClick={() => onSelect(t)}
                      >
                        Ver
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="empty">No se encontraron pedidos.</div>
          )}
        </section>
      ) : (
        <section className="panel table-panel">
          <div tabIndex={0} role="region" aria-label="Listado de tickets" className="table-wrap">
            <table
              className="responsive-data-table"
              style={{
                '--label-2': '"Área / Usuario"',
                '--label-3': '"Urgencia"',
                '--label-4': '"Estado"',
                '--label-5': '"Plazo"',
                '--label-6': '"Técnico"',
                '--label-7': '"Acción"'
              }}
            >
              <caption className="visually-hidden">Listado de tickets de soporte</caption>
              <thead>
                <tr>
                  <th scope="col">PROBLEMA / SOLICITUD</th>
                  <th scope="col">ÁREA / SOLICITANTE</th>
                  <th scope="col">URGENCIA</th>
                  <th scope="col">ESTADO</th>
                  <th scope="col">PLAZO</th>
                  <th scope="col">TÉCNICO</th>
                  <th scope="col">ACCIÓN</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((t) => {
                  const sla = slaInfo(t);
                  const isOpen = !DONE_STATUSES.includes(t.status);
                  const isUnassigned = isOpen && t.assignee === 'Sin asignar';
                  const isMine = isOpen && t.assignee.toLowerCase().includes(firstName);
                  return (
                    <tr key={t.id} onClick={() => onSelect(t)} className="click-row">
                      <th scope="row">
                        <b>{t.title}</b>
                        <small>{t.id} · {t.category}</small>
                      </th>
                      <td>
                        <b>{t.area || 'Clínica'}</b>
                        <small>{t.user}</small>
                      </td>
                      <td>
                        <Badge tone={PRIORITY_TONES[t.priority]}>
                          {FRIENDLY_PRIORITY[t.priority] || t.priority}
                        </Badge>
                      </td>
                      <td>
                        <Badge tone={STATUS_TONES[t.status] || 'blue'} dot>
                          {t.status}
                        </Badge>
                      </td>
                      <td>
                        <Badge tone={sla.tone}>{sla.label}</Badge>
                      </td>
                      <td>{isUnassigned ? 'Sin asignar' : t.assignee.split(' (')[0]}</td>
                      <td onClick={(e) => e.stopPropagation()}>
                        <div className="action-group">
                          {isUnassigned && onQuickTake && (
                            <button
                              type="button"
                              className="approve-btn"
                              aria-label={`Tomar ticket ${t.id}`}
                              onClick={() => onQuickTake(t)}
                            >
                              Tomar
                            </button>
                          )}
                          {!isUnassigned && isMine && onQuickResolve && (
                            <button
                              type="button"
                              className="approve-btn"
                              aria-label={`Resolver ticket ${t.id}`}
                              onClick={() => onQuickResolve(t)}
                            >
                              Resolver
                            </button>
                          )}
                          <button
                            type="button"
                            className="secondary-btn small"
                            aria-label={`Abrir ticket ${t.id}`}
                            onClick={() => onSelect(t)}
                          >
                            Abrir
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>

            {!filtered.length && <div className="empty">No se encontraron tickets con esos filtros.</div>}
          </div>
        </section>
      )}
    </>
  );
}

// Tarjetas grandes e intuitivas para que el médico elija qué falla sin buscar en menús técnicos
const CLINICAL_TOPICS = [
  { id: 'Sistema HCE', label: 'Historias Clínicas', icon: Server, type: 'Incidente' },
  { id: 'Impresión', label: 'Impresora / Recetas', icon: Printer, type: 'Incidente' },
  { id: 'Hardware', label: 'Computadora', icon: Laptop, type: 'Incidente' },
  { id: 'Redes', label: 'Internet / Wi-Fi', icon: Wifi, type: 'Incidente' },
  { id: 'Accesos', label: 'Usuario o Clave', icon: KeyRound, type: 'Solicitud' },
  { id: 'Facturación y POS', label: 'Caja / Otro sistema', icon: CreditCard, type: 'Incidente' }
];

export function TicketModal({ onClose, onSave, articles, userRole, userArea, initialType = 'Incidente' }) {
  const isClinical = userRole === 'Usuario clínico';
  const categories = Object.keys(CATEGORY_CATALOG);

  const [patientWaiting, setPatientWaiting] = useState(false);
  const [showTip, setShowTip] = useState(false);

  const [form, setForm] = useState({
    title: '',
    type: initialType || 'Incidente',
    category: 'Sistema HCE',
    subcategory: CATEGORY_CATALOG['Sistema HCE'][0],
    area: userArea && CLINIC_AREAS.includes(userArea) ? userArea : 'Consultorios Externos',
    impact: 'Medio',
    urgency: 'Media',
    priority: 'P2',
    description: ''
  });

  const updateField = (key, val) => {
    setForm((prev) => {
      const next = { ...prev, [key]: val };
      if (key === 'category') {
        next.subcategory = CATEGORY_CATALOG[val]?.[0] || 'General';
      }
      if (key === 'impact' || key === 'urgency') {
        next.priority = calcPriorityFromMatrix(next.impact, next.urgency);
      }
      return next;
    });
  };

  const selectClinicalTopic = (topic) => {
    setForm((prev) => ({
      ...prev,
      category: topic.id,
      type: topic.type,
      subcategory: CATEGORY_CATALOG[topic.id]?.[0] || 'General'
    }));
    setShowTip(false);
  };

  const togglePatientWaiting = (isWaiting) => {
    setPatientWaiting(isWaiting);
    setForm((prev) => ({
      ...prev,
      impact: isWaiting ? 'Alto' : 'Medio',
      urgency: isWaiting ? 'Alta' : 'Media',
      priority: isWaiting ? 'P1' : 'P2'
    }));
  };

  const matchingGuide = useMemo(() => {
    return articles.find((a) => (!isClinical || a.level === 'Público') && a.category === form.category);
  }, [articles, form.category, isClinical]);

  const handleSubmit = (e) => {
    e.preventDefault();
    // Si el médico solo escribió qué ocurre en un campo, generamos el resumen automáticamente sin pedirle escribir dos veces
    const cleanDesc = form.description.trim();
    const autoTitle =
      form.title.trim() ||
      (cleanDesc.length > 72 ? `${cleanDesc.slice(0, 70)}…` : cleanDesc) ||
      `Soporte en ${form.category}`;

    onSave({
      ...form,
      title: autoTitle,
      description: cleanDesc || autoTitle
    });
  };

  if (isClinical) {
    return (
      <Modal
        title="¿Con qué necesitas ayuda?"
        size="md"
        onClose={onClose}
      >
        <form className="simple-stack-form" onSubmit={handleSubmit}>
          <fieldset className="clean-fieldset">
            <legend>1. Elige qué está fallando</legend>
            <div className="topic-chips-grid">
              {CLINICAL_TOPICS.map((topic) => {
                const Icon = topic.icon;
                const selected = form.category === topic.id;
                const radioId = `topic-${topic.id.replace(/\s+/g, '-').toLowerCase()}`;
                return (
                  <div className="topic-chip-item" key={topic.id}>
                    <input
                      type="radio"
                      id={radioId}
                      name="clinical-topic"
                      value={topic.id}
                      checked={selected}
                      onChange={() => selectClinicalTopic(topic)}
                    />
                    <label htmlFor={radioId}>
                      <Icon size={20} aria-hidden="true" />
                      <span>{topic.label}</span>
                    </label>
                  </div>
                );
              })}
            </div>
          </fieldset>

          {matchingGuide && (
            <div className="gentle-tip-box">
              <div className="gentle-tip-row">
                <span>
                  <BookOpen size={16} aria-hidden="true" /> Solución rápida disponible: <b>{matchingGuide.title}</b>
                </span>
                <button
                  type="button"
                  className="text-btn"
                  aria-expanded={showTip}
                  onClick={() => setShowTip((v) => !v)}
                >
                  {showTip ? 'Ocultar' : 'Ver pasos'}
                </button>
              </div>
              {showTip && <p className="gentle-tip-body">{matchingGuide.body}</p>}
            </div>
          )}

          <div className="field">
            <label htmlFor="tk-area-clin">2. ¿En qué área o consultorio estás?</label>
            <select
              id="tk-area-clin"
              name="area"
              value={form.area}
              onChange={(e) => updateField('area', e.target.value)}
            >
              {CLINIC_AREAS.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </select>
          </div>

          <fieldset className="clean-fieldset">
            <legend>3. ¿Tienes un paciente esperando en este momento?</legend>
            <div className="radio-cards two-cols">
              <div className="radio-card-option">
                <input
                  type="radio"
                  id="wait-no"
                  name="patient-waiting"
                  value="no"
                  checked={!patientWaiting}
                  onChange={() => togglePatientWaiting(false)}
                />
                <label htmlFor="wait-no">
                  <b>No, puede esperar un momento</b>
                </label>
              </div>
              <div className="radio-card-option">
                <input
                  type="radio"
                  id="wait-yes"
                  name="patient-waiting"
                  value="yes"
                  checked={patientWaiting}
                  onChange={() => togglePatientWaiting(true)}
                />
                <label htmlFor="wait-yes">
                  <b>Sí, es urgente</b>
                </label>
              </div>
            </div>
          </fieldset>

          <div className="field">
            <label htmlFor="tk-desc-clin">4. Cuéntanos brevemente qué pasa</label>
            <span id="tk-clin-hint" className="field-hint">
              Ejemplo: "Estoy en el Consultorio 2 y no me deja abrir la historia clínica". (No incluyas datos de pacientes).
            </span>
            <textarea
              id="tk-desc-clin"
              name="description"
              rows="3"
              required
              autoFocus
              aria-describedby="tk-clin-hint"
              placeholder="Escribe aquí qué ocurrió..."
              value={form.description}
              onChange={(e) => updateField('description', e.target.value)}
            />
          </div>

          <div className="form-actions">
            <button type="button" className="secondary-btn" onClick={onClose}>
              Cancelar
            </button>
            <button type="submit" className="primary-btn">
              Enviar pedido de ayuda
            </button>
          </div>
        </form>
      </Modal>
    );
  }

  // Formulario limpio para personal de soporte TI
  return (
    <Modal title="Nuevo ticket de soporte" size="lg" onClose={onClose}>
      <form className="form-grid" onSubmit={handleSubmit}>
        <div className="field">
          <label htmlFor="tk-type">Tipo</label>
          <select
            id="tk-type"
            name="type"
            value={form.type}
            onChange={(e) => updateField('type', e.target.value)}
          >
            <option value="Incidente">Incidente (Falla)</option>
            <option value="Solicitud">Solicitud de servicio</option>
          </select>
        </div>

        <div className="field">
          <label htmlFor="tk-area">Área</label>
          <select
            id="tk-area"
            name="area"
            value={form.area}
            onChange={(e) => updateField('area', e.target.value)}
          >
            {CLINIC_AREAS.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </select>
        </div>

        <div className="field">
          <label htmlFor="tk-category">Categoría</label>
          <select
            id="tk-category"
            name="category"
            value={form.category}
            onChange={(e) => updateField('category', e.target.value)}
          >
            {categories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        <div className="field">
          <label htmlFor="tk-priority">Urgencia / Prioridad</label>
          <select
            id="tk-priority"
            name="priority"
            value={form.priority}
            onChange={(e) => setForm((prev) => ({ ...prev, priority: e.target.value }))}
          >
            {['P1', 'P2', 'P3', 'P4'].map((p) => (
              <option key={p} value={p}>
                {FRIENDLY_PRIORITY[p]} ({p} — {SLA_RULES[p].resolutionHours} h máx.)
              </option>
            ))}
          </select>
        </div>

        <div className="field full-field">
          <label htmlFor="tk-title">Asunto</label>
          <input
            id="tk-title"
            name="title"
            type="text"
            required
            autoFocus
            placeholder="Ej. Bloqueo de sesión en Consultorio 4"
            value={form.title}
            onChange={(e) => updateField('title', e.target.value)}
          />
        </div>

        <div className="field full-field">
          <label htmlFor="tk-desc">Detalle</label>
          <textarea
            id="tk-desc"
            name="description"
            rows="3"
            required
            placeholder="Describe el problema reportado..."
            value={form.description}
            onChange={(e) => updateField('description', e.target.value)}
          />
        </div>

        <div className="form-actions">
          <button type="button" className="secondary-btn" onClick={onClose}>
            Cancelar
          </button>
          <button type="submit" className="primary-btn">
            Registrar ticket
          </button>
        </div>
      </form>
    </Modal>
  );
}

export function TicketDetailModal({ ticket, user, onClose, onUpdate, onPublishKB }) {
  const [status, setStatus] = useState(ticket.status);
  const [assignee, setAssignee] = useState(ticket.assignee);
  const [supportLevel, setSupportLevel] = useState(ticket.supportLevel || 'N1');
  const [comment, setComment] = useState('');
  const [escalateError, setEscalateError] = useState('');
  const [rating, setRating] = useState(ticket.satisfaction || 5);
  const [kbSaved, setKbSaved] = useState(false);

  const canManage = user.role !== 'Usuario clínico';
  const sla = slaInfo({ ...ticket, status });

  const changed =
    status !== ticket.status ||
    assignee !== ticket.assignee ||
    supportLevel !== (ticket.supportLevel || 'N1') ||
    comment.trim().length > 0;

  const handleAssignToMe = () => {
    const label =
      user.role === 'Jefe de TI'
        ? 'Jefe de TI (Soporte N2)'
        : `${user.name} (Soporte N1)`;
    setAssignee(label);
    if (status === 'Abierto') setStatus('En proceso');
  };

  const handleEscalate = (targetLevel = 'N2') => {
    if (!comment.trim() && !(ticket.comments || []).length) {
      setEscalateError('Escribe primero en la nota qué revisaste antes de derivar al especialista.');
      return;
    }
    setEscalateError('');
    const targetPerson =
      targetLevel === 'N3' ? 'Proveedor HCE Externo (N3)' : 'Jefe de TI (Soporte N2)';
    onUpdate(ticket.id, {
      status: 'Escalado',
      supportLevel: targetLevel,
      escalatedTo: targetPerson,
      assignee: targetPerson,
      comment: comment.trim() || `Derivado a ${targetPerson}.`
    });
  };

  const handleConfirmCloseWithCSAT = () => {
    onUpdate(ticket.id, {
      status: 'Cerrado',
      satisfaction: rating,
      comment: comment.trim() || `Solución confirmada por el usuario (${rating}/5 ★).`
    });
  };

  const handleReopen = () => {
    onUpdate(ticket.id, {
      status: 'En proceso',
      comment: comment.trim() || 'El problema continúa; se vuelve a abrir.'
    });
  };

  const handlePublishSolutionToKB = () => {
    const solutionText =
      comment.trim() ||
      (ticket.comments?.length
        ? ticket.comments[ticket.comments.length - 1].text
        : ticket.description);
    onPublishKB({
      title: `Solución: ${ticket.title}`,
      category: ticket.category,
      level: 'Público',
      symptom: ticket.description,
      body: solutionText
    });
    setKbSaved(true);
  };

  return (
    <Modal
      title={!canManage ? 'Detalle de mi pedido' : `Ticket ${ticket.id}`}
      subtitle={`${ticket.area || 'Clínica San José'} · ${ticket.created}`}
      size="md"
      onClose={onClose}
    >
      <div className="detail-body">
        <div className="detail-badges">
          <Badge tone={STATUS_TONES[status] || 'blue'} dot>
            {!canManage ? CLINICAL_STATUS[status] || status : status}
          </Badge>
          <Badge tone={PRIORITY_TONES[ticket.priority]}>
            Urgencia: {FRIENDLY_PRIORITY[ticket.priority] || ticket.priority}
          </Badge>
          {canManage && <Badge tone={sla.tone}>{sla.label}</Badge>}
        </div>

        <h2 className="detail-heading">{ticket.title}</h2>
        <p className="detail-description">{ticket.description}</p>

        {ticket.status === 'Resuelto' && (
          <div className="csat-validation-box">
            <b>
              <CheckCircle2 size={17} /> ¿Quedó bien solucionado tu problema?
            </b>
            <p>Califica la atención recibida y confirma para cerrar el pedido:</p>
            <div className="csat-controls">
              <div className="star-picker" role="group" aria-label="Calificación de 1 a 5 estrellas">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    className={`star-btn ${n <= rating ? 'filled' : ''}`}
                    onClick={() => setRating(n)}
                    aria-label={`${n} estrellas`}
                    aria-pressed={rating === n}
                  >
                    <Star size={20} />
                  </button>
                ))}
                <span>{rating}/5</span>
              </div>
              <div className="action-group">
                <button type="button" className="secondary-btn small" onClick={handleReopen}>
                  Sigue fallando
                </button>
                <button type="button" className="primary-btn small" onClick={handleConfirmCloseWithCSAT}>
                  Sí, todo bien
                </button>
              </div>
            </div>
          </div>
        )}

        <div className="detail-grid">
          <div>
            <small>Solicitado por</small>
            <b>{ticket.user}</b>
          </div>
          <div>
            <small>Atendido por</small>
            <b>{assignee === 'Sin asignar' ? 'Asignando técnico...' : assignee.split(' (')[0]}</b>
          </div>
        </div>

        <div className="divider" />

        <div className="comments">
          <b>Mensajes ({(ticket.comments || []).length})</b>
          {(ticket.comments || []).map((c, i) => (
            <div className="comment" key={i}>
              <div className="comment-meta">
                <b>{c.who}</b>
                <span>{c.date}</span>
              </div>
              <p>{c.text}</p>
            </div>
          ))}

          <label htmlFor="detail-comment" className="comment-label">
            {canManage ? 'Escribir nota o solución aplicada' : 'Enviar un mensaje al técnico'}
          </label>
          <textarea
            id="detail-comment"
            name="comment"
            rows="2"
            value={comment}
            onChange={(e) => {
              setComment(e.target.value);
              if (escalateError) setEscalateError('');
            }}
            placeholder="Escribe aquí..."
          />
        </div>

        {escalateError && (
          <div className="form-error-banner" role="alert">
            {escalateError}
          </div>
        )}

        {canManage && (
          <div className="tech-actions-box">
            <div className="tech-quick-bar">
              <button type="button" className="secondary-btn small" onClick={handleAssignToMe}>
                <UserPlus size={14} /> Asignarme
              </button>
              <button
                type="button"
                className="secondary-btn small"
                onClick={() => {
                  handleAssignToMe();
                  setStatus('Resuelto');
                }}
              >
                <Check size={14} /> Marcar resuelto
              </button>
              <button type="button" className="secondary-btn small" onClick={() => handleEscalate('N2')}>
                <ArrowUpRight size={14} /> Derivar a Jefe TI
              </button>
              {user.role === 'Jefe de TI' && (
                <button type="button" className="secondary-btn small" onClick={() => handleEscalate('N3')}>
                  <ArrowUpRight size={14} /> Derivar a Proveedor HCE
                </button>
              )}
              {onPublishKB && !kbSaved && (
                <button type="button" className="secondary-btn small" onClick={handlePublishSolutionToKB}>
                  <BookOpen size={14} /> Guardar como guía
                </button>
              )}
              {kbSaved && <Badge tone="green">Guía guardada</Badge>}
            </div>

            <div className="form-grid">
              <div className="field">
                <label htmlFor="detail-status">Estado</label>
                <select
                  id="detail-status"
                  name="status"
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                >
                  {TICKET_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>

              <div className="field">
                <label htmlFor="detail-assignee">Técnico responsable</label>
                <select
                  id="detail-assignee"
                  name="assignee"
                  value={assignee}
                  onChange={(e) => setAssignee(e.target.value)}
                >
                  {[...new Set([ticket.assignee, ...TECHNICIANS].filter(Boolean))].map((tech) => (
                    <option key={tech} value={tech}>
                      {tech}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>
        )}

        <div className="form-actions">
          <button type="button" className="secondary-btn" onClick={onClose}>
            Cerrar
          </button>
          <button
            type="button"
            className="primary-btn"
            disabled={!changed}
            onClick={() =>
              onUpdate(
                ticket.id,
                canManage
                  ? { status, assignee, supportLevel, comment: comment.trim() }
                  : { comment: comment.trim() }
              )
            }
          >
            {canManage ? 'Guardar cambios' : 'Enviar mensaje'}
          </button>
        </div>
      </div>
    </Modal>
  );
}
