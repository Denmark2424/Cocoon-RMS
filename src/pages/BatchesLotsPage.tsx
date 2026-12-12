import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Download, Eye, Factory, Lock, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { useCocoon } from '../context/CocoonContext';
import {
  COCOON_GRADES,
  SILKWORM_STRAINS,
  type CocoonGrade,
  type CocoonRecord,
  type CocoonType,
} from '../types/cocoon';
import {
  escapeCsvCell,
  formatDate,
  formatPercent,
  formatWeight,
  matchesTypeOrBatchSearch,
  sanitizeTypeOrBatchSearch,
} from '../utils/formatters';
import { gradeBadgeClass, RecordDetailModal } from '../components/RecordDetailModal';
import { RecordFormModal } from '../components/RecordFormModal';

export const BatchesLotsPage: React.FC = () => {
  const { records, availableCocoonTypes, deleteRecord, isAdmin } = useCocoon();
  const navigate = useNavigate();
  const [batchSearch, setBatchSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'ALL' | CocoonType>('ALL');
  const [gradeFilter, setGradeFilter] = useState<'ALL' | CocoonGrade>('ALL');
  const [strainFilter, setStrainFilter] = useState<string>('ALL');
  const [sortBy, setSortBy] = useState<'newest' | 'weight_desc' | 'batch_asc'>('newest');

  const [viewingRecord, setViewingRecord] = useState<CocoonRecord | null>(null);
  const [editingRecord, setEditingRecord] = useState<CocoonRecord | null>(null);
  const [addOpen, setAddOpen] = useState(false);

  const filtered = useMemo(() => {
    const list = records.filter((r) => {
      if (typeFilter !== 'ALL' && r.cocoon_type !== typeFilter) return false;
      if (gradeFilter !== 'ALL' && r.grade !== gradeFilter) return false;
      if (strainFilter !== 'ALL' && r.strain !== strainFilter) return false;
      return matchesTypeOrBatchSearch(r, batchSearch);
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'weight_desc') return b.weight - a.weight;
      if (sortBy === 'batch_asc') return a.batch_no.localeCompare(b.batch_no);
      return b.record_date.localeCompare(a.record_date) || b.id - a.id;
    });
  }, [records, batchSearch, typeFilter, gradeFilter, strainFilter, sortBy]);

  const totalFilteredKg = useMemo(
    () => filtered.reduce((sum, r) => sum + r.weight, 0),
    [filtered]
  );

  const handleExportCsv = () => {
    const headers = [
      'Batch No',
      'Farmer / Rearing House',
      'Cocoon Type',
      'Strain',
      'Grade',
      'Weight (kg)',
      'Moisture (%)',
      'Shell Ratio (%)',
      'Record Date',
      'Notes',
    ];
    const rows = filtered.map((r) => [
      r.batch_no,
      r.farmer_name,
      r.cocoon_type,
      r.strain,
      r.grade,
      r.weight,
      r.moisture,
      r.shell_ratio,
      r.record_date,
      r.notes ?? '',
    ]);
    const csv = [headers, ...rows]
      .map((row) => row.map((c) => escapeCsvCell(c)).join(','))
      .join('\n');

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ptir-cocoon-batches-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDelete = async (rec: CocoonRecord) => {
    if (!window.confirm(`Delete batch ${rec.batch_no}?`)) return;
    await deleteRecord(rec.id);
    if (viewingRecord?.id === rec.id) setViewingRecord(null);
  };

  return (
    <div>
      <div className="page-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <img src="/images.png" alt="PTIR Cocoon Logo" className="header-logo" />
          <div>
            <h1 className="page-title">Batches &amp; Harvest Lots</h1>
            <p className="page-subtitle">
              Complete searchable cocoon batch registry ({filtered.length} lots •{' '}
              {formatWeight(totalFilteredKg)})
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 10 }}>
          <button type="button" className="btn btn-outline" onClick={handleExportCsv}>
            <Download size={15} /> Export CSV
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => (isAdmin ? setAddOpen(true) : navigate('/login'))}
          >
            {isAdmin ? <Plus size={15} /> : <Lock size={14} />} Add Batch
          </button>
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
            value={batchSearch}
            onChange={(e) => setBatchSearch(sanitizeTypeOrBatchSearch(e.target.value))}
            aria-label="Search by Cocoon Type letters or Batch ID numbers"
          />
        </div>
        {batchSearch && (
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={() => setBatchSearch('')}
          >
            <X size={14} /> Clear
          </button>
        )}
      </div>

      <div className="card">
        <div className="table-toolbar">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Factory size={18} color="var(--primary)" />
            <span style={{ fontWeight: 700 }}>All Recorded Lots</span>
          </div>

          <div className="filter-group">
            <select
              className="select-input"
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value as 'ALL' | CocoonType)}
              aria-label="Filter by Cocoon Type"
            >
              <option value="ALL">All Types</option>
              {availableCocoonTypes.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>

            <select
              className="select-input"
              value={strainFilter}
              onChange={(e) => setStrainFilter(e.target.value)}
              aria-label="Filter by Strain"
            >
              <option value="ALL">All Strains</option>
              {SILKWORM_STRAINS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>

            <select
              className="select-input"
              value={gradeFilter}
              onChange={(e) => setGradeFilter(e.target.value as 'ALL' | CocoonGrade)}
              aria-label="Filter by Grade"
            >
              <option value="ALL">All Grades</option>
              {COCOON_GRADES.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>

            <select
              className="select-input"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
              aria-label="Sort batches"
            >
              <option value="newest">Newest First</option>
              <option value="weight_desc">Heaviest First</option>
              <option value="batch_asc">Batch ID (A–Z)</option>
            </select>
          </div>
        </div>

        <div className="table-scroll">
          <table className="data-table compact">
            <thead>
              <tr>
                <th>Batch ID</th>
                <th>Farmer / Rearing House</th>
                <th>Type</th>
                <th>Strain</th>
                <th>Grade</th>
                <th>Weight</th>
                <th>Moisture</th>
                <th>Shell</th>
                <th>Date</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((row) => (
                <tr key={row.id}>
                  <td className="nowrap">
                    <span className="batch-code">{row.batch_no}</span>
                  </td>
                  <td>{row.farmer_name}</td>
                  <td>{row.cocoon_type}</td>
                  <td>{row.strain}</td>
                  <td className="nowrap">
                    <span className={gradeBadgeClass(row.grade)}>{row.grade}</span>
                  </td>
                  <td className="nowrap" style={{ fontWeight: 600 }}>
                    {formatWeight(row.weight)}
                  </td>
                  <td className="nowrap">{formatPercent(row.moisture, 1)}</td>
                  <td className="nowrap">{formatPercent(row.shell_ratio, 1)}</td>
                  <td className="nowrap">{formatDate(row.record_date)}</td>
                  <td className="nowrap">
                    <div className="row-actions">
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        onClick={() => setViewingRecord(row)}
                        title={`View ${row.batch_no}`}
                      >
                        <Eye size={14} /> View
                      </button>
                      {isAdmin && (
                        <>
                          <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            onClick={() => setEditingRecord(row)}
                            aria-label={`Edit ${row.batch_no}`}
                            title={`Edit ${row.batch_no}`}
                          >
                            <Pencil size={14} />
                          </button>
                          <button
                            type="button"
                            className="btn btn-danger-outline btn-sm"
                            onClick={() => handleDelete(row)}
                            aria-label={`Delete ${row.batch_no}`}
                            title={`Delete ${row.batch_no}`}
                          >
                            <Trash2 size={14} />
                          </button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={10} style={{ textAlign: 'center', padding: 30, color: 'var(--text-muted)' }}>
                    No matching batches found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <RecordDetailModal
        record={viewingRecord}
        onClose={() => setViewingRecord(null)}
        onEdit={(rec) => {
          setViewingRecord(null);
          setEditingRecord(rec);
        }}
        onDelete={handleDelete}
      />

      <RecordFormModal
        open={addOpen || Boolean(editingRecord)}
        editingRecord={editingRecord}
        onClose={() => {
          setAddOpen(false);
          setEditingRecord(null);
        }}
      />
    </div>
  );
};
