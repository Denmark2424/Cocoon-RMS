import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Calendar, Droplets, Edit3, Layers, Lock, Scale, Trash2, User, X } from 'lucide-react';
import type { CocoonRecord } from '../types/cocoon';
import { formatDate, formatPercent, formatWeight } from '../utils/formatters';
import { useCocoon } from '../context/CocoonContext';

interface RecordDetailModalProps {
  record: CocoonRecord | null;
  onClose: () => void;
  onEdit: (record: CocoonRecord) => void;
  onDelete: (record: CocoonRecord) => void;
}

export function gradeBadgeClass(grade: CocoonRecord['grade']): string {
  switch (grade) {
    case 'Grade A':
      return 'badge badge-grade-a';
    case 'Grade B':
      return 'badge badge-grade-b';
    case 'Grade C':
      return 'badge badge-grade-c';
    case 'Defective':
      return 'badge badge-defective';
  }
}

export const RecordDetailModal: React.FC<RecordDetailModalProps> = ({
  record,
  onClose,
  onEdit,
  onDelete,
}) => {
  const { isAdmin } = useCocoon();
  const navigate = useNavigate();

  if (!record) return null;

  const moistureHigh = record.moisture > 12.5;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <img src="/images.png" alt="COCOON-RMS" className="inline-logo" />
            <div>
              <h2 className="modal-title">Batch Details — {record.batch_no}</h2>
              <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginTop: 2 }}>
                Logged on {formatDate(record.record_date)}
              </div>
            </div>
          </div>
          <button type="button" className="btn btn-outline btn-sm" onClick={onClose} aria-label="Close">
            <X size={16} />
          </button>
        </div>

        <div className="modal-body">
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '14px 16px',
              background: 'var(--primary-soft)',
              borderRadius: '10px',
              marginBottom: '18px',
            }}
          >
            <div>
              <div style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--primary)' }}>
                NET HARVEST WEIGHT
              </div>
              <div style={{ fontSize: '1.5rem', fontWeight: 800 }}>
                {formatWeight(record.weight)}
              </div>
            </div>
            <span className={gradeBadgeClass(record.grade)} style={{ fontSize: '0.86rem', padding: '6px 12px' }}>
              {record.grade}
            </span>
          </div>

          <div className="form-grid" style={{ gap: '12px' }}>
            <div className="card card-pad" style={{ padding: '12px 14px' }}>
              <div className="kpi-top">
                <span>Farmer / Rearing House</span>
                <User size={15} />
              </div>
              <div style={{ fontWeight: 600, marginTop: 6 }}>{record.farmer_name}</div>
            </div>

            <div className="card card-pad" style={{ padding: '12px 14px' }}>
              <div className="kpi-top">
                <span>Cocoon Type &amp; Strain</span>
                <Layers size={15} />
              </div>
              <div style={{ fontWeight: 600, marginTop: 6 }}>
                {record.cocoon_type} • {record.strain}
              </div>
            </div>

            <div className="card card-pad" style={{ padding: '12px 14px' }}>
              <div className="kpi-top">
                <span>Moisture Level</span>
                <Droplets size={15} />
              </div>
              <div
                style={{
                  fontWeight: 700,
                  marginTop: 6,
                  color: moistureHigh ? 'var(--danger)' : 'var(--primary)',
                }}
              >
                {formatPercent(record.moisture, 1)}{' '}
                <span style={{ fontSize: '0.78rem', fontWeight: 500 }}>
                  ({moistureHigh ? 'Above 12.5% target' : 'Within safe storage range'})
                </span>
              </div>
            </div>

            <div className="card card-pad" style={{ padding: '12px 14px' }}>
              <div className="kpi-top">
                <span>Shell Ratio</span>
                <Scale size={15} />
              </div>
              <div style={{ fontWeight: 700, marginTop: 6 }}>
                {formatPercent(record.shell_ratio, 1)}
              </div>
            </div>
          </div>

          <div style={{ marginTop: 14 }} className="card card-pad">
            <div className="kpi-top" style={{ marginBottom: 6 }}>
              <span>Sorting &amp; Inspection Notes</span>
              <Calendar size={15} />
            </div>
            <div style={{ fontSize: '0.9rem', color: record.notes ? 'var(--text-main)' : 'var(--text-light)' }}>
              {record.notes || 'No inspection notes recorded for this batch.'}
            </div>
          </div>
        </div>

        <div className="modal-footer">
          {isAdmin ? (
            <>
              <button
                type="button"
                className="btn btn-danger-outline"
                onClick={() => onDelete(record)}
              >
                <Trash2 size={15} /> Delete
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => onEdit(record)}
              >
                <Edit3 size={15} /> Edit Batch
              </button>
            </>
          ) : (
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                onClose();
                navigate('/login');
              }}
            >
              <Lock size={15} /> Admin Login to Edit / Delete
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
