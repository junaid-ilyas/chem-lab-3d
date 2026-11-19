import { LabRunRecord } from './apiClient';
import { sanitizeExportCell } from './dataExport';

export function generateRunsCsv(runs: LabRunRecord[]): string {
  const escape = (val: string) => `"${sanitizeExportCell(val).replace(/"/g, '""')}"`;
  const header = ['Created', 'Experiment', 'Mode', 'Title', 'Score', 'Integrity', 'Summary'];
  const rows = runs.map((run) =>
    [
      escape(run.createdAt),
      escape(run.experiment),
      escape(run.mode),
      escape(run.title),
      run.score !== undefined ? String(run.score) : '',
      run.integrityScore !== undefined ? String(run.integrityScore) : '',
      escape(run.summary),
    ].join(',')
  );
  return [header.join(','), ...rows].join('\n');
}

export function exportRunsToCsv(runs: LabRunRecord[]): void {
  if (runs.length === 0) return;
  const csv = generateRunsCsv(runs);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `chemlab_saved_runs_${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export function createDemoCredentials(): { name: string; email: string; password: string } {
  const tag = Math.floor(1000 + Math.random() * 9000);
  return {
    name: 'Alex Student',
    email: `alex.student.${tag}@chemlab.test`,
    password: 'ChemLab2026!',
  };
}
