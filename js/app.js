const MONTHS = [
  { key: 'enero', label: 'Enero' },
  { key: 'febrero', label: 'Febrero' },
  { key: 'marzo', label: 'Marzo' },
  { key: 'abril', label: 'Abril' },
  { key: 'mayo', label: 'Mayo' },
  { key: 'junio', label: 'Junio' },
  { key: 'julio', label: 'Julio' },
  { key: 'agosto', label: 'Agosto' },
  { key: 'septiembre', label: 'Septiembre' },
  { key: 'octubre', label: 'Octubre' },
  { key: 'noviembre', label: 'Noviembre' },
  { key: 'diciembre', label: 'Diciembre' },
];
const COLORS = { dark: '#1a3a5c', blue: '#2563a8', lightBlue: '#4a90d9', pale: '#dde6f0' };
const numberFormat = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 0 });
const percentFormat = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 1 });
const $ = id => document.getElementById(id);
let records = [];
let cutoffIndex = 0;
let monthlyChart;
let departmentChart;
let progressChart;

document.addEventListener('DOMContentLoaded', async () => {
  try {
    const response = await fetch('data/actividades.json');
    if (!response.ok) throw new Error(`No se pudo cargar data/actividades.json (${response.status})`);
    const payload = await response.json();
    records = payload.records;
    cutoffIndex = Math.max(0, MONTHS.findIndex(month => month.key === payload.cutoffMonth));
    $('last-update-label').textContent = `Datos al: ${payload.cutoffLabel || MONTHS[cutoffIndex].label + ' 2026'}`;
    buildFilters();
    bindEvents();
    render();
    $('loading').classList.add('hidden');
  } catch (error) {
    $('loading').innerHTML = `<p class="load-error">${escapeHtml(error.message)}</p>`;
  }
});

function buildFilters() {
  fillSelect('leader-filter', records.map(row => row.leader), 'Todos los líderes');
  fillSelect('department-filter', records.map(row => row.department), 'Todos los departamentos');
  fillSelect('activity-filter', records.map(row => row.activity), 'Todas las actividades');
}

function fillSelect(id, values, allLabel) {
  const select = $(id);
  const options = [...new Set(values.filter(Boolean))].sort((a, b) => a.localeCompare(b, 'es'));
  options.forEach(value => {
    const option = document.createElement('option');
    option.value = value;
    option.textContent = value;
    select.appendChild(option);
  });
}

function bindEvents() {
  ['leader-filter', 'department-filter', 'activity-filter'].forEach(id =>
    $(id).addEventListener('change', render)
  );
  $('clear-filters').addEventListener('click', () => {
    ['leader-filter', 'department-filter', 'activity-filter', 'table-search'].forEach(id => { $(id).value = ''; });
    render();
  });
  $('table-search').addEventListener('input', renderTable);
  $('export-csv').addEventListener('click', exportCsv);
}

function selectedRecords() {
  const leader = $('leader-filter').value;
  const department = $('department-filter').value;
  const activity = $('activity-filter').value;
  return records.filter(row =>
    (!leader || row.leader === leader) &&
    (!department || row.department === department) &&
    (!activity || row.activity === activity)
  );
}

function execution(row, monthCount = cutoffIndex + 1) {
  return MONTHS.slice(0, monthCount).reduce((sum, month) => sum + (Number(row.months[month.key]) || 0), 0);
}

function averageProgress(rows, monthCount = cutoffIndex + 1) {
  const withGoal = rows.filter(row => row.goal > 0);
  if (!withGoal.length) return null;
  return withGoal.reduce((sum, row) => sum + execution(row, monthCount) / row.goal, 0) / withGoal.length * 100;
}

