import React, { useState } from 'react';
import { Alert, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Pencil, Trash2 } from 'lucide-react-native';
import api from '../../services/api/client';
import { useAuth } from '../../context/AuthContext';
import { COLORS } from '../../constants/theme';
import Modal from './Modal';
import { DatePickerField, InputField, PrimaryButton, SelectField, SwitchField } from './FormControls';
import { notify } from './Toast';

interface FieldMeta {
  key: string;
  name?: string;
  label?: string;
  type?: string;
  options?: string | Array<string | { label: string; value: string | number }>;
  required?: boolean;
  readOnly?: boolean;
}

interface RecordActionsProps {
  resource: string;
  id: number | string;
  name?: string;
  module?: string;
  allowOwned?: boolean;
  endpoint?: string;
  onChanged?: () => void;
  disableEdit?: boolean;
  disableDelete?: boolean;
  deleteLabel?: string;
  deletePrompt?: string;
}

export const RecordActions: React.FC<RecordActionsProps> = ({
  resource,
  id,
  name,
  module,
  allowOwned = false,
  endpoint,
  onChanged,
  disableEdit = false,
  disableDelete = false,
  deleteLabel = 'Delete',
  deletePrompt,
}) => {
  const { isSuperAdmin, hasPermission } = useAuth();
  const targetEndpoint = endpoint || `/records/${resource}/${id}`;
  const permModule = module || resource;

  const canEdit = !disableEdit && (isSuperAdmin || allowOwned || hasPermission(permModule, 'edit'));
  const canDelete = !disableDelete && (isSuperAdmin || allowOwned || hasPermission(permModule, 'delete'));

  const [editOpen, setEditOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [fields, setFields] = useState<FieldMeta[]>([]);
  const [formValues, setFormValues] = useState<Record<string, any>>({});
  const [originalValues, setOriginalValues] = useState<Record<string, any>>({});
  const [masters, setMasters] = useState<Record<string, any[]>>({});

  if (!canEdit && !canDelete) return null;

  const openEdit = async () => {
    try {
      setLoading(true);
      setEditOpen(true);
      const res = await api.get(targetEndpoint);
      const payload = res.data?.data || res.data || {};
      const record = payload.record || payload;
      const topFields: FieldMeta[] = Array.isArray(res.data?.fields)
        ? res.data.fields
        : Array.isArray(payload.fields)
          ? payload.fields
          : [];

      if (topFields.some((f) => f.type === 'master')) {
        try {
          const mRes = await api.get('/masters/all');
          setMasters(mRes.data?.data || {});
        } catch {
          setMasters({});
        }
      }

      const computedFields: FieldMeta[] =
        topFields.length > 0
          ? topFields.map((f) => ({ ...f, key: f.key || f.name || '' }))
          : Object.keys(record)
              .filter(
                (k) =>
                  ![
                    'id',
                    'created_at',
                    'updated_at',
                    'deleted_at',
                    'password_hash',
                    'created_by',
                  ].includes(k) &&
                  (record[k] === null || typeof record[k] !== 'object'),
              )
              .map((k) => ({
                key: k,
                label: k.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
                type:
                  typeof record[k] === 'boolean'
                    ? 'checkbox'
                    : typeof record[k] === 'number'
                      ? 'number'
                      : 'text',
              }));

      setFields(computedFields);
      const init: Record<string, any> = {};
      computedFields.forEach((f) => {
        init[f.key] = record[f.key];
      });
      setFormValues(init);
      setOriginalValues(init);
    } catch (err: any) {
      setEditOpen(false);
      notify.error(err?.response?.data?.message || err?.message || 'Failed to load record');
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    try {
      const changed = Object.fromEntries(
        Object.entries(formValues).filter(([k, v]) => v !== originalValues[k]),
      );
      if (Object.keys(changed).length === 0) {
        setEditOpen(false);
        return;
      }
      setSaving(true);
      const res = await api.patch(targetEndpoint, changed);
      notify.success(res.data?.message || `${name || 'Record'} updated.`);
      setEditOpen(false);
      onChanged?.();
    } catch (err: any) {
      notify.error(err?.response?.data?.message || err?.message || 'Update failed');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = () => {
    Alert.alert(
      `${deleteLabel} ${name || resource}`,
      deletePrompt || `Are you sure you want to ${deleteLabel.toLowerCase()} "${name || `#${id}`}"?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: deleteLabel,
          style: 'destructive',
          onPress: async () => {
            try {
              const res = await api.delete(targetEndpoint);
              notify.success(res.data?.message || `${name || 'Record'} removed.`);
              onChanged?.();
            } catch (err: any) {
              notify.error(err?.response?.data?.message || err?.message || 'Delete failed');
            }
          },
        },
      ],
    );
  };

  return (
    <View style={styles.row}>
      {canEdit ? (
        <TouchableOpacity onPress={openEdit} style={styles.editBtn}>
          <Pencil size={13} color={COLORS.brand700} />
          <Text style={styles.editText}>Edit</Text>
        </TouchableOpacity>
      ) : null}
      {canDelete ? (
        <TouchableOpacity onPress={handleDelete} style={styles.delBtn}>
          <Trash2 size={13} color={COLORS.rose600} />
          <Text style={styles.delText}>{deleteLabel}</Text>
        </TouchableOpacity>
      ) : null}

      <Modal
        isOpen={editOpen}
        onClose={() => setEditOpen(false)}
        title={`Edit ${name || resource}`}
      >
        {loading ? (
          <Text style={styles.loadingText}>Loading record fields...</Text>
        ) : (
          <View>
            {fields.map((f) => {
              const fk = f.key;
              const val = formValues[fk];
              const label = f.label || fk.replace(/_/g, ' ');
              if (f.type === 'master' && typeof f.options === 'string') {
                const snake = f.options.replace(/[A-Z]/g, (l) => '_' + l.toLowerCase());
                const list = masters[f.options] || masters[snake] || [];
                const opts = list.map((item: any) => ({
                  label: item.name || item.code || String(item.id),
                  value: item.id,
                }));
                if (val != null && val !== '' && !opts.some((o) => String(o.value) === String(val))) {
                  opts.unshift({ label: String(val), value: val });
                }
                return (
                  <SelectField
                    key={fk}
                    label={label}
                    required={f.required}
                    value={val}
                    options={opts}
                    onChange={(v) => setFormValues((prev) => ({ ...prev, [fk]: v }))}
                    disabled={f.readOnly}
                  />
                );
              }
              if (Array.isArray(f.options) && f.options.length > 0) {
                const opts = f.options.map((o) =>
                  typeof o === 'string' ? { label: o, value: o } : o,
                );
                return (
                  <SelectField
                    key={fk}
                    label={label}
                    required={f.required}
                    value={val}
                    options={opts}
                    onChange={(v) => setFormValues((prev) => ({ ...prev, [fk]: v }))}
                    disabled={f.readOnly}
                  />
                );
              }
              if (f.type === 'checkbox' || f.type === 'boolean') {
                return (
                  <SwitchField
                    key={fk}
                    label={label}
                    value={Boolean(val)}
                    onChange={(v) => setFormValues((prev) => ({ ...prev, [fk]: v }))}
                  />
                );
              }
              if (f.type === 'date') {
                return (
                  <DatePickerField
                    key={fk}
                    label={label}
                    required={f.required}
                    disabled={f.readOnly}
                    value={val ? String(val).slice(0, 10) : ''}
                    onChange={(v) => setFormValues((prev) => ({ ...prev, [fk]: v }))}
                  />
                );
              }
              return (
                <InputField
                  key={fk}
                  label={label}
                  required={f.required}
                  value={val}
                  editable={!f.readOnly}
                  keyboardType={f.type === 'number' ? 'decimal-pad' : 'default'}
                  multiline={f.type === 'textarea'}
                  onChangeText={(v) => setFormValues((prev) => ({ ...prev, [fk]: v }))}
                />
              );
            })}
            <View style={styles.footerBtns}>
              <PrimaryButton
                title="Cancel"
                variant="outline"
                onPress={() => setEditOpen(false)}
              />
              <PrimaryButton
                title="Save Changes"
                loading={saving}
                onPress={handleSave}
              />
            </View>
          </View>
        )}
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  editBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: COLORS.brand50,
    borderWidth: 1,
    borderColor: COLORS.brand200,
  },
  editText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.brand700,
  },
  delBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: COLORS.rose50,
    borderWidth: 1,
    borderColor: COLORS.rose200,
  },
  delText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.rose600,
  },
  loadingText: {
    textAlign: 'center',
    paddingVertical: 20,
    fontSize: 12,
    color: COLORS.slate500,
  },
  footerBtns: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
    marginTop: 8,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.slate200,
  },
});

export default RecordActions;
