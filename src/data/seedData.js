// Datos semilla alineados con el documento del proyecto:
// "Gestión del Servicio TI y Optimización del Sistema HCE en la Clínica San José" (Ica, Perú - 2026)

export const DEMO_USERS = [
  {
    name: 'Usuario de demostración',
    displayRole: 'Médico / Personal Asistencial',
    email: 'usuario@clinicademo.com',
    role: 'Usuario clínico',
    area: 'Consultorios Externos',
    summary: 'Registra incidentes y solicitudes, consulta la KB pública y valida cierres.'
  },
  {
    name: 'Carlos Rojas',
    displayRole: 'Agente Service Desk · Soporte N1',
    email: 'tecnico@clinicademo.com',
    role: 'Técnico de soporte',
    area: 'Tecnologías de Información',
    summary: 'Clasifica, atiende en N1, escala a N2, ejecuta accesos aprobados y documenta KB.'
  },
  {
    name: 'Administrador TI',
    displayRole: 'Seguridad IAM y Administración',
    email: 'admin@clinicademo.com',
    role: 'Administrador TI',
    area: 'Tecnologías de Información',
    summary: 'Aprueba accesos, audita cuentas contra planilla (KPI 9), gestiona RFC y reportes.'
  },
  {
    name: 'Jefe de TI',
    displayRole: 'Responsable TI · Soporte N2 / Guardia',
    email: 'jefe@clinicademo.com',
    role: 'Jefe de TI',
    area: 'Jefatura de TI',
    summary: 'Supervisa SLA y 10 KPIs, aprueba RFC/accesos clínicos y coordina con proveedor HCE.'
  }
];

export const ROLE_MENUS = {
  'Usuario clínico': ['dashboard', 'tickets', 'access', 'knowledge'],
  'Técnico de soporte': ['dashboard', 'tickets', 'access', 'hce', 'knowledge'],
  'Administrador TI': ['dashboard', 'tickets', 'access', 'hce', 'changes', 'knowledge', 'reports', 'audit'],
  'Jefe de TI': ['dashboard', 'tickets', 'access', 'hce', 'changes', 'knowledge', 'reports', 'audit']
};

export const CLINIC_AREAS = [
  'Consultorios Externos',
  'Emergencia y Triaje',
  'Hospitalización',
  'Admisión y Caja',
  'Farmacia Institucional',
  'Laboratorio e Imágenes',
  'Enfermería',
  'Administración y Finanzas',
  'Recursos Humanos'
];

export const CATEGORY_CATALOG = {
  'Sistema HCE': [
    'Caída total o indisponibilidad',
    'Falla de sincronización de resultados',
    'Bloqueo de sesión clínica',
    'Lentitud en horas punta',
    'Error en módulo asistencial'
  ],
  'Accesos': [
    'Credencial bloqueada / reseteo',
    'Alta de cuenta de colaborador',
    'Modificación de permisos por rotación',
    'Baja urgente por cese laboral',
    'Cuenta comprometida'
  ],
  'Hardware': [
    'Estación de trabajo (PC / Laptop)',
    'Periférico clínico',
    'Lector de código de barras (Farmacia)',
    'Monitor o fuente de energía'
  ],
  'Redes': [
    'Intermitencia Wi-Fi interna',
    'Sin conexión Red LAN en consultorio',
    'Sin salida a validación de aseguradoras'
  ],
  'Facturación y POS': [
    'Error en comprobante electrónico',
    'Caída de punto de venta (Caja / Farmacia)',
    'Cierre de turno POS'
  ],
  'Impresión': [
    'Impresora de recetas sin conexión',
    'Cola de órdenes de laboratorio detenida',
    'Atasco o cambio de suministros'
  ],
  'Software': [
    'Instalación de aplicativo autorizado',
    'Correo institucional',
    'ERP Administrativo / Logístico',
    ' Herramientas de ofimática'
  ]
};

export const TECHNICIANS = [
  'Sin asignar',
  'Carlos Rojas (Soporte N1)',
  'Luis Pérez (Soporte N1)',
  'Jefe de TI (Soporte N2)',
  'Proveedor HCE Externo (N3)'
];

