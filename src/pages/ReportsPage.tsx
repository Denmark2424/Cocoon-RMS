import React, { useMemo, useState } from 'react';
import { Download, FileBarChart2, Printer } from 'lucide-react';
import { useCocoon } from '../context/CocoonContext';
import { escapeCsvCell, formatPercent, formatWeight } from '../utils/formatters';

export const ReportsPage: React.FC = () => {
  const { records, availableCocoonTypes } = useCocoon();
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  const scoped = useMemo(() => {
    return records.filter((r) => {
      if (fromDate && r.record_date < fromDate) return false;
      if (toDate && r.record_date > toDate) return false;
      return true;
    });
  }, [records, fromDate, toDate]);

  const totalWeight = useMemo(
    () => scoped.reduce((sum, r) => sum + r.weight, 0),
    [scoped]
  );

  const byType = useMemo(() => {
    return availableCocoonTypes.map((type) => {
      const items = scoped.filter((r) => r.cocoon_type === type);
      const weight = items.reduce((s, r) => s + r.weight, 0);
      const gradeA = items
        .filter((r) => r.grade === 'Grade A')
        .reduce((s, r) => s + r.weight, 0);
      return {
        type,
        batches: items.length,
        weight,
        share: totalWeight > 0 ? (weight / totalWeight) * 100 : 0,
        gradeARate: weight > 0 ? (gradeA / weight) * 100 : 0,
      };
    });
  }, [availableCocoonTypes, scoped, totalWeight]);

  const byFarmer = useMemo(() => {
    const map = new Map<string, { farmer: string; batches: number; weight: number; gradeA: number }>();
    for (const r of scoped) {
      const existing = map.get(r.farmer_name) ?? {
        farmer: r.farmer_name,
        batches: 0,
        weight: 0,
        gradeA: 0,
      };
      existing.batches += 1;
      existing.weight += r.weight;
      if (r.grade === 'Grade A') existing.gradeA += r.weight;
      map.set(r.farmer_name, existing);
    }
    return Array.from(map.values()).sort((a, b) => b.weight - a.weight);
  }, [scoped]);

  const byStrain = useMemo(() => {
    const map = new Map<string, { strain: string; batches: number; weight: number }>();
    for (const r of scoped) {
      const existing = map.get(r.strain) ?? { strain: r.strain, batches: 0, weight: 0 };
      existing.batches += 1;
      existing.weight += r.weight;
      map.set(r.strain, existing);
    }
    return Array.from(map.values()).sort((a, b) => b.weight - a.weight);
  }, [scoped]);

  const downloadSummaryCsv = () => {
    const lines = [
      ['PTIR Cocoon Production Summary Report'],
      ['Total Batches', String(scoped.length)],
      ['Total Harvest Weight (kg)', totalWeight.toFixed(2)],
      [],
      ['Farmer / Rearing House', 'Batches', 'Total Weight (kg)', 'Grade A Weight (kg)'],
      ...byFarmer.map((f) => [f.farmer, f.batches, f.weight.toFixed(2), f.gradeA.toFixed(2)]),
    ];
    const csv = lines.map((r) => r.map((c) => escapeCsvCell(c)).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ptir-cocoon-report-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div>
      <div className="page-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <img src="/images.png" alt="PTIR Cocoon Logo" className="header-logo" />
          <div>
            <h1 className="page-title">Production Reports</h1>
            <p className="page-subtitle">
              Aggregated harvest yields by cocoon species, silkworm strain, and rearing house
            </p>
          </div>
        </div>

        <div className="no-print" style={{ display: 'flex', gap: 10 }}>
          <button type="button" className="btn btn-outline" onClick={downloadSummaryCsv}>
            <Download size={15} /> Export Summary CSV
          </button>
          <button type="button" className="btn btn-primary" onClick={() => window.print()}>
            <Printer size={15} /> Print Report
          </button>
        </div>
      </div>

      <div className="card card-pad no-print" style={{ marginBottom: 20 }}>
        <div style={{ display: 'flex', alignItems: 'flex-end', gap: 14, flexWrap: 'wrap' }}>
          <div className="form-field">
            <label className="form-label" htmlFor="rep-from">
              From Date
            </label>
            <input
              id="rep-from"
              type="date"
              className="text-input"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
            />
          </div>
          <div className="form-field">
            <label className="form-label" htmlFor="rep-to">
              To Date
            </label>
            <input
              id="rep-to"
              type="date"
              className="text-input"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
            />
          </div>
          {(fromDate || toDate) && (
            <button
              type="button"
              className="btn btn-outline"
              onClick={() => {
                setFromDate('');
                setToDate('');
              }}
            >
              Clear Dates
            </button>
          )}
          <div style={{ marginLeft: 'auto', fontSize: '0.9rem', color: 'var(--text-muted)' }}>
            Showing <strong>{scoped.length}</strong> batches totaling{' '}
            <strong>{formatWeight(totalWeight)}</strong>
          </div>
        </div>
      </div>

      <div className="two-col-grid">
        <div className="card card-pad">
          <h2 className="section-heading">
            <FileBarChart2 size={16} /> Yield by Cocoon Type
          </h2>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {byType.map((t) => (
              <div key={t.type}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 5 }}>
                  <span style={{ fontWeight: 600 }}>
                    {t.type} ({t.batches} lots)
                  </span>
                  <span style={{ fontWeight: 700 }}>
                    {formatWeight(t.weight)} ({formatPercent(t.share, 0)})
                  </span>
                </div>
                <div className="progress-track">
                  <div className="progress-fill" style={{ width: `${t.share}%` }} />
                </div>
                <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', marginTop: 3 }}>
                  Grade A Yield Rate: {formatPercent(t.gradeARate, 0)}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="card card-pad">
          <h2 className="section-heading">Yield by Silkworm Strain</h2>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {byStrain.map((s) => {
              const pct = totalWeight > 0 ? (s.weight / totalWeight) * 100 : 0;
              return (
                <div key={s.strain}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 5 }}>
                    <span style={{ fontWeight: 600 }}>
                      {s.strain} ({s.batches} lots)
                    </span>
                    <span style={{ fontWeight: 700 }}>
                      {formatWeight(s.weight)} ({formatPercent(pct, 0)})
                    </span>
                  </div>
                  <div className="progress-track">
                    <div
                      className="progress-fill"
                      style={{ width: `${pct}%`, background: '#1565c0' }}
                    />
                  </div>
                </div>
              );
            })}
            {byStrain.length === 0 && (
              <p style={{ color: 'var(--text-muted)' }}>No records in selected date range.</p>
            )}
          </div>
        </div>
      </div>

      <div className="card">
        <div className="table-toolbar">
          <h2 style={{ margin: 0, fontSize: '1.02rem', fontWeight: 700 }}>
            Farmer &amp; Rearing House Leaderboard
          </h2>
        </div>
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>Farmer / Rearing House</th>
                <th>Batches Logged</th>
                <th>Total Weight</th>
                <th>Grade A Weight</th>
                <th>Grade A %</th>
              </tr>
            </thead>
            <tbody>
              {byFarmer.map((f) => (
                <tr key={f.farmer}>
                  <td style={{ fontWeight: 600 }}>{f.farmer}</td>
                  <td>{f.batches}</td>
                  <td style={{ fontWeight: 700 }}>{formatWeight(f.weight)}</td>
                  <td>{formatWeight(f.gradeA)}</td>
                  <td>{formatPercent(f.weight > 0 ? (f.gradeA / f.weight) * 100 : 0, 0)}</td>
                </tr>
              ))}
              {byFarmer.length === 0 && (
                <tr>
                  <td colSpan={5} style={{ textAlign: 'center', padding: 28, color: 'var(--text-muted)' }}>
                    No rearing house data in selected range.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
