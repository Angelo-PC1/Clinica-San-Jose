import { DONE_STATUSES, SLA_RULES, TICKET_STATUSES, computeITILKpis, slaInfo } from './itsm.js';

// Escapa caracteres reservados para atributos y nodos XML de OpenXML (ECMA-376)
function xmlEsc(val) {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
    // Elimina caracteres de control inválidos en XML 1.0
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '');
}

// Convierte índice de columna base-1 (1 -> A, 26 -> Z, 27 -> AA)
function colLetter(colIdx) {
  let n = colIdx;
  let s = '';
  while (n > 0) {
    const mod = (n - 1) % 26;
    s = String.fromCharCode(65 + mod) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

function cellRef(colIdx, rowIdx) {
  return `${colLetter(colIdx)}${rowIdx}`;
}

// Genera barra de progreso visual en texto Unicode para lectura rápida incluso en visores móviles
function progressBar(pct, size = 10) {
  const clamped = Math.max(0, Math.min(100, Math.round(pct)));
  const filled = Math.round((clamped / 100) * size);
  return `${'█'.repeat(filled)}${'░'.repeat(size - filled)} ${clamped}%`;
}

// Tabla CRC-32 estándar IEEE 802.3 para contenedor PKZIP (.xlsx)
const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i += 1) {
    let c = i;
    for (let k = 0; k < 8; k += 1) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(bytes) {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i += 1) {
    crc = CRC_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

async function deflateRaw(bytes) {
  if (typeof CompressionStream === 'undefined') {
    return { data: bytes, method: 0 };
  }
  try {
    const cs = new CompressionStream('deflate-raw');
    const writer = cs.writable.getWriter();
    writer.write(bytes);
    writer.close();
    const chunks = [];
    const reader = cs.readable.getReader();
    let total = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
      total += value.length;
    }
    const out = new Uint8Array(total);
    let offset = 0;
    for (const chunk of chunks) {
      out.set(chunk, offset);
      offset += chunk.length;
    }
    return { data: out, method: 8 };
  } catch {
    return { data: bytes, method: 0 };
  }
}

// Empaqueta archivos XML en un archivo ZIP válido (compatible con Microsoft Excel, LibreOffice y Google Sheets)
async function buildZipArchive(files) {
  const encoder = new TextEncoder();
  const now = new Date();
  const dosTime =
    ((now.getHours() & 0x1f) << 11) |
    ((now.getMinutes() & 0x3f) << 5) |
    ((now.getSeconds() >> 1) & 0x1f);
  const dosDate =
    (((Math.max(1980, now.getFullYear()) - 1980) & 0x7f) << 9) |
    (((now.getMonth() + 1) & 0x0f) << 4) |
    (now.getDate() & 0x1f);

  const prepared = [];
  for (const file of files) {
    const nameBytes = encoder.encode(file.path);
    const rawBytes = encoder.encode(file.content);
    const checksum = crc32(rawBytes);
    const compressed = await deflateRaw(rawBytes);
    prepared.push({
      nameBytes,
      rawSize: rawBytes.length,
      compBytes: compressed.data,
      compSize: compressed.data.length,
      method: compressed.method,
      checksum
    });
  }

  let localSize = 0;
  let centralSize = 0;
  for (const item of prepared) {
    localSize += 30 + item.nameBytes.length + item.compSize;
    centralSize += 46 + item.nameBytes.length;
  }

  const buffer = new ArrayBuffer(localSize + centralSize + 22);
  const view = new DataView(buffer);
  const out = new Uint8Array(buffer);

  let localOffset = 0;
  for (const item of prepared) {
    item.offset = localOffset;
    view.setUint32(localOffset, 0x04034b50, true); // Local file header signature
    view.setUint16(localOffset + 4, 20, true); // Version needed (2.0)
    view.setUint16(localOffset + 6, 0x0800, true); // UTF-8 flag
    view.setUint16(localOffset + 8, item.method, true); // Compression method (8=Deflate, 0=Store)
    view.setUint16(localOffset + 10, dosTime, true);
    view.setUint16(localOffset + 12, dosDate, true);
    view.setUint32(localOffset + 14, item.checksum, true);
    view.setUint32(localOffset + 18, item.compSize, true);
    view.setUint32(localOffset + 22, item.rawSize, true);
    view.setUint16(localOffset + 26, item.nameBytes.length, true);
    view.setUint16(localOffset + 28, 0, true);
    out.set(item.nameBytes, localOffset + 30);
    out.set(item.compBytes, localOffset + 30 + item.nameBytes.length);
    localOffset += 30 + item.nameBytes.length + item.compSize;
  }

  let centralOffset = localOffset;
  for (const item of prepared) {
    view.setUint32(centralOffset, 0x02014b50, true); // Central directory file header signature
    view.setUint16(centralOffset + 4, 20, true); // Version made by
    view.setUint16(centralOffset + 6, 20, true); // Version needed
    view.setUint16(centralOffset + 8, 0x0800, true); // UTF-8 flag
    view.setUint16(centralOffset + 10, item.method, true);
    view.setUint16(centralOffset + 12, dosTime, true);
    view.setUint16(centralOffset + 14, dosDate, true);
    view.setUint32(centralOffset + 16, item.checksum, true);
    view.setUint32(centralOffset + 20, item.compSize, true);
    view.setUint32(centralOffset + 24, item.rawSize, true);
    view.setUint16(centralOffset + 28, item.nameBytes.length, true);
    view.setUint16(centralOffset + 30, 0, true);
    view.setUint16(centralOffset + 32, 0, true);
    view.setUint16(centralOffset + 34, 0, true);
    view.setUint16(centralOffset + 36, 0, true);
    view.setUint32(centralOffset + 38, 0, true);
    view.setUint32(centralOffset + 42, item.offset, true);
    out.set(item.nameBytes, centralOffset + 46);
    centralOffset += 46 + item.nameBytes.length;
  }

  const eocdOffset = centralOffset;
  view.setUint32(eocdOffset, 0x06054b50, true); // End of central directory signature
  view.setUint16(eocdOffset + 4, 0, true);
  view.setUint16(eocdOffset + 6, 0, true);
  view.setUint16(eocdOffset + 8, prepared.length, true);
  view.setUint16(eocdOffset + 10, prepared.length, true);
  view.setUint32(eocdOffset + 12, centralSize, true);
  view.setUint32(eocdOffset + 16, localOffset, true);
  view.setUint16(eocdOffset + 20, 0, true);

  return out;
}

/**
 * Índices de estilo en styles.xml (cellXfs):
 *  0: Normal texto izquierda con borde suave
 *  1: Banner principal título (15pt blanco negrita sobre azul marino #0B1F35)
 *  2: Banner subtítulo institucional (10pt celeste sobre #132D4A)
 *  3: Título de sección (11pt negrita #0B1F35 con línea inferior azul)
 *  4: Encabezado de tabla (10pt blanco negrita sobre #0284C7 centrado/izquierda)
 *  5: Texto en negrita (código / ID) con borde
 *  6: Número entero centrado con borde
 *  7: Porcentaje (0.0%) centrado con borde
 *  8: Semáforo / Estado VERDE (En meta / Cumplido / Operativo)
 *  9: Semáforo / Estado ÁMBAR (En observación / Próximo a vencer / P2)
 * 10: Semáforo / Estado ROJO (Fuera de meta / Incumplido / Crítico P1)
 * 11: Insignia AZUL (P3 / En proceso / Informativo)
 * 12: Insignia GRIS (P4 / En pausa / Cerrado secundario)
 * 13: Tarjeta KPI Etiqueta superior (9pt gris negrita sobre #F8FAFC)
 * 14: Tarjeta KPI Valor grande (18pt negrita #0B1F35 sobre #F8FAFC)
 * 15: Tarjeta KPI Valor grande VERDE (18pt negrita #065F46 sobre #D1FAE5)
 * 16: Tarjeta KPI Valor grande ROJO (18pt negrita #991B1B sobre #FEE2E2)
 * 17: Tarjeta KPI Subtexto inferior (9pt #475569 sobre #F8FAFC)
 * 18: Celda vacía limpia sin bordes (fondo dashboard)
 * 19: Texto envuelto (wrapText) con borde suave para descripciones largas
 * 20: Fila cebra texto normal (#F8FAFC)
 */
const S = {
  TEXT: 0,
  BANNER_TITLE: 1,
  BANNER_SUB: 2,
  SECTION_HEAD: 3,
  TABLE_HEAD: 4,
  CODE_BOLD: 5,
  NUM_CENTER: 6,
  PCT_CENTER: 7,
  BADGE_GREEN: 8,
  BADGE_AMBER: 9,
  BADGE_RED: 10,
  BADGE_BLUE: 11,
  BADGE_GRAY: 12,
  CARD_LABEL: 13,
  CARD_VAL_NEUTRAL: 14,
  CARD_VAL_GREEN: 15,
  CARD_VAL_RED: 16,
  CARD_SUB: 17,
  BLANK: 18,
  WRAP_TEXT: 19,
  ZEBRA_TEXT: 20
};

function buildStylesXml() {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <numFmts count="1">
    <numFmt numFmtId="164" formatCode="0.0%"/>
  </numFmts>
  <fonts count="13">
    <font><sz val="10"/><color rgb="FF1E293B"/><name val="Segoe UI"/></font>
    <font><b/><sz val="14"/><color rgb="FFFFFFFF"/><name val="Segoe UI"/></font>
    <font><sz val="9.5"/><color rgb="FFDBEAFE"/><name val="Segoe UI"/></font>
    <font><b/><sz val="11"/><color rgb="FF0B1F35"/><name val="Segoe UI"/></font>
    <font><b/><sz val="10"/><color rgb="FFFFFFFF"/><name val="Segoe UI"/></font>
    <font><b/><sz val="10"/><color rgb="FF0F172A"/><name val="Segoe UI"/></font>
    <font><b/><sz val="9"/><color rgb="FF065F46"/><name val="Segoe UI"/></font>
    <font><b/><sz val="9"/><color rgb="FF92400E"/><name val="Segoe UI"/></font>
    <font><b/><sz val="9"/><color rgb="FF991B1B"/><name val="Segoe UI"/></font>
    <font><b/><sz val="9"/><color rgb="FF1E40AF"/><name val="Segoe UI"/></font>
    <font><b/><sz val="9"/><color rgb="FF475569"/><name val="Segoe UI"/></font>
    <font><b/><sz val="8.5"/><color rgb="FF64748B"/><name val="Segoe UI"/></font>
    <font><b/><sz val="16"/><color rgb="FF0B1F35"/><name val="Segoe UI"/></font>
  </fonts>
  <fills count="12">
    <fill><patternFill patternType="none"/></fill>
    <fill><patternFill patternType="gray125"/></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF0B1F35"/><bgColor indexed="64"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF132D4A"/><bgColor indexed="64"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF0284C7"/><bgColor indexed="64"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFD1FAE5"/><bgColor indexed="64"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFFEF3C7"/><bgColor indexed="64"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFFEE2E2"/><bgColor indexed="64"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFE0F2FE"/><bgColor indexed="64"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFF1F5F9"/><bgColor indexed="64"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFF8FAFC"/><bgColor indexed="64"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFFFFFFF"/><bgColor indexed="64"/></patternFill></fill>
  </fills>
  <borders count="4">
    <border><left/><right/><top/><bottom/><diagonal/></border>
    <border>
      <left style="thin"><color rgb="FFE2E8F0"/></left>
      <right style="thin"><color rgb="FFE2E8F0"/></right>
      <top style="thin"><color rgb="FFE2E8F0"/></top>
      <bottom style="thin"><color rgb="FFE2E8F0"/></bottom>
      <diagonal/>
    </border>
    <border>
      <left/><right/><top/>
      <bottom style="medium"><color rgb="FF0284C7"/></bottom>
      <diagonal/>
    </border>
    <border>
      <left style="thin"><color rgb="FFCBD5E1"/></left>
      <right style="thin"><color rgb="FFCBD5E1"/></right>
      <top style="thin"><color rgb="FFCBD5E1"/></top>
      <bottom style="thin"><color rgb="FFCBD5E1"/></bottom>
      <diagonal/>
    </border>
  </borders>
  <cellStyleXfs count="1">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0"/>
  </cellStyleXfs>
  <cellXfs count="21">
    <xf numFmtId="0" fontId="0" fillId="11" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center"/></xf>
    <xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center" indent="1"/></xf>
    <xf numFmtId="0" fontId="2" fillId="3" borderId="0" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center" indent="1"/></xf>
    <xf numFmtId="0" fontId="3" fillId="11" borderId="2" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center"/></xf>
    <xf numFmtId="0" fontId="4" fillId="4" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center"/></xf>
    <xf numFmtId="0" fontId="5" fillId="11" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center"/></xf>
    <xf numFmtId="1" fontId="5" fillId="11" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <xf numFmtId="164" fontId="5" fillId="11" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <xf numFmtId="0" fontId="6" fillId="5" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <xf numFmtId="0" fontId="7" fillId="6" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <xf numFmtId="0" fontId="8" fillId="7" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <xf numFmtId="0" fontId="9" fillId="8" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <xf numFmtId="0" fontId="10" fillId="9" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <xf numFmtId="0" fontId="11" fillId="10" borderId="3" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center" indent="1"/></xf>
    <xf numFmtId="0" fontId="12" fillId="10" borderId="3" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center" indent="1"/></xf>
    <xf numFmtId="0" fontId="12" fillId="5" borderId="3" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center" indent="1"/></xf>
    <xf numFmtId="0" fontId="12" fillId="7" borderId="3" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center" indent="1"/></xf>
    <xf numFmtId="0" fontId="0" fillId="10" borderId="3" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center" indent="1"/></xf>
    <xf numFmtId="0" fontId="0" fillId="11" borderId="0" xfId="0" applyFont="1" applyFill="1" applyBorder="1"/>
    <xf numFmtId="0" fontId="0" fillId="11" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="0" fillId="10" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center"/></xf>
  </cellXfs>
  <cellStyles count="1">
    <cellStyle name="Normal" xfId="0" builtinId="0"/>
  </cellStyles>
  <dxfs count="0"/>
  <tableStyles count="0" defaultTableStyle="TableStyleMedium2" defaultPivotStyle="PivotStyleLight16"/>
</styleSheet>`;
}

// Serializa una hoja de cálculo garantizando orden estricto de filas y columnas para OpenXML
function serializeWorksheet({
  rowsMap,
  colWidths = [],
  merges = [],
  showGridLines = true,
  freezeRow = 0,
  drawingRelId = null,
  tableRelIds = []
}) {
  const sortedRowNums = Array.from(rowsMap.keys()).sort((a, b) => a - b);
  const rowsXml = sortedRowNums
    .map((rNum) => {
      const rowObj = rowsMap.get(rNum);
      const sortedCols = Array.from(rowObj.cells.keys()).sort((a, b) => a - b);
      const cellsXml = sortedCols
        .map((cNum) => {
          const cell = rowObj.cells.get(cNum);
          const ref = cellRef(cNum, rNum);
          const styleAttr = typeof cell.s === 'number' ? ` s="${cell.s}"` : '';
          if (cell.v === null || cell.v === undefined || cell.v === '') {
            return `<c r="${ref}"${styleAttr}/>`;
          }
          if (typeof cell.v === 'number' && Number.isFinite(cell.v)) {
            return `<c r="${ref}"${styleAttr}><v>${cell.v}</v></c>`;
          }
          return `<c r="${ref}"${styleAttr} t="inlineStr"><is><t xml:space="preserve">${xmlEsc(cell.v)}</t></is></c>`;
        })
        .join('');
      const htAttr = rowObj.height ? ` ht="${rowObj.height}" customHeight="1"` : '';
      return `<row r="${rNum}"${htAttr}>${cellsXml}</row>`;
    })
    .join('');

  const colsXml = colWidths.length
    ? `<cols>${colWidths
        .map((w, idx) => `<col min="${idx + 1}" max="${idx + 1}" width="${w}" customWidth="1"/>`)
        .join('')}</cols>`
    : '';

  const paneXml =
    freezeRow > 0
      ? `<pane ySplit="${freezeRow}" topLeftCell="A${freezeRow + 1}" activePane="bottomLeft" state="frozen"/><selection pane="bottomLeft" activeCell="A${freezeRow + 1}" sqref="A${freezeRow + 1}"/>`
      : '';

  const mergesXml = merges.length
    ? `<mergeCells count="${merges.length}">${merges.map((m) => `<mergeCell ref="${m}"/>`).join('')}</mergeCells>`
    : '';

  const drawingXml = drawingRelId ? `<drawing r:id="${drawingRelId}"/>` : '';
  const tablesXml = tableRelIds.length
    ? `<tableParts count="${tableRelIds.length}">${tableRelIds
        .map((id) => `<tablePart r:id="${id}"/>`)
        .join('')}</tableParts>`
    : '';

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>
  <sheetViews>
    <sheetView workbookViewId="0" showGridLines="${showGridLines ? 1 : 0}">${paneXml}</sheetView>
  </sheetViews>
  <sheetFormatPr defaultRowHeight="21"/>
  ${colsXml}
  <sheetData>${rowsXml}</sheetData>
  ${mergesXml}
  <pageMargins left="0.45" right="0.45" top="0.5" bottom="0.5" header="0.3" footer="0.3"/>
  <pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="0"/>
  ${drawingXml}
  ${tablesXml}
</worksheet>`;
}

function createSheetBuilder() {
  const rowsMap = new Map();
  const merges = [];

  const ensureRow = (r, height) => {
    if (!rowsMap.has(r)) {
      rowsMap.set(r, { height: height || null, cells: new Map() });
    } else if (height) {
      rowsMap.get(r).height = height;
    }
    return rowsMap.get(r);
  };

  const setCell = (r, c, v, s = S.TEXT, height) => {
    const row = ensureRow(r, height);
    row.cells.set(c, { v, s });
  };

  const setMergedRange = (r1, c1, r2, c2, v, s, height) => {
    for (let r = r1; r <= r2; r += 1) {
      for (let c = c1; c <= c2; c += 1) {
        setCell(r, c, r === r1 && c === c1 ? v : '', s, r === r1 ? height : undefined);
      }
    }
    if (r1 !== r2 || c1 !== c2) {
      merges.push(`${cellRef(c1, r1)}:${cellRef(c2, r2)}`);
    }
  };

  const addBanner = (title, subtitle, maxCol) => {
    setMergedRange(1, 1, 1, maxCol, title, S.BANNER_TITLE, 32);
    setMergedRange(2, 1, 2, maxCol, subtitle, S.BANNER_SUB, 22);
  };

  return { rowsMap, merges, setCell, setMergedRange, addBanner };
}

function buildTableXml({ id, name, ref, headers }) {
  const colsXml = headers
    .map((h, i) => `<tableColumn id="${i + 1}" name="${xmlEsc(h)}"/>`)
    .join('');
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<table xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" id="${id}" name="${name}" displayName="${name}" ref="${ref}" totalsRowShown="0">
  <autoFilter ref="${ref}"/>
  <tableColumns count="${headers.length}">${colsXml}</tableColumns>
  <tableStyleInfo name="TableStyleMedium2" showFirstColumn="0" showLastColumn="0" showRowStripes="1" showColumnStripes="0"/>
</table>`;
}

// Gráfico nativo Excel de barras/columnas (DrawingML Chart)
function buildBarChartXml({
  title,
  barDir = 'col',
  seriesName,
  catFormula,
  valFormula,
  categories,
  values,
  barColor = '0284C7',
  pointColors = null,
  catAxisId = 101,
  valAxisId = 102
}) {
  const catPts = categories
    .map((c, idx) => `<c:pt idx="${idx}"><c:v>${xmlEsc(c)}</c:v></c:pt>`)
    .join('');
  const valPts = values
    .map((v, idx) => `<c:pt idx="${idx}"><c:v>${Number(v) || 0}</c:v></c:pt>`)
    .join('');

  const customPointsXml = Array.isArray(pointColors)
    ? pointColors
        .map(
          (hex, idx) =>
            `<c:dPt><c:idx val="${idx}"/><c:invertIfNegative val="0"/><c:spPr><a:solidFill><a:srgbClr val="${hex}"/></a:solidFill></c:spPr></c:dPt>`
        )
        .join('')
    : '';

  const catAxPos = barDir === 'bar' ? 'l' : 'b';
  const valAxPos = barDir === 'bar' ? 'b' : 'l';

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<c:chartSpace xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <c:roundedCorners val="1"/>
  <c:chart>
    <c:title>
      <c:tx>
        <c:rich>
          <a:bodyPr/>
          <a:lstStyle/>
          <a:p>
            <a:pPr><a:defRPr sz="1100" b="1"><a:solidFill><a:srgbClr val="0B1F35"/></a:solidFill></a:defRPr></a:pPr>
            <a:r><a:rPr lang="es-PE" sz="1100" b="1"><a:solidFill><a:srgbClr val="0B1F35"/></a:solidFill></a:rPr><a:t>${xmlEsc(title)}</a:t></a:r>
          </a:p>
        </c:rich>
      </c:tx>
      <c:overlay val="0"/>
    </c:title>
    <c:autoTitleDeleted val="0"/>
    <c:plotArea>
      <c:layout/>
      <c:barChart>
        <c:barDir val="${barDir}"/>
        <c:grouping val="clustered"/>
        <c:varyColors val="0"/>
        <c:ser>
          <c:idx val="0"/>
          <c:order val="0"/>
          <c:tx><c:v>${xmlEsc(seriesName)}</c:v></c:tx>
          <c:spPr><a:solidFill><a:srgbClr val="${barColor}"/></a:solidFill></c:spPr>
          <c:invertIfNegative val="0"/>
          ${customPointsXml}
          <c:cat>
            <c:strRef>
              <c:f>${catFormula}</c:f>
              <c:strCache>
                <c:ptCount val="${categories.length}"/>
                ${catPts}
              </c:strCache>
            </c:strRef>
          </c:cat>
          <c:val>
            <c:numRef>
              <c:f>${valFormula}</c:f>
              <c:numCache>
                <c:formatCode>0</c:formatCode>
                <c:ptCount val="${values.length}"/>
                ${valPts}
              </c:numCache>
            </c:numRef>
          </c:val>
        </c:ser>
        <c:dLbls>
          <c:showLegendKey val="0"/>
          <c:showVal val="1"/>
          <c:showCatName val="0"/>
          <c:showSerName val="0"/>
          <c:showPercent val="0"/>
          <c:showBubbleSize val="0"/>
        </c:dLbls>
        <c:gapWidth val="140"/>
        <c:axId val="${catAxisId}"/>
        <c:axId val="${valAxisId}"/>
      </c:barChart>
      <c:catAx>
        <c:axId val="${catAxisId}"/>
        <c:scaling><c:orientation val="minMax"/></c:scaling>
        <c:delete val="0"/>
        <c:axPos val="${catAxPos}"/>
        <c:majorTickMark val="none"/>
        <c:minorTickMark val="none"/>
        <c:tickLblPos val="nextTo"/>
        <c:crossAx val="${valAxisId}"/>
        <c:crosses val="autoZero"/>
        <c:auto val="1"/>
        <c:lblAlgn val="ctr"/>
        <c:lblOffset val="100"/>
      </c:catAx>
      <c:valAx>
        <c:axId val="${valAxisId}"/>
        <c:scaling><c:orientation val="minMax"/></c:scaling>
        <c:delete val="0"/>
        <c:axPos val="${valAxPos}"/>
        <c:majorGridlines><c:spPr><a:ln w="9525"><a:solidFill><a:srgbClr val="E2E8F0"/></a:solidFill></a:ln></c:spPr></c:majorGridlines>
        <c:numFmt formatCode="0" sourceLinked="0"/>
        <c:majorTickMark val="none"/>
        <c:minorTickMark val="none"/>
        <c:tickLblPos val="nextTo"/>
        <c:crossAx val="${catAxisId}"/>
        <c:crosses val="autoZero"/>
        <c:crossBetween val="between"/>
      </c:valAx>
    </c:plotArea>
    <c:plotVisOnly val="1"/>
    <c:dispBlanksAs val="gap"/>
  </c:chart>
  <c:spPr>
    <a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill>
    <a:ln w="9525"><a:solidFill><a:srgbClr val="CBD5E1"/></a:solidFill></a:ln>
  </c:spPr>
</c:chartSpace>`;
}

// Gráfico nativo Excel de anillo (Doughnut) para prioridades P1-P4
function buildDoughnutChartXml({ title, catFormula, valFormula, categories, values, sliceColors }) {
  const catPts = categories
    .map((c, idx) => `<c:pt idx="${idx}"><c:v>${xmlEsc(c)}</c:v></c:pt>`)
    .join('');
  const valPts = values
    .map((v, idx) => `<c:pt idx="${idx}"><c:v>${Number(v) || 0}</c:v></c:pt>`)
    .join('');
  const dPts = sliceColors
    .map(
      (hex, idx) =>
        `<c:dPt><c:idx val="${idx}"/><c:bubble3D val="0"/><c:spPr><a:solidFill><a:srgbClr val="${hex}"/></a:solidFill></c:spPr></c:dPt>`
    )
    .join('');

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<c:chartSpace xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <c:roundedCorners val="1"/>
  <c:chart>
    <c:title>
      <c:tx>
        <c:rich>
          <a:bodyPr/>
          <a:lstStyle/>
          <a:p>
            <a:pPr><a:defRPr sz="1100" b="1"><a:solidFill><a:srgbClr val="0B1F35"/></a:solidFill></a:defRPr></a:pPr>
            <a:r><a:rPr lang="es-PE" sz="1100" b="1"><a:solidFill><a:srgbClr val="0B1F35"/></a:solidFill></a:rPr><a:t>${xmlEsc(title)}</a:t></a:r>
          </a:p>
        </c:rich>
      </c:tx>
      <c:overlay val="0"/>
    </c:title>
    <c:autoTitleDeleted val="0"/>
    <c:plotArea>
      <c:layout/>
      <c:doughnutChart>
        <c:varyColors val="1"/>
        <c:ser>
          <c:idx val="0"/>
          <c:order val="0"/>
          <c:tx><c:v>Prioridad SLA</c:v></c:tx>
          ${dPts}
          <c:cat>
            <c:strRef>
              <c:f>${catFormula}</c:f>
              <c:strCache>
                <c:ptCount val="${categories.length}"/>
                ${catPts}
              </c:strCache>
            </c:strRef>
          </c:cat>
          <c:val>
            <c:numRef>
              <c:f>${valFormula}</c:f>
              <c:numCache>
                <c:formatCode>0</c:formatCode>
                <c:ptCount val="${values.length}"/>
                ${valPts}
              </c:numCache>
            </c:numRef>
          </c:val>
        </c:ser>
        <c:dLbls>
          <c:showLegendKey val="0"/>
          <c:showVal val="1"/>
          <c:showCatName val="0"/>
          <c:showSerName val="0"/>
          <c:showPercent val="0"/>
          <c:showBubbleSize val="0"/>
        </c:dLbls>
        <c:firstSliceAng val="0"/>
        <c:holeSize val="55"/>
      </c:doughnutChart>
    </c:plotArea>
    <c:legend>
      <c:legendPos val="b"/>
      <c:overlay val="0"/>
    </c:legend>
    <c:plotVisOnly val="1"/>
    <c:dispBlanksAs val="gap"/>
  </c:chart>
  <c:spPr>
    <a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill>
    <a:ln w="9525"><a:solidFill><a:srgbClr val="CBD5E1"/></a:solidFill></a:ln>
  </c:spPr>
</c:chartSpace>`;
}

function buildDrawingXml() {
  const anchor = (id, name, fromCol, fromRow, toCol, toRow, rId) => `
  <xdr:twoCellAnchor>
    <xdr:from><xdr:col>${fromCol}</xdr:col><xdr:colOff>95250</xdr:colOff><xdr:row>${fromRow}</xdr:row><xdr:rowOff>47625</xdr:rowOff></xdr:from>
    <xdr:to><xdr:col>${toCol}</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>${toRow}</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:to>
    <xdr:graphicFrame macro="">
      <xdr:nvGraphicFramePr>
        <xdr:cNvPr id="${id}" name="${xmlEsc(name)}"/>
        <xdr:cNvGraphicFramePr/>
      </xdr:nvGraphicFramePr>
      <xdr:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/></xdr:xfrm>
      <a:graphic>
        <a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/chart">
          <c:chart xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart" r:id="${rId}"/>
        </a:graphicData>
      </a:graphic>
    </xdr:graphicFrame>
    <xdr:clientData/>
  </xdr:twoCellAnchor>`;

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  ${anchor(2, 'Gráfico Tickets por Estado', 5, 8, 12, 21, 'rId1')}
  ${anchor(3, 'Gráfico Prioridad SLA', 5, 22, 8, 36, 'rId2')}
  ${anchor(4, 'Gráfico Demanda por Servicio', 8, 22, 12, 36, 'rId3')}
</xdr:wsDr>`;
}

/**
 * Construye los bytes (.xlsx) del libro ejecutivo de la Clínica San José.
 * Se puede invocar desde el navegador o desde pruebas automatizadas en Node.js.
 */
export async function generateExcelWorkbookBytes({
  tickets = [],
  access = [],
  accounts = [],
  rfcs = [],
  audit = [],
  user = null,
  focusSheet = 'resumen',
  filterContext = ''
}) {
  const actorName = user?.name || 'Dirección TI';
  const actorRole = user?.role || 'Jefe de TI';
  const generatedAt = new Date().toLocaleString('es-PE');
  const subtitleBase = `Marco ITIL v3 / ITIL 4 · Ley N.° 29733 · Generado por: ${actorName} (${actorRole}) · ${generatedAt}${filterContext ? ` · Filtro: ${filterContext}` : ''}`;

  const totalTickets = tickets.length;
  const openTickets = tickets.filter((t) => !DONE_STATUSES.includes(t.status)).length;
  const doneTickets = tickets.filter((t) => DONE_STATUSES.includes(t.status)).length;
  const criticalOpen = tickets.filter((t) => t.priority === 'P1' && !DONE_STATUSES.includes(t.status)).length;

  const doneSla = tickets.map(slaInfo).filter((x) => x.done);
  const metSla = doneSla.filter((x) => !x.breached).length;
  const slaPctNum = doneSla.length ? Math.round((metSla / doneSla.length) * 100) : 100;

  const orphanAccounts = accounts.filter((a) => a.hrStatus === 'Cesado' && a.accountStatus === 'Activa').length;
  const kpis = computeITILKpis({ tickets, access, accounts, rfcs });
  const greenKpisCount = kpis.filter((k) => k.semaphore === 'green').length;

  // =========================================================================
  // HOJA 1: RESUMEN EJECUTIVO Y GRÁFICOS INTEGRADOS
  // =========================================================================
  const s1 = createSheetBuilder();
  s1.addBanner(
    'CLÍNICA SAN JOSÉ (ICA) — TABLERO EJECUTIVO DE SERVICE DESK Y CONTINUIDAD HCE',
    subtitleBase,
    12
  );

  // Tarjetas ejecutivas superiores (Filas 4 a 6)
  const cards = [
    {
      c1: 1,
      c2: 3,
      label: 'VOLUMEN DE TICKETS',
      val: `${totalTickets} registros`,
      sub: `${openTickets} en atención · ${doneTickets} cerrados`,
      valStyle: S.CARD_VAL_NEUTRAL
    },
    {
      c1: 4,
      c2: 6,
      label: 'CUMPLIMIENTO SLA GLOBAL',
      val: `${slaPctNum}%`,
      sub: `Meta institucional ≥ 90% (${greenKpisCount}/10 KPIs en meta)`,
      valStyle: slaPctNum >= 90 ? S.CARD_VAL_GREEN : S.CARD_VAL_RED
    },
    {
      c1: 7,
      c2: 9,
      label: 'INCIDENTES CRÍTICOS P1',
      val: criticalOpen === 0 ? '0 activos' : `${criticalOpen} activo(s)`,
      sub: 'Meta de resolución ≤ 2 horas (SLA-02)',
      valStyle: criticalOpen === 0 ? S.CARD_VAL_GREEN : S.CARD_VAL_RED
    },
    {
      c1: 10,
      c2: 12,
      label: 'AUDITORÍA DE CUENTAS (KPI 9)',
      val: orphanAccounts === 0 ? '0 brechas' : `${orphanAccounts} alerta(s)`,
      sub: 'Excolaboradores con cuenta activa (Meta: 0)',
      valStyle: orphanAccounts === 0 ? S.CARD_VAL_GREEN : S.CARD_VAL_RED
    }
  ];

  for (const card of cards) {
    s1.setMergedRange(4, card.c1, 4, card.c2, card.label, S.CARD_LABEL, 20);
    s1.setMergedRange(5, card.c1, 5, card.c2, card.val, card.valStyle, 29);
    s1.setMergedRange(6, card.c1, 6, card.c2, card.sub, S.CARD_SUB, 19);
  }

  // Bloque 1 en Resumen (Filas 9 a 17, Columnas A-D): Tickets por Estado
  s1.setMergedRange(8, 1, 8, 4, '1. DISTRIBUCIÓN POR ESTADO DEL FLUJO', S.SECTION_HEAD, 24);
  ['Estado del Ticket', 'Tickets', '% Total', 'Proporción Visual'].forEach((h, i) => {
    s1.setCell(9, i + 1, h, S.TABLE_HEAD, 22);
  });

  const statusRows = TICKET_STATUSES.map((st) => {
    const count = tickets.filter((t) => t.status === st).length;
    const ratio = totalTickets ? count / totalTickets : 0;
    return { st, count, ratio };
  });

  statusRows.forEach((item, idx) => {
    const r = 10 + idx; // Filas 10..16
    s1.setCell(r, 1, item.st, S.CODE_BOLD, 20);
    s1.setCell(r, 2, item.count, S.NUM_CENTER);
    s1.setCell(r, 3, item.ratio, S.PCT_CENTER);
    s1.setCell(r, 4, progressBar(item.ratio * 100, 8), S.TEXT);
  });

  // Bloque 2 en Resumen (Filas 19 a 24, Columnas A-D): Tickets por Prioridad SLA
  s1.setMergedRange(18, 1, 18, 4, '2. MATRIZ DE PRIORIDAD Y PLAZOS SLA', S.SECTION_HEAD, 24);
  ['Nivel Prioridad', 'Tickets', '% Total', 'Plazo Máximo SLA'].forEach((h, i) => {
    s1.setCell(19, i + 1, h, S.TABLE_HEAD, 22);
  });

  const priorities = [
    { code: 'P1', label: 'P1 Crítica', badge: S.BADGE_RED, hex: 'DC2626', target: 'Resp ≤ 15m · Resol ≤ 2h' },
    { code: 'P2', label: 'P2 Alta', badge: S.BADGE_AMBER, hex: 'F59E0B', target: 'Resp ≤ 30m · Resol ≤ 4h' },
    { code: 'P3', label: 'P3 Media', badge: S.BADGE_BLUE, hex: '0284C7', target: 'Resp ≤ 4h · Resol ≤ 24h' },
    { code: 'P4', label: 'P4 Baja', badge: S.BADGE_GRAY, hex: '64748B', target: 'Resp ≤ 8h · Resol ≤ 72h' }
  ];

  const prioValues = [];
  priorities.forEach((p, idx) => {
    const r = 20 + idx; // Filas 20..23
    const count = tickets.filter((t) => t.priority === p.code).length;
    const ratio = totalTickets ? count / totalTickets : 0;
    prioValues.push(count);
    s1.setCell(r, 1, p.label, p.badge, 21);
    s1.setCell(r, 2, count, S.NUM_CENTER);
    s1.setCell(r, 3, ratio, S.PCT_CENTER);
    s1.setCell(r, 4, p.target, S.TEXT);
  });

  // Bloque 3 en Resumen (Filas 26+, Columnas A-D): Demanda por Servicio / Categoría
  s1.setMergedRange(25, 1, 25, 4, '3. DEMANDA POR SERVICIO / CATEGORÍA', S.SECTION_HEAD, 24);
  ['Servicio / Categoría', 'Tickets', '% Carga', 'Diagnóstico'].forEach((h, i) => {
    s1.setCell(26, i + 1, h, S.TABLE_HEAD, 22);
  });

  const catMap = {};
  tickets.forEach((t) => {
    const cat = t.category || 'General';
    catMap[cat] = (catMap[cat] || 0) + 1;
  });
  const catEntries = Object.entries(catMap).sort((a, b) => b[1] - a[1]);
  if (!catEntries.length) {
    catEntries.push(['Sin registros', 0]);
  }

  catEntries.forEach(([cat, count], idx) => {
    const r = 27 + idx;
    const ratio = totalTickets ? count / totalTickets : 0;
    const diag = count >= 3 ? 'Alta demanda (Evaluar RCA)' : 'Demanda controlada';
    s1.setCell(r, 1, cat, S.CODE_BOLD, 20);
    s1.setCell(r, 2, count, S.NUM_CENTER);
    s1.setCell(r, 3, ratio, S.PCT_CENTER);
    s1.setCell(r, 4, diag, count >= 3 ? S.BADGE_AMBER : S.BADGE_GREEN);
  });

  const catEndRow = 26 + catEntries.length;

  // Construcción de los 3 gráficos nativos vinculados a las celdas de Hoja 1
  const chart1Xml = buildBarChartXml({
    title: 'Tickets por Estado del Flujo Operativo',
    barDir: 'col',
    seriesName: 'Tickets',
    catFormula: `'Resumen y Gráficos'!$A$10:$A$16`,
    valFormula: `'Resumen y Gráficos'!$B$10:$B$16`,
    categories: statusRows.map((x) => x.st),
    values: statusRows.map((x) => x.count),
    barColor: '0284C7',
    pointColors: ['0284C7', '38BDF8', 'F59E0B', '94A3B8', '7C3AED', '10B981', '059669'],
    catAxisId: 101,
    valAxisId: 102
  });

  const chart2Xml = buildDoughnutChartXml({
    title: 'Distribución por Prioridad SLA',
    catFormula: `'Resumen y Gráficos'!$A$20:$A$23`,
    valFormula: `'Resumen y Gráficos'!$B$20:$B$23`,
    categories: priorities.map((p) => p.label),
    values: prioValues,
    sliceColors: priorities.map((p) => p.hex)
  });

  const chart3Xml = buildBarChartXml({
    title: 'Carga Operativa por Categoría TI',
    barDir: 'bar',
    seriesName: 'Tickets',
    catFormula: `'Resumen y Gráficos'!$A$27:$A$${catEndRow}`,
    valFormula: `'Resumen y Gráficos'!$B$27:$B$${catEndRow}`,
    categories: catEntries.map(([c]) => c),
    values: catEntries.map(([, n]) => n),
    barColor: '0EA5E9',
    catAxisId: 301,
    valAxisId: 302
  });

  const sheet1Xml = serializeWorksheet({
    rowsMap: s1.rowsMap,
    merges: s1.merges,
    colWidths: [24, 11, 11, 26, 3, 13, 13, 13, 13, 13, 13, 13],
    showGridLines: false,
    drawingRelId: 'rId1'
  });

  // =========================================================================
  // HOJA 2: SEMÁFORO OFICIAL DE LOS 10 KPIs ITIL (Tabla nativa con filtros)
  // =========================================================================
  const s2 = createSheetBuilder();
  const kpiHeaders = [
    'Código',
    'Indicador Oficial ITIL',
    'Valor Actual',
    'Meta Acordada',
    'Estado Semáforo',
    'Responsable',
    'Detalle y Criterio de Evaluación'
  ];
  s2.addBanner(
    'TABLERO OFICIAL DE LOS 10 INDICADORES CLAVE DE GESTIÓN TI (KPI 01 – KPI 10)',
    `Lectura de Semáforo: Verde (En meta) · Ámbar (En observación) · Rojo (Requiere acción correctiva PDCA) · ${generatedAt}`,
    kpiHeaders.length
  );

  kpiHeaders.forEach((h, i) => s2.setCell(4, i + 1, h, S.TABLE_HEAD, 24));

  kpis.forEach((k, idx) => {
    const r = 5 + idx;
    const semMap = {
      green: { text: '● EN META', style: S.BADGE_GREEN },
      amber: { text: '● EN OBSERVACIÓN', style: S.BADGE_AMBER },
      red: { text: '● FUERA DE META', style: S.BADGE_RED }
    };
    const sem = semMap[k.semaphore] || semMap.green;
    s2.setCell(r, 1, k.code, S.CODE_BOLD, 23);
    s2.setCell(r, 2, k.name, S.CODE_BOLD);
    s2.setCell(r, 3, k.value, S.NUM_CENTER);
    s2.setCell(r, 4, k.target, S.TEXT);
    s2.setCell(r, 5, sem.text, sem.style);
    s2.setCell(r, 6, k.owner, S.TEXT);
    s2.setCell(r, 7, k.note, S.WRAP_TEXT);
  });

  const kpiEndRow = 4 + Math.max(1, kpis.length);
  const table1Xml = buildTableXml({
    id: 1,
    name: 'TablaKPIs',
    ref: `A4:G${kpiEndRow}`,
    headers: kpiHeaders
  });

  const sheet2Xml = serializeWorksheet({
    rowsMap: s2.rowsMap,
    merges: s2.merges,
    colWidths: [12, 38, 16, 22, 20, 20, 44],
    showGridLines: true,
    freezeRow: 4,
    tableRelIds: ['rId1']
  });

  // =========================================================================
  // HOJA 3: REGISTRO DE TICKETS DE MESA DE AYUDA (Tabla nativa con filtros)
  // =========================================================================
  const s3 = createSheetBuilder();
  const ticketHeaders = [
    'Código',
    'Tipo',
    'Prioridad',
    'Estado Actual',
    'Control SLA',
    'Detalle Plazo',
    'Categoría',
    'Subcategoría',
    'Asunto del Requerimiento',
    'Área Clínica',
    'Solicitante',
    'Nivel',
    'Responsable Asignado',
    'Fecha Registro',
    'CSAT'
  ];
  s3.addBanner(
    'REGISTRO ESTRUCTURADO DE TICKETS — MESA DE AYUDA (SPOC)',
    subtitleBase,
    ticketHeaders.length
  );

  ticketHeaders.forEach((h, i) => s3.setCell(4, i + 1, h, S.TABLE_HEAD, 24));

  if (tickets.length === 0) {
    s3.setCell(5, 1, 'SIN-DATOS', S.TEXT, 22);
    for (let c = 2; c <= ticketHeaders.length; c += 1) {
      s3.setCell(5, c, c === 9 ? 'No hay tickets para los filtros actuales' : '—', S.TEXT);
    }
  } else {
    tickets.forEach((t, idx) => {
      const r = 5 + idx;
      const sla = slaInfo(t);
      const prioStyle =
        t.priority === 'P1'
          ? S.BADGE_RED
          : t.priority === 'P2'
            ? S.BADGE_AMBER
            : t.priority === 'P3'
              ? S.BADGE_BLUE
              : S.BADGE_GRAY;
      const slaStyle =
        sla.tone === 'red' ? S.BADGE_RED : sla.tone === 'orange' ? S.BADGE_AMBER : S.BADGE_GREEN;
      const statusStyle = DONE_STATUSES.includes(t.status)
        ? S.BADGE_GREEN
        : t.status === 'Escalado'
          ? S.BADGE_AMBER
          : S.BADGE_BLUE;

      s3.setCell(r, 1, t.id, S.CODE_BOLD, 22);
      s3.setCell(r, 2, t.type, S.TEXT);
      s3.setCell(r, 3, `${t.priority} (${SLA_RULES[t.priority]?.resolutionHours || 24}h)`, prioStyle);
      s3.setCell(r, 4, t.status, statusStyle);
      s3.setCell(r, 5, sla.label, slaStyle);
      s3.setCell(r, 6, sla.detail, S.TEXT);
      s3.setCell(r, 7, t.category, S.TEXT);
      s3.setCell(r, 8, t.subcategory || 'General', S.TEXT);
      s3.setCell(r, 9, t.title, S.WRAP_TEXT);
      s3.setCell(r, 10, t.area || 'Clínica San José', S.TEXT);
      s3.setCell(r, 11, t.user, S.TEXT);
      s3.setCell(r, 12, t.supportLevel || 'N1', S.NUM_CENTER);
      s3.setCell(r, 13, t.assignee, S.TEXT);
      s3.setCell(r, 14, t.created, S.TEXT);
      s3.setCell(r, 15, t.satisfaction ? `${t.satisfaction}/5 ★` : 'Pendiente', S.NUM_CENTER);
    });
  }

  const ticketEndRow = 4 + Math.max(1, tickets.length);
  const table2Xml = buildTableXml({
    id: 2,
    name: 'TablaTickets',
    ref: `A4:O${ticketEndRow}`,
    headers: ticketHeaders
  });

  const sheet3Xml = serializeWorksheet({
    rowsMap: s3.rowsMap,
    merges: s3.merges,
    colWidths: [15, 13, 14, 15, 18, 18, 18, 26, 42, 22, 22, 9, 25, 18, 12],
    showGridLines: true,
    freezeRow: 4,
    tableRelIds: ['rId1']
  });

  // =========================================================================
  // HOJA 4: GESTIÓN DE ACCESOS (IAM) Y AUDITORÍA DE CUENTAS (KPI 9)
  // =========================================================================
  const s4 = createSheetBuilder();
  const accessHeaders = [
    'Código',
    'Fecha',
    'Tipo Operación',
    'Colaborador Beneficiario',
    'Área Destino',
    'Sistema Requerido',
    'Perfil RBAC',
    'Prioridad',
    'Estado Solicitud',
    'Solicitante',
    'Justificación / Sustento RR.HH.'
  ];
  s4.addBanner(
    'GESTIÓN DE ACCESOS E IDENTIDADES (IAM · SLA-01) Y AUDITORÍA LEY N.° 29733',
    subtitleBase,
    accessHeaders.length
  );

  accessHeaders.forEach((h, i) => s4.setCell(4, i + 1, h, S.TABLE_HEAD, 24));

  if (access.length === 0) {
    s4.setCell(5, 1, 'SIN-ACCESOS', S.TEXT, 22);
    for (let c = 2; c <= accessHeaders.length; c += 1) {
      s4.setCell(5, c, '—', S.TEXT);
    }
  } else {
    access.forEach((a, idx) => {
      const r = 5 + idx;
      const stStyle =
        a.status === 'Ejecutada' || a.status === 'Aprobada'
          ? S.BADGE_GREEN
          : a.status === 'Rechazada'
            ? S.BADGE_RED
            : S.BADGE_AMBER;
      const pStyle = a.priority === 'P1' ? S.BADGE_RED : a.priority === 'P2' ? S.BADGE_AMBER : S.BADGE_BLUE;

      s4.setCell(r, 1, a.id, S.CODE_BOLD, 22);
      s4.setCell(r, 2, a.date, S.TEXT);
      s4.setCell(r, 3, a.request, S.CODE_BOLD);
      s4.setCell(r, 4, a.person, S.TEXT);
      s4.setCell(r, 5, a.area, S.TEXT);
      s4.setCell(r, 6, a.system || 'Sistema HCE', S.TEXT);
      s4.setCell(r, 7, a.role, S.TEXT);
      s4.setCell(r, 8, a.priority, pStyle);
      s4.setCell(r, 9, a.status, stStyle);
      s4.setCell(r, 10, a.requester, S.TEXT);
      s4.setCell(r, 11, a.justification || '—', S.WRAP_TEXT);
    });
  }

  const accessEndRow = 4 + Math.max(1, access.length);
  const table3Xml = buildTableXml({
    id: 3,
    name: 'TablaAccesos',
    ref: `A4:K${accessEndRow}`,
    headers: accessHeaders
  });

  // Segunda tabla estructurada en Hoja 4: Cruce de Cuentas vs Planilla RR.HH. (KPI 9)
  const accStartTitleRow = accessEndRow + 3;
  const accHeaderRow = accStartTitleRow + 1;
  const accountHeaders = [
    'ID Cuenta',
    'Titular de Credencial',
    'Área Asignada',
    'Sistema / Alcance',
    'Estado Planilla RR.HH.',
    'Estado Credencial TI',
    'Diagnóstico KPI 9',
    'Última Auditoría'
  ];

  s4.setMergedRange(
    accStartTitleRow,
    1,
    accStartTitleRow,
    accountHeaders.length,
    'AUDITORÍA MENSUAL DE CUENTAS ACTIVAS VS. PLANILLA RR.HH. (META KPI 9: 0 CUENTAS HUÉRFANAS)',
    S.SECTION_HEAD,
    25
  );

  accountHeaders.forEach((h, i) => s4.setCell(accHeaderRow, i + 1, h, S.TABLE_HEAD, 23));

  if (accounts.length === 0) {
    s4.setCell(accHeaderRow + 1, 1, 'SIN-CUENTAS', S.TEXT, 22);
    for (let c = 2; c <= accountHeaders.length; c += 1) {
      s4.setCell(accHeaderRow + 1, c, '—', S.TEXT);
    }
  } else {
    accounts.forEach((acc, idx) => {
      const r = accHeaderRow + 1 + idx;
      const isOrphan = acc.hrStatus === 'Cesado' && acc.accountStatus === 'Activa';
      s4.setCell(r, 1, acc.id, S.CODE_BOLD, 22);
      s4.setCell(r, 2, acc.person, S.TEXT);
      s4.setCell(r, 3, acc.area, S.TEXT);
      s4.setCell(r, 4, acc.system, S.TEXT);
      s4.setCell(r, 5, acc.hrStatus, acc.hrStatus === 'Vigente' ? S.BADGE_GREEN : S.BADGE_GRAY);
      s4.setCell(r, 6, acc.accountStatus, isOrphan ? S.BADGE_RED : S.BADGE_BLUE);
      s4.setCell(
        r,
        7,
        isOrphan ? '● RIESGO CRÍTICO: REVOCAR BAJA' : '● CONFORME LEY 29733',
        isOrphan ? S.BADGE_RED : S.BADGE_GREEN
      );
      s4.setCell(r, 8, acc.lastAudit, S.TEXT);
    });
  }

  const accEndRow = accHeaderRow + Math.max(1, accounts.length);
  const table4Xml = buildTableXml({
    id: 4,
    name: 'TablaCuentasKPI9',
    ref: `A${accHeaderRow}:H${accEndRow}`,
    headers: accountHeaders
  });

  const sheet4Xml = serializeWorksheet({
    rowsMap: s4.rowsMap,
    merges: s4.merges,
    colWidths: [13, 14, 24, 26, 24, 26, 18, 16, 17, 22, 42],
    showGridLines: true,
    freezeRow: 4,
    tableRelIds: ['rId1', 'rId2']
  });

  // =========================================================================
  // HOJA 5: BITÁCORA INMUTABLE DE AUDITORÍA (Tabla nativa con filtros)
  // =========================================================================
  const s5 = createSheetBuilder();
  const auditHeaders = ['N.° Evento', 'Fecha y Hora Exacta', 'Usuario / Actor Responsable', 'Acción Auditada en el Portal'];
  s5.addBanner(
    'BITÁCORA DE AUDITORÍA Y TRAZABILIDAD DE OPERACIONES TI (GOBERNANZA COBIT)',
    subtitleBase,
    auditHeaders.length
  );

  auditHeaders.forEach((h, i) => s5.setCell(4, i + 1, h, S.TABLE_HEAD, 24));

  if (audit.length === 0) {
    s5.setCell(5, 1, 1, S.NUM_CENTER, 22);
    s5.setCell(5, 2, generatedAt, S.TEXT);
    s5.setCell(5, 3, 'Sistema', S.TEXT);
    s5.setCell(5, 4, 'Sin eventos en el filtro seleccionado', S.TEXT);
  } else {
    audit.forEach((entry, idx) => {
      const r = 5 + idx;
      s5.setCell(r, 1, idx + 1, S.NUM_CENTER, 21);
      s5.setCell(r, 2, entry.date, S.TEXT);
      s5.setCell(r, 3, entry.who, S.CODE_BOLD);
      s5.setCell(r, 4, entry.action.trim(), S.WRAP_TEXT);
    });
  }

  const auditEndRow = 4 + Math.max(1, audit.length);
  const table5Xml = buildTableXml({
    id: 5,
    name: 'TablaAuditoria',
    ref: `A4:D${auditEndRow}`,
    headers: auditHeaders
  });

  const sheet5Xml = serializeWorksheet({
    rowsMap: s5.rowsMap,
    merges: s5.merges,
    colWidths: [13, 22, 26, 68],
    showGridLines: true,
    freezeRow: 4,
    tableRelIds: ['rId1']
  });

  // Selección de pestaña inicial al abrir Excel según el módulo desde donde exportó el usuario
  const tabMap = {
    resumen: 0,
    kpis: 1,
    tickets: 2,
    accesos: 3,
    auditoria: 4
  };
  const activeTab = tabMap[focusSheet] ?? 0;

  // =========================================================================
  // ARCHIVOS DE PAQUETE OPENXML (.xlsx)
  // =========================================================================
  const contentTypesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
  <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
  <Override PartName="/xl/worksheets/sheet2.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
  <Override PartName="/xl/worksheets/sheet3.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
  <Override PartName="/xl/worksheets/sheet4.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
  <Override PartName="/xl/worksheets/sheet5.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
  <Override PartName="/xl/drawings/drawing1.xml" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/>
  <Override PartName="/xl/charts/chart1.xml" ContentType="application/vnd.openxmlformats-officedocument.drawingml.chart+xml"/>
  <Override PartName="/xl/charts/chart2.xml" ContentType="application/vnd.openxmlformats-officedocument.drawingml.chart+xml"/>
  <Override PartName="/xl/charts/chart3.xml" ContentType="application/vnd.openxmlformats-officedocument.drawingml.chart+xml"/>
  <Override PartName="/xl/tables/table1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.table+xml"/>
  <Override PartName="/xl/tables/table2.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.table+xml"/>
  <Override PartName="/xl/tables/table3.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.table+xml"/>
  <Override PartName="/xl/tables/table4.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.table+xml"/>
  <Override PartName="/xl/tables/table5.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.table+xml"/>
</Types>`;

  const rootRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`;

  const workbookXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <bookViews>
    <workbookView activeTab="${activeTab}"/>
  </bookViews>
  <sheets>
    <sheet name="Resumen y Gráficos" sheetId="1" r:id="rId1"/>
    <sheet name="Semáforo 10 KPIs" sheetId="2" r:id="rId2"/>
    <sheet name="Tickets Mesa Ayuda" sheetId="3" r:id="rId3"/>
    <sheet name="Accesos y Cuentas" sheetId="4" r:id="rId4"/>
    <sheet name="Bitácora Auditoría" sheetId="5" r:id="rId5"/>
  </sheets>
</workbook>`;

  const workbookRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet2.xml"/>
  <Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet3.xml"/>
  <Relationship Id="rId4" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet4.xml"/>
  <Relationship Id="rId5" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet5.xml"/>
  <Relationship Id="rId6" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`;

  const sheet1RelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/drawing" Target="../drawings/drawing1.xml"/>
</Relationships>`;

  const drawing1RelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/chart" Target="../charts/chart1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/chart" Target="../charts/chart2.xml"/>
  <Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/chart" Target="../charts/chart3.xml"/>
</Relationships>`;

  const sheet2RelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/table" Target="../tables/table1.xml"/>
</Relationships>`;

  const sheet3RelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/table" Target="../tables/table2.xml"/>
</Relationships>`;

  const sheet4RelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/table" Target="../tables/table3.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/table" Target="../tables/table4.xml"/>
</Relationships>`;

  const sheet5RelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/table" Target="../tables/table5.xml"/>
</Relationships>`;

  return buildZipArchive([
    { path: '[Content_Types].xml', content: contentTypesXml },
    { path: '_rels/.rels', content: rootRelsXml },
    { path: 'xl/workbook.xml', content: workbookXml },
    { path: 'xl/_rels/workbook.xml.rels', content: workbookRelsXml },
    { path: 'xl/styles.xml', content: buildStylesXml() },
    { path: 'xl/worksheets/sheet1.xml', content: sheet1Xml },
    { path: 'xl/worksheets/_rels/sheet1.xml.rels', content: sheet1RelsXml },
    { path: 'xl/worksheets/sheet2.xml', content: sheet2Xml },
    { path: 'xl/worksheets/_rels/sheet2.xml.rels', content: sheet2RelsXml },
    { path: 'xl/worksheets/sheet3.xml', content: sheet3Xml },
    { path: 'xl/worksheets/_rels/sheet3.xml.rels', content: sheet3RelsXml },
    { path: 'xl/worksheets/sheet4.xml', content: sheet4Xml },
    { path: 'xl/worksheets/_rels/sheet4.xml.rels', content: sheet4RelsXml },
    { path: 'xl/worksheets/sheet5.xml', content: sheet5Xml },
    { path: 'xl/worksheets/_rels/sheet5.xml.rels', content: sheet5RelsXml },
    { path: 'xl/drawings/drawing1.xml', content: buildDrawingXml() },
    { path: 'xl/drawings/_rels/drawing1.xml.rels', content: drawing1RelsXml },
    { path: 'xl/charts/chart1.xml', content: chart1Xml },
    { path: 'xl/charts/chart2.xml', content: chart2Xml },
    { path: 'xl/charts/chart3.xml', content: chart3Xml },
    { path: 'xl/tables/table1.xml', content: table1Xml },
    { path: 'xl/tables/table2.xml', content: table2Xml },
    { path: 'xl/tables/table3.xml', content: table3Xml },
    { path: 'xl/tables/table4.xml', content: table4Xml },
    { path: 'xl/tables/table5.xml', content: table5Xml }
  ]);
}

/**
 * Descarga en el navegador el Libro Ejecutivo Excel (.xlsx) con tablas, filtros, colores y gráficos.
 */
export async function downloadExcelReport(options) {
  const filename = options?.filename || 'Reporte-Ejecutivo-Clinica-San-Jose.xlsx';
  const safeName = filename.endsWith('.xlsx') ? filename : `${filename.replace(/\.csv$/i, '')}.xlsx`;
  const bytes = await generateExcelWorkbookBytes(options);
  const blob = new Blob([bytes], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = safeName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