export const INITIAL_TICKETS = [
  {
    id: 'TK-2026-001',
    title: 'No se puede iniciar sesión en HCE desde Consultorio 2',
    category: 'Sistema HCE',
    subcategory: 'Bloqueo de sesión clínica',
    area: 'Consultorios Externos',
    type: 'Incidente',
    impact: 'Alto',
    urgency: 'Alta',
    priority: 'P1',
    status: 'En proceso',
    supportLevel: 'N1',
    user: 'Dra. María López',
    assignee: 'Carlos Rojas (Soporte N1)',
    created: '2026-12-01 21:30',
    firstResponseAt: '2026-12-01 21:39',
    description: 'El sistema muestra error de sesión bloqueada al intentar abrir la historia clínica de paciente en espera. Se activó registro asistencial físico temporal (KB-003).',
    comments: [
      {
        who: 'Carlos Rojas',
        date: '2026-12-01 21:39',
        text: 'Se verificó conectividad LAN en Consultorio 2 (OK). Revisando sesión colgada en servicio de autenticación HCE según KB-001.'
      }
    ]
  },
  {
    id: 'TK-2026-002',
    title: 'Impresora térmica de Admisión no emite tickets ni órdenes',
    category: 'Impresión',
    subcategory: 'Impresora de recetas sin conexión',
    area: 'Admisión y Caja',
    type: 'Incidente',
    impact: 'Medio',
    urgency: 'Media',
    priority: 'P2',
    status: 'Abierto',
    supportLevel: 'N1',
    user: 'Usuario de demostración',
    assignee: 'Sin asignar',
    created: '2026-12-01 21:15',
    description: 'La impresora en red del módulo 1 de Admisión dejó de responder al enviar comprobantes y órdenes de triaje.'
  },
  {
    id: 'TK-2026-003',
    title: 'Alta de cuenta institucional para médico de rotación entrante',
    category: 'Accesos',
    subcategory: 'Alta de cuenta de colaborador',
    area: 'Recursos Humanos',
    type: 'Solicitud',
    impact: 'Bajo',
    urgency: 'Media',
    priority: 'P3',
    status: 'Asignado',
    supportLevel: 'N1',
    user: 'Recursos Humanos',
    assignee: 'Luis Pérez (Soporte N1)',
    created: '2026-12-01 14:10',
    firstResponseAt: '2026-12-01 15:00',
    description: 'Crear acceso institucional y perfil asistencial básico para nuevo médico general según solicitud validada por Dirección Médica.'
  },
  {
    id: 'TK-2026-004',
    title: 'Falla de sincronización de resultados de laboratorio en HCE',
    category: 'Sistema HCE',
    subcategory: 'Falla de sincronización de resultados',
    area: 'Laboratorio e Imágenes',
    type: 'Incidente',
    impact: 'Alto',
    urgency: 'Media',
    priority: 'P2',
    status: 'Resuelto',
    supportLevel: 'N2',
    escalatedTo: 'Jefe de TI (Soporte N2)',
    user: 'Usuario de demostración',
    assignee: 'Jefe de TI (Soporte N2)',
    created: '2026-12-01 08:10',
    firstResponseAt: '2026-12-01 08:24',
    resolvedAt: '2026-12-01 09:35',
    satisfaction: 5,
    description: 'El módulo HCE no muestra automáticamente los hemogramas validados en laboratorio; el personal consulta temporalmente el impreso.',
    comments: [
      {
        who: 'Carlos Rojas',
        date: '2026-12-01 08:55',
        text: 'Escalamiento a N2: Red de laboratorio operativa, servicio integrador en servidor local detenido.'
      },
      {
        who: 'Jefe de TI',
        date: '2026-12-01 09:35',
        text: 'Se reinició el servicio de sincronización en CI-01 y se verificó carga correcta con usuario clave.'
      }
    ]
  },
  {
    id: 'TK-2026-005',
    title: 'Intermitencia de red Wi-Fi en estación de enfermería piso 2',
    category: 'Redes',
    subcategory: 'Intermitencia Wi-Fi interna',
    area: 'Hospitalización',
    type: 'Incidente',
    impact: 'Medio',
    urgency: 'Media',
    priority: 'P2',
    status: 'Cerrado',
    supportLevel: 'N1',
    user: 'Enfermería',
    assignee: 'Carlos Rojas (Soporte N1)',
    created: '2026-11-30 11:30',
    firstResponseAt: '2026-11-30 11:48',
    resolvedAt: '2026-11-30 13:15',
    satisfaction: 4,
    description: 'Desconexiones breves en tablet de registro de signos vitales y evolución de hospitalización.'
  },
  {
    id: 'TK-2026-006',
    title: 'Instalación de visor radiológico autorizado en estación médica',
    category: 'Software',
    subcategory: 'Instalación de aplicativo autorizado',
    area: 'Consultorios Externos',
    type: 'Solicitud',
    impact: 'Bajo',
    urgency: 'Baja',
    priority: 'P4',
    status: 'Cerrado',
    supportLevel: 'N1',
    user: 'Contabilidad',
    assignee: 'Luis Pérez (Soporte N1)',
    created: '2026-11-29 10:00',
    firstResponseAt: '2026-11-29 12:20',
    resolvedAt: '2026-11-30 16:00',
    satisfaction: 5,
    description: 'Despliegue de software institucional aprobado en catálogo estándar.'
  },
  {
    id: 'TK-2026-007',
    title: 'Lentitud del sistema HCE en pico de admisión matutino',
    category: 'Sistema HCE',
    subcategory: 'Lentitud en horas punta',
    area: 'Admisión y Caja',
    type: 'Incidente',
    impact: 'Medio',
    urgency: 'Media',
    priority: 'P2',
    status: 'Cerrado',
    supportLevel: 'N1',
    user: 'Admisión',
    assignee: 'Carlos Rojas (Soporte N1)',
    created: '2026-11-28 08:40',
    firstResponseAt: '2026-11-28 08:58',
    resolvedAt: '2026-11-28 10:30',
    satisfaction: 4,
    description: 'Demora de 8 segundos al buscar historias clínicas entre las 08:00 y 09:30 h.'
  }
];

