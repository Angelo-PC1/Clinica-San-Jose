import React, { useState } from 'react';
import {
  Check,
  CheckCircle2,
  Clock3,
  FileSpreadsheet,
  KeyRound,
  Plus,
  Search,
  ShieldAlert,
  ShieldCheck,
  UserPlus,
  UserX,
  Users,
  X
} from 'lucide-react';
import { CLINIC_AREAS } from '../data/seedData';
import { Badge, Modal, PageTitle, StatCard } from './UI';

export default function AccessManagement({
  access,
  accounts,
  user,
  onAction,
  onRevokeAccount,
  onCreate,
  onExportExcel
}) {
  const [tab, setTab] = useState('requests');
  const [query, setQuery] = useState('');

  const isClinical = user.role === 'Usuario clínico';
  const canApprove = user.role === 'Administrador TI' || user.role === 'Jefe de TI';
  const canExecute = user.role === 'Técnico de soporte' || canApprove;
  const canAudit = !isClinical;

  const orphanCount = accounts.filter((a) => a.hrStatus === 'Cesado' && a.accountStatus === 'Activa').length;

  const filteredRequests = access.filter((a) =>
    [a.id, a.person, a.area, a.request, a.status, a.requester]
      .filter(Boolean)
      .join(' ')
      .toLowerCase()
      .includes(query.trim().toLowerCase())
  );

  return (
    <>
      <PageTitle
        title={isClinical ? 'Pedir usuario o permisos' : 'Usuarios y accesos'}
        action={
          <div className="action-group wrap-actions">
            {canAudit && onExportExcel && (
              <button
                type="button"
                className="secondary-btn excel-accent-btn"
                onClick={() => onExportExcel('accesos')}
              >
                <FileSpreadsheet size={16} /> Descargar Excel (.xlsx)
              </button>
            )}
            <button type="button" className="primary-btn" onClick={onCreate}>
              <Plus size={17} /> {isClinical ? 'Nueva solicitud' : 'Solicitar permiso'}
            </button>
          </div>
        }
      />

      {!isClinical && (
        <div className="stat-grid">
          <StatCard label="Total solicitudes" value={access.length} icon={Users} tone="blue" />
          <StatCard
            label="Por aprobar"
            value={access.filter((a) => a.status === 'Pendiente').length}
            icon={Clock3}
            tone="orange"
          />
          <StatCard
            label="Habilitadas"
            value={access.filter((a) => a.status === 'Aprobada' || a.status === 'Ejecutada').length}
            icon={CheckCircle2}
            tone="green"
          />
          <StatCard
            label="Cuentas por desactivar"
            value={orphanCount}
            icon={orphanCount === 0 ? ShieldCheck : ShieldAlert}
            tone={orphanCount === 0 ? 'green' : 'red'}
            onClick={canAudit ? () => setTab('audit') : undefined}
          />
        </div>
      )}

      {canAudit && (
        <div className="subtabs" role="tablist" aria-label="Secciones de usuarios y accesos">
          <button
            type="button"
            id="iam-tab-requests"
            role="tab"
            aria-selected={tab === 'requests'}
            className="subtab"
            onClick={() => setTab('requests')}
          >
            <KeyRound size={16} aria-hidden="true" />
            <span>Solicitudes ({access.length})</span>
          </button>
          <button
            type="button"
            id="iam-tab-audit"
            role="tab"
            aria-selected={tab === 'audit'}
            className="subtab"
            onClick={() => setTab('audit')}
          >
            <ShieldAlert size={16} aria-hidden="true" />
            <span>Cuentas de personal</span>
            {orphanCount > 0 && <span className="subtab-alert">{orphanCount}</span>}
          </button>
        </div>
      )}

      <div
        role={canAudit ? 'tabpanel' : undefined}
        aria-labelledby={canAudit ? 'iam-tab-requests' : undefined}
        hidden={tab !== 'requests'}
      >
        <section className="panel">
          <div className="panel-head">
            <h3>{isClinical ? 'Mis solicitudes enviadas' : 'Solicitudes de acceso'}</h3>
            <search aria-label="Buscar solicitudes">
              <div className="search-box compact-search">
                <Search size={16} aria-hidden="true" />
                <input
                  type="search"
                  placeholder="Buscar persona o área..."
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
              </div>
            </search>
          </div>

          {isClinical ? (
            filteredRequests.length > 0 ? (
              <div className="simple-card-list">
                {filteredRequests.map((a) => {
                  const statusTone =
                    a.status === 'Ejecutada' || a.status === 'Aprobada'
                      ? 'green'
                      : a.status === 'Rechazada'
                        ? 'red'
                        : 'orange';
                  const friendlyState =
                    a.status === 'Pendiente'
                      ? 'En revisión'
                      : a.status === 'Aprobada'
                        ? 'Aprobada · Creando cuenta'
                        : a.status === 'Ejecutada'
                          ? 'Usuario listo'
                          : 'Rechazada';
                  return (
                    <div className="simple-list-item" key={a.id}>
                      <div className="sli-main">
                        <b>{a.person}</b>
                        <span>
                          {a.request} · {a.system || 'Historias Clínicas'} ({a.area})
                        </span>
                      </div>
                      <Badge tone={statusTone} dot>
                        {friendlyState}
                      </Badge>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="empty">Aún no has solicitado usuarios o permisos.</div>
            )
          ) : (
            <div tabIndex={0} role="region" aria-label="Tabla de solicitudes de acceso" className="table-wrap">
              <table
                className="responsive-data-table"
                style={{
                  '--label-2': '"Trámite"',
                  '--label-3': '"Área / Sistema"',
                  '--label-4': '"Estado"',
                  '--label-5': '"Acción"'
                }}
              >
                <caption className="visually-hidden">Solicitudes de cuentas y permisos</caption>
                <thead>
                  <tr>
                    <th scope="col">PERSONA</th>
                    <th scope="col">TRÁMITE</th>
                    <th scope="col">ÁREA / SISTEMA</th>
                    <th scope="col">ESTADO</th>
                    <th scope="col">ACCIÓN</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredRequests.map((a) => {
                    const statusTone =
                      a.status === 'Ejecutada' || a.status === 'Aprobada'
                        ? 'green'
                        : a.status === 'Rechazada'
                          ? 'red'
                          : 'orange';
                    return (
                      <tr key={a.id}>
                        <th scope="row">
                          <b>{a.person}</b>
                          <small>{a.date}</small>
                        </th>
                        <td>
                          <b>{a.request}</b>
                          {a.justification && <small title={a.justification}>{a.justification}</small>}
                        </td>
                        <td>
                          <b>{a.area}</b>
                          <small>{a.system || 'Sistema HCE'}</small>
                        </td>
                        <td>
                          <Badge tone={statusTone} dot>
                            {a.status}
                          </Badge>
                        </td>
                        <td>
                          {canApprove && a.status === 'Pendiente' ? (
                            <div className="action-group">
                              <button
                                type="button"
                                aria-label={`Aprobar solicitud de ${a.person}`}
                                className="approve-btn"
                                onClick={() => onAction(a.id, 'Aprobada')}
                              >
                                <Check size={15} /> Aprobar
                              </button>
                              <button
                                type="button"
                                aria-label={`Rechazar solicitud de ${a.person}`}
                                className="reject-btn"
                                onClick={() => onAction(a.id, 'Rechazada')}
                              >
                                <X size={15} />
                              </button>
                            </div>
                          ) : canExecute && a.status === 'Aprobada' ? (
                            <button
                              type="button"
                              className="approve-btn"
                              aria-label={`Habilitar cuenta de ${a.person}`}
                              onClick={() => onAction(a.id, 'Ejecutada')}
                            >
                              <CheckCircle2 size={14} /> Habilitar
                            </button>
                          ) : (
                            <span className="muted">Completado</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              {!filteredRequests.length && <div className="empty">No hay solicitudes registradas.</div>}
            </div>
          )}
        </section>
      </div>

      {canAudit && (
        <div role="tabpanel" aria-labelledby="iam-tab-audit" hidden={tab !== 'audit'}>
          <section className="panel">
            <div className="panel-head">
              <h3>Revisión de cuentas frente a personal activo</h3>
              <Badge tone={orphanCount === 0 ? 'green' : 'red'} dot>
                {orphanCount === 0 ? 'Todo en orden' : `${orphanCount} cuenta(s) por desactivar`}
              </Badge>
            </div>

            <div tabIndex={0} role="region" aria-label="Inventario de cuentas" className="table-wrap">
              <table
                className="responsive-data-table"
                style={{
                  '--label-2': '"Sistema"',
                  '--label-3': '"Vínculo laboral"',
                  '--label-4': '"Estado cuenta"',
                  '--label-5': '"Acción"'
                }}
              >
                <caption className="visually-hidden">Cuentas de usuarios y estado laboral</caption>
                <thead>
                  <tr>
                    <th scope="col">COLABORADOR</th>
                    <th scope="col">SISTEMA</th>
                    <th scope="col">VÍNCULO LABORAL</th>
                    <th scope="col">CUENTA</th>
                    <th scope="col">ACCIÓN</th>
                  </tr>
                </thead>
                <tbody>
                  {accounts.map((acc) => {
                    const isOrphan = acc.hrStatus === 'Cesado' && acc.accountStatus === 'Activa';
                    return (
                      <tr key={acc.id} className={isOrphan ? 'orphan-row' : ''}>
                        <th scope="row">
                          <b>{acc.person}</b>
                          <small>{acc.area}</small>
                        </th>
                        <td>{acc.system}</td>
                        <td>
                          <Badge tone={acc.hrStatus === 'Vigente' ? 'green' : 'gray'}>{acc.hrStatus}</Badge>
                        </td>
                        <td>
                          <Badge tone={isOrphan ? 'red' : acc.accountStatus === 'Activa' ? 'blue' : 'gray'} dot>
                            {isOrphan ? 'Activa (Desactivar)' : acc.accountStatus}
                          </Badge>
                        </td>
                        <td>
                          {isOrphan ? (
                            <button
                              type="button"
                              className="danger-btn small"
                              aria-label={`Desactivar cuenta de ${acc.person}`}
                              onClick={() => onRevokeAccount(acc.id)}
                            >
                              <UserX size={14} /> Desactivar ahora
                            </button>
                          ) : (
                            <span className="muted">Correcto</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}
    </>
  );
}

export function AccessModal({ onClose, onSave, userArea }) {
  const [form, setForm] = useState({
    person: '',
    area: userArea && CLINIC_AREAS.includes(userArea) ? userArea : 'Consultorios Externos',
    system: 'Sistema HCE',
    request: 'Alta de cuenta',
    role: 'Usuario clínico',
    priority: 'P3',
    justification: ''
  });

  const update = (key, val) => {
    setForm((prev) => {
      const next = { ...prev, [key]: val };
      if (key === 'request') {
        next.priority = val === 'Baja de cuenta' ? 'P1' : val === 'Modificación de permisos' ? 'P2' : 'P3';
      }
      return next;
    });
  };

  const operationOptions = [
    { value: 'Alta de cuenta', title: 'Usuario nuevo', icon: UserPlus },
    { value: 'Modificación de permisos', title: 'Cambiar permisos', icon: KeyRound },
    { value: 'Baja de cuenta', title: 'Dar de baja cuenta', icon: UserX }
  ];

  return (
    <Modal title="Solicitar usuario o permiso" size="md" onClose={onClose}>
      <form
        className="simple-stack-form"
        onSubmit={(e) => {
          e.preventDefault();
          onSave(form);
        }}
      >
        <fieldset className="clean-fieldset">
          <legend>1. ¿Qué trámite necesitas?</legend>
          <div className="topic-chips-grid three-cols">
            {operationOptions.map((op) => {
              const Icon = op.icon;
              const id = `ac-op-${op.value.replace(/\s+/g, '-').toLowerCase()}`;
              return (
                <div className="topic-chip-item" key={op.value}>
                  <input
                    type="radio"
                    id={id}
                    name="request"
                    value={op.value}
                    checked={form.request === op.value}
                    onChange={() => update('request', op.value)}
                  />
                  <label htmlFor={id}>
                    <Icon size={19} aria-hidden="true" />
                    <span>{op.title}</span>
                  </label>
                </div>
              );
            })}
          </div>
        </fieldset>

        <div className="field">
          <label htmlFor="ac-person">2. Nombre completo de la persona</label>
          <input
            id="ac-person"
            name="person"
            type="text"
            autoComplete="name"
            required
            autoFocus
            placeholder="Ej. Dra. Lucía Paredes Gómez"
            value={form.person}
            onChange={(e) => update('person', e.target.value)}
          />
        </div>

        <div className="form-grid">
          <div className="field">
            <label htmlFor="ac-area">Área</label>
            <select
              id="ac-area"
              name="area"
              value={form.area}
              onChange={(e) => update('area', e.target.value)}
            >
              {CLINIC_AREAS.map((x) => (
                <option key={x} value={x}>
                  {x}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="ac-system">Sistema</label>
            <select
              id="ac-system"
              name="system"
              value={form.system}
              onChange={(e) => update('system', e.target.value)}
            >
              <option value="Sistema HCE">Historias Clínicas (HCE)</option>
              <option value="Sistema HCE + Facturación POS">HCE + Caja / Farmacia</option>
              <option value="ERP Administrativo y Logístico">Sistema Administrativo</option>
              <option value="Correo y Red Institucional">Correo e Internet</option>
            </select>
          </div>
        </div>

        <div className="field">
          <label htmlFor="ac-just">3. Motivo breve</label>
          <textarea
            id="ac-just"
            name="justification"
            rows="2"
            required
            placeholder="Ej. Médico ingresante en turno mañana."
            value={form.justification}
            onChange={(e) => update('justification', e.target.value)}
          />
        </div>

        <div className="form-actions">
          <button type="button" className="secondary-btn" onClick={onClose}>
            Cancelar
          </button>
          <button type="submit" className="primary-btn">
            Enviar solicitud
          </button>
        </div>
      </form>
    </Modal>
  );
}
