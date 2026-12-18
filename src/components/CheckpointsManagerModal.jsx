import React, { useState, useEffect } from 'react';
import {
  X,
  Bell,
  BellOff,
  ArrowUp,
  ArrowDown,
  Pencil,
  Trash2,
  Plus,
  Check
} from 'lucide-react';
import {
  sortCheckpoints,
  formatTimeSlot,
  isValidTimeString
} from '../utils/checkpointUtils';

export default function CheckpointsManagerModal({
  isOpen,
  onClose,
  checkpoints,
  notificationsEnabled,
  onCreateCheckpoint,
  onUpdateCheckpoint,
  onDeleteCheckpoint,
  onReorderCheckpoints
}) {
  const [editingId, setEditingId] = useState(null);
  const [title, setTitle] = useState('');
  const [timeSlotStart, setTimeSlotStart] = useState('');
  const [deadline, setDeadline] = useState('');
  const [notify, setNotify] = useState(false);
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);

  const resetForm = () => {
    setEditingId(null);
    setTitle('');
    setTimeSlotStart('');
    setDeadline('');
    setNotify(false);
    setFormError('');
  };

  useEffect(() => {
    if (!isOpen) {
      resetForm();
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const sortedCheckpoints = sortCheckpoints(checkpoints);

  const startEdit = (cp, overrideNotify) => {
    setEditingId(cp.id);
    setTitle(cp.title || '');
    setTimeSlotStart(cp.timeSlotStart || '');
    setDeadline(cp.deadline || '');
    setNotify(typeof overrideNotify === 'boolean' ? overrideNotify : Boolean(cp.notify));
    setFormError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setFormError('Title is required.');
      return;
    }

    if (timeSlotStart && !isValidTimeString(timeSlotStart)) {
      setFormError('Time slot start must be in HH:mm format.');
      return;
    }

    if (deadline && !isValidTimeString(deadline)) {
      setFormError('Deadline must be in HH:mm format.');
      return;
    }

    if (notify && !isValidTimeString(deadline)) {
      setFormError('Set a deadline (HH:mm) to enable alerts');
      return;
    }

    setFormError('');
    setBusy(true);
    try {
      const payload = {
        title: trimmedTitle,
        timeSlotStart: timeSlotStart || '',
        deadline: deadline || '',
        notify: Boolean(notify)
      };

      if (editingId) {
        await onUpdateCheckpoint(editingId, payload);
      } else {
        const nextOrder =
          sortedCheckpoints.length > 0
            ? Math.max(...sortedCheckpoints.map((c) => c.order ?? 0)) + 1
            : 0;
        await onCreateCheckpoint({
          ...payload,
          active: true,
          order: nextOrder
        });
      }
      resetForm();
    } finally {
      setBusy(false);
    }
  };

  const handleToggleNotifyItem = (cp) => {
    const nextNotify = !cp.notify;
    if (nextNotify && (!cp.deadline || !isValidTimeString(cp.deadline))) {
      startEdit(cp, true);
      setFormError('Set a deadline (HH:mm) to enable alerts');
      return;
    }
    onUpdateCheckpoint(cp.id, { notify: nextNotify });
  };

  const handleToggleActiveItem = (cp) => {
    const currentlyActive = cp.active !== false;
    onUpdateCheckpoint(cp.id, { active: !currentlyActive });
  };

  const handleMove = (index, direction) => {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= sortedCheckpoints.length) return;

    const reordered = [...sortedCheckpoints];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(targetIndex, 0, moved);

    const normalized = reordered.map((item, idx) => ({
      ...item,
      order: idx
    }));
    onReorderCheckpoints(normalized);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Manage Checkpoints"
    >
      <div className="w-full max-w-lg max-h-[90vh] flex flex-col bg-white border border-black rounded-sm shadow-lg overflow-hidden">
        {/* Modal Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-neutral-200 bg-neutral-50">
          <h2 className="text-xs font-black uppercase tracking-wider text-black">
            Manage Checkpoints
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-neutral-500 hover:text-black rounded-xs hover:bg-neutral-200/60 transition-colors cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-5">
          {/* Create / Edit Form */}
          <form
            onSubmit={handleSubmit}
            className="p-3.5 border border-neutral-200 rounded-sm bg-neutral-50 space-y-3"
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-700">
                {editingId ? 'Edit Checkpoint' : 'New Checkpoint'}
              </span>
              {editingId && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="text-[11px] font-medium text-neutral-500 hover:text-black underline underline-offset-2 cursor-pointer"
                >
                  Cancel Edit
                </button>
              )}
            </div>

            <div>
              <label
                htmlFor="cp-title"
                className="block text-[10px] font-bold uppercase tracking-wider text-neutral-600 mb-1"
              >
                Title
              </label>
              <input
                id="cp-title"
                type="text"
                maxLength={200}
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Morning workout"
                className="w-full px-2.5 py-1.5 text-sm bg-white border border-neutral-300 rounded-xs text-black placeholder:text-neutral-400 focus:outline-none focus:border-black"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="cp-start"
                  className="block text-[10px] font-bold uppercase tracking-wider text-neutral-600 mb-1"
                >
                  Time Slot Start (Opt)
                </label>
                <input
                  id="cp-start"
                  type="time"
                  value={timeSlotStart}
                  onChange={(e) => setTimeSlotStart(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-xs font-mono bg-white border border-neutral-300 rounded-xs text-black focus:outline-none focus:border-black"
                />
              </div>

              <div>
                <label
                  htmlFor="cp-deadline"
                  className="block text-[10px] font-bold uppercase tracking-wider text-neutral-600 mb-1"
                >
                  Deadline {notify ? '(Required)' : '(Opt)'}
                </label>
                <input
                  id="cp-deadline"
                  type="time"
                  value={deadline}
                  onChange={(e) => setDeadline(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-xs font-mono bg-white border border-neutral-300 rounded-xs text-black focus:outline-none focus:border-black"
                />
              </div>
            </div>

            <div className="space-y-1.5 pt-0.5">
              <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={notify}
                  onChange={(e) => setNotify(e.target.checked)}
                  className="w-3.5 h-3.5 accent-[#E60000] cursor-pointer"
                />
                <span className="text-xs font-medium text-black">
                  Notify at deadline
                </span>
              </label>

              {notify && !notificationsEnabled && (
                <p className="text-[11px] text-neutral-500">
                  Global push notifications are currently OFF. Enable them in Settings to receive deadline alerts.
                </p>
              )}
            </div>

            {formError && (
              <p className="text-xs font-medium text-[#E60000] border border-[#E60000] bg-red-50 px-2.5 py-1.5 rounded-xs">
                {formError}
              </p>
            )}

            <div className="flex items-center gap-2 pt-1">
              <button
                type="submit"
                disabled={busy}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-black text-white text-[11px] font-bold uppercase tracking-wider rounded-xs hover:bg-neutral-800 disabled:opacity-50 transition-colors cursor-pointer"
              >
                {editingId ? (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    <span>Save Changes</span>
                  </>
                ) : (
                  <>
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Checkpoint</span>
                  </>
                )}
              </button>

              {editingId && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="px-3 py-1.5 border border-neutral-300 bg-white text-neutral-700 text-[11px] font-bold uppercase tracking-wider rounded-xs hover:border-black hover:text-black transition-colors cursor-pointer"
                >
                  Cancel
                </button>
              )}
            </div>
          </form>

          {/* Existing Checkpoints List */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="text-[11px] font-bold uppercase tracking-wider text-neutral-500">
                Existing Checkpoints ({sortedCheckpoints.length})
              </h3>
            </div>

            {sortedCheckpoints.length === 0 ? (
              <p className="text-xs text-neutral-500 py-4 text-center border border-dashed border-neutral-200 rounded-sm">
                No checkpoints configured yet.
              </p>
            ) : (
              <ul className="divide-y divide-neutral-200 border border-neutral-200 rounded-sm">
                {sortedCheckpoints.map((cp, idx) => {
                  const isActive = cp.active !== false;
                  const timeLabel = formatTimeSlot(cp);
                  const currentTimeKey = cp.timeSlotStart || cp.deadline || '99:99';
                  const prevTimeKey =
                    idx > 0
                      ? sortedCheckpoints[idx - 1].timeSlotStart ||
                        sortedCheckpoints[idx - 1].deadline ||
                        '99:99'
                      : null;
                  const nextTimeKey =
                    idx < sortedCheckpoints.length - 1
                      ? sortedCheckpoints[idx + 1].timeSlotStart ||
                        sortedCheckpoints[idx + 1].deadline ||
                        '99:99'
                      : null;
                  const canMoveUp = idx > 0 && prevTimeKey === currentTimeKey;
                  const canMoveDown =
                    idx < sortedCheckpoints.length - 1 && nextTimeKey === currentTimeKey;

                  return (
                    <li
                      key={cp.id}
                      className={`flex items-center justify-between gap-2 px-3 py-2.5 ${
                        isActive ? 'bg-white' : 'bg-neutral-50 opacity-75'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span
                            className={`text-sm font-medium truncate ${
                              isActive ? 'text-black' : 'text-neutral-500 line-through'
                            }`}
                          >
                            {cp.title}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 mt-0.5">
                          {timeLabel && (
                            <span className="font-mono text-[11px] text-neutral-500">
                              {timeLabel}
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={() => handleToggleActiveItem(cp)}
                            className={`text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-xs border cursor-pointer transition-colors ${
                              isActive
                                ? 'border-neutral-300 text-black bg-white hover:border-black'
                                : 'border-neutral-200 text-neutral-500 bg-neutral-100 hover:text-black'
                            }`}
                          >
                            {isActive ? 'Active' : 'Paused'}
                          </button>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleToggleNotifyItem(cp)}
                          className={`p-1.5 rounded-xs border transition-colors cursor-pointer ${
                            cp.notify
                              ? 'border-black bg-black text-white'
                              : 'border-neutral-200 bg-white text-neutral-400 hover:text-black hover:border-neutral-400'
                          }`}
                          title={cp.notify ? 'Disable deadline alert' : 'Enable deadline alert'}
                          aria-label={cp.notify ? 'Disable alerts' : 'Enable alerts'}
                        >
                          {cp.notify ? (
                            <Bell className="w-3.5 h-3.5" />
                          ) : (
                            <BellOff className="w-3.5 h-3.5" />
                          )}
                        </button>

                        <button
                          type="button"
                          disabled={!canMoveUp}
                          onClick={() => handleMove(idx, -1)}
                          className={`p-1.5 rounded-xs border transition-colors ${
                            !canMoveUp
                              ? 'border-neutral-100 text-neutral-300 cursor-not-allowed'
                              : 'border-neutral-200 text-neutral-600 hover:text-black hover:border-black cursor-pointer'
                          }`}
                          title={
                            canMoveUp
                              ? 'Move up'
                              : 'Sorted by time slot; reorder items with matching or empty times'
                          }
                          aria-label="Move up"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>

                        <button
                          type="button"
                          disabled={!canMoveDown}
                          onClick={() => handleMove(idx, 1)}
                          className={`p-1.5 rounded-xs border transition-colors ${
                            !canMoveDown
                              ? 'border-neutral-100 text-neutral-300 cursor-not-allowed'
                              : 'border-neutral-200 text-neutral-600 hover:text-black hover:border-black cursor-pointer'
                          }`}
                          title={
                            canMoveDown
                              ? 'Move down'
                              : 'Sorted by time slot; reorder items with matching or empty times'
                          }
                          aria-label="Move down"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>

                        <button
                          type="button"
                          onClick={() => startEdit(cp)}
                          className="p-1.5 rounded-xs border border-neutral-200 text-neutral-600 hover:text-black hover:border-black transition-colors cursor-pointer"
                          title="Edit checkpoint"
                          aria-label="Edit checkpoint"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>

                        <button
                          type="button"
                          onClick={() => onDeleteCheckpoint(cp.id)}
                          className="p-1.5 rounded-xs border border-neutral-200 text-neutral-600 hover:text-[#E60000] hover:border-[#E60000] transition-colors cursor-pointer"
                          title="Delete checkpoint"
                          aria-label="Delete checkpoint"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
