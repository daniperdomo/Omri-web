// Exporta a Excel sin dependencias: libro en formato XML de Excel (SpreadsheetML),
// con una hoja por tabla. Excel lo abre directo; los números quedan como números.
// sheets: [{ name, columns: [{ label, type?: 'number' | 'money' | 'pct' | 'text' }], rows: [[...]] }]

const escape = (value) =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

// Excel limita el nombre de la hoja a 31 caracteres y prohíbe algunos símbolos.
const sheetName = (name) => name.replace(/[\\/?*[\]:]/g, ' ').slice(0, 31);

const STYLE = { money: 'money', pct: 'pct', number: 'int' };

function cell(value, type) {
  if (value == null || value === '') return '<Cell/>';
  if (type && type !== 'text' && Number.isFinite(Number(value))) {
    return `<Cell ss:StyleID="${STYLE[type]}"><Data ss:Type="Number">${Number(value)}</Data></Cell>`;
  }
  return `<Cell><Data ss:Type="String">${escape(value)}</Data></Cell>`;
}

export function exportExcel(filename, sheets) {
  const body = sheets
    .map(({ name, columns, rows }) => {
      const head = `<Row>${columns.map((c) => `<Cell ss:StyleID="head"><Data ss:Type="String">${escape(c.label)}</Data></Cell>`).join('')}</Row>`;
      const data = rows.map((r) => `<Row>${r.map((v, i) => cell(v, columns[i]?.type)).join('')}</Row>`).join('');
      const widths = columns.map((c) => `<Column ss:Width="${c.type && c.type !== 'text' ? 90 : 170}"/>`).join('');
      return `<Worksheet ss:Name="${escape(sheetName(name))}"><Table>${widths}${head}${data}</Table></Worksheet>`;
    })
    .join('');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
<Styles>
<Style ss:ID="head"><Font ss:Bold="1"/><Interior ss:Color="#EDEDEA" ss:Pattern="Solid"/></Style>
<Style ss:ID="money"><NumberFormat ss:Format="#,##0.00"/></Style>
<Style ss:ID="pct"><NumberFormat ss:Format="0.0%"/></Style>
<Style ss:ID="int"><NumberFormat ss:Format="#,##0"/></Style>
</Styles>
${body}
</Workbook>`;

  const url = URL.createObjectURL(new Blob([xml], { type: 'application/vnd.ms-excel' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename.endsWith('.xls') ? filename : `${filename}.xls`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