export const INITIAL_ACCESS = [
  {
    id: 'AC-001',
    requester: 'Usuario de demostración',
    person: 'Dr. Jorge Mendoza Ríos',
    dni: '45892104',
    area: 'Consultorios Externos',
    system: 'Sistema HCE + Correo',
    request: 'Alta de cuenta',
    role: 'Usuario clínico',
    priority: 'P3',
    status: 'Pendiente',
    justification: 'Ingreso de médico pediatra en turno mañana validado por Dirección Médica.',
    date: '2026-12-01'
  },
  {
    id: 'AC-002',
    requester: 'Recursos Humanos',
    person: 'Lic. Rosa Díaz Vargas',
    dni: '71204938',
    area: 'Enfermería',
    system: 'Sistema HCE (Módulo Hospitalización)',
    request: 'Modificación de permisos',
    role: 'Usuario clínico',
    priority: 'P2',
    status: 'Pendiente',
    justification: 'Rotación asistencial de Triaje a Guardia de Hospitalización.',
    date: '2026-11-30'
  },
  {
    id: 'AC-003',
    requester: 'Recursos Humanos',
    person: 'Q.F. Pedro Salas Huamán',
    dni: '42910384',
    area: 'Farmacia Institucional',
    system: 'Sistema HCE + Facturación POS',
    request: 'Baja de cuenta',
    role: 'Usuario clínico',
    priority: 'P1',
    status: 'Ejecutada',
    approvedBy: 'Jefe de TI',
    executedAt: '2026-11-29 17:35',
    justification: 'Cese laboral notificado por RR.HH. Revocación inmediata según SLA-01 y Ley N.° 29733.',
    date: '2026-11-29'
  }
];

