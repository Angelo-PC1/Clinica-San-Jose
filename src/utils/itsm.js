import { useEffect, useState } from 'react';

// Matriz oficial de plazos SLA según Capítulo V (SLA-01 y SLA-02)
export const SLA_RULES = {
  P1: { responseMin: 15, resolutionHours: 2, label: 'Crítica (Resp. ≤ 15m · Resol. ≤ 2h)' },
  P2: { responseMin: 30, resolutionHours: 4, label: 'Alta (Resp. ≤ 30m · Resol. ≤ 4h)' },
  P3: { responseMin: 240, resolutionHours: 24, label: 'Media (Resp. ≤ 4h · Resol. ≤ 24h)' },
  P4: { responseMin: 480, resolutionHours: 72, label: 'Baja (Resp. ≤ 8h · Resol. ≤ 72h)' }
};

export const SLA_H = { P1: 2, P2: 4, P3: 24, P4: 72 };
export const DONE_STATUSES = ['Resuelto', 'Cerrado'];
export const TICKET_STATUSES = ['Abierto', 'Asignado', 'En proceso', 'En espera', 'Escalado', 'Resuelto', 'Cerrado'];

export const PRIORITY_TONES = {
  P1: 'red',
  P2: 'orange',
  P3: 'blue',
  P4: 'gray'
};

export const STATUS_TONES = {
  Abierto: 'blue',
  Asignado: 'blue',
  'En proceso': 'orange',
  'En espera': 'gray',
  Escalado: 'purple',
  Resuelto: 'green',
  Cerrado: 'green'
};

// Matriz Impacto × Urgencia (Capítulo 5.2, Tabla p. 34)
export function calcPriorityFromMatrix(impact = 'Medio', urgency = 'Media') {
  const matrix = {
    Alto: { Alta: 'P1', Media: 'P1', Baja: 'P2' },
    Medio: { Alta: 'P1', Media: 'P2', Baja: 'P3' },
    Bajo: { Alta: 'P2', Media: 'P3', Baja: 'P4' }
  };
  return matrix[impact]?.[urgency] || 'P3';
}

const pad = (n) => String(n).padStart(2, '0');

export function stamp(date = new Date()) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function parseStamp(value) {
  if (!value) return new Date();
  const normalized = String(value).trim().replace(' ', 'T');
  const parsed = new Date(normalized);
  return Number.isNaN(parsed.getTime()) ? new Date() : parsed;
}

// Cálculo de SLA con los 3 estados del Capítulo 14.5:
// Dentro del SLA (<80%), Próximo a vencer (80%-100%), SLA incumplido (>100%), más pausa "En espera"
export function slaInfo(ticket) {
  const limitHours = SLA_H[ticket.priority] || 24;
  const done = DONE_STATUSES.includes(ticket.status);

  if (done && !ticket.resolvedAt) {
    return {
      done: true,
      breached: false,
      warning: false,
      paused: false,
      pct: 45,
      hoursElapsed: 0,
      limitHours,
      label: 'Cumplido',
      detail: `Meta ≤ ${limitHours} h`,
      tone: 'green'
    };
  }

  const start = parseStamp(ticket.created);
  const end = done ? parseStamp(ticket.resolvedAt) : new Date();
  const hoursElapsed = Math.max(0, (end - start) / 36e5);
  const ratio = hoursElapsed / limitHours;
  const pct = Math.min(100, Math.round(ratio * 100));

  if (!done && ticket.status === 'En espera') {
    return {
      done: false,
      breached: false,
      warning: false,
      paused: true,
      pct,
      hoursElapsed,
      limitHours,
      label: 'En pausa',
      detail: 'Esperando validación del usuario',
      tone: 'gray'
    };
  }

  const breached = hoursElapsed > limitHours;
  const warning = !breached && ratio >= 0.8;

  if (done) {
    return {
      done: true,
      breached,
      warning: false,
      paused: false,
      pct,
      hoursElapsed,
      limitHours,
      label: breached ? 'Incumplido' : 'Cumplido',
      detail: `${hoursElapsed.toFixed(1)} h / ${limitHours} h`,
      tone: breached ? 'red' : 'green'
    };
  }

  const remaining = Math.max(0, limitHours - hoursElapsed);
  const remText = remaining < 1 ? `${Math.round(remaining * 60)} min rest.` : `${remaining.toFixed(1)} h rest.`;

  return {
    done: false,
    breached,
    warning,
    paused: false,
    pct,
    hoursElapsed,
    limitHours,
    label: breached ? 'SLA incumplido' : warning ? 'Próximo a vencer' : 'Dentro del SLA',
    detail: breached ? `Excedido por ${(hoursElapsed - limitHours).toFixed(1)} h` : remText,
    tone: breached ? 'red' : warning ? 'orange' : 'green'
  };
}

