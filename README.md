# Clínica San José — SD San José (IT Service Management)

Prototipo funcional web alineado con la propuesta **ITIL v3 / ITIL 4** y la **Ley N.° 29733** para la **Clínica San José (Ica, Perú)**.

## Ejecución local
```bash
npm install
npm run dev
```
Abre en tu navegador `http://localhost:5173/`.

## Perfiles de demostración (RBAC)
Contraseña demostrativa para todos los perfiles: `Demo123!`

| Perfil | Correo | Alcance principal |
| :--- | :--- | :--- |
| **Usuario clínico** | `usuario@clinicademo.com` | Registra incidentes/solicitudes, consulta KB pública, valida soluciones y califica CSAT (1–5 ★). |
| **Técnico de soporte** | `tecnico@clinicademo.com` | Atiende en N1, escala a N2 con diagnóstico previo, ejecuta accesos aprobados y publica en KB. |
| **Administrador TI** | `admin@clinicademo.com` | Aprueba accesos IAM, audita cuentas contra planilla (KPI 9), gestiona RFC, reportes y auditoría. |
| **Jefe de TI** | `jefe@clinicademo.com` | Supervisa los 10 KPIs con semáforo, atiende N2 / guardia nocturna, escala a proveedor HCE (N3) y aprueba RFC. |

> **Tip para sustentación:** Puedes cambiar rápidamente de rol desde las tarjetas de la pantalla de inicio de sesión o desde el selector `Rol:` en la barra superior sin necesidad de cerrar sesión. También cuentas con el botón de **Restaurar datos de demostración** (`↻`) en la barra superior.

## Arquitectura modular (`src/`)
- `src/App.jsx` — Orquestador principal, control RBAC, navegación y persistencia `localStorage`.
- `src/data/seedData.js` — Catálogo de servicios, CMDB (`CI-01` a `CI-06`), tickets, accesos, cuentas, KB y RFC iniciales.
- `src/utils/itsm.js` — Matriz automática `Impacto × Urgencia`, motor SLA de 3 estados (`Dentro del SLA`, `Próximo a vencer`, `SLA incumplido`) y cálculo de los 10 KPIs ITIL.
- `src/utils/excelReport.js` — Generador nativo de Libros Ejecutivos Excel (`.xlsx`) con portada gerencial, 3 gráficos integrados de Excel, semáforos de color y 5 hojas con tablas y autofiltros.
- `src/components/DashboardKPI.jsx` — Inicio adaptado a cada uno de los 4 roles (Asistencial sin jerga técnica, Bandeja N1, Control IAM/KPI 9 y Centro de Mando Ejecutivo).
- `src/components/TicketManagement.jsx` — Mesa de Ayuda (SPOC), sugerencias de autoservicio N0, escalamiento N1/N2/N3 y encuesta CSAT.
- `src/components/AccessManagement.jsx` — Flujo de solicitudes IAM (`SLA-01`) y auditoría mensual contra planilla RR.HH. (`KPI 9`).
- `src/components/HceMonitor.jsx` — Supervisión demostrativa de los 6 CIs del HCE, metas RTO/RPO y generación rápida de ticket P1.
- `src/components/ChangesRFC.jsx` — Ciclo de 7 etapas de Gestión de Cambios con plan de reversión obligatorio.
- `src/components/KBBrowser.jsx` — Base de Conocimiento (Anexo 3) y Gestión de Problemas / Causa Raíz (`RCA`).
- `src/components/ReportsAndAudit.jsx` — Tablero de los 10 KPIs con semáforo, gráficos, impresión gerencial y bitácora de auditoría.

## Compilación de producción
```bash
npm run build
```
