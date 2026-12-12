import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import {
  COCOON_GRADES,
  SILKWORM_STRAINS,
  type CocoonGrade,
  type CocoonRecord,
  type CocoonRecordInput,
  type CocoonType,
} from '../types/cocoon';
import { useCocoon } from '../context/CocoonContext';
import { suggestNextBatchNo } from '../utils/formatters';

interface RecordFormModalProps {
  open: boolean;
  editingRecord?: CocoonRecord | null;
  onClose: () => void;
}

export const RecordFormModal: React.FC<RecordFormModalProps> = ({
  open,
  editingRecord,
  onClose,
}) => {
  const { records, availableCocoonTypes, addRecord, updateRecord } = useCocoon();

  const [batchNo, setBatchNo] = useState('');
  const [farmerName, setFarmerName] = useState('');
  const [cocoonType, setCocoonType] = useState<CocoonType>('Mulberry');
  const [strain, setStrain] = useState('Bivoltine Hybrid');
  const [grade, setGrade] = useState<CocoonGrade>('Grade A');
  const [weight, setWeight] = useState('');
  const [moisture, setMoisture] = useState('11.2');
  const [shellRatio, setShellRatio] = useState('21.0');
  const [recordDate, setRecordDate] = useState(new Date().toISOString().split('T')[0]);
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setFormError(null);
    if (editingRecord) {
      setBatchNo(editingRecord.batch_no);
      setFarmerName(editingRecord.farmer_name);
      setCocoonType(editingRecord.cocoon_type);
      setStrain(editingRecord.strain);
      setGrade(editingRecord.grade);
      setWeight(String(editingRecord.weight));
      setMoisture(String(editingRecord.moisture));
      setShellRatio(String(editingRecord.shell_ratio));
      setRecordDate(editingRecord.record_date);
      setNotes(editingRecord.notes ?? '');
    } else {
      setBatchNo(suggestNextBatchNo(records.map((r) => r.batch_no)));
      setFarmerName('');
      setCocoonType('Mulberry');
      setStrain('Bivoltine Hybrid');
      setGrade('Grade A');
      setWeight('');
      setMoisture('11.2');
      setShellRatio('21.0');
      setRecordDate(new Date().toISOString().split('T')[0]);
      setNotes('');
    }
  }, [open, editingRecord, records]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const parsedWeight = Number.parseFloat(weight);
    const parsedMoisture = Number.parseFloat(moisture);
    const parsedShell = Number.parseFloat(shellRatio);

    if (!batchNo.trim() || !farmerName.trim()) {
      setFormError('Batch ID and Farmer / Rearing House are required.');
      return;
    }
    if (Number.isNaN(parsedWeight) || parsedWeight <= 0) {
      setFormError('Harvest weight must be greater than 0 kg.');
      return;
    }

    const payload: CocoonRecordInput = {
      batch_no: batchNo.trim(),
      farmer_name: farmerName.trim(),
      cocoon_type: cocoonType,
      strain: strain.trim(),
      grade,
      weight: Number(parsedWeight.toFixed(2)),
      moisture: Number.isNaN(parsedMoisture) ? 11.5 : Number(parsedMoisture.toFixed(2)),
      shell_ratio: Number.isNaN(parsedShell) ? 18.0 : Number(parsedShell.toFixed(2)),
      record_date: recordDate,
      notes: notes.trim() || null,
    };

    setSubmitting(true);
    try {
      if (editingRecord) {
        await updateRecord(editingRecord.id, payload);
      } else {
        await addRecord(payload);
      }
      onClose();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save record.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <img src="/images.png" alt="COCOON-RMS" className="inline-logo" />
            <h2 className="modal-title">
              {editingRecord ? `Edit Batch ${editingRecord.batch_no}` : 'Add New Cocoon Harvest Record'}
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
                <label className="form-label" htmlFor="batch_no">
                  Batch / Lot No.
                </label>
                <input
                  id="batch_no"
                  className="text-input"
                  value={batchNo}
                  onChange={(e) => setBatchNo(e.target.value)}
                  placeholder="#B-1043"
                  required
                />
              </div>

              <div className="form-field">
                <label className="form-label" htmlFor="record_date">
                  Record Date
                </label>
                <input
                  id="record_date"
                  type="date"
                  className="text-input"
                  value={recordDate}
                  onChange={(e) => setRecordDate(e.target.value)}
                  required
                />
              </div>

              <div className="form-field full">
                <label className="form-label" htmlFor="farmer_name">
                  Farmer / Rearing House
                </label>
                <input
                  id="farmer_name"
                  className="text-input"
                  value={farmerName}
                  onChange={(e) => setFarmerName(e.target.value)}
                  placeholder="e.g., DMMMSU-SRDI Rearing House 1"
                  required
                />
              </div>

              <div className="form-field">
                <label className="form-label" htmlFor="cocoon_type">
                  Cocoon Type
                </label>
                <select
                  id="cocoon_type"
                  className="select-input"
                  value={cocoonType}
                  onChange={(e) => setCocoonType(e.target.value as CocoonType)}
                >
                  {availableCocoonTypes.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-field">
                <label className="form-label" htmlFor="strain">
                  Silkworm Strain
                </label>
                <select
                  id="strain"
                  className="select-input"
                  value={strain}
                  onChange={(e) => setStrain(e.target.value)}
                >
                  {SILKWORM_STRAINS.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-field">
                <label className="form-label" htmlFor="grade">
                  Cocoon Grade
                </label>
                <select
                  id="grade"
                  className="select-input"
                  value={grade}
                  onChange={(e) => setGrade(e.target.value as CocoonGrade)}
                >
                  {COCOON_GRADES.map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-field">
                <label className="form-label" htmlFor="weight">
                  Harvest Weight (kg)
                </label>
                <input
                  id="weight"
                  type="number"
                  step="0.01"
                  min="0.01"
                  className="text-input"
                  value={weight}
                  onChange={(e) => setWeight(e.target.value)}
                  placeholder="120.50"
                  required
                />
              </div>

              <div className="form-field">
                <label className="form-label" htmlFor="moisture">
                  Moisture Content (%)
                </label>
                <input
                  id="moisture"
                  type="number"
                  step="0.1"
                  min="0"
                  max="100"
                  className="text-input"
                  value={moisture}
                  onChange={(e) => setMoisture(e.target.value)}
                />
              </div>

              <div className="form-field">
                <label className="form-label" htmlFor="shell_ratio">
                  Shell Ratio (%)
                </label>
                <input
                  id="shell_ratio"
                  type="number"
                  step="0.1"
                  min="0"
                  max="100"
                  className="text-input"
                  value={shellRatio}
                  onChange={(e) => setShellRatio(e.target.value)}
                />
              </div>

              <div className="form-field full">
                <label className="form-label" htmlFor="notes">
                  Sorting / Inspection Notes (optional)
                </label>
                <textarea
                  id="notes"
                  rows={2}
                  className="textarea-input"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Quality observations, moisture check, rearing house remarks..."
                />
              </div>
            </div>
          </div>

          <div className="modal-footer">
            <button type="button" className="btn btn-outline" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? 'Saving...' : editingRecord ? 'Update Record' : 'Save Record'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
