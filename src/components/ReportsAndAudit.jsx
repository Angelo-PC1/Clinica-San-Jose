import React, { useMemo, useState } from 'react';
import {
  Activity,
  BarChart3,
  CheckCircle2,
  Clock3,
  FileSpreadsheet,
  PieChart,
  Printer,
  Search,
  ShieldCheck,
  Table2,
  Ticket
} from 'lucide-react';
import {
  PRIORITY_TONES,
  TICKET_STATUSES,
  computeITILKpis,
  slaInfo
} from '../utils/itsm';
import { Badge, PageTitle, SemaphoreBadge, StatCard } from './UI';

export function ReportsView({ tickets, counts, access, accounts, rfcs, onExportExcel }) {
  const allSla = tickets.map(slaInfo);
  const doneSla = allSla.filter((x) => x.done);
  const metSla = doneSla.filter((x) => !x.breached).length;
  const overdueOpen = allSla.filter((x) => !x.done && x.breached).length;
  const slaPct = doneSla.length ? `${Math.round((metSla / doneSla.length) * 100)}%` : '100%';

  const byStatus = TICKET_STATUSES.map((s) => ({
    s,
    n: tickets.filter((t) => t.status === s).length
  })).filter((x) => x.n > 0);

  const byPriority = [
    { p: 'P1', label: 'Urgente', n: tickets.filter((t) => t.priority === 'P1').length },
    { p: 'P2', label: 'Alta', n: tickets.filter((t) => t.priority === 'P2').length },
    { p: 'P3', label: 'Normal', n: tickets.filter((t) => t.priority === 'P3').length },
    { p: 'P4', label: 'Baja', n: tickets.filter((t) => t.priority === 'P4').length }
  ];

  const byCategory = useMemo(() => {
    const map = {};
    tickets.forEach((t) => {
      map[t.category] = (map[t.category] || 0) + 1;
    });
    return Object.entries(map).sort((a, b) => b[1] - a[1]);
  }, [tickets]);

  const kpis = useMemo(
    () => computeITILKpis({ tickets, access, accounts, rfcs }),
    [tickets, access, accounts, rfcs]
  );

  return (
    <>
      <div className="print-report-header">
        <h2>CLÍNICA SAN JOSÉ — ICA, PERÚ</h2>
        <p>Reporte Mensual de Gestión y Soporte TI</p>
      </div>

      <PageTitle
        title="Reportes y Excel"
        action={
          <div className="action-group wrap-actions">
            <button type="button" className="secondary-btn" onClick={() => window.print()}>
              <Printer size={16} /> Imprimir
            </button>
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

      <section className="excel-showcase-card" aria-labelledby="excel-pack-title">
        <div className="excel-showcase-head">
          <div className="excel-showcase-icon" aria-hidden="true">
            <FileSpreadsheet size={24} />
          </div>
          <div className="excel-showcase-copy">
            <h2 id="excel-pack-title">Libro Excel ordenado con tablas y gráficos (.xlsx)</h2>
            <p>Elige qué pestaña deseas abrir primero al descargar el archivo:</p>
          </div>
        </div>

        <div className="excel-sheets-pills">
          <button type="button" className="excel-sheet-pill" onClick={() => onExportExcel('resumen')}>
            <PieChart size={15} aria-hidden="true" />
            <span>Resumen y Gráficos</span>
          </button>
          <button type="button" className="excel-sheet-pill" onClick={() => onExportExcel('kpis')}>
            <BarChart3 size={15} aria-hidden="true" />
            <span>Semáforo de Indicadores</span>
          </button>
          <button type="button" className="excel-sheet-pill" onClick={() => onExportExcel('tickets')}>
            <Table2 size={15} aria-hidden="true" />
            <span>Tabla de Tickets ({tickets.length})</span>
          </button>
          <button type="button" className="excel-sheet-pill" onClick={() => onExportExcel('accesos')}>
            <ShieldCheck size={15} aria-hidden="true" />
            <span>Usuarios y Cuentas</span>
          </button>
          <button type="button" className="excel-sheet-pill" onClick={() => onExportExcel('auditoria')}>
            <Activity size={15} aria-hidden="true" />
            <span>Historial</span>
          </button>
        </div>
      </section>

      <div className="stat-grid">
        <StatCard label="Total de tickets" value={counts.total} icon={Ticket} tone="blue" />
        <StatCard
          label="En atención"
          value={counts.open}
          icon={Clock3}
          tone={overdueOpen ? 'red' : 'orange'}
        />
        <StatCard label="Solucionados" value={counts.done} icon={CheckCircle2} tone="green" />
        <StatCard label="Atendidos a tiempo" value={slaPct} icon={Activity} tone="green" />
      </div>

      <div className="reports-charts-grid">
        <section className="panel">
          <div className="panel-head">
            <h3>Por estado</h3>
          </div>
          <div className="report-bars">
            {byStatus.map((x) => (
              <div className="report-bar-row" key={x.s}>
                <span>{x.s}</span>
                <div className="bar-bg">
                  <div
                    className="bar-fill blue"
                    style={{ width: `${counts.total ? (x.n / counts.total) * 100 : 0}%` }}
                  />
                </div>
                <b>{x.n}</b>
              </div>
            ))}
          </div>
        </section>

        <section className="panel">
          <div className="panel-head">
            <h3>Por urgencia</h3>
          </div>
          <div className="report-bars">
            {byPriority.map((x) => (
              <div className="report-bar-row" key={x.p}>
                <span>{x.label}</span>
                <div className="bar-bg">
                  <div
                    className={`bar-fill ${PRIORITY_TONES[x.p]}`}
                    style={{ width: `${counts.total ? (x.n / counts.total) * 100 : 0}%` }}
                  />
                </div>
                <b>{x.n}</b>
              </div>
            ))}
          </div>
        </section>

        <section className="panel">
          <div className="panel-head">
            <h3>Por área de servicio</h3>
          </div>
          <div className="report-bars">
            {byCategory.map(([cat, n]) => (
              <div className="report-bar-row" key={cat}>
                <span>{cat}</span>
                <div className="bar-bg">
                  <div
                    className={`bar-fill ${n >= 3 ? 'orange' : 'green'}`}
                    style={{ width: `${counts.total ? (n / counts.total) * 100 : 0}%` }}
                  />
                </div>
                <b>{n}</b>
              </div>
            ))}
          </div>
        </section>
      </div>

      <section className="panel">
        <div className="panel-head">
          <h3>Indicadores de desempeño</h3>
          <Badge tone="green" dot>
            {kpis.filter((k) => k.semaphore === 'green').length} de 10 en meta
          </Badge>
        </div>

        <div tabIndex={0} role="region" aria-label="Tabla de indicadores" className="table-wrap">
          <table
            className="responsive-data-table"
            style={{
              '--label-2': '"Resultado"',
              '--label-3': '"Meta"',
              '--label-4': '"Estado"'
            }}
          >
            <caption className="visually-hidden">Indicadores de desempeño del servicio</caption>
            <thead>
              <tr>
                <th scope="col">INDICADOR</th>
                <th scope="col">RESULTADO</th>
                <th scope="col">META</th>
                <th scope="col">ESTADO</th>
              </tr>
            </thead>
            <tbody>
              {kpis.map((k) => (
                <tr key={k.code}>
                  <th scope="row">
                    <b>{k.name}</b>
                  </th>
                  <td>
                    <strong className="kpi-num">{k.value}</strong>
                  </td>
                  <td>{k.target}</td>
                  <td>
                    <SemaphoreBadge status={k.semaphore} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}

export function AuditView({ audit, onExportExcel }) {
  const [query, setQuery] = useState('');

  const filtered = audit.filter((a) =>
    `${a.action} ${a.who} ${a.date}`.toLowerCase().includes(query.trim().toLowerCase())
  );

  return (
    <>
      <PageTitle
        title="Historial de actividades"
        action={
          <button
            type="button"
            className="secondary-btn excel-accent-btn"
            onClick={() => onExportExcel('auditoria', null, '', filtered)}
            disabled={!filtered.length}
          >
            <FileSpreadsheet size={16} /> Descargar Excel (.xlsx)
          </button>
        }
      />

      <search aria-label="Buscar en el historial">
        <div className="toolbar">
          <div className="search-box">
            <Search size={18} aria-hidden="true" />
            <input
              type="search"
              placeholder="Buscar usuario o actividad..."
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
        </div>
      </search>

      <section className="panel">
        <div tabIndex={0} role="region" aria-label="Historial de actividades" className="table-wrap">
          <table
            className="responsive-data-table"
            style={{
              '--label-2': '"Realizado por"',
              '--label-3': '"Fecha"'
            }}
          >
            <caption className="visually-hidden">Registro cronológico de actividades</caption>
            <thead>
              <tr>
                <th scope="col">ACTIVIDAD</th>
                <th scope="col">USUARIO</th>
                <th scope="col">FECHA Y HORA</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((a, i) => (
                <tr key={i}>
                  <th scope="row">
                    <b>{a.action}</b>
                  </th>
                  <td>{a.who}</td>
                  <td className="tabular">{a.date}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {!filtered.length && <div className="empty">No se encontraron actividades.</div>}
        </div>
      </section>
    </>
  );
}