// Inventario de cuentas para auditoría mensual (KPI 9: 0 cuentas activas de personal cesado)
export const INITIAL_ACCOUNTS = [
  { id: 'USR-01', person: 'Dra. María López', area: 'Consultorios Externos', system: 'HCE Clínico', hrStatus: 'Vigente', accountStatus: 'Activa', lastAudit: '2026-12-01' },
  { id: 'USR-02', person: 'Lic. Carmen Quispe', area: 'Emergencia y Triaje', system: 'HCE Triaje', hrStatus: 'Vigente', accountStatus: 'Activa', lastAudit: '2026-12-01' },
  { id: 'USR-03', person: 'Téc. Luis Pérez', area: 'Tecnologías de Información', system: 'Active Directory / SD', hrStatus: 'Vigente', accountStatus: 'Activa', lastAudit: '2026-12-01' },
  { id: 'USR-04', person: 'Q.F. Pedro Salas Huamán', area: 'Farmacia Institucional', system: 'HCE + POS', hrStatus: 'Cesado', accountStatus: 'Revocada', lastAudit: '2026-11-29' },
  { id: 'USR-05', person: 'Adm. Elena Ramos', area: 'Admisión y Caja', system: 'HCE Admisión + POS', hrStatus: 'Cesado', accountStatus: 'Activa', lastAudit: 'Pendiente revisión' }
];

export const INITIAL_ARTICLES = [
  {
    id: 'KB-001',
    title: 'Bloqueo de sesión en el sistema HCE',
    category: 'Sistema HCE',
    level: 'Público',
    symptom: 'El usuario intenta ingresar al HCE y recibe alerta de "Sesión activa en otra estación" o bloqueo por intentos fallidos.',
    body: '1. Verificar que el navegador o cliente HCE no esté abierto en otro consultorio.\n2. Confirmar conectividad de red interna (icono LAN activo) y tecla Bloq Mayús.\n3. Si persiste tras 2 intentos, no reintentar para evitar bloqueo de dominio: reportar ticket en el portal indicando número de consultorio para liberación en N1 (< 15 min). Nunca compartir credenciales.',
    views: 42
  },
  {
    id: 'KB-002',
    title: 'Procedimiento formal de alta y baja de cuenta (SLA-01)',
    category: 'Accesos',
    level: 'Equipo técnico',
    symptom: 'Ingreso de nuevo personal médico/administrativo o notificación de cese desde Recursos Humanos.',
    body: '1. Validar que la solicitud esté registrada en el módulo Gestión de Accesos (prohibido atender vía WhatsApp).\n2. Verificar aprobación de Jefatura de área y del Administrador/Jefe de TI.\n3. Asignar únicamente el perfil de mínimo privilegio acorde a Ley N.° 29733.\n4. En bajas por cese (P1): deshabilitar cuenta en el mismo día (≤ 1 h respuesta / ≤ 4 h resolución) sin eliminar registros históricos de auditoría.',
    views: 27
  },
  {
    id: 'KB-003',
    title: 'Registro asistencial de contingencia ante indisponibilidad del HCE',
    category: 'Sistema HCE',
    level: 'Público',
    symptom: 'Caída total o corte imprevisto del servidor HCE durante atención ambulatoria o guardia nocturna.',
    body: '1. Notificar como Incidente Mayor (P1) en el portal o al anexo de guardia nocturna del Jefe de TI (21:00–07:00 h).\n2. Activar de inmediato los formatos físicos foliados de Historia Clínica de Contingencia en Consultorios y Emergencia.\n3. Una vez restituido el servicio (meta RTO ≤ 2 h), regularizar la digitación asistencial dentro del turno correspondiente. No ingresar datos reales de pacientes en este entorno demostrativo.',
    views: 35
  },
  {
    id: 'KB-004',
    title: 'Reinicio de cola de impresión en red para Recetas y Laboratorio',
    category: 'Impresión',
    level: 'Público',
    symptom: 'Las recetas médicas u órdenes de análisis quedan retenidas en estado "Imprimiendo" sin salir físicamente.',
    body: '1. Comprobar papel térmico/A5 y luz de estado verde en la impresora del módulo.\n2. Cerrar vista previa de impresión en HCE y volver a seleccionar la impresora institucional asignada al piso.\n3. Si hay documentos retenidos en el servidor de impresión, generar ticket P3 para limpieza remota del spooler por Soporte N1.',
    views: 19
  }
];

