import React, { useMemo } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  Clock3,
  FileSpreadsheet,
  HelpCircle,
  KeyRound,
  Monitor,
  Plus,
  Server,
  ShieldAlert,
  ShieldCheck,
  Star,
  Ticket,
  UserPlus,
  UserX,
  Wrench,
  X
} from 'lucide-react';
import {
  DONE_STATUSES,
  PRIORITY_TONES,
  STATUS_TONES,
  computeITILKpis,
  slaInfo
} from '../utils/itsm';
import { Badge, PageTitle, SemaphoreBadge, StatCard } from './UI';

const CLINICAL_STATUS = {
  Abierto: 'Recibido',
  Asignado: 'Con técnico asignado',
  'En proceso': 'En revisión',
  'En espera': 'Esperando tu respuesta',
  Escalado: 'Con especialista',
  Resuelto: 'Listo para confirmar',
  Cerrado: 'Solucionado'
};

export default function DashboardKPI(props) {
  const { user } = props;
  const hour = new Date().getHours();
  const greet = hour < 12 ? 'Buenos días' : hour < 19 ? 'Buenas tardes' : 'Buenas noches';
  const firstName = user.name.split(' ')[0];

  if (user.role === 'Usuario clínico') {
    return <ClinicalHome {...props} greet={greet} />;
  }
  if (user.role === 'Técnico de soporte') {
    return <TechnicianHome {...props} greet={greet} firstName={firstName} />;
  }
  if (user.role === 'Administrador TI') {
    return <AdminHome {...props} greet={greet} firstName={firstName} />;
  }
  return <ExecutiveHome {...props} greet={greet} firstName={firstName} />;
}

/* ============================================================================
 * 1. INICIO PARA MÉDICOS Y PERSONAL ASISTENCIAL (Cero tecnicismos, muy limpio)
 * ============================================================================ */
