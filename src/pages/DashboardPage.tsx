import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  Droplets,
  FolderOpen,
  Layers,
  ListChecks,
} from 'lucide-react';
import { useCocoon } from '../context/CocoonContext';
import {
  getCocoonStockClassification,
  getCocoonTypeMeta,
  type CocoonType,
} from '../types/cocoon';
import { formatDate, formatPercent, formatWeight } from '../utils/formatters';
import { gradeBadgeClass } from '../components/RecordDetailModal';

export const DashboardPage: React.FC = () => {
  const { records, typeSettings, availableCocoonTypes, searchQuery } = useCocoon();
  const [typeFilter, setTypeFilter] = useState<'ALL' | CocoonType>('ALL');

  const stats = useMemo(() => {
    const totalWeight = records.reduce((sum, r) => sum + r.weight, 0);
    const gradeAWeight = records
      .filter((r) => r.grade === 'Grade A')
      .reduce((sum, r) => sum + r.weight, 0);
    const defectiveWeight = records
      .filter((r) => r.grade === 'Defective')
      .reduce((sum, r) => sum + r.weight, 0);
    const otherGradesWeight = Math.max(0, totalWeight - gradeAWeight - defectiveWeight);

    const avgMoisture =
      records.length > 0
        ? records.reduce((sum, r) => sum + r.moisture, 0) / records.length
        : 0;
    const avgShell =
      records.length > 0
        ? records.reduce((sum, r) => sum + r.shell_ratio, 0) / records.length
        : 0;

    return {
      totalBatches: records.length,
      totalWeight,
      gradeAWeight,
      gradeAPercent: totalWeight > 0 ? (gradeAWeight / totalWeight) * 100 : 0,
      defectiveWeight,
      defectivePercent: totalWeight > 0 ? (defectiveWeight / totalWeight) * 100 : 0,
      otherGradesWeight,
      avgMoisture,
      avgShell,
    };
  }, [records]);

  const typeCards = useMemo(() => {
    return availableCocoonTypes
      .map((type) => {
        const matching = records.filter((r) => r.cocoon_type === type);
        const stockKg = matching.reduce((sum, r) => sum + r.weight, 0);
        const avgShellRatio =
          matching.length > 0
            ? matching.reduce((sum, r) => sum + r.shell_ratio, 0) / matching.length
            : 0;
        const setting = typeSettings.find((s) => s.cocoon_type === type);
        const threshold = setting?.optimal_threshold_kg ?? 150;
        const classification = getCocoonStockClassification(stockKg, threshold);
        const meta = getCocoonTypeMeta(type, setting);
        return {
          type,
          meta,
          batchCount: matching.length,
          stockKg,
          avgShellRatio,
          threshold,
          classification,
        };
      })
      .sort((a, b) => {
        if (a.classification.priorityRank !== b.classification.priorityRank) {
          return a.classification.priorityRank - b.classification.priorityRank;
        }
        if (b.stockKg !== a.stockKg) {
          return b.stockKg - a.stockKg;
        }
        if (b.batchCount !== a.batchCount) {
          return b.batchCount - a.batchCount;
        }
        return a.type.localeCompare(b.type);
      })
      .slice(0, 4);
  }, [availableCocoonTypes, records, typeSettings]);

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return records.filter((r) => {
      if (typeFilter !== 'ALL' && r.cocoon_type !== typeFilter) return false;
      if (!q) return true;
      return (
        r.batch_no.toLowerCase().includes(q) ||
        r.farmer_name.toLowerCase().includes(q) ||
        r.cocoon_type.toLowerCase().includes(q) ||
        r.strain.toLowerCase().includes(q) ||
        r.grade.toLowerCase().includes(q)
      );
    });
  }, [records, typeFilter, searchQuery]);

  return (
    <div>
      <div className="page-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <img src="/images.png" alt="Cocoon Record Management System Logo" className="header-logo" />
          <div>
            <h1 className="page-title">Cocoon Record Management System</h1>
            <p className="page-subtitle">
              Real-time sericulture harvest inventory, grading breakdown, and field-to-office logs
            </p>
          </div>
        </div>
      </div>

      {/* Section 1: Dashboard Overview KPIs */}
      <h2 className="section-heading">
        <BarChart3 size={16} /> Dashboard Overview
      </h2>
      <div className="kpi-grid">
        <div className="card kpi-card">
          <div className="kpi-top">
            <span>Total Harvest</span>
            <img src="/images.png" alt="" style={{ width: 18, height: 18, objectFit: 'contain' }} />
          </div>
          <div className="kpi-value">{formatWeight(stats.totalWeight)}</div>
          <div className="kpi-meta">{stats.totalBatches} recorded harvest batches</div>
        </div>

        <div className="card kpi-card">
          <div className="kpi-top">
            <span>Grade A (Good)</span>
            <CheckCircle2 size={16} color="var(--primary)" />
          </div>
          <div className="kpi-value" style={{ color: 'var(--primary)' }}>
            {formatWeight(stats.gradeAWeight)}
          </div>
          <div className="kpi-meta">
            {formatPercent(stats.gradeAPercent, 0)} of total harvest weight
          </div>
        </div>

        <div className="card kpi-card">
          <div className="kpi-top">
            <span>Defective / Dead</span>
            <AlertTriangle size={16} color="var(--danger)" />
          </div>
          <div className="kpi-value" style={{ color: 'var(--danger)' }}>
            {formatWeight(stats.defectiveWeight)}
          </div>
          <div className="kpi-meta">
            {formatPercent(stats.defectivePercent, 0)} defective • Grade B/C:{' '}
            {formatWeight(stats.otherGradesWeight)}
          </div>
        </div>

        <div className="card kpi-card">
          <div className="kpi-top">
            <span>Quality Averages</span>
            <Droplets size={16} color="var(--info)" />
          </div>
          <div className="kpi-value">{formatPercent(stats.avgShell, 1)}</div>
          <div className="kpi-meta">
            Avg Shell Ratio • Avg Moisture: {formatPercent(stats.avgMoisture, 1)}
          </div>
        </div>
      </div>

      {/* Section 2: Cocoon Types & Classification Breakdown */}
      <h2 className="section-heading">
        <FolderOpen size={16} /> Cocoon Types &amp; Classification Breakdown
      </h2>
      <div className="types-grid">
        {typeCards.map((item) => (
          <div key={item.type} className="card type-card">
            <div className="type-card-head">
              <div className="type-title-wrap">
                <span className="type-dot" style={{ background: item.meta.dotColor }} />
                <div>
                  <div className="type-name">{item.type.toUpperCase()}</div>
                  <div className="type-sci">({item.meta.scientific})</div>
                </div>
              </div>
              <span className={`badge ${item.classification.badgeClass}`}>
                {item.classification.status}
              </span>
            </div>

            <div className="type-stat-row">
              <span className="type-stat-label">Stock</span>
              <span className="type-stat-val">{formatWeight(item.stockKg)}</span>
            </div>
            <div className="type-stat-row">
              <span className="type-stat-label">Avg Shell Ratio</span>
              <span className="type-stat-val">{formatPercent(item.avgShellRatio, 0)}</span>
            </div>
            <div className="type-stat-row">
              <span className="type-stat-label">Batches</span>
              <span className="type-stat-val">{item.batchCount}</span>
            </div>

            <div className="progress-track" title={`Target threshold: ${item.threshold} kg`}>
              <div
                className="progress-fill"
                style={{
                  width: `${Math.min(100, (item.stockKg / Math.max(1, item.threshold)) * 100)}%`,
                  background: item.classification.barColor,
                }}
              />
            </div>
          </div>
        ))}
      </div>

      {/* Section 3: Recent Harvest & Sorting Logs */}
      <div className="card">
        <div className="table-toolbar">
          <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
            <ListChecks size={18} color="var(--primary)" />
            <h2 style={{ margin: 0, fontSize: '1.02rem', fontWeight: 700 }}>
              Recent Harvest &amp; Sorting Logs
            </h2>
            <span className="badge badge-grade-c">{filteredRecords.length} batches</span>
          </div>

          <div className="filter-group">
            <label htmlFor="dashboard-type-filter" style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
              <Layers size={14} style={{ verticalAlign: 'middle', marginRight: 5 }} />
              Filter by Type:
            </label>
            <select
              id="dashboard-type-filter"
              className="select-input"
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value as 'ALL' | CocoonType)}
            >
              <option value="ALL">All Cocoon Types</option>
              {availableCocoonTypes.map((t) => (
                <option key={t} value={t}>
                  {t}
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
                <th>Farmer / Rearing House</th>
                <th>Strain</th>
                <th>Grade</th>
                <th>Weight</th>
                <th>Moisture</th>
                <th>Date</th>
              </tr>
            </thead>
            <tbody>
              {filteredRecords.length === 0 ? (
                <tr>
                  <td colSpan={8} style={{ textAlign: 'center', padding: 32, color: 'var(--text-muted)' }}>
                    No cocoon harvest records match your current search or filter.
                  </td>
                </tr>
              ) : (
                filteredRecords.map((row) => (
                  <tr key={row.id}>
                    <td className="nowrap">
                      <span className="batch-code">{row.batch_no}</span>
                    </td>
                    <td>{row.cocoon_type}</td>
                    <td>{row.farmer_name}</td>
                    <td>{row.strain}</td>
                    <td className="nowrap">
                      <span className={gradeBadgeClass(row.grade)}>{row.grade}</span>
                    </td>
                    <td className="nowrap" style={{ fontWeight: 600 }}>
                      {formatWeight(row.weight)}
                    </td>
                    <td
                      className="nowrap"
                      style={{
                        color: row.moisture > 12.5 ? 'var(--danger)' : 'var(--text-main)',
                        fontWeight: row.moisture > 12.5 ? 700 : 500,
                      }}
                    >
                      {formatPercent(row.moisture, 1)}
                    </td>
                    <td className="nowrap">{formatDate(row.record_date)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
