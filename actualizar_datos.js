const fs = require('node:fs');
const path = require('node:path');
const XLSX = require('xlsx');

const sourcePath = path.join(__dirname, '..', 'actividadesLideres.xlsx');
const outputPath = path.join(__dirname, 'data', 'actividades.json');
const monthKeys = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
];

function getCutoffIndex() {
  const argumentIndex = process.argv.indexOf('--corte');
  const argument = argumentIndex >= 0
    ? process.argv[argumentIndex + 1]
    : process.argv.find(value => value.startsWith('--corte='));
  if (argumentIndex >= 0 && !argument) {
    throw new Error('Indica el mes después de --corte. Ejemplo: npm run actualizar -- --corte diciembre');
  }
  if (!argument) return null;

  const month = argumentIndex >= 0 ? argument : argument.slice('--corte='.length);
  const normalized = month.trim().toLocaleLowerCase('es');
  const index = monthKeys.indexOf(normalized);
  if (index < 0) {
    throw new Error(`Mes de corte inválido: "${month}". Usa un mes completo, por ejemplo noviembre.`);
  }
  return index;
}

if (!fs.existsSync(sourcePath)) {
  throw new Error(`No se encontró el archivo fuente: ${sourcePath}`);
}

const workbook = XLSX.readFile(sourcePath, { cellText: false });
const sheet = workbook.Sheets.base;
if (!sheet) throw new Error('El archivo no contiene la hoja "base".');

const sourceRows = XLSX.utils.sheet_to_json(sheet, { defval: null });
if (!sourceRows.length) throw new Error('La hoja "base" no contiene registros.');

const records = sourceRows.map((row, index) => {
  const department = String(row.departamento || '').trim();
  const leader = String(row['líder'] || '').trim();
  const activity = String(row.actividad || '').trim();
  if (!department || !leader || !activity) {
    throw new Error(`Faltan departamento, líder o actividad en la fila ${index + 2}.`);
  }
  return {
    department,
    leader,
    activity,
    previous: Number(row['ejecutado 2025']) || 0,
    goal: Number(row['meta 2026']) || 0,
    months: Object.fromEntries(monthKeys.map(month => [month, Number(row[month]) || 0])),
  };
});

const detectedCutoffIndex = monthKeys.reduce((latest, month, index) =>
  records.some(row => row.months[month] > 0) ? index : latest, -1);
const cutoffIndex = getCutoffIndex() ?? Math.max(0, detectedCutoffIndex);
const cutoffMonth = monthKeys[Math.max(0, cutoffIndex)];
const monthLabel = cutoffMonth.charAt(0).toUpperCase() + cutoffMonth.slice(1);
const payload = {
  year: 2026,
  cutoffMonth,
  cutoffLabel: `${monthLabel} 2026`,
  records,
};

fs.writeFileSync(outputPath, `${JSON.stringify(payload)}\n`, 'utf8');
console.log(`Generados ${records.length} registros en ${outputPath} (corte: ${payload.cutoffLabel}).`);
