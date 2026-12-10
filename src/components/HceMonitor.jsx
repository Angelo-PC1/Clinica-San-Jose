import React, { useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Database,
  HardDrive,
  RefreshCw,
  Server,
  ShieldAlert
} from 'lucide-react';
import { CMDB_ITEMS } from '../data/seedData';
import { usePersisted } from '../utils/itsm';
import { Badge, PageTitle, StatCard } from './UI';

const DEFAULT_EVENTS = [
  {
    time: '21:30',
    event: 'Copia de seguridad completada correctamente',
    level: 'Operativo'
  },
  {
    time: '10:42',
    event: 'Sistema de Historias Clínicas respondiendo rápido',
    level: 'Información'
  },
  {
    time: '09:16',
    event: 'Alta demanda en turno de mañana (52 personas conectadas)',
    level: 'Advertencia'
  }
];

export default function HceMonitor({ onReportOutage, flash, log }) {
  const [events, setEvents] = usePersisted('sj_hce_events_v2', DEFAULT_EVENTS);
  const [degraded, setDegraded] = useState(false);

  const runHealthCheck = () => {
    setDegraded(false);
    const now = new Date().toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit' });
    setEvents((prev) => [
      {
        time: now,
        event: 'Verificación completada: todos los servicios funcionan normal',
        level: 'Operativo'
      },
      ...prev
    ]);
    log?.('Ejecutó verificación de estado del sistema');
    flash?.('Todos los servicios funcionan correctamente');
  };

  const simulateMicroOutage = () => {
    setDegraded(true);
    const now = new Date().toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit' });
    setEvents((prev) => [
      {
        time: now,
        event: 'Lentitud detectada en el sistema de Historias Clínicas',
        level: 'Crítico'
      },
      ...prev
    ]);
    log?.('Simuló alerta de lentitud en Historias Clínicas');
    flash?.('Se simuló una alerta en el sistema');
  };

  return (
    <>
      <PageTitle
        title="Estado del sistema clínico"
        action={
          <div className="action-group wrap-actions">
            <button type="button" className="secondary-btn small" onClick={simulateMicroOutage}>
              <ShieldAlert size={15} /> Simular falla
            </button>
            <button type="button" className="primary-btn small" onClick={runHealthCheck}>
              <RefreshCw size={15} /> Comprobar estado
            </button>
          </div>
        }
      />

      {degraded && (
        <div className="critical-alert-banner" role="alert">
          <div className="critical-alert-icon">
            <AlertTriangle size={20} />
          </div>
          <div className="critical-alert-copy">
            <b>Lentitud detectada en Historias Clínicas</b>
            <span>Puedes abrir un ticket urgente en un clic para avisar a soporte.</span>
          </div>
          {onReportOutage && (
            <button
              type="button"
              className="danger-btn small"
              onClick={() => {
                onReportOutage();
                setDegraded(false);
              }}
            >
              Crear ticket urgente
            </button>
          )}
        </div>
      )}

      <div className="stat-grid three-cols-grid">
        <StatCard
          label="Historias Clínicas"
          value={degraded ? 'Con lentitud' : 'Funcionando'}
          icon={degraded ? AlertTriangle : CheckCircle2}
          tone={degraded ? 'red' : 'green'}
        />
        <StatCard
          label="Disponibilidad del mes"
          value={degraded ? '99.4%' : '99.7%'}
          icon={Activity}
          tone={degraded ? 'orange' : 'blue'}
        />
        <StatCard
          label="Copias de seguridad"
          value="Cada 4 horas"
          icon={Database}
          tone="green"
        />
      </div>

      <div className="dashboard-grid">
        <section className="panel">
          <div className="panel-head">
            <h3>Servicios principales de la clínica</h3>
          </div>

          <div className="cmdb-list">
            {CMDB_ITEMS.map((item) => {
              const isAlert = degraded && item.ci === 'CI-03';
              return (
                <div className="service-line" key={item.ci}>
                  <div className={`service-symbol ${isAlert ? 'red' : ''}`}>
                    {item.ci === 'CI-02' ? <HardDrive size={18} /> : <Server size={18} />}
                  </div>
                  <div className="service-name">
                    <b>{item.name}</b>
                  </div>
                  <Badge tone={isAlert ? 'red' : 'green'} dot>
                    {isAlert ? 'Lento' : 'Normal'}
                  </Badge>
                </div>
              );
            })}
          </div>
        </section>

        <section className="panel">
          <div className="panel-head">
            <h3>Actividad reciente</h3>
          </div>

          <div className="events-list">
            {events.slice(0, 5).map((e, i) => {
              const tone =
                e.level === 'Crítico'
                  ? 'red'
                  : e.level === 'Advertencia'
                    ? 'orange'
                    : e.level === 'Operativo'
                      ? 'green'
                      : 'blue';
              return (
                <div className="event-row" key={i}>
                  <span className="event-time">{e.time}</span>
                  <div className={`event-marker ${tone}`} aria-hidden="true" />
                  <div className="event-copy">
                    <b>{e.event}</b>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </>
  );
}
