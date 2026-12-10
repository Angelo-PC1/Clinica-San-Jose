import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  ArrowDownUp,
  Bell,
  BookOpen,
  CheckCircle2,
  FileSpreadsheet,
  Headset,
  HeartPulse,
  LayoutDashboard,
  LogOut,
  Menu,
  Monitor,
  Plus,
  RotateCcw,
  ShieldCheck,
  Ticket,
  X
} from 'lucide-react';
import AccessManagement, { AccessModal } from './components/AccessManagement';
import ChangesRFC from './components/ChangesRFC';
import DashboardKPI from './components/DashboardKPI';
import HceMonitor from './components/HceMonitor';
import KBBrowser from './components/KBBrowser';
import LoginView from './components/LoginView';
import { AuditView, ReportsView } from './components/ReportsAndAudit';
import TicketManagement, { TicketDetailModal, TicketModal } from './components/TicketManagement';
import {
  DEMO_USERS,
  INITIAL_ACCESS,
  INITIAL_ACCOUNTS,
  INITIAL_ARTICLES,
  INITIAL_PROBLEMS,
  INITIAL_RFC,
  INITIAL_TICKETS,
  ROLE_MENUS
} from './data/seedData';
import { downloadExcelReport } from './utils/excelReport';
import {
  DONE_STATUSES,
  normalizeTicket,
  readStorage,
  saveStorage,
  stamp
} from './utils/itsm';

const NAV_ITEMS = [
  { key: 'dashboard', techLabel: 'Inicio', clinicalLabel: 'Inicio', icon: LayoutDashboard },
  { key: 'tickets', techLabel: 'Tickets de soporte', clinicalLabel: 'Mis pedidos', icon: Ticket },
  { key: 'access', techLabel: 'Usuarios y accesos', clinicalLabel: 'Pedir usuario', icon: ShieldCheck },
  { key: 'hce', techLabel: 'Estado del sistema', clinicalLabel: 'Estado del sistema', icon: Monitor },
  { key: 'changes', techLabel: 'Cambios programados', clinicalLabel: 'Cambios', icon: ArrowDownUp },
  { key: 'knowledge', techLabel: 'Guías de solución', clinicalLabel: 'Soluciones rápidas', icon: BookOpen },
  { key: 'reports', techLabel: 'Reportes y Excel', clinicalLabel: 'Reportes', icon: FileSpreadsheet },
  { key: 'audit', techLabel: 'Historial', clinicalLabel: 'Historial', icon: Activity }
];

const INITIAL_AUDIT = [
  { action: 'Verificación automática de servicios CI-01 a CI-06', who: 'Sistema', date: '2026-12-01 08:00' },
  { action: 'Ejecución de revocación por cese AC-003 (Ley N.° 29733)', who: 'Jefe de TI', date: '2026-11-29 17:35' }
];

