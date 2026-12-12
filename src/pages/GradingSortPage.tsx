import React, { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Droplets, Scale, Search, X } from 'lucide-react';
import { useCocoon } from '../context/CocoonContext';
import { COCOON_GRADES, type CocoonGrade } from '../types/cocoon';
import {
  formatDate,
  formatPercent,
  formatWeight,
  matchesTypeOrBatchSearch,
  sanitizeTypeOrBatchSearch,
} from '../utils/formatters';
import { gradeBadgeClass } from '../components/RecordDetailModal';

export const GradingSortPage: React.FC = () => {
  const { records, updateRecord, isAdmin } = useCocoon();
  const [gradeFilter, setGradeFilter] = useState<'ALL' | CocoonGrade>('ALL');
  const [moistureOnly, setMoistureOnly] = useState(false);
  const [gradingSearch, setGradingSearch] = useState('');

  const totalWeight = useMemo(
    () => records.reduce((sum, r) => sum + r.weight, 0),
    [records]
  );

  const gradeStats = useMemo(() => {
    return COCOON_GRADES.map((grade) => {
      const items = records.filter((r) => r.grade === grade);
      const weight = items.reduce((s, r) => s + r.weight, 0);
      const share = totalWeight > 0 ? (weight / totalWeight) * 100 : 0;
      const avgMoisture =
        items.length > 0 ? items.reduce((s, r) => s + r.moisture, 0) / items.length : 0;
      return { grade, count: items.length, weight, share, avgMoisture };
    });
  }, [records, totalWeight]);

  const highMoistureCount = useMemo(
    () => records.filter((r) => r.moisture > 12.5).length,
    [records]
  );

  const filtered = useMemo(() => {
    return records.filter((r) => {
      if (gradeFilter !== 'ALL' && r.grade !== gradeFilter) return false;
      if (moistureOnly && r.moisture <= 12.5) return false;
      return matchesTypeOrBatchSearch(r, gradingSearch);
    });
  }, [records, gradeFilter, moistureOnly, gradingSearch]);

  return (
    <div>
      <div className="page-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <img src="/images.png" alt="PTIR Cocoon Logo" className="header-logo" />
          <div>
            <h1 className="page-title">Grading &amp; Quality Sorting</h1>
            <p className="page-subtitle">
              Inspect cocoon grade distribution, moisture compliance (&le; 12.5%), and update sorting classifications
            </p>
          </div>
        </div>
      </div>

      <div style={{ marginBottom: 18, display: 'flex', alignItems: 'center', gap: 10 }}>
        <div className="search-box" style={{ maxWidth: 380, background: '#ffffff' }}>
          <Search size={16} />
          <input
            type="text"
            className="search-input"
            style={{ background: '#ffffff' }}
            placeholder="Search Cocoon Type or Batch ID..."
            value={gradingSearch}
            onChange={(e) => setGradingSearch(sanitizeTypeOrBatchSearch(e.target.value))}
            aria-label="Search by Cocoon Type letters or Batch ID numbers"
          />
        </div>
        {gradingSearch && (
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={() => setGradingSearch('')}
          >
            <X size={14} /> Clear
          </button>
        )}
      </div>

      <div className="kpi-grid">
        {gradeStats.map((item) => (
          <div key={item.grade} className="card kpi-card">
            <div className="kpi-top">
              <span>{item.grade}</span>
              <span className={gradeBadgeClass(item.grade)}>{formatPercent(item.share, 0)}</span>
            </div>
            <div className="kpi-value">{formatWeight(item.weight)}</div>
            <div className="kpi-meta">
              {item.count} batches • Avg Moisture {formatPercent(item.avgMoisture, 1)}
            </div>
            <div className="progress-track">
              <div
                className="progress-fill"
                style={{
                  width: `${item.share}%`,
                  background:
                    item.grade === 'Defective'
                      ? 'var(--danger)'
                      : item.grade === 'Grade B'
                        ? '#d97706'
                        : item.grade === 'Grade C'
                          ? 'var(--info)'
                          : 'var(--primary)',
                }}
              />
            </div>
          </div>
        ))}
      </div>

      <div
        className="banner"
        style={{
          background: highMoistureCount > 0 ? '#fffbeb' : 'var(--primary-soft)',
          border: `1px solid ${highMoistureCount > 0 ? '#fde68a' : 'var(--primary-border)'}`,
          color: highMoistureCount > 0 ? '#92400e' : 'var(--primary)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          {highMoistureCount > 0 ? <AlertTriangle size={18} /> : <CheckCircle2 size={18} />}
          <span>
            {highMoistureCount > 0
              ? `${highMoistureCount} batch(es) exceed 12.5% moisture and require drying or re-sorting.`
              : 'All batches are within the safe storage moisture threshold (<= 12.5%).'}
          </span>
        </div>
        <button
          type="button"
          className="btn btn-outline btn-sm"
          onClick={() => setMoistureOnly((v) => !v)}
        >
          <Droplets size={14} /> {moistureOnly ? 'Show All Batches' : 'Show High Moisture Only'}
        </button>
      </div>

      <div className="card">
        <div className="table-toolbar">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Scale size={18} color="var(--primary)" />
            <h2 style={{ margin: 0, fontSize: '1.02rem', fontWeight: 700 }}>
              Sorting Queue &amp; Grade Assignment
            </h2>
          </div>

          <div className="filter-group">
            <select
              className="select-input"
              value={gradeFilter}
              onChange={(e) => setGradeFilter(e.target.value as 'ALL' | CocoonGrade)}
              aria-label="Filter by grade"
            >
              <option value="ALL">All Grades</option>
              {COCOON_GRADES.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>Batch ID</th>
                <th>Cocoon Type</th>
                <th>Farmer / House</th>
                <th>Weight</th>
                <th>Moisture</th>
                <th>Shell Ratio</th>
                <th>Date</th>
                <th>Quick Re-Grade</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((row) => (
                <tr key={row.id}>
                  <td className="nowrap">
                    <span className="batch-code">{row.batch_no}</span>
                  </td>
                  <td>{row.cocoon_type}</td>
                  <td>{row.farmer_name}</td>
                  <td className="nowrap" style={{ fontWeight: 600 }}>
                    {formatWeight(row.weight)}
                  </td>
                  <td
                    className="nowrap"
                    style={{
                      color: row.moisture > 12.5 ? 'var(--danger)' : 'var(--primary)',
                      fontWeight: 600,
                    }}
                  >
                    {formatPercent(row.moisture, 1)}
                  </td>
                  <td className="nowrap">{formatPercent(row.shell_ratio, 1)}</td>
                  <td className="nowrap">{formatDate(row.record_date)}</td>
                  <td>
                    {isAdmin ? (
                      <select
                        className="select-input"
                        value={row.grade}
                        onChange={(e) =>
                          updateRecord(row.id, { grade: e.target.value as CocoonGrade })
                        }
                        aria-label={`Change grade for ${row.batch_no}`}
                      >
                        {COCOON_GRADES.map((g) => (
                          <option key={g} value={g}>
                            {g}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <span className={gradeBadgeClass(row.grade)}>{row.grade}</span>
                    )}
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={8} style={{ textAlign: 'center', padding: 30, color: 'var(--text-muted)' }}>
                    No batches match this grading filter.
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