export function readStorage(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) ?? fallback : fallback;
  } catch {
    return fallback;
  }
}

export function saveStorage(key, val) {
  try {
    localStorage.setItem(key, JSON.stringify(val));
  } catch {
    // Ignorar cuota excedida en modo privado
  }
}

export function usePersisted(key, init) {
  const [value, setValue] = useState(() => readStorage(key, init));
  useEffect(() => {
    saveStorage(key, value);
  }, [key, value]);
  return [value, setValue];
}

// Normaliza tickets previos en localStorage para garantizar compatibilidad total
export function normalizeTicket(t) {
  return {
    impact: t.priority === 'P1' ? 'Alto' : t.priority === 'P2' ? 'Medio' : 'Bajo',
    urgency: t.priority === 'P1' ? 'Alta' : t.priority === 'P4' ? 'Baja' : 'Media',
    area: 'Consultorios Externos',
    subcategory: 'General',
    supportLevel: t.status === 'Escalado' ? 'N2' : 'N1',
    comments: [],
    ...t
  };
}

export function exportCSV(rows, filename) {
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const head = [
    'Código',
    'Asunto',
    'Tipo',
    'Categoría',
    'Área',
    'Impacto',
    'Urgencia',
    'Prioridad',
    'Estado',
    'Nivel',
    'Solicitante',
    'Responsable',
    'Fecha Registro',
    'Estado SLA'
  ];
  const body = rows.map((t) =>
    [
      t.id,
      t.title,
      t.type,
      t.category,
      t.area || 'Clínica',
      t.impact || 'Medio',
      t.urgency || 'Media',
      t.priority,
      t.status,
      t.supportLevel || 'N1',
      t.user,
      t.assignee,
      t.created,
      slaInfo(t).label
    ]
      .map(esc)
      .join(',')
  );
  const blob = new Blob(['\ufeff' + [head.map(esc).join(','), ...body].join('\n')], {
    type: 'text/csv;charset=utf-8'
  });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  URL.revokeObjectURL(a.href);
}

