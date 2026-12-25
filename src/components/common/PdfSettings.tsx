import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import api from '../../services/api/client';
import Modal from './Modal';
import { InputField, PrimaryButton } from './FormControls';
import { notify } from './Toast';
import { COLORS } from '../../constants/theme';
import { useAuth } from '../../context/AuthContext';

interface PdfSettingsProps {
  isOpen: boolean;
  onClose: () => void;
}

export const PdfSettingsModal: React.FC<PdfSettingsProps> = ({ isOpen, onClose }) => {
  const { isSuperAdmin, hasPermission } = useAuth();
  const canSave = isSuperAdmin || hasPermission('settings', 'edit');
  const [form, setForm] = useState<Record<string, any>>({});
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const fields: Array<[string, string, boolean?]> = [
    ['name', 'Company Legal Name', true],
    ['address', 'Registered Address'],
    ['city', 'City'],
    ['state', 'State'],
    ['pincode', 'Postal Code'],
    ['country', 'Country'],
    ['phone', 'Official Phone'],
    ['email', 'Official Email'],
    ['website', 'Website'],
    ['gstin', 'GSTIN'],
    ['pan', 'PAN'],
    ['iec_no', 'IEC'],
    ['bank_name', 'Bank Name'],
    ['branch', 'Branch'],
    ['account_no', 'Bank Account No'],
    ['ifsc', 'IFSC'],
    ['swift_code', 'SWIFT'],
  ];

  useEffect(() => {
    if (!isOpen) return;
    (async () => {
      try {
        setLoading(true);
        const res = await api.get('/masters/company?for_pdf=1');
        if (res.data?.success && res.data.data) {
          setForm(res.data.data);
        }
      } catch (err: any) {
        notify.error(err?.response?.data?.message || 'Failed to load company PDF settings');
      } finally {
        setLoading(false);
      }
    })();
  }, [isOpen]);

  const handleSave = async () => {
    if (!String(form.name || '').trim()) {
      notify.error('Company name is required.');
      return;
    }
    try {
      setSaving(true);
      const values = Object.fromEntries(
        fields.map(([key]) => [key, typeof form[key] === 'string' ? form[key].trim() || null : form[key] ?? null]),
      );
      const res = await api.put('/masters/company', values);
      notify.success(res.data?.message || 'Company details saved');
      onClose();
    } catch (err: any) {
      notify.error(err?.response?.data?.message || err?.message || 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Company & PDF Document Settings">
      {loading ? (
        <Text style={styles.msg}>Loading company profile...</Text>
      ) : (
        <View>
          {form.sample ? (
            <View style={styles.warnBox}>
              <Text style={styles.warnText}>
                The existing profile matches the demo company. Saving replaces company and bank details on PDFs.
              </Text>
            </View>
          ) : null}
          {fields.map(([key, label, required]) => (
            <InputField
              key={key}
              label={label}
              required={Boolean(required)}
              value={form[key]}
              editable={canSave}
              onChangeText={(v) => setForm((prev) => ({ ...prev, [key]: v }))}
            />
          ))}
          <View style={styles.footer}>
            <PrimaryButton title="Close" variant="outline" onPress={onClose} />
            {canSave ? (
              <PrimaryButton title="Save PDF Settings" loading={saving} onPress={handleSave} />
            ) : null}
          </View>
        </View>
      )}
    </Modal>
  );
};

const styles = StyleSheet.create({
  msg: {
    textAlign: 'center',
    padding: 20,
    fontSize: 12,
    color: COLORS.slate500,
  },
  warnBox: {
    backgroundColor: COLORS.amber50,
    borderWidth: 1,
    borderColor: COLORS.amber200,
    borderRadius: 10,
    padding: 10,
    marginBottom: 10,
  },
  warnText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: COLORS.amber800,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.slate200,
  },
});

export default PdfSettingsModal;
