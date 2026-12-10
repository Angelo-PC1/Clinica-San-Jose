import React, { useState } from 'react';
import { ArrowRight, Check, FileCheck2, Plus, RotateCcw } from 'lucide-react';
import { CMDB_ITEMS } from '../data/seedData';
import { Badge, Modal, PageTitle } from './UI';

const RFC_STEPS = [
  'Solicitado',
  'Evaluación',
  'Aprobado',
  'Implementado',
  'En pruebas',
  'Cerrado'
];

export default function ChangesRFC({ rfcs, setRfcs, user, log, flash }) {
  const [openModal, setOpenModal] = useState(false);
  const [selectedRfc, setSelectedRfc] = useState(null);

  const canApprove = user.role === 'Jefe de TI' || user.role === 'Administrador TI';

  const getStepIdx = (status) => {
    const idx = RFC_STEPS.indexOf(status);
    return idx >= 0 ? idx : 1;
  };

  const advanceRfc = (rfc) => {
    const curIdx = getStepIdx(rfc.status);
    const nextIdx = Math.min(RFC_STEPS.length - 1, curIdx + 1);
    const nextStatus = RFC_STEPS[nextIdx];
    setRfcs((prev) =>
      prev.map((item) => (item.id === rfc.id ? { ...item, status: nextStatus, stepIndex: nextIdx } : item))
    );
    log(`Avanzó cambio ${rfc.id} a "${nextStatus}"`);
    flash(`Cambio actualizado a ${nextStatus}`);
    setSelectedRfc((cur) => (cur?.id === rfc.id ? { ...cur, status: nextStatus } : cur));
  };

  const handleCreateRfc = (form) => {
    const nextNum = Math.max(0, ...rfcs.map((i) => parseInt(i.id.slice(-3), 10) || 0)) + 1;
    const newItem = {
      id: `RFC-2026-${String(nextNum).padStart(3, '0')}`,
      ...form,
      status: 'Evaluación',
      stepIndex: 1,
      owner: user.name
    };
    setRfcs([newItem, ...rfcs]);
    log(`Programó cambio ${newItem.id}`);
    setOpenModal(false);
    flash('Cambio registrado correctamente');
  };

  return (
    <>
      <PageTitle
        title="Cambios y mantenimientos"
        action={
          <button type="button" className="primary-btn" onClick={() => setOpenModal(true)}>
            <Plus size={17} /> Programar cambio
          </button>
        }
      />

      <section className="panel">
        <div className="panel-head">
          <h3>Mantenimientos registrados</h3>
          <Badge tone="blue">Horario nocturno sugerido: 01:00 – 03:00 h</Badge>
        </div>

        <div tabIndex={0} role="region" aria-label="Cambios programados" className="table-wrap">
          <table
            className="responsive-data-table"
            style={{
              '--label-2': '"Horario"',
              '--label-3': '"Riesgo"',
              '--label-4': '"Estado"',
              '--label-5': '"Acción"'
            }}
          >
            <caption className="visually-hidden">Listado de cambios y mantenimientos programados</caption>
            <thead>
              <tr>
                <th scope="col">CAMBIO / SISTEMA</th>
                <th scope="col">HORARIO</th>
                <th scope="col">RIESGO</th>
                <th scope="col">ESTADO</th>
                <th scope="col">ACCIÓN</th>
              </tr>
            </thead>
            <tbody>
              {rfcs.map((item) => {
                const statusLabel = item.status === 'En evaluación' ? 'Evaluación' : item.status;
                const done = statusLabel === 'Cerrado';
                const tone =
                  done || statusLabel === 'Aprobado' || statusLabel === 'Implementado'
                    ? 'green'
                    : 'orange';

                return (
                  <tr
                    key={item.id}
                    className="click-row"
                    onClick={() => setSelectedRfc({ ...item, status: statusLabel })}
                  >
                    <th scope="row">
                      <b>{item.title}</b>
                      <small>{item.ci}</small>
                    </th>
                    <td>{item.window || '01:00 – 03:00 h'}</td>
                    <td>
                      <Badge tone={item.risk === 'Alto' ? 'red' : item.risk === 'Medio' ? 'orange' : 'green'}>
                        {item.risk}
                      </Badge>
                    </td>
                    <td>
                      <Badge tone={tone} dot>
                        {statusLabel}
                      </Badge>
                    </td>
                    <td onClick={(e) => e.stopPropagation()}>
                      {canApprove && !done ? (
                        <button
                          type="button"
                          className="secondary-btn small"
                          onClick={() => advanceRfc({ ...item, status: statusLabel })}
                        >
                          Avanzar <ArrowRight size={14} />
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
        </div>
      </section>

      {selectedRfc && (
        <Modal
          title="Detalle del mantenimiento"
          subtitle={selectedRfc.ci}
          size="md"
          onClose={() => setSelectedRfc(null)}
        >
          <div className="detail-body">
            <div className="detail-badges">
              <Badge tone="green" dot>
                {selectedRfc.status}
              </Badge>
              <Badge tone="orange">Riesgo: {selectedRfc.risk}</Badge>
            </div>
            <h2 className="detail-heading">{selectedRfc.title}</h2>

            <div className="rfc-detail-stack">
              <div className="rfc-box">
                <small>MOTIVO</small>
                <p>{selectedRfc.justification}</p>
              </div>
              <div className="rfc-box">
                <small>HORARIO PROGRAMADO</small>
                <p>{selectedRfc.window}</p>
              </div>
              <div className="rfc-box rollback">
                <small>
                  <RotateCcw size={13} /> PLAN DE RESPALDO SI ALGO FALLA
                </small>
                <p>{selectedRfc.rollback}</p>
              </div>
            </div>

            <div className="form-actions">
              <button type="button" className="secondary-btn" onClick={() => setSelectedRfc(null)}>
                Cerrar
              </button>
              {canApprove && selectedRfc.status !== 'Cerrado' && (
                <button
                  type="button"
                  className="primary-btn"
                  onClick={() => advanceRfc(selectedRfc)}
                >
                  <FileCheck2 size={16} /> Avanzar etapa
                </button>
              )}
            </div>
          </div>
        </Modal>
      )}

      {openModal && (
        <RfcFormModal
          onClose={() => setOpenModal(false)}
          onSave={handleCreateRfc}
        />
      )}
    </>
  );
}

function RfcFormModal({ onClose, onSave }) {
  const [form, setForm] = useState({
    title: '',
    ci: CMDB_ITEMS[0].name,
    impact: 'Medio',
    risk: 'Bajo',
    window: 'Domingo 01:00 – 03:00 h',
    justification: '',
    rollback: ''
  });

  const set = (k, v) => setForm((p) => ({ ...p, [k]: v }));

  return (
    <Modal title="Programar nuevo cambio" size="md" onClose={onClose}>
      <form
        className="simple-stack-form"
        onSubmit={(e) => {
          e.preventDefault();
          onSave(form);
        }}
      >
        <div className="field">
          <label htmlFor="rfc-title">¿Qué cambio se realizará?</label>
          <input
            id="rfc-title"
            name="title"
            type="text"
            required
            autoFocus
            placeholder="Ej. Actualización de servidor de Historias Clínicas"
            value={form.title}
            onChange={(e) => set('title', e.target.value)}
          />
        </div>

        <div className="form-grid">
          <div className="field">
            <label htmlFor="rfc-ci">Sistema</label>
            <select id="rfc-ci" value={form.ci} onChange={(e) => set('ci', e.target.value)}>
              {CMDB_ITEMS.map((c) => (
                <option key={c.ci} value={c.name}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="rfc-risk">Riesgo</label>
            <select id="rfc-risk" value={form.risk} onChange={(e) => set('risk', e.target.value)}>
              <option value="Bajo">Bajo</option>
              <option value="Medio">Medio</option>
              <option value="Alto">Alto</option>
            </select>
          </div>
        </div>

        <div className="field">
          <label htmlFor="rfc-window">Horario programado</label>
          <input
            id="rfc-window"
            type="text"
            value={form.window}
            onChange={(e) => set('window', e.target.value)}
          />
        </div>

        <div className="field">
          <label htmlFor="rfc-just">Motivo</label>
          <textarea
            id="rfc-just"
            rows="2"
            required
            value={form.justification}
            onChange={(e) => set('justification', e.target.value)}
          />
        </div>

        <div className="field">
          <label htmlFor="rfc-rollback">¿Cómo volver atrás si algo falla?</label>
          <textarea
            id="rfc-rollback"
            rows="2"
            required
            value={form.rollback}
            onChange={(e) => set('rollback', e.target.value)}
          />
        </div>

        <div className="form-actions">
          <button type="button" className="secondary-btn" onClick={onClose}>
            Cancelar
          </button>
          <button type="submit" className="primary-btn">
            Guardar cambio
          </button>
        </div>
      </form>
    </Modal>
  );
}