function render() {
  const rows = selectedRecords();
  const totalGoal = rows.reduce((sum, row) => sum + (Number(row.goal) || 0), 0);
  const totalExecution = rows.reduce((sum, row) => sum + execution(row), 0);
  const progress = averageProgress(rows);
  const expected = (cutoffIndex + 1) / 12 * 100;
  const gap = progress === null ? null : progress - expected;

  $('kpi-meta').textContent = numberFormat.format(totalGoal);
  $('kpi-execution').textContent = numberFormat.format(totalExecution);
  $('kpi-progress').textContent = formatPercent(progress);
  $('kpi-gap').textContent = formatSignedPercent(gap);
  $('kpi-gap').classList.toggle('negative', gap !== null && gap < 0);
  $('kpi-expected-foot').textContent = `${percentFormat.format(expected)}% esperado al corte`;
  $('selection-summary').textContent = `${rows.length} registros · ${rows.filter(row => row.goal > 0).length} con meta definida`;

  renderMonthlyChart(rows, totalGoal);
  renderDepartmentChart(rows, expected);
  renderProgressChart(rows, expected);
  renderTable();
}

function renderMonthlyChart(rows, totalGoal) {
  const actual = MONTHS.map((month, index) => index <= cutoffIndex
    ? rows.reduce((sum, row) => sum + (Number(row.months[month.key]) || 0), 0)
    : null);
  const expectedMonthly = MONTHS.map((_, index) => index <= cutoffIndex ? totalGoal / 12 : null);
  if (monthlyChart) monthlyChart.destroy();
  monthlyChart = new Chart($('monthly-chart'), {
    type: 'bar',
    data: {
      labels: MONTHS.map(month => month.label),
      datasets: [
        { type: 'bar', label: 'Ejecución del mes', data: actual, backgroundColor: 'rgba(74,144,217,.78)', borderRadius: 4 },
        { type: 'line', label: 'Meta mensual esperada', data: expectedMonthly, borderColor: COLORS.dark, backgroundColor: 'rgba(26,58,92,.08)', borderWidth: 2, pointRadius: 3, tension: .25 },
      ],
    },
    options: chartOptions({ stacked: false, tooltipLabel: context => `${context.dataset.label}: ${numberFormat.format(context.raw || 0)}` }),
  });
}

function renderDepartmentChart(rows, expected) {
  const departments = new Map();
  rows.forEach(row => {
    if (!departments.has(row.department)) departments.set(row.department, []);
    departments.get(row.department).push(row);
  });
  const top = [...departments.entries()]
    .map(([name, data]) => ({ name, progress: averageProgress(data), count: data.length }))
    .filter(item => item.progress !== null)
    .sort((a, b) => b.count - a.count || b.progress - a.progress)
    .slice(0, 12)
    .sort((a, b) => a.progress - b.progress);
  if (departmentChart) departmentChart.destroy();
  departmentChart = new Chart($('department-chart'), {
    type: 'bar',
    data: {
      labels: top.map(item => item.name),
      datasets: [
        { label: 'Avance promedio', data: top.map(item => item.progress), backgroundColor: 'rgba(37,99,168,.8)', borderRadius: 4 },
        { type: 'line', label: 'Avance esperado', data: top.map(() => expected), borderColor: '#c0392b', borderWidth: 2, pointRadius: 0 },
      ],
    },
    options: {
      ...chartOptions({ horizontal: true, tooltipLabel: context => `${context.dataset.label}: ${formatPercent(context.raw)}` }),
      scales: { x: { beginAtZero: true, ticks: { callback: value => `${value}%` } }, y: { ticks: { font: { size: 10 } } } },
    },
  });
}

function renderProgressChart(rows, expected) {
  const data = MONTHS.map((_, index) => index <= cutoffIndex ? averageProgress(rows, index + 1) : null);
  if (progressChart) progressChart.destroy();
  progressChart = new Chart($('progress-chart'), {
    type: 'line',
    data: {
      labels: MONTHS.map(month => month.label),
      datasets: [
        { label: 'Avance real promedio', data, borderColor: COLORS.dark, backgroundColor: 'rgba(26,58,92,.10)', borderWidth: 2.5, pointRadius: 4, tension: .3, fill: true },
        { label: 'Ritmo esperado', data: MONTHS.map((_, index) => index <= cutoffIndex ? (index + 1) / 12 * 100 : null), borderColor: '#c0392b', borderDash: [6, 5], borderWidth: 2, pointRadius: 0 },
      ],
    },
    options: chartOptions({ percentAxis: true, tooltipLabel: context => `${context.dataset.label}: ${formatPercent(context.raw)}` }),
  });
}

