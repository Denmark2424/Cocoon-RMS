import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { useCocoon } from '../context/CocoonContext';
import type { CocoonTypeSetting } from '../types/cocoon';

interface CocoonTypeModalProps {
  open: boolean;
  editingType?: CocoonTypeSetting | null;
  onClose: () => void;
}

const PRESET_COLORS = [
  '#e5e7eb',
  '#facc15',
  '#f97316',
  '#eab308',
  '#22c55e',
  '#38bdf8',
  '#a855f7',
  '#f43f5e',
];

export const CocoonTypeModal: React.FC<CocoonTypeModalProps> = ({
  open,
  editingType,
  onClose,
}) => {
  const { addCocoonType, updateCocoonType } = useCocoon();

  const [cocoonType, setCocoonType] = useState('');
  const [scientificName, setScientificName] = useState('');
  const [description, setDescription] = useState('');
  const [dotColor, setDotColor] = useState('#22c55e');
  const [optimalThreshold, setOptimalThreshold] = useState('150');
  const [targetShellRatio, setTargetShellRatio] = useState('18');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setFormError(null);
    if (editingType) {
      setCocoonType(editingType.cocoon_type);
      setScientificName(editingType.scientific_name);
      setDescription(editingType.description ?? '');
      setDotColor(editingType.dot_color || '#22c55e');
      setOptimalThreshold(String(editingType.optimal_threshold_kg));
      setTargetShellRatio(String(editingType.target_shell_ratio));
    } else {
      setCocoonType('');
      setScientificName('');
      setDescription('');
      setDotColor('#22c55e');
      setOptimalThreshold('150');
      setTargetShellRatio('18');
    }
  }, [open, editingType]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const parsedThreshold = Number.parseFloat(optimalThreshold);
    const parsedShell = Number.parseFloat(targetShellRatio);

    if (!cocoonType.trim() || !scientificName.trim()) {
      setFormError('Cocoon Type Name and Scientific Name are required.');
      return;
    }
    if (Number.isNaN(parsedThreshold) || parsedThreshold < 0) {
      setFormError('Optimal stock threshold must be 0 or greater.');
      return;
    }
    if (Number.isNaN(parsedShell) || parsedShell < 0 || parsedShell > 100) {
      setFormError('Target shell ratio must be between 0 and 100%.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        cocoon_type: cocoonType.trim(),
        scientific_name: scientificName.trim(),
        description: description.trim(),
        dot_color: dotColor,
        optimal_threshold_kg: parsedThreshold,
        target_shell_ratio: parsedShell,
      };
      if (editingType) {
        await updateCocoonType(editingType.cocoon_type, payload);
      } else {
        await addCocoonType(payload);
      }
      onClose();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save cocoon type.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-panel" style={{ maxWidth: 520 }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <img src="/images.png" alt="COCOON-RMS" className="inline-logo" />
            <h2 className="modal-title">
              {editingType ? `Edit ${editingType.cocoon_type}` : 'Add New Cocoon Type'}
            </h2>
          </div>
          <button type="button" className="btn btn-outline btn-sm" onClick={onClose} aria-label="Close">
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="modal-body">
            {formError && <div className="banner error">{formError}</div>}

            <div className="form-grid">
              <div className="form-field">
                <label className="form-label" htmlFor="new-cocoon-type">
                  Cocoon Type Name
                </label>
                <input
                  id="new-cocoon-type"
                  className="text-input"
                  value={cocoonType}
                  onChange={(e) => setCocoonType(e.target.value)}
                  placeholder="e.g., Fagara"
                  required
                />
              </div>

              <div className="form-field">
                <label className="form-label" htmlFor="new-scientific-name">
                  Scientific Name
                </label>
                <input
                  id="new-scientific-name"
                  className="text-input"
                  value={scientificName}
                  onChange={(e) => setScientificName(e.target.value)}
                  placeholder="e.g., Attacus atlas"
                  required
                />
              </div>

              <div className="form-field">
                <label className="form-label" htmlFor="new-optimal-kg">
                  Optimal Stock (kg)
                </label>
                <input
                  id="new-optimal-kg"
                  type="number"
                  min="0"
                  step="1"
                  className="text-input"
                  value={optimalThreshold}
                  onChange={(e) => setOptimalThreshold(e.target.value)}
                  required
                />
              </div>

              <div className="form-field">
                <label className="form-label" htmlFor="new-shell-ratio">
                  Target Shell Ratio (%)
                </label>
                <input
                  id="new-shell-ratio"
                  type="number"
                  min="0"
                  max="100"
                  step="0.5"
                  className="text-input"
                  value={targetShellRatio}
                  onChange={(e) => setTargetShellRatio(e.target.value)}
                  required
                />
              </div>

              <div className="form-field full">
                <span className="form-label">Badge Indicator Color</span>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  {PRESET_COLORS.map((color) => (
                    <button
                      key={color}
                      type="button"
                      onClick={() => setDotColor(color)}
                      aria-label={`Select color ${color}`}
                      style={{
                        width: 26,
                        height: 26,
                        borderRadius: '50%',
                        background: color,
                        border:
                          dotColor === color
                            ? '2px solid var(--text-main)'
                            : '1px solid rgba(0,0,0,0.2)',
                        cursor: 'pointer',
                      }}
                    />
                  ))}
                  <input
                    type="color"
                    value={dotColor}
                    onChange={(e) => setDotColor(e.target.value)}
                    aria-label="Custom indicator color"
                    style={{
                      width: 34,
                      height: 28,
                      padding: 0,
                      border: '1px solid var(--border-strong)',
                      borderRadius: 6,
                      cursor: 'pointer',
                    }}
                  />
                </div>
              </div>

              <div className="form-field full">
                <label className="form-label" htmlFor="new-type-desc">
                  Description (optional)
                </label>
                <textarea
                  id="new-type-desc"
                  rows={2}
                  className="textarea-input"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Key characteristics, fiber use, or rearing house notes..."
                />
              </div>
            </div>
          </div>

          <div className="modal-footer">
            <button type="button" className="btn btn-outline" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? 'Saving...' : editingType ? 'Update Cocoon Type' : 'Add Cocoon Type'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