export const INITIAL_PROBLEMS = [
  {
    id: 'PRB-2026-001',
    title: 'Microcortes y fallas recurrentes de sincronización en HCE durante turnos de alta demanda (07:00–12:00 h)',
    category: 'Sistema HCE',
    incidentsCount: 3,
    status: 'Causa raíz identificada',
    rootCause: 'Saturación de memoria RAM en servidor físico único (CI-01) y detención del servicio integrador de laboratorio sin reinicio automático (Diagrama de Ishikawa 6M).',
    workaround: 'Reinicio controlado del servicio de sincronización por Soporte N2 y consulta temporal de resultado validado impreso.',
    permanentFix: 'Tramitar RFC de optimización de pool de conexiones, tarea de reinicio preventivo en ventana 01:00–03:00 h y monitoreo activo.',
    owner: 'Jefe de TI'
  }
];

export const INITIAL_RFC = [
  {
    id: 'RFC-2026-001',
    title: 'Depuración de cuentas activas y puesta en marcha de control formal de accesos (IAM)',
    ci: 'CI-05 Identidades / CI-06 Portal SD',
    impact: 'Medio',
    risk: 'Medio',
    priority: 'Alta',
    window: 'Lunes a Viernes · Ejecución escalonada por áreas',
    status: 'Aprobado',
    stepIndex: 4,
    owner: 'Jefe de TI',
    justification: 'Eliminar cuentas activas de personal cesado que exponen datos clínicos sensibles (Ley N.° 29733).',
    rollback: 'Deshabilitación lógica sin borrado físico; reactivación en ≤ 1 hora previa validación de jefatura ante cualquier bloqueo involuntario.'
  },
  {
    id: 'RFC-2026-002',
    title: 'Ajuste de memoria de base de datos y reinicio automático de sincronizador HCE',
    ci: 'CI-01 Servidor HCE / CI-02 Base de Datos',
    impact: 'Medio',
    risk: 'Bajo',
    priority: 'Alta',
    window: 'Domingo 01:00 – 03:00 h (Ventana oficial)',
    status: 'En evaluación',
    stepIndex: 2,
    owner: 'Jefe de TI',
    justification: 'Resolver problema recurrente PRB-2026-001 que ocasiona lentitud matutina en consultorios.',
    rollback: 'Restauración de archivo de configuración respaldado previo al cambio y reinicio de instancia PostgreSQL.'
  }
];

export const CMDB_ITEMS = [
  { ci: 'CI-01', name: 'Servidor Físico HCE', type: 'Servidor On-Premise', detail: 'Aloja aplicativo clínico y BD principal · CPU 42% · RAM 68%', status: 'Operativo', sla: '99.7%', owner: 'Jefe de TI' },
  { ci: 'CI-02', name: 'Base de Datos Clínica', type: 'PostgreSQL 16', detail: 'Historias clínicas y trazabilidad · Backup incremental cada 4 h (RPO)', status: 'Operativo', sla: '99.9%', owner: 'Jefe de TI' },
  { ci: 'CI-03', name: 'Aplicación Sistema HCE', type: 'Software Asistencial', detail: 'Citas, triaje, consulta externa, hospitalización y farmacia (55 usuarios conc.)', status: 'Operativo', sla: '99.7%', owner: 'Jefe de TI / Proveedor N3' },
  { ci: 'CI-04', name: 'Red LAN y Wi-Fi Clínica', type: 'Conectividad', detail: 'Switch core, VLAN asistencial y APs en hospitalización y admisión', status: 'Operativo', sla: '99.9%', owner: 'Soporte TI' },
  { ci: 'CI-05', name: 'Directorio de Identidades', type: 'IAM / Cuentas', detail: 'Control de perfiles, roles RBAC y auditoría mensual contra planilla', status: 'Operativo', sla: '98.5%', owner: 'Administrador TI' },
  { ci: 'CI-06', name: 'Portal Service Desk (SD)', type: 'Aplicación Web', detail: 'Canal único de contacto (SPOC) para incidentes, accesos y KB', status: 'Operativo', sla: '99.9%', owner: 'Jefe de TI' }
];