function ClinicalHome({
  greet,
  user,
  tickets,
  setPage,
  onCreateTicket,
  onCreateAccess,
  onSelectTicket
}) {
  const awaitingConfirm = tickets.filter((t) => t.status === 'Resuelto');

  return (
    <>
      <div className="clean-hero-head">
        <div>
          <h1>{greet}, {user.name}</h1>
          <p>¿En qué podemos ayudarte hoy?</p>
        </div>
        <Badge tone="green" dot>
          Historias Clínicas funcionando normal
        </Badge>
      </div>

      {awaitingConfirm.length > 0 && (
        <div className="confirm-ready-banner" role="region" aria-label="Solicitudes listas para confirmar">
          <div className="confirm-ready-icon" aria-hidden="true">
            <Star size={20} />
          </div>
          <div className="confirm-ready-copy">
            <b>Tu pedido "{awaitingConfirm[0].title}" ya fue atendido</b>
            <span>Confirma si todo quedó bien para cerrarlo.</span>
          </div>
          <button
            type="button"
            className="primary-btn"
            onClick={() => onSelectTicket(awaitingConfirm[0])}
          >
            Confirmar solución
          </button>
        </div>
      )}

      <div className="role-action-cards">
        <button
          type="button"
          className="role-action-card primary-card"
          onClick={() => onCreateTicket('Incidente')}
        >
          <div className="rac-icon red" aria-hidden="true">
            <Wrench size={24} />
          </div>
          <div className="rac-body">
            <b>Reportar un problema</b>
            <p>Falla en Historias Clínicas, impresora, red o computadora.</p>
          </div>
          <span className="rac-cta">
            Pedir ayuda <ArrowRight size={16} />
          </span>
        </button>

        <button type="button" className="role-action-card" onClick={onCreateAccess}>
          <div className="rac-icon blue" aria-hidden="true">
            <KeyRound size={24} />
          </div>
          <div className="rac-body">
            <b>Pedir usuario o clave</b>
            <p>Cuenta nueva, cambio de consultorio o desbloqueo.</p>
          </div>
          <span className="rac-cta">
            Solicitar <ArrowRight size={16} />
          </span>
        </button>

        <button type="button" className="role-action-card" onClick={() => setPage('knowledge')}>
          <div className="rac-icon teal" aria-hidden="true">
            <HelpCircle size={24} />
          </div>
          <div className="rac-body">
            <b>Soluciones rápidas</b>
            <p>Pasos fáciles para destrabar sesión o impresora al instante.</p>
          </div>
          <span className="rac-cta">
            Ver guías <ArrowRight size={16} />
          </span>
        </button>
      </div>

      <section className="panel">
        <div className="panel-head">
          <h3>Mis pedidos recientes</h3>
          {tickets.length > 0 && (
            <button type="button" className="text-btn" onClick={() => setPage('tickets')}>
              Ver todos ({tickets.length}) →
            </button>
          )}
        </div>

        {tickets.length > 0 ? (
          <div className="simple-card-list">
            {tickets.slice(0, 5).map((t) => (
              <div
                key={t.id}
                className="simple-list-item"
                onClick={() => onSelectTicket(t)}
              >
                <div className="sli-main">
                  <b>{t.title}</b>
                  <span>
                    {t.category} · {t.assignee === 'Sin asignar' ? 'Asignando técnico...' : `Atiende: ${t.assignee.split(' (')[0]}`}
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
                      onClick={() => onSelectTicket(t)}
                    >
                      <Star size={14} /> Confirmar
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="secondary-btn small"
                      aria-label={`Ver pedido ${t.title}`}
                      onClick={() => onSelectTicket(t)}
                    >
                      Ver
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="empty">No tienes pedidos pendientes.</div>
        )}
      </section>
    </>
  );
}

/* ============================================================================
 * 2. INICIO PARA TÉCNICO DE SOPORTE (Cola directa y limpia)
 * ============================================================================ */
function TechnicianHome({
  greet,
  firstName,
  tickets,
  access,
  setPage,
  onCreateTicket,
  onSelectTicket,
  onQuickTakeTicket,
  onQuickResolveTicket,
  onAccessAction
}) {
  const openTickets = useMemo(
    () => tickets.filter((t) => !DONE_STATUSES.includes(t.status)),
    [tickets]
  );
  const unassigned = openTickets.filter((t) => t.assignee === 'Sin asignar');
  const myActive = openTickets.filter((t) => t.assignee.toLowerCase().includes(firstName.toLowerCase()));
  const urgentCount = openTickets.filter((t) => t.priority === 'P1' || slaInfo(t).breached).length;
  const approvedAccess = access.filter((a) => a.status === 'Aprobada');

  const priorityOrder = { P1: 0, P2: 1, P3: 2, P4: 3 };
  const workQueue = [...openTickets]
    .sort((a, b) => (priorityOrder[a.priority] ?? 9) - (priorityOrder[b.priority] ?? 9))
    .slice(0, 6);

  return (
    <>
      <PageTitle
        title={`Hola, ${firstName}`}
        description="Tus casos pendientes para atender hoy."
        action={
          <div className="action-group wrap-actions">
            <button type="button" className="secondary-btn" onClick={() => setPage('hce')}>
              <Monitor size={16} /> Estado del sistema
            </button>
            <button type="button" className="primary-btn" onClick={() => onCreateTicket('Incidente')}>
              <Plus size={16} /> Nuevo ticket
            </button>
          </div>
        }
      />

      <div className="stat-grid">
        <StatCard
          label="Sin técnico asignado"
          value={unassigned.length}
          icon={UserPlus}
          tone={unassigned.length > 0 ? 'orange' : 'green'}
          onClick={() => setPage('tickets')}
        />
        <StatCard
          label="Urgentes"
          value={urgentCount}
          icon={AlertTriangle}
          tone={urgentCount > 0 ? 'red' : 'green'}
          onClick={() => setPage('tickets')}
        />
        <StatCard
          label="Asignados a mí"
          value={myActive.length}
          icon={Ticket}
          tone="blue"
          onClick={() => setPage('tickets')}
        />
        <StatCard
          label="Usuarios por crear"
          value={approvedAccess.length}
          icon={KeyRound}
          tone={approvedAccess.length > 0 ? 'orange' : 'green'}
          onClick={() => setPage('access')}
        />
      </div>

      <section className="panel">
        <div className="panel-head">
          <h3>Tickets por atender</h3>
          <button type="button" className="text-btn" onClick={() => setPage('tickets')}>
            Ver todos →
          </button>
        </div>

        <div tabIndex={0} role="region" aria-label="Tickets por atender" className="table-wrap">
          <table
            className="responsive-data-table"
            style={{
              '--label-2': '"Área"',
              '--label-3': '"Urgencia"',
              '--label-4': '"Estado"',
              '--label-5': '"Acción"'
            }}
          >
            <caption className="visually-hidden">Tickets abiertos por atender</caption>
            <thead>
              <tr>
                <th scope="col">PROBLEMA REPORTADO</th>
                <th scope="col">ÁREA / SOLICITANTE</th>
                <th scope="col">URGENCIA</th>
                <th scope="col">RESPONSABLE</th>
                <th scope="col">ACCIÓN</th>
              </tr>
            </thead>
            <tbody>
              {workQueue.map((t) => {
                const isUnassigned = t.assignee === 'Sin asignar';
                const isMine = t.assignee.toLowerCase().includes(firstName.toLowerCase());
                return (
                  <tr key={t.id} onClick={() => onSelectTicket(t)} className="click-row">
                    <th scope="row">
                      <b>{t.title}</b>
                      <small>{t.id} · {t.category}</small>
                    </th>
                    <td>
                      <b>{t.area}</b>
                      <small>{t.user}</small>
                    </td>
                    <td>
                      <Badge tone={PRIORITY_TONES[t.priority]}>
                        {t.priority === 'P1' ? 'Urgente' : t.priority === 'P2' ? 'Alta' : 'Normal'}
                      </Badge>
                    </td>
                    <td>
                      {isUnassigned ? <Badge tone="orange">Sin asignar</Badge> : t.assignee.split(' (')[0]}
                    </td>
                    <td onClick={(e) => e.stopPropagation()}>
                      <div className="action-group">
                        {isUnassigned && (
                          <button
                            type="button"
                            className="approve-btn"
                            aria-label={`Tomar ticket ${t.id}`}
                            onClick={() => onQuickTakeTicket(t)}
                          >
                            Tomar
                          </button>
                        )}
                        {!isUnassigned && isMine && (
                          <button
                            type="button"
                            className="approve-btn"
                            aria-label={`Marcar resuelto ticket ${t.id}`}
                            onClick={() => onQuickResolveTicket(t)}
                          >
                            Resolver
                          </button>
                        )}
                        <button
                          type="button"
                          className="secondary-btn small"
                          aria-label={`Abrir ticket ${t.id}`}
                          onClick={() => onSelectTicket(t)}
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
          {!workQueue.length && <div className="empty">Todo atendido por ahora.</div>}
        </div>
      </section>

      {approvedAccess.length > 0 && (
        <section className="panel">
          <div className="panel-head">
            <h3>Accesos aprobados listos para habilitar</h3>
          </div>
          <div className="simple-card-list">
            {approvedAccess.map((acc) => (
              <div className="simple-list-item" key={acc.id}>
                <div className="sli-main">
                  <b>{acc.request}: {acc.person}</b>
                  <span>{acc.area} · {acc.system}</span>
                </div>
                <button
                  type="button"
                  className="approve-btn"
                  aria-label={`Habilitar acceso ${acc.id}`}
                  onClick={() => onAccessAction(acc.id, 'Ejecutada')}
                >
                  <CheckCircle2 size={15} /> Marcar habilitado
                </button>
              </div>
            ))}
          </div>
        </section>
      )}
    </>
  );
}

/* ============================================================================
 * 3. INICIO PARA ADMINISTRADOR TI (Permisos y seguridad claros)
 * ============================================================================ */
function AdminHome({
  firstName,
  counts,
  access,
  accounts,
  rfcs,
  setPage,
  onCreateAccess,
  onAccessAction,
  onRevokeAccount,
  onExportExcel
}) {
  const pendingAccess = access.filter((a) => a.status === 'Pendiente');
  const orphanAccounts = accounts.filter((a) => a.hrStatus === 'Cesado' && a.accountStatus === 'Activa');
  const activeRfcs = rfcs.filter((r) => r.status !== 'Cerrado');

  return (
    <>
      <PageTitle
        title={`Hola, ${firstName}`}
        description="Gestión rápida de cuentas de usuario, permisos y seguridad."
        action={
          <div className="action-group wrap-actions">
            <button
              type="button"
              className="secondary-btn excel-accent-btn"
              onClick={() => onExportExcel('accesos')}
            >
              <FileSpreadsheet size={16} /> Descargar Excel (.xlsx)
            </button>
            <button type="button" className="primary-btn" onClick={onCreateAccess}>
              <Plus size={16} /> Nuevo permiso
            </button>
          </div>
        }
      />

      {orphanAccounts.length > 0 && (
        <div className="critical-alert-banner" role="region" aria-label="Alerta de cuentas por desactivar">
          <div className="critical-alert-icon">
            <ShieldAlert size={20} />
          </div>
          <div className="critical-alert-copy">
            <b>Atención: {orphanAccounts[0].person} ya no trabaja en la clínica pero su cuenta sigue activa</b>
            <span>Desactívala para proteger las historias clínicas.</span>
          </div>
          <button
            type="button"
            className="danger-btn small"
            onClick={() => onRevokeAccount(orphanAccounts[0].id)}
          >
            <UserX size={14} /> Desactivar cuenta
          </button>
        </div>
      )}

      <div className="stat-grid">
        <StatCard
          label="Permisos por aprobar"
          value={pendingAccess.length}
          icon={KeyRound}
          tone={pendingAccess.length > 0 ? 'orange' : 'green'}
          onClick={() => setPage('access')}
        />
        <StatCard
          label="Cuentas por dar de baja"
          value={orphanAccounts.length}
          icon={orphanAccounts.length === 0 ? ShieldCheck : ShieldAlert}
          tone={orphanAccounts.length === 0 ? 'green' : 'red'}
          onClick={() => setPage('access')}
        />
        <StatCard
          label="Cambios programados"
          value={activeRfcs.length}
          icon={Activity}
          tone="blue"
          onClick={() => setPage('changes')}
        />
        <StatCard
          label="Tickets abiertos"
          value={counts.open}
          icon={Ticket}
          tone="blue"
          onClick={() => setPage('tickets')}
        />
      </div>

      <section className="panel">
        <div className="panel-head">
          <h3>Solicitudes de usuario pendientes de tu aprobación</h3>
          <button type="button" className="text-btn" onClick={() => setPage('access')}>
            Ver todas →
          </button>
        </div>

        {pendingAccess.length > 0 ? (
          <div className="simple-card-list">
            {pendingAccess.map((a) => (
              <div className="simple-list-item" key={a.id}>
                <div className="sli-main">
                  <b>{a.request}: {a.person}</b>
                  <span>{a.area} · {a.system}</span>
                </div>
                <div className="action-group">
                  <button
                    type="button"
                    className="approve-btn"
                    aria-label={`Aprobar solicitud de ${a.person}`}
                    onClick={() => onAccessAction(a.id, 'Aprobada')}
                  >
                    <Check size={15} /> Aprobar
                  </button>
                  <button
                    type="button"
                    className="reject-btn"
                    aria-label={`Rechazar solicitud de ${a.person}`}
                    onClick={() => onAccessAction(a.id, 'Rechazada')}
                  >
                    <X size={15} /> Rechazar
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="empty">No tienes solicitudes pendientes por aprobar.</div>
        )}
      </section>
    </>
  );
}

/* ============================================================================
 * 4. INICIO PARA JEFE DE TI (Resumen ejecutivo limpio + Reporte Excel)
 * ============================================================================ */
function ExecutiveHome({
  firstName,
  counts,
  allTickets,
  tickets,
  access,
  accounts,
  rfcs,
  setPage,
  onSelectTicket,
  onExportExcel
}) {
  const list = allTickets || tickets;
  const kpis = useMemo(
    () => computeITILKpis({ tickets: list, access, accounts, rfcs }),
    [list, access, accounts, rfcs]
  );
  const greenKpis = kpis.filter((k) => k.semaphore === 'green').length;
  const attentionKpis = kpis.filter((k) => k.semaphore !== 'green');

  const resolved = list.filter((t) => DONE_STATUSES.includes(t.status));
  const metSla = resolved.filter((t) => !slaInfo(t).breached).length;
  const slaRate = resolved.length ? Math.round((metSla / resolved.length) * 100) : 100;

  return (
    <>
      <PageTitle
        title={`Resumen general · ${firstName}`}
        description="Estado actual del servicio técnico, indicadores y continuidad del sistema clínico."
        action={
          <div className="action-group wrap-actions">
            <button
              type="button"
              className="primary-btn excel-primary-btn"
              onClick={() => onExportExcel('resumen')}
            >
              <FileSpreadsheet size={17} /> Descargar Reporte Excel (.xlsx)
            </button>
          </div>
        }
      />

      <div className="stat-grid">
        <StatCard
          label="Atención a tiempo (SLA)"
          value={`${slaRate}%`}
          sub="Meta ≥ 90%"
          icon={CheckCircle2}
          tone={slaRate >= 90 ? 'green' : 'orange'}
          onClick={() => setPage('reports')}
        />
        <StatCard
          label="Indicadores en meta"
          value={`${greenKpis} de 10`}
          sub={attentionKpis.length ? `${attentionKpis.length} por revisar` : 'Todo en verde'}
          icon={Activity}
          tone={attentionKpis.length ? 'orange' : 'green'}
          onClick={() => setPage('reports')}
        />
        <StatCard
          label="Casos urgentes activos"
          value={counts.critical}
          sub="Prioridad máxima"
          icon={AlertTriangle}
          tone={counts.critical > 0 ? 'red' : 'green'}
          onClick={() => setPage('tickets')}
        />
        <StatCard
          label="Sistema HCE"
          value="99.7%"
          sub="Operativo"
          icon={Server}
          tone="blue"
          onClick={() => setPage('hce')}
        />
      </div>

      <div className="dashboard-grid">
        <section className="panel">
          <div className="panel-head">
            <h3>Últimos tickets reportados</h3>
            <button type="button" className="text-btn" onClick={() => setPage('tickets')}>
              Ver todos ({list.length}) →
            </button>
          </div>

          <div className="simple-card-list">
            {list.slice(0, 5).map((t) => (
              <div
                key={t.id}
                className="simple-list-item"
                onClick={() => onSelectTicket(t)}
              >
                <div className="sli-main">
                  <b>{t.title}</b>
                  <span>{t.area} · {t.assignee}</span>
                </div>
                <div className="sli-right">
                  {t.priority === 'P1' && !DONE_STATUSES.includes(t.status) && (
                    <Badge tone="red">Urgente</Badge>
                  )}
                  <Badge tone={STATUS_TONES[t.status] || 'blue'} dot>
                    {t.status}
                  </Badge>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="panel">
          <div className="panel-head">
            <h3>Puntos que requieren atención</h3>
            <button type="button" className="text-btn" onClick={() => setPage('reports')}>
              Ver reporte completo →
            </button>
          </div>

          {attentionKpis.length > 0 ? (
            <div className="simple-card-list">
              {attentionKpis.map((k) => (
                <div
                  key={k.code}
                  className="simple-list-item"
                  onClick={() => setPage(k.code === 'KPI 09' ? 'access' : 'reports')}
                >
                  <div className="sli-main">
                    <b>{k.name}: {k.value}</b>
                    <span>Meta esperada: {k.target}</span>
                  </div>
                  <SemaphoreBadge status={k.semaphore} />
                </div>
              ))}
            </div>
          ) : (
            <div className="inline-task-empty">
              <CheckCircle2 size={18} />
              <span>Todos los indicadores de la clínica están en verde.</span>
            </div>
          )}
        </section>
      </div>
    </>
  );
}
