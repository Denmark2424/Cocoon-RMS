import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, Lock, Pencil, Plus, Save, Search, Trash2, X } from 'lucide-react';
import { useCocoon } from '../context/CocoonContext';
import {
  getCocoonStockClassification,
  getCocoonTypeMeta,
  type CocoonType,
  type CocoonTypeSetting,
} from '../types/cocoon';
import { formatPercent, formatWeight } from '../utils/formatters';
import { CocoonTypeModal } from '../components/CocoonTypeModal';

export const CocoonTypesPage: React.FC = () => {
  const {
    records,
    typeSettings,
    availableCocoonTypes,
    updateTypeSetting,
    deleteCocoonType,
    isAdmin,
  } = useCocoon();
  const navigate = useNavigate();
  const [drafts, setDrafts] = useState<
    Record<string, { optimal_threshold_kg: string; target_shell_ratio: string }>
  >({});
  const [savedType, setSavedType] = useState<CocoonType | null>(null);
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [editingType, setEditingType] = useState<CocoonTypeSetting | null>(null);
  const [nameSearch, setNameSearch] = useState('');

  const summaryByType = useMemo(() => {
    return availableCocoonTypes
      .map((type) => {
        const items = records.filter((r) => r.cocoon_type === type);
        const stockKg = items.reduce((sum, r) => sum + r.weight, 0);
        const gradeAKg = items
          .filter((r) => r.grade === 'Grade A')
          .reduce((sum, r) => sum + r.weight, 0);
        const avgShell =
          items.length > 0 ? items.reduce((s, r) => s + r.shell_ratio, 0) / items.length : 0;
        const avgMoisture =
          items.length > 0 ? items.reduce((s, r) => s + r.moisture, 0) / items.length : 0;
        const setting = typeSettings.find((s) => s.cocoon_type === type);
        const threshold = setting?.optimal_threshold_kg ?? 150;
        const targetShell = setting?.target_shell_ratio ?? 18;
        const meta = getCocoonTypeMeta(type, setting);
        const classification = getCocoonStockClassification(stockKg, threshold);

        const resolvedSetting: CocoonTypeSetting = {
          cocoon_type: type,
          scientific_name: meta.scientific,
          description: meta.description,
          dot_color: meta.dotColor,
          optimal_threshold_kg: threshold,
          target_shell_ratio: targetShell,
        };

        return {
          type,
          meta,
          setting: resolvedSetting,
          scientificName: meta.scientific,
          batchCount: items.length,
          stockKg,
          gradeAPercent: stockKg > 0 ? (gradeAKg / stockKg) * 100 : 0,
          avgShell,
          avgMoisture,
          threshold,
          targetShell,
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
        return a.type.localeCompare(b.type);
      });
  }, [availableCocoonTypes, records, typeSettings]);

  const filteredSummary = useMemo(() => {
    const q = nameSearch.trim().toLowerCase();
    if (!q) return summaryByType;
    return summaryByType.filter((item) => item.type.toLowerCase().startsWith(q));
  }, [summaryByType, nameSearch]);

  const handleSaveThreshold = async (
    type: CocoonType,
    fallbackThreshold: number,
    fallbackShell: number
  ) => {
    const draft = drafts[type];
    const threshold = Number.parseFloat(draft?.optimal_threshold_kg ?? String(fallbackThreshold));
    const targetShell = Number.parseFloat(draft?.target_shell_ratio ?? String(fallbackShell));
    if (Number.isNaN(threshold) || Number.isNaN(targetShell)) return;

    await updateTypeSetting(type, {
      optimal_threshold_kg: threshold,
      target_shell_ratio: targetShell,
    });
    setSavedType(type);
    setTimeout(() => setSavedType(null), 2000);
  };

  const handleDeleteType = async (type: string, batchCount: number) => {
    if (batchCount > 0) {
      window.alert(
        `Cannot delete "${type}" because ${batchCount} batch(es) currently use it. Delete or reassign those batches in Batches/Lots first.`
      );
      return;
    }
    if (!window.confirm(`Delete cocoon type "${type}"?`)) return;
    await deleteCocoonType(type);
  };

  return (
    <div>
      <div className="page-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <img src="/images.png" alt="PTIR Cocoon Logo" className="header-logo" />
          <div>
            <h1 className="page-title">Cocoon Types &amp; Classification</h1>
            <p className="page-subtitle">
              Inventory health, shell ratio benchmarks, and low-stock alert thresholds by silk species
            </p>
          </div>
        </div>

        <button
          type="button"
          className="btn btn-primary"
          onClick={() => (isAdmin ? setAddModalOpen(true) : navigate('/login'))}
        >
          {isAdmin ? <Plus size={15} /> : <Lock size={14} />} Add Cocoon Type
        </button>
      </div>

      <div style={{ marginBottom: 18, display: 'flex', alignItems: 'center', gap: 10 }}>
        <div className="search-box" style={{ maxWidth: 360, background: '#ffffff' }}>
          <Search size={16} />
          <input
            type="text"
            className="search-input"
            style={{ background: '#ffffff' }}
            placeholder="Search cocoon types..."
            value={nameSearch}
            onChange={(e) => setNameSearch(e.target.value)}
            aria-label="Search cocoon types"
          />
        </div>
        {nameSearch && (
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={() => setNameSearch('')}
          >
            <X size={14} /> Clear
          </button>
        )}
      </div>

      {filteredSummary.length === 0 ? (
        <div className="card card-pad" style={{ textAlign: 'center', color: 'var(--text-muted)', marginBottom: 20 }}>
          No cocoon type names match "{nameSearch.trim()}".
        </div>
      ) : (
      <div className="two-col-grid">
        {filteredSummary.map((item) => {
          const draft = drafts[item.type] ?? {
            optimal_threshold_kg: String(item.threshold),
            target_shell_ratio: String(item.targetShell),
          };

          return (
            <div
              key={item.type}
              className="card card-pad"
              style={{ display: 'flex', flexDirection: 'column', gap: 14 }}
            >
              <div className="type-card-head">
                <div className="type-title-wrap">
                  <span
                    className="type-dot"
                    style={{ background: item.meta.dotColor, width: 18, height: 18 }}
                  />
                  <div>
                    <div style={{ fontWeight: 800, fontSize: '1.08rem' }}>
                      {item.type} <span className="type-sci">({item.scientificName})</span>
                    </div>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span className={`badge ${item.classification.badgeClass}`}>
                    {item.classification.status === 'Optimal'
                      ? 'Optimal Stock'
                      : item.classification.status}
                  </span>
                  {isAdmin && (
                    <>
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        onClick={() => setEditingType(item.setting)}
                        title={`Edit ${item.type} details`}
                        aria-label={`Edit ${item.type}`}
                      >
                        <Pencil size={14} />
                      </button>
                      <button
                        type="button"
                        className="btn btn-danger-outline btn-sm"
                        onClick={() => handleDeleteType(item.type, item.batchCount)}
                        title={`Delete ${item.type}`}
                        aria-label={`Delete ${item.type}`}
                      >
                        <Trash2 size={14} />
                      </button>
                    </>
                  )}
                </div>
              </div>

              <p style={{ margin: 0, fontSize: '0.88rem', color: 'var(--text-muted)' }}>
                {item.meta.description}
              </p>

              <div className="form-grid" style={{ gap: 10 }}>
                <div className="card" style={{ padding: '10px 12px', background: '#f9fcfa' }}>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                    CURRENT STOCK
                  </div>
                  <div style={{ fontSize: '1.15rem', fontWeight: 800, marginTop: 2 }}>
                    {formatWeight(item.stockKg)}
                  </div>
                  <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                    {item.batchCount} batches
                  </div>
                </div>

                <div className="card" style={{ padding: '10px 12px', background: '#f9fcfa' }}>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                    QUALITY METRICS
                  </div>
                  <div style={{ fontSize: '1.15rem', fontWeight: 800, marginTop: 2 }}>
                    {formatPercent(item.avgShell, 1)} shell
                  </div>
                  <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                    Grade A: {formatPercent(item.gradeAPercent, 0)} • Moisture:{' '}
                    {formatPercent(item.avgMoisture, 1)}
                  </div>
                </div>
              </div>

              <div
                style={{
                  borderTop: '1px solid var(--border)',
                  paddingTop: 12,
                  display: 'flex',
                  alignItems: 'flex-end',
                  gap: 10,
                  flexWrap: 'wrap',
                }}
              >
                <div className="form-field" style={{ flex: 1, minWidth: 130 }}>
                  <label className="form-label" htmlFor={`thresh-${item.type}`}>
                    Optimal Stock (kg)
                  </label>
                  <input
                    id={`thresh-${item.type}`}
                    type="number"
                    className="text-input"
                    disabled={!isAdmin}
                    value={draft.optimal_threshold_kg}
                    onChange={(e) =>
                      setDrafts((prev) => ({
                        ...prev,
                        [item.type]: { ...draft, optimal_threshold_kg: e.target.value },
                      }))
                    }
                  />
                </div>

                <div className="form-field" style={{ flex: 1, minWidth: 130 }}>
                  <label className="form-label" htmlFor={`shell-${item.type}`}>
                    Target Shell Ratio (%)
                  </label>
                  <input
                    id={`shell-${item.type}`}
                    type="number"
                    step="0.5"
                    className="text-input"
                    disabled={!isAdmin}
                    value={draft.target_shell_ratio}
                    onChange={(e) =>
                      setDrafts((prev) => ({
                        ...prev,
                        [item.type]: { ...draft, target_shell_ratio: e.target.value },
                      }))
                    }
                  />
                </div>

                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={() =>
                    isAdmin
                      ? handleSaveThreshold(item.type, item.threshold, item.targetShell)
                      : navigate('/login')
                  }
                >
                  {!isAdmin ? (
                    <>
                      <Lock size={14} /> Admin Login to Save
                    </>
                  ) : savedType === item.type ? (
                    <>
                      <Check size={15} color="var(--primary)" /> Saved
                    </>
                  ) : (
                    <>
                      <Save size={15} /> Save Threshold
                    </>
                  )}
                </button>
              </div>
            </div>
          );
        })}
      </div>
      )}
      <CocoonTypeModal
        open={addModalOpen || Boolean(editingType)}
        editingType={editingType}
        onClose={() => {
          setAddModalOpen(false);
          setEditingType(null);
        }}
      />
    </div>
  );
};