export default function App() {
  const [user, setUser] = useState(() => readStorage('sj_user', null));
  const [page, setPage] = useState('dashboard');

  const [tickets, setTickets] = useState(() =>
    readStorage('sj_tickets', INITIAL_TICKETS).map(normalizeTicket)
  );
  const [access, setAccess] = useState(() => readStorage('sj_access', INITIAL_ACCESS));
  const [accounts, setAccounts] = useState(() => readStorage('sj_accounts', INITIAL_ACCOUNTS));
  const [articles, setArticles] = useState(() => readStorage('sj_kb', INITIAL_ARTICLES));
  const [problems, setProblems] = useState(() => readStorage('sj_problems', INITIAL_PROBLEMS));
  const [rfcs, setRfcs] = useState(() => readStorage('sj_rfc', INITIAL_RFC));
  const [audit, setAudit] = useState(() => readStorage('sj_audit', INITIAL_AUDIT));

  const [query, setQuery] = useState('');
  const [modal, setModal] = useState('');
  const [ticketModalType, setTicketModalType] = useState('Incidente');
  const [selectedTicketId, setSelectedTicketId] = useState(null);
  const [notice, setNotice] = useState(null);
  const [toastPaused, setToastPaused] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [bellOpen, setBellOpen] = useState(false);

  useEffect(() => saveStorage('sj_tickets', tickets), [tickets]);
  useEffect(() => saveStorage('sj_access', access), [access]);
  useEffect(() => saveStorage('sj_accounts', accounts), [accounts]);
  useEffect(() => saveStorage('sj_kb', articles), [articles]);
  useEffect(() => saveStorage('sj_problems', problems), [problems]);
  useEffect(() => saveStorage('sj_rfc', rfcs), [rfcs]);
  useEffect(() => saveStorage('sj_audit', audit), [audit]);

  const isClinical = user?.role === 'Usuario clínico';
  const allowed = ROLE_MENUS[user?.role] || [];
  const isModalOpen = Boolean(modal || selectedTicketId);

  const getNavLabel = (item) => (isClinical ? item.clinicalLabel : item.techLabel);
  const currentNavItem = NAV_ITEMS.find((n) => n.key === page) || NAV_ITEMS[0];

  // Actualiza el título del documento en transiciones SPA para lectores de pantalla y pestañas del navegador
  useEffect(() => {
    if (!user) {
      document.title = 'Iniciar sesión | Clínica San José — Portal TI';
      return;
    }
    const sectionTitle = isClinical ? currentNavItem.clinicalLabel : currentNavItem.techLabel;
    document.title = `${sectionTitle} (${user.role}) | Clínica San José`;
  }, [user, page, isClinical, currentNavItem]);

  const log = (action, actor) => {
    setAudit((prev) => [
      {
        action,
        who: actor || user?.name || 'Sistema',
        date: new Date().toLocaleString('es-PE')
      },
      ...prev
    ]);
  };

  const flash = (msg) => {
    setNotice({ msg, k: Date.now() });
  };

  useEffect(() => {
    if (!notice || toastPaused || isModalOpen) return undefined;
    const timer = setTimeout(() => setNotice(null), 4000);
    return () => clearTimeout(timer);
  }, [notice, toastPaused, isModalOpen]);

  const openTicketModal = (defaultType = 'Incidente') => {
    setTicketModalType(typeof defaultType === 'string' ? defaultType : 'Incidente');
    setModal('ticket');
  };

  const logout = () => {
    log('Cerró sesión en el portal');
    setUser(null);
    setModal('');
    setSelectedTicketId(null);
    setBellOpen(false);
    localStorage.removeItem('sj_user');
  };

  const switchRoleQuick = (newRole) => {
    const nextUser = DEMO_USERS.find((u) => u.role === newRole);
    if (!nextUser) return;
    setUser(nextUser);
    saveStorage('sj_user', nextUser);
    const nextAllowed = ROLE_MENUS[nextUser.role] || [];
    if (!nextAllowed.includes(page)) {
      setPage('dashboard');
    }
    setBellOpen(false);
    log(`Cambió vista de perfil demostrativo a ${nextUser.role}`, nextUser.name);
    flash(`Vista adaptada al rol: ${nextUser.role}`);
  };

  const resetDemoData = () => {
    setTickets(INITIAL_TICKETS);
    setAccess(INITIAL_ACCESS);
    setAccounts(INITIAL_ACCOUNTS);
    setArticles(INITIAL_ARTICLES);
    setProblems(INITIAL_PROBLEMS);
    setRfcs(INITIAL_RFC);
    setAudit([
      { action: 'Restauró datos iniciales de demostración', who: user?.name || 'Sistema', date: new Date().toLocaleString('es-PE') },
      ...INITIAL_AUDIT
    ]);
    setQuery('');
    setBellOpen(false);
    flash('Datos de demostración restaurados correctamente');
  };

  const changePage = (nextPage) => {
    if (!allowed.includes(nextPage)) {
      flash('Tu perfil actual no tiene permisos para acceder a ese módulo');
      return;
    }
    setPage(nextPage);
    setMobileOpen(false);
    setBellOpen(false);
  };

  const scopedTickets = useMemo(
    () => (isClinical ? tickets.filter((t) => t.user === user.name) : tickets),
    [tickets, isClinical, user?.name]
  );

  const scopedAccess = useMemo(
    () => (isClinical ? access.filter((a) => a.requester === user.name) : access),
    [access, isClinical, user?.name]
  );

  const counts = useMemo(
    () => ({
      total: scopedTickets.length,
      open: scopedTickets.filter((t) => !DONE_STATUSES.includes(t.status)).length,
      critical: scopedTickets.filter((t) => t.priority === 'P1' && !DONE_STATUSES.includes(t.status)).length,
      done: scopedTickets.filter((t) => DONE_STATUSES.includes(t.status)).length
    }),
    [scopedTickets]
  );

  const selectedTicket = useMemo(
    () => tickets.find((t) => t.id === selectedTicketId) || null,
    [tickets, selectedTicketId]
  );

  const createTicket = (data) => {
    const nextNum = Math.max(0, ...tickets.map((t) => parseInt(t.id.slice(-3), 10) || 0)) + 1;
    const item = normalizeTicket({
      ...data,
      id: `TK-2026-${String(nextNum).padStart(3, '0')}`,
      user: user.name,
      assignee: 'Sin asignar',
      status: 'Abierto',
      supportLevel: 'N1',
      created: stamp(),
      comments: []
    });
    setTickets((prev) => [item, ...prev]);
    log(`Registró el ticket ${item.id} (${item.priority} · ${item.category})`);
    setModal('');
    flash(
      isClinical
        ? `¡Pedido ${item.id} enviado! Un técnico de soporte te atenderá pronto.`
        : `Ticket ${item.id} registrado con prioridad ${item.priority}`
    );
  };

  const updateTicket = (id, patch, keepModalClosed = true) => {
    const { comment, ...rest } = patch;
    const now = stamp();
    setTickets((prev) =>
      prev.map((t) => {
        if (t.id !== id) return t;
        const updated = { ...t, ...rest };
        if (!t.firstResponseAt && user.role !== 'Usuario clínico') {
          updated.firstResponseAt = now;
        }
        if (rest.status) {
          if (DONE_STATUSES.includes(rest.status) && !t.resolvedAt) {
            updated.resolvedAt = now;
          }
          if (!DONE_STATUSES.includes(rest.status)) {
            delete updated.resolvedAt;
          }
        }
        if (comment) {
          updated.comments = [...(t.comments || []), { who: user.name, date: now, text: comment }];
        }
        return updated;
      })
    );
    log(
      `${comment && !rest.status ? 'Comentó en' : 'Actualizó'} el ticket ${id}${rest.status ? ` → ${rest.status}` : ''}`
    );
    if (keepModalClosed) {
      setSelectedTicketId(null);
    }
    flash(`Ticket ${id} actualizado correctamente`);
  };

  // Acciones rápidas en 1 clic desde tablas para técnicos/administradores
  const handleQuickTakeTicket = (ticket) => {
    const assigneeLabel =
      user.role === 'Jefe de TI' ? 'Jefe de TI (Soporte N2)' : `${user.name} (Soporte N1)`;
    updateTicket(ticket.id, {
      assignee: assigneeLabel,
      status: 'En proceso',
      supportLevel: user.role === 'Jefe de TI' ? 'N2' : ticket.supportLevel || 'N1',
      comment: `Atención asumida en bandeja rápida por ${assigneeLabel}.`
    });
    flash(`Tomaste el ticket ${ticket.id} (En proceso)`);
  };

  const handleQuickResolveTicket = (ticket) => {
    updateTicket(ticket.id, {
      status: 'Resuelto',
      comment: `Solución aplicada por ${user.name}. Queda listo para confirmación y calificación del usuario.`
    });
    flash(`Ticket ${ticket.id} marcado como Resuelto`);
  };

  const createAccessRequest = (data) => {
    const nextNum = Math.max(0, ...access.map((a) => parseInt(a.id.slice(-3), 10) || 0)) + 1;
    const item = {
      ...data,
      requester: user.name,
      id: `AC-${String(nextNum).padStart(3, '0')}`,
      status: 'Pendiente',
      date: stamp().slice(0, 10)
    };
    setAccess((prev) => [item, ...prev]);
    log(`Registró solicitud de acceso ${item.id} (${item.request} · ${item.person})`);
    setModal('');
    flash(`Solicitud ${item.id} enviada para autorización`);
  };

  const handleAccessAction = (id, status) => {
    const now = stamp();
    setAccess((prev) =>
      prev.map((x) =>
        x.id === id
          ? {
              ...x,
              status,
              ...(status === 'Aprobada' ? { approvedBy: user.name } : {}),
              ...(status === 'Ejecutada' ? { executedAt: now } : {})
            }
          : x
      )
    );
    log(`Marcó solicitud de acceso ${id} como "${status}"`);
    flash(`Solicitud ${id}: ${status}`);
  };

  const handleRevokeAccount = (accId) => {
    const target = accounts.find((a) => a.id === accId);
    setAccounts((prev) =>
      prev.map((a) =>
        a.id === accId
          ? { ...a, accountStatus: 'Revocada', lastAudit: stamp().slice(0, 10) }
          : a
      )
    );
    log(`Ejecutó revocación inmediata por cese sobre cuenta ${accId} (${target?.person || ''})`);
    flash(`Cuenta ${accId} revocada e inhabilitada (KPI 9 actualizado)`);
  };

  const handleCreateArticle = (data) => {
    const nextNum = Math.max(0, ...articles.map((a) => parseInt(a.id.slice(-3), 10) || 0)) + 1;
    const item = {
      ...data,
      id: `KB-${String(nextNum).padStart(3, '0')}`,
      views: 1
    };
    setArticles((prev) => [item, ...prev]);
    log(`Publicó artículo ${item.id} en Base de Conocimiento`);
    flash(`Artículo ${item.id} publicado en Base de Conocimiento`);
  };

  const handleCreateProblem = (data) => {
    const nextNum = Math.max(0, ...problems.map((p) => parseInt(p.id.slice(-3), 10) || 0)) + 1;
    const item = {
      ...data,
      id: `PRB-2026-${String(nextNum).padStart(3, '0')}`,
      status: 'En análisis RCA',
      owner: user.name
    };
    setProblems((prev) => [item, ...prev]);
    log(`Abrió registro de problema ${item.id}`);
    flash(`Problema ${item.id} registrado`);
  };

  const handleAutoP1FromMonitor = () => {
    createTicket({
      title: 'Alerta de latencia crítica / microcorte en Sistema HCE (CI-03)',
      type: 'Incidente',
      category: 'Sistema HCE',
      subcategory: 'Caída total o indisponibilidad',
      area: 'Emergencia y Triaje',
      impact: 'Alto',
      urgency: 'Alta',
      priority: 'P1',
      description:
        'Ticket P1 autogenerado desde el panel de Monitoreo HCE ante degradación detectada en CI-03. Verificar sincronizador y activar protocolo KB-003.'
    });
    setPage('tickets');
  };

  // Exportación unificada en Libro Excel nativo (.xlsx) con tablas, filtros, semáforos y gráficos
  const handleExportExcel = async (
    focusSheet = 'resumen',
    customTickets = null,
    filterContext = '',
    customAudit = null
  ) => {
    try {
      const dateSlug = stamp().slice(0, 10);
      const nameByFocus = {
        resumen: `Reporte-Ejecutivo-TI-San-Jose-${dateSlug}.xlsx`,
        kpis: `Semaforo-KPIs-ITIL-San-Jose-${dateSlug}.xlsx`,
        tickets: `Tickets-Mesa-Ayuda-San-Jose-${dateSlug}.xlsx`,
        accesos: `Accesos-IAM-KPI9-San-Jose-${dateSlug}.xlsx`,
        auditoria: `Bitacora-Auditoria-San-Jose-${dateSlug}.xlsx`
      };
      await downloadExcelReport({
        tickets: customTickets || scopedTickets,
        access: scopedAccess,
        accounts,
        rfcs,
        audit: customAudit || audit,
        user,
        focusSheet,
        filterContext,
        filename: nameByFocus[focusSheet] || `Reporte-TI-San-Jose-${dateSlug}.xlsx`
      });
      log(`Exportó Libro Ejecutivo Excel (.xlsx) — vista "${focusSheet}"`);
      flash('Libro Excel (.xlsx) descargado con gráficos, semáforos y tablas filtrables');
    } catch {
      flash('No se pudo generar el archivo Excel en este navegador');
    }
  };

  // Alertas contextuales según el rol activo
  const notifications = useMemo(() => {
    const list = [];
    if (isClinical) {
      const toConfirm = scopedTickets.filter((t) => t.status === 'Resuelto').length;
      if (toConfirm > 0) {
        list.push({
          id: 'n-confirm',
          text: `${toConfirm} solicitud(es) resuelta(s) esperan tu confirmación`,
          target: 'tickets'
        });
      }
      return list;
    }

    if (counts.critical > 0) {
      list.push({
        id: 'n-p1',
        text: `${counts.critical} incidente(s) P1 activo(s) con meta ≤ 2 h`,
        target: 'tickets'
      });
    }
    const unassigned = tickets.filter((t) => !DONE_STATUSES.includes(t.status) && t.assignee === 'Sin asignar').length;
    if (unassigned > 0 && user?.role === 'Técnico de soporte') {
      list.push({
        id: 'n-unassigned',
        text: `${unassigned} ticket(s) nuevos sin técnico asignado`,
        target: 'tickets'
      });
    }
    const pendAcc = scopedAccess.filter((a) => a.status === 'Pendiente').length;
    if (pendAcc > 0 && (user?.role === 'Administrador TI' || user?.role === 'Jefe de TI')) {
      list.push({
        id: 'n-acc',
        text: `${pendAcc} solicitud(es) IAM pendientes de tu aprobación`,
        target: 'access'
      });
    }
    const orphans = accounts.filter((a) => a.hrStatus === 'Cesado' && a.accountStatus === 'Activa').length;
    if (orphans > 0 && allowed.includes('access')) {
      list.push({
        id: 'n-kpi9',
        text: `Alerta KPI 9: ${orphans} cuenta activa de excolaborador`,
        target: 'access'
      });
    }
    return list;
  }, [isClinical, scopedTickets, counts.critical, tickets, scopedAccess, accounts, allowed, user?.role]);

  if (!user) {
    return (
      <LoginView
        onLogin={(u) => {
          setUser(u);
          saveStorage('sj_user', u);
          setPage('dashboard');
          log('Inició sesión en el portal', u.name);
        }}
      />
    );
  }

  const currentHour = new Date().getHours();
  const isNightGuard = currentHour >= 21 || currentHour < 7;

  return (
    <div className="app-shell">
      <a href="#main-content" className="skip-link visually-hidden">
        Saltar al contenido principal
      </a>

      {mobileOpen && (
        <div
          className="mobile-backdrop"
          aria-hidden="true"
          onClick={() => setMobileOpen(false)}
        />
      )}

      <aside className={`sidebar ${mobileOpen ? 'show' : ''}`} aria-label="Menú lateral del portal">
        <div className="brand">
          <div className="brand-mark" aria-hidden="true">
            <HeartPulse size={20} />
          </div>
          <div>
            <b>CLÍNICA SAN JOSÉ</b>
            <small>MESA DE AYUDA</small>
          </div>
          <button
            type="button"
            className="icon-btn mobile-close-sidebar"
            onClick={() => setMobileOpen(false)}
            aria-label="Cerrar menú lateral"
          >
            <X size={18} />
          </button>
        </div>

        <nav className="side-nav" aria-label="Principal">
          {NAV_ITEMS.filter((n) => allowed.includes(n.key)).map((item) => {
            const Icon = item.icon;
            const active = page === item.key;
            return (
              <button
                key={item.key}
                type="button"
                aria-current={active ? 'page' : undefined}
                className={`nav-item ${active ? 'active' : ''}`}
                onClick={() => changePage(item.key)}
              >
                <Icon size={19} aria-hidden="true" />
                <span>{getNavLabel(item)}</span>
                {item.key === 'tickets' && counts.open > 0 && (
                  <span className="nav-count">{counts.open}</span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="sidebar-bottom">
          <button
            type="button"
            className="sidebar-cta-btn"
            onClick={() => openTicketModal('Incidente')}
          >
            <Plus size={17} aria-hidden="true" />
            <span>{isClinical ? 'Pedir ayuda técnica' : 'Nuevo ticket'}</span>
          </button>

          <div className="user-mini">
            <div className="avatar" aria-hidden="true">
              {user.name.slice(0, 1)}
            </div>
            <div className="user-info">
              <b>{user.name}</b>
              <small>{isClinical ? 'Personal Clínico' : user.role}</small>
            </div>
            <button
              type="button"
              className="icon-btn"
              onClick={logout}
              title="Cerrar sesión"
              aria-label="Cerrar sesión"
            >
              <LogOut size={17} />
            </button>
          </div>
        </div>
      </aside>

      <div className="main">
        <header className="topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="icon-btn mobile-menu"
              onClick={() => setMobileOpen((v) => !v)}
              aria-label="Abrir menú de navegación"
              aria-expanded={mobileOpen}
            >
              <Menu size={20} />
            </button>

            <div className="breadcrumb">
              <strong>{getNavLabel(currentNavItem)}</strong>
            </div>
          </div>

          <div className="top-actions">
            <div className="quick-role-switcher">
              <label htmlFor="top-role-select" className="visually-hidden">
                Cambiar tipo de usuario
              </label>
              <select
                id="top-role-select"
                value={user.role}
                onChange={(e) => switchRoleQuick(e.target.value)}
              >
                {DEMO_USERS.map((u) => (
                  <option key={u.role} value={u.role}>
                    {u.role === 'Usuario clínico' ? 'Perfil: Médico / Clínico' : `Perfil: ${u.role}`}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              className="icon-btn top-util-btn"
              onClick={resetDemoData}
              title="Restaurar datos iniciales de demostración"
              aria-label="Restaurar datos iniciales de demostración"
            >
              <RotateCcw size={17} />
            </button>

            <div className="bell-wrapper">
              <button
                type="button"
                className="icon-btn bell-btn"
                onClick={() => setBellOpen((v) => !v)}
                aria-label={`Notificaciones (${notifications.length})`}
                aria-expanded={bellOpen}
              >
                <Bell size={18} />
                {notifications.length > 0 && (
                  <span className="bell-badge">{notifications.length}</span>
                )}
              </button>

              {bellOpen && (
                <div className="bell-popover" role="region" aria-label="Alertas activas">
                  <div className="bell-popover-head">
                    <b>{isClinical ? 'Mis avisos' : 'Alertas operativas'}</b>
                    <button
                      type="button"
                      className="icon-btn"
                      onClick={() => setBellOpen(false)}
                      aria-label="Cerrar alertas"
                    >
                      <X size={15} />
                    </button>
                  </div>
                  {notifications.length ? (
                    notifications.map((n) => (
                      <button
                        key={n.id}
                        type="button"
                        className="bell-item"
                        onClick={() => changePage(n.target)}
                      >
                        <span>{n.text}</span>
                        <small>Ver →</small>
                      </button>
                    ))
                  ) : (
                    <p className="bell-empty">Todo al día. No tienes avisos pendientes.</p>
                  )}
                </div>
              )}
            </div>

            <button
              type="button"
              className="logout-top"
              onClick={logout}
              title="Cerrar sesión"
            >
              <LogOut size={15} />
              <span>Salir</span>
            </button>
          </div>
        </header>

        <main id="main-content" tabIndex={-1} className="content">
          {page === 'dashboard' && (
            <DashboardKPI
              user={user}
              counts={counts}
              tickets={scopedTickets}
              allTickets={tickets}
              access={scopedAccess}
              accounts={accounts}
              rfcs={rfcs}
              setPage={changePage}
              onCreateTicket={openTicketModal}
              onCreateAccess={() => setModal('access')}
              onSelectTicket={(t) => setSelectedTicketId(t.id)}
              onQuickTakeTicket={handleQuickTakeTicket}
              onQuickResolveTicket={handleQuickResolveTicket}
              onAccessAction={handleAccessAction}
              onRevokeAccount={handleRevokeAccount}
              onExportExcel={handleExportExcel}
              allowed={allowed}
            />
          )}

          {page === 'tickets' && (
            <TicketManagement
              tickets={tickets}
              query={query}
              setQuery={setQuery}
              user={user}
              onCreate={openTicketModal}
              onSelect={(t) => setSelectedTicketId(t.id)}
              onQuickTake={handleQuickTakeTicket}
              onQuickResolve={handleQuickResolveTicket}
              onExportExcel={handleExportExcel}
            />
          )}

          {page === 'access' && (
            <AccessManagement
              access={scopedAccess}
              accounts={accounts}
              user={user}
              onAction={handleAccessAction}
              onRevokeAccount={handleRevokeAccount}
              onCreate={() => setModal('access')}
              onExportExcel={handleExportExcel}
            />
          )}

          {page === 'hce' && (
            <HceMonitor
              onReportOutage={handleAutoP1FromMonitor}
              flash={flash}
              log={log}
            />
          )}

          {page === 'changes' && (
            <ChangesRFC
              rfcs={rfcs}
              setRfcs={setRfcs}
              user={user}
              log={log}
              flash={flash}
            />
          )}

          {page === 'knowledge' && (
            <KBBrowser
              user={user}
              articles={articles}
              onCreateArticle={handleCreateArticle}
              problems={problems}
              onCreateProblem={handleCreateProblem}
              tickets={tickets}
              flash={flash}
            />
          )}

          {page === 'reports' && (
            <ReportsView
              tickets={tickets}
              counts={{
                total: tickets.length,
                open: tickets.filter((t) => !DONE_STATUSES.includes(t.status)).length,
                done: tickets.filter((t) => DONE_STATUSES.includes(t.status)).length
              }}
              access={access}
              accounts={accounts}
              rfcs={rfcs}
              onExportExcel={handleExportExcel}
            />
          )}

          {page === 'audit' && (
            <AuditView
              audit={audit}
              onExportExcel={handleExportExcel}
            />
          )}
        </main>
      </div>

      {/* Región pre-montada accesible para anuncios de estado y notificaciones */}
      <div className="visually-hidden" aria-live="polite" aria-atomic="true">
        {notice ? notice.msg : ''}
      </div>

      {notice && !isModalOpen && (
        <div
          role="region"
          aria-label="Notificaciones del sistema"
          className="toast-container"
          onMouseEnter={() => setToastPaused(true)}
          onMouseLeave={() => setToastPaused(false)}
          onFocus={() => setToastPaused(true)}
          onBlur={() => setToastPaused(false)}
        >
          <div className="toast">
            <CheckCircle2 size={18} aria-hidden="true" />
            <span>{notice.msg}</span>
            <button
              type="button"
              className="toast-close"
              onClick={() => setNotice(null)}
              aria-label="Cerrar notificación"
            >
              <X size={15} />
            </button>
          </div>
        </div>
      )}

      {modal === 'ticket' && (
        <TicketModal
          onClose={() => setModal('')}
          onSave={createTicket}
          articles={articles}
          userRole={user.role}
          userArea={user.area}
          initialType={ticketModalType}
        />
      )}

      {modal === 'access' && (
        <AccessModal
          onClose={() => setModal('')}
          onSave={createAccessRequest}
          userRole={user.role}
          userArea={user.area}
        />
      )}

      {selectedTicket && (
        <TicketDetailModal
          ticket={selectedTicket}
          user={user}
          onClose={() => setSelectedTicketId(null)}
          onUpdate={updateTicket}
          onPublishKB={handleCreateArticle}
        />
      )}
    </div>
  );
}