function chartOptions({ horizontal = false, percentAxis = false, tooltipLabel, stacked = false } = {}) {
  return {
    indexAxis: horizontal ? 'y' : 'x',
    responsive: true,
    maintainAspectRatio: false,
    interaction: { mode: 'index', intersect: false },
    plugins: {
      legend: { position: 'bottom', labels: { boxWidth: 12, font: { size: 10 } } },
      tooltip: { callbacks: { label: tooltipLabel ? context => ` ${tooltipLabel(context)}` : undefined } },
    },
    scales: {
      x: { stacked, ticks: { font: { size: 10 } } },
      y: {
        stacked,
        beginAtZero: true,
        ticks: { font: { size: 10 }, callback: percentAxis ? value => `${value}%` : value => numberFormat.format(value) },
      },
    },
  };
}

function renderTable() {
  const rows = selectedRecords();
  const query = $('table-search').value.trim().toLocaleLowerCase('es');
  const visible = rows.filter(row => [
    row.department, row.leader, row.activity,
    ...MONTHS.map(month => row.months[month.key]),
  ].join(' ').toLocaleLowerCase('es').includes(query));
  $('table-count').textContent = `Mostrando ${numberFormat.format(visible.length)} de ${numberFormat.format(rows.length)} registros`;
  $('table-head').innerHTML = `<tr>
    <th>Departamento</th><th>Líder</th><th>Actividad</th>
    <th class="numeric">Ejecutado 2025</th><th class="numeric">Meta 2026</th>
    ${MONTHS.map(month => `<th class="numeric">${month.label}</th>`).join('')}
    <th class="numeric">Ejecutado 2026</th><th class="numeric">Avance</th>
  </tr>`;
  if (!visible.length) {
    $('table-body').innerHTML = `<tr><td class="empty-row" colspan="${5 + MONTHS.length + 2}">No hay registros para mostrar.</td></tr>`;
    return;
  }
  $('table-body').innerHTML = visible.map(row => {
    const done = execution(row);
    const progress = row.goal > 0 ? done / row.goal * 100 : null;
    return `<tr>
      <td>${escapeHtml(row.department)}</td>
      <td>${escapeHtml(row.leader)}</td>
      <td>${escapeHtml(row.activity)}</td>
      <td class="numeric">${numberFormat.format(row.previous || 0)}</td>
      <td class="numeric">${numberFormat.format(row.goal || 0)}</td>
      ${MONTHS.map(month => `<td class="numeric">${numberFormat.format(row.months[month.key] || 0)}</td>`).join('')}
      <td class="numeric">${numberFormat.format(done)}</td>
      <td class="numeric progress-cell">${formatPercent(progress)}</td>
    </tr>`;
  }).join('');
}

function exportCsv() {
  const rows = selectedRecords();
  const headers = ['Departamento', 'Líder', 'Actividad', 'Ejecutado 2025', 'Meta 2026', ...MONTHS.map(month => month.label), 'Ejecutado 2026', 'Avance'];
  const csvRows = rows.map(row => [
    row.department, row.leader, row.activity, row.previous || 0, row.goal || 0,
    ...MONTHS.map(month => row.months[month.key] || 0),
    execution(row), row.goal > 0 ? `${(execution(row) / row.goal * 100).toFixed(1)}%` : 'Sin meta',
  ]);
  const csv = [headers, ...csvRows].map(row => row.map(csvValue).join(';')).join('\r\n');
  const blob = new Blob(['\ufeff', csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'avance-actividades-2026.csv';
  link.click();
  URL.revokeObjectURL(url);
}

function csvValue(value) {
  return `"${String(value ?? '').replace(/"/g, '""')}"`;
}

function formatPercent(value) {
  return value === null || !Number.isFinite(value) ? '—' : `${percentFormat.format(value)}%`;
}

function formatSignedPercent(value) {
  if (value === null || !Number.isFinite(value)) return '—';
  const prefix = value > 0 ? '+' : '';
  return `${prefix}${percentFormat.format(value)} pp`;
}

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[char]);
}