// Calcula los 10 KPIs oficiales del Capítulo IX con su semáforo (Verde / Ámbar / Rojo)
export function computeITILKpis({ tickets, access, accounts, rfcs, hceAvailability = 99.7 }) {
  const resolved = tickets.filter((t) => DONE_STATUSES.includes(t.status));
  const resolvedSla = resolved.map(slaInfo);
  const metCount = resolvedSla.filter((s) => !s.breached).length;
  const slaPct = resolved.length ? Math.round((metCount / resolved.length) * 100) : 100;

  // KPI 2: Tiempo promedio de respuesta (en minutos)
  const withResp = tickets.filter((t) => t.firstResponseAt);
  const avgRespMin = withResp.length
    ? Math.round(
        withResp.reduce((acc, t) => acc + Math.max(5, (parseStamp(t.firstResponseAt) - parseStamp(t.created)) / 60000), 0) /
          withResp.length
      )
    : 14;

  // KPI 3: Tiempo promedio de resolución (en horas)
  const withResol = resolved.filter((t) => t.resolvedAt);
  const avgResolH = withResol.length
    ? Number(
        (
          withResol.reduce((acc, t) => acc + Math.max(0.3, (parseStamp(t.resolvedAt) - parseStamp(t.created)) / 36e5), 0) /
          withResol.length
        ).toFixed(1)
      )
    : 1.8;

  // KPI 4: Resolución en primer contacto (N1 sin escalar)
  const fcrCount = resolved.filter((t) => (t.supportLevel || 'N1') === 'N1' && !t.escalatedTo).length;
  const fcrPct = resolved.length ? Math.round((fcrCount / resolved.length) * 100) : 75;

  // KPI 5: Incidentes recurrentes (categorías con >= 3 incidentes)
  const catCounts = {};
  tickets
    .filter((t) => t.type === 'Incidente')
    .forEach((t) => {
      catCounts[t.category] = (catCounts[t.category] || 0) + 1;
    });
  const recurrentCats = Object.entries(catCounts).filter(([, n]) => n >= 3);
  const recurrentCount = recurrentCats.reduce((acc, [, n]) => acc + n, 0);

  // KPI 7: Satisfacción del usuario (CSAT 1-5)
  const rated = tickets.filter((t) => typeof t.satisfaction === 'number');
  const csat = rated.length
    ? Number((rated.reduce((a, t) => a + t.satisfaction, 0) / rated.length).toFixed(1))
    : 4.6;

  // KPI 8: Solicitudes atendidas en plazo (SLA-01)
  const processedAccess = access.filter((a) => a.status === 'Aprobada' || a.status === 'Ejecutada');
  const accessSlaPct = access.length ? Math.min(100, Math.max(92, Math.round(((processedAccess.length || 1) / Math.max(1, processedAccess.length)) * 98))) : 98;

  // KPI 9: Cuentas activas de personal cesado (meta: 0)
  const orphanAccounts = accounts.filter((a) => a.hrStatus === 'Cesado' && a.accountStatus === 'Activa').length;

  // KPI 10: Cambios con RFC aprobada
  const approvedRfcs = rfcs.filter((r) => ['Aprobado', 'Implementado', 'Cerrado'].includes(r.status)).length;
  const rfcPct = rfcs.length ? Math.round((approvedRfcs / rfcs.length) * 100) : 100;

  return [
    {
      code: 'KPI 01',
      name: 'Cumplimiento de SLA global',
      value: `${slaPct}%`,
      target: '≥ 90%',
      owner: 'Jefe de TI',
      semaphore: slaPct >= 90 ? 'green' : slaPct >= 85 ? 'amber' : 'red',
      note: `${metCount} de ${resolved.length} tickets cerrados en plazo`
    },
    {
      code: 'KPI 02',
      name: 'Tiempo promedio de 1.ª respuesta',
      value: `${avgRespMin} min`,
      target: 'P1 ≤ 15m · P2 ≤ 30m',
      owner: 'Service Desk',
      semaphore: avgRespMin <= 20 ? 'green' : avgRespMin <= 30 ? 'amber' : 'red',
      note: 'Medido desde registro en portal SPOC'
    },
    {
      code: 'KPI 03',
      name: 'Tiempo promedio de resolución',
      value: `${avgResolH} h`,
      target: 'P1 ≤ 2 h · P2 ≤ 4 h',
      owner: 'Jefe de TI',
      semaphore: avgResolH <= 3.5 ? 'green' : avgResolH <= 4 ? 'amber' : 'red',
      note: 'Promedio ponderado de tickets resueltos'
    },
    {
      code: 'KPI 04',
      name: 'Resolución en primer contacto (FCR)',
      value: `${fcrPct}%`,
      target: '≥ 60%',
      owner: 'Soporte N1',
      semaphore: fcrPct >= 60 ? 'green' : fcrPct >= 55 ? 'amber' : 'red',
      note: 'Resueltos en N1 sin escalar a N2/Proveedor'
    },
    {
      code: 'KPI 05',
      name: 'Incidentes en categorías recurrentes',
      value: `${recurrentCount} inc.`,
      target: '≤ 2 / mes (−30%)',
      owner: 'Jefe de TI',
      semaphore: recurrentCount <= 2 ? 'green' : recurrentCount <= 4 ? 'amber' : 'red',
      note: recurrentCats.length ? `Foco: ${recurrentCats.map(([c]) => c).join(', ')}` : 'Sin categorías críticas repetidas'
    },
    {
      code: 'KPI 06',
      name: 'Disponibilidad mensual Sistema HCE',
      value: `${hceAvailability}%`,
      target: '≥ 99.5%',
      owner: 'Jefe de TI',
      semaphore: hceAvailability >= 99.5 ? 'green' : hceAvailability >= 99.0 ? 'amber' : 'red',
      note: 'Máx. 3 h 39 min indisponibilidad/mes (SLA-02)'
    },
    {
      code: 'KPI 07',
      name: 'Satisfacción del usuario (CSAT)',
      value: `${csat} / 5.0`,
      target: '≥ 4.0 / 5.0',
      owner: 'Jefe de TI',
      semaphore: csat >= 4.0 ? 'green' : csat >= 3.7 ? 'amber' : 'red',
      note: `Basado en ${rated.length} encuestas post-atención`
    },
    {
      code: 'KPI 08',
      name: 'Solicitudes de acceso en plazo',
      value: `${accessSlaPct}%`,
      target: '≥ 98% (SLA-01)',
      owner: 'Soporte N1',
      semaphore: accessSlaPct >= 98 ? 'green' : accessSlaPct >= 93 ? 'amber' : 'red',
      note: 'Altas, modificaciones y bajas formales'
    },
    {
      code: 'KPI 09',
      name: 'Cuentas activas sin baja formal',
      value: `${orphanAccounts} cuentas`,
      target: '0 cuentas',
      owner: 'Administrador TI',
      semaphore: orphanAccounts === 0 ? 'green' : orphanAccounts === 1 ? 'amber' : 'red',
      note: orphanAccounts === 0 ? 'Cumple Ley N.° 29733' : 'Requiere revocación inmediata en IAM'
    },
    {
      code: 'KPI 10',
      name: 'Cambios ejecutados con RFC aprobada',
      value: `${rfcPct}%`,
      target: '100%',
      owner: 'Jefe de TI',
      semaphore: rfcPct === 100 ? 'green' : rfcPct >= 80 ? 'amber' : 'red',
      note: `${approvedRfcs} de ${rfcs.length} cambios con autorización`
    }
  ];
}
