import React, { useMemo, useState } from 'react';
import {
  FlatList,
  Modal as RNModal,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Calendar, Check, ChevronDown, ChevronLeft, ChevronRight, Search, X } from 'lucide-react-native';
import { COLORS } from '../../constants/theme';

export interface SelectOption {
  label: string;
  value: string | number;
  subtitle?: string;
}

interface InputFieldProps {
  label: string;
  value: string | number | undefined | null;
  onChangeText: (v: string) => void;
  placeholder?: string;
  required?: boolean;
  keyboardType?: 'default' | 'numeric' | 'decimal-pad' | 'numbers-and-punctuation' | 'email-address' | 'phone-pad';
  secureTextEntry?: boolean;
  multiline?: boolean;
  editable?: boolean;
  hint?: string;
}

export const InputField: React.FC<InputFieldProps> = ({
  label,
  value,
  onChangeText,
  placeholder,
  required,
  keyboardType = 'default',
  secureTextEntry,
  multiline,
  editable = true,
  hint,
}) => (
  <View style={styles.fieldWrap}>
    <Text style={styles.label}>
      {label}
      {required ? <Text style={styles.req}> *</Text> : null}
    </Text>
    <TextInput
      value={value === undefined || value === null ? '' : String(value)}
      onChangeText={onChangeText}
      placeholder={placeholder}
      placeholderTextColor={COLORS.slate400}
      keyboardType={keyboardType}
      secureTextEntry={secureTextEntry}
      multiline={multiline}
      editable={editable}
      style={[
        styles.input,
        multiline && styles.multiline,
        !editable && styles.disabledInput,
      ]}
    />
    {hint ? <Text style={styles.hint}>{hint}</Text> : null}
  </View>
);

interface SelectFieldProps {
  label: string;
  value: string | number | undefined | null;
  options: SelectOption[];
  onChange: (value: string) => void;
  placeholder?: string;
  required?: boolean;
  disabled?: boolean;
}

export const SelectField: React.FC<SelectFieldProps> = ({
  label,
  value,
  options,
  onChange,
  placeholder = '-- Select --',
  required,
  disabled,
}) => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');

  const selectedLabel = useMemo(() => {
    const found = options.find((o) => String(o.value) === String(value ?? ''));
    return found ? found.label : '';
  }, [options, value]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (o) =>
        o.label.toLowerCase().includes(q) ||
        (o.subtitle && o.subtitle.toLowerCase().includes(q)),
    );
  }, [options, query]);

  return (
    <View style={styles.fieldWrap}>
      <Text style={styles.label}>
        {label}
        {required ? <Text style={styles.req}> *</Text> : null}
      </Text>
      <TouchableOpacity
        disabled={disabled}
        onPress={() => {
          setQuery('');
          setOpen(true);
        }}
        style={[styles.selectBox, disabled && styles.disabledInput]}
      >
        <Text
          style={[styles.selectText, !selectedLabel && { color: COLORS.slate400 }]}
          numberOfLines={1}
        >
          {selectedLabel || placeholder}
        </Text>
        <ChevronDown size={16} color={COLORS.slate500} />
      </TouchableOpacity>

      <RNModal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <View style={styles.pickerBackdrop}>
          <View style={styles.pickerSheet}>
            <View style={styles.pickerHeader}>
              <Text style={styles.pickerTitle}>{label}</Text>
              <TouchableOpacity onPress={() => setOpen(false)}>
                <X size={18} color={COLORS.slate600} />
              </TouchableOpacity>
            </View>
            <View style={styles.pickerSearchRow}>
              <Search size={14} color={COLORS.slate400} />
              <TextInput
                value={query}
                onChangeText={setQuery}
                placeholder="Search options..."
                placeholderTextColor={COLORS.slate400}
                style={styles.pickerSearchInput}
              />
            </View>
            <FlatList
              data={[{ label: placeholder, value: '' }, ...filtered]}
              keyExtractor={(item, idx) => `${String(item.value)}-${idx}`}
              renderItem={({ item }) => {
                const isSelected = String(item.value) === String(value ?? '');
                return (
                  <TouchableOpacity
                    style={[styles.pickerRow, isSelected && styles.pickerRowActive]}
                    onPress={() => {
                      onChange(String(item.value));
                      setOpen(false);
                    }}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.pickerRowText, isSelected && styles.pickerRowTextActive]}>
                        {item.label}
                      </Text>
                      {item.subtitle ? (
                        <Text style={styles.pickerRowSub}>{item.subtitle}</Text>
                      ) : null}
                    </View>
                    {isSelected ? <Check size={16} color={COLORS.brand600} /> : null}
                  </TouchableOpacity>
                );
              }}
              ListEmptyComponent={
                <Text style={styles.emptyOpts}>No matching options</Text>
              }
            />
          </View>
        </View>
      </RNModal>
    </View>
  );
};

interface SwitchFieldProps {
  label: string;
  value: boolean;
  onChange: (val: boolean) => void;
  subtitle?: string;
}

export const SwitchField: React.FC<SwitchFieldProps> = ({
  label,
  value,
  onChange,
  subtitle,
}) => (
  <View style={styles.switchRow}>
    <View style={{ flex: 1 }}>
      <Text style={styles.label}>{label}</Text>
      {subtitle ? <Text style={styles.hint}>{subtitle}</Text> : null}
    </View>
    <Switch
      value={Boolean(value)}
      onValueChange={onChange}
      trackColor={{ false: COLORS.slate300, true: COLORS.brand600 }}
      thumbColor={COLORS.white}
    />
  </View>
);

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
const pad2 = (n: number) => String(n).padStart(2, '0');

function parseDateParts(raw?: string | null) {
  const s = String(raw || '').trim();
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2}))?/);
  if (m) {
    const year = Number(m[1]);
    const month = Number(m[2]) - 1;
    const day = Number(m[3]);
    const hour = m[4] !== undefined ? Number(m[4]) : 10;
    const minute = m[5] !== undefined ? Number(m[5]) : 0;
    if (month >= 0 && month <= 11 && day >= 1 && day <= 31) {
      return { year, month, day, hour, minute };
    }
  }
  const now = new Date();
  return {
    year: now.getFullYear(),
    month: now.getMonth(),
    day: now.getDate(),
    hour: now.getHours(),
    minute: now.getMinutes(),
  };
}

interface DatePickerFieldProps {
  label: string;
  value: string | undefined | null;
  onChange: (val: string) => void;
  placeholder?: string;
  required?: boolean;
  disabled?: boolean;
  includeTime?: boolean;
  hint?: string;
}

export const DatePickerField: React.FC<DatePickerFieldProps> = ({
  label,
  value,
  onChange,
  placeholder = 'Select date...',
  required,
  disabled,
  includeTime = false,
  hint,
}) => {
  const [open, setOpen] = useState(false);
  const initial = parseDateParts(value);
  const [viewYear, setViewYear] = useState(initial.year);
  const [viewMonth, setViewMonth] = useState(initial.month);
  const [selDate, setSelDate] = useState({ year: initial.year, month: initial.month, day: initial.day });
  const [hour, setHour] = useState(initial.hour);
  const [minute, setMinute] = useState(initial.minute);

  const openModal = () => {
    if (disabled) return;
    const p = parseDateParts(value);
    setViewYear(p.year);
    setViewMonth(p.month);
    setSelDate({ year: p.year, month: p.month, day: p.day });
    setHour(p.hour);
    setMinute(p.minute);
    setOpen(true);
  };

  const today = new Date();
  const todayStr = `${today.getFullYear()}-${pad2(today.getMonth() + 1)}-${pad2(today.getDate())}`;

  const firstWeekday = new Date(viewYear, viewMonth, 1).getDay();
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const cells: Array<number | null> = [];
  for (let i = 0; i < firstWeekday; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);
  while (cells.length % 7 !== 0) cells.push(null);

  const stepMonth = (delta: number) => {
    let m = viewMonth + delta;
    let y = viewYear;
    if (m < 0) {
      m = 11;
      y -= 1;
    } else if (m > 11) {
      m = 0;
      y += 1;
    }
    setViewMonth(m);
    setViewYear(y);
  };

  const commitDate = (y: number, m: number, d: number, h: number, min: number) => {
    const base = `${y}-${pad2(m + 1)}-${pad2(d)}`;
    onChange(includeTime ? `${base}T${pad2(h)}:${pad2(min)}` : base);
    setOpen(false);
  };

  const displayText = useMemo(() => {
    const raw = String(value || '').trim();
    if (!raw) return '';
    const m = raw.match(/^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2}))?/);
    if (!m) return raw;
    const dt = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
    const formatted = dt.toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
    return includeTime && m[4] ? `${formatted}, ${m[4]}:${m[5]}` : formatted;
  }, [value, includeTime]);

  return (
    <View style={styles.fieldWrap}>
      <Text style={styles.label}>
        {label}
        {required ? <Text style={styles.req}> *</Text> : null}
      </Text>
      <TouchableOpacity
        style={[styles.selectBox, disabled && styles.disabledInput]}
        activeOpacity={disabled ? 1 : 0.75}
        onPress={openModal}
      >
        <Calendar size={15} color={disabled ? COLORS.slate400 : COLORS.accent} />
        <Text
          style={[styles.selectText, !displayText && { color: COLORS.slate400 }]}
          numberOfLines={1}
        >
          {displayText || placeholder}
        </Text>
        {value && !required && !disabled ? (
          <TouchableOpacity
            onPress={() => onChange('')}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <X size={15} color={COLORS.slate400} />
          </TouchableOpacity>
        ) : (
          <ChevronDown size={15} color={COLORS.slate500} />
        )}
      </TouchableOpacity>
      {hint ? <Text style={styles.hint}>{hint}</Text> : null}

      <RNModal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <View style={styles.pickerBackdrop}>
          <View style={styles.dateSheet}>
            <View style={styles.pickerHeader}>
              <Text style={styles.pickerTitle}>{label}</Text>
              <TouchableOpacity onPress={() => setOpen(false)}>
                <X size={18} color={COLORS.slate600} />
              </TouchableOpacity>
            </View>

            <View style={styles.calNavRow}>
              <TouchableOpacity onPress={() => setViewYear((y) => y - 1)} style={styles.calYearBtn}>
                <Text style={styles.calYearText}>« Yr</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => stepMonth(-1)} style={styles.calArrowBtn}>
                <ChevronLeft size={18} color={COLORS.slate800} />
              </TouchableOpacity>
              <Text style={styles.calMonthTitle}>
                {MONTH_NAMES[viewMonth]} {viewYear}
              </Text>
              <TouchableOpacity onPress={() => stepMonth(1)} style={styles.calArrowBtn}>
                <ChevronRight size={18} color={COLORS.slate800} />
              </TouchableOpacity>
              <TouchableOpacity onPress={() => setViewYear((y) => y + 1)} style={styles.calYearBtn}>
                <Text style={styles.calYearText}>Yr »</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.calGrid}>
              {WEEKDAYS.map((w) => (
                <View key={w} style={styles.calCell}>
                  <Text style={styles.calWeekday}>{w}</Text>
                </View>
              ))}
              {cells.map((day, idx) => {
                if (!day) return <View key={`e-${idx}`} style={styles.calCell} />;
                const cellStr = `${viewYear}-${pad2(viewMonth + 1)}-${pad2(day)}`;
                const isSelected =
                  selDate.year === viewYear && selDate.month === viewMonth && selDate.day === day;
                const isToday = cellStr === todayStr;
                return (
                  <TouchableOpacity
                    key={cellStr}
                    style={styles.calCell}
                    activeOpacity={0.75}
                    onPress={() => {
                      setSelDate({ year: viewYear, month: viewMonth, day });
                      if (!includeTime) {
                        commitDate(viewYear, viewMonth, day, hour, minute);
                      }
                    }}
                  >
                    <View
                      style={[
                        styles.calDayCircle,
                        isToday && !isSelected && styles.calDayToday,
                        isSelected && styles.calDaySelected,
                      ]}
                    >
                      <Text
                        style={[
                          styles.calDayText,
                          isToday && !isSelected && styles.calDayTodayText,
                          isSelected && styles.calDaySelectedText,
                        ]}
                      >
                        {day}
                      </Text>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>

            {includeTime ? (
              <View style={styles.timeRow}>
                <Text style={styles.timeLabel}>Time:</Text>
                <TouchableOpacity
                  onPress={() => setHour((h) => (h + 23) % 24)}
                  style={styles.timeStepBtn}
                >
                  <Text style={styles.timeStepText}>-1h</Text>
                </TouchableOpacity>
                <Text style={styles.timeValue}>
                  {pad2(hour)}:{pad2(minute)}
                </Text>
                <TouchableOpacity
                  onPress={() => setHour((h) => (h + 1) % 24)}
                  style={styles.timeStepBtn}
                >
                  <Text style={styles.timeStepText}>+1h</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => setMinute((m) => (m + 15) % 60)}
                  style={styles.timeStepBtn}
                >
                  <Text style={styles.timeStepText}>+15m</Text>
                </TouchableOpacity>
              </View>
            ) : null}

            <View style={styles.dateFooter}>
              <TouchableOpacity
                onPress={() => {
                  const n = new Date();
                  commitDate(n.getFullYear(), n.getMonth(), n.getDate(), n.getHours(), n.getMinutes());
                }}
                style={styles.calTodayBtn}
              >
                <Text style={styles.calTodayBtnText}>Today</Text>
              </TouchableOpacity>
              {!required ? (
                <TouchableOpacity
                  onPress={() => {
                    onChange('');
                    setOpen(false);
                  }}
                  style={styles.calClearBtn}
                >
                  <Text style={styles.calClearBtnText}>Clear</Text>
                </TouchableOpacity>
              ) : null}
              <TouchableOpacity
                onPress={() => commitDate(selDate.year, selDate.month, selDate.day, hour, minute)}
                style={styles.calConfirmBtn}
              >
                <Text style={styles.calConfirmBtnText}>Select</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </RNModal>
    </View>
  );
};

export const PrimaryButton: React.FC<{
  title: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
  variant?: 'brand' | 'emerald' | 'rose' | 'slate' | 'outline';
  icon?: React.ReactNode;
}> = ({ title, onPress, loading, disabled, variant = 'brand', icon }) => {
  const bg =
    variant === 'emerald'
      ? COLORS.emerald600
      : variant === 'rose'
        ? COLORS.rose600
        : variant === 'slate'
          ? COLORS.slate800
          : variant === 'outline'
            ? COLORS.white
            : COLORS.brand600;
  const textColor = variant === 'outline' ? COLORS.slate700 : COLORS.white;
  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={disabled || loading}
      activeOpacity={0.8}
      style={[
        styles.btn,
        { backgroundColor: bg },
        variant === 'outline' && styles.btnOutline,
        (disabled || loading) && { opacity: 0.55 },
      ]}
    >
      {icon}
      <Text style={[styles.btnText, { color: textColor }]}>
        {loading ? 'Saving...' : title}
      </Text>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  fieldWrap: {
    marginBottom: 12,
  },
  label: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.slate700,
    marginBottom: 5,
  },
  req: {
    color: COLORS.rose600,
  },
  hint: {
    fontSize: 10,
    color: COLORS.slate500,
    marginTop: 3,
  },
  input: {
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.slate300,
    borderRadius: 10,
    paddingHorizontal: 11,
    paddingVertical: 9,
    fontSize: 13,
    color: COLORS.slate900,
  },
  multiline: {
    minHeight: 74,
    textAlignVertical: 'top',
  },
  disabledInput: {
    backgroundColor: COLORS.slate100,
    color: COLORS.slate500,
  },
  selectBox: {
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.slate300,
    borderRadius: 10,
    paddingHorizontal: 11,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  selectText: {
    flex: 1,
    fontSize: 13,
    color: COLORS.slate900,
    fontWeight: '500',
  },
  pickerBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    justifyContent: 'center',
    padding: 18,
  },
  pickerSheet: {
    backgroundColor: COLORS.white,
    borderRadius: 14,
    maxHeight: '75%',
    overflow: 'hidden',
  },
  pickerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 14,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.slate200,
  },
  pickerTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.slate900,
  },
  pickerSearchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.slate100,
    backgroundColor: COLORS.slate50,
  },
  pickerSearchInput: {
    flex: 1,
    fontSize: 13,
    color: COLORS.slate900,
    paddingVertical: 4,
  },
  pickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.slate100,
  },
  pickerRowActive: {
    backgroundColor: COLORS.brand50,
  },
  pickerRowText: {
    fontSize: 13,
    color: COLORS.slate800,
    fontWeight: '600',
  },
  pickerRowTextActive: {
    color: COLORS.brand700,
    fontWeight: '800',
  },
  pickerRowSub: {
    fontSize: 11,
    color: COLORS.slate500,
    marginTop: 1,
  },
  emptyOpts: {
    textAlign: 'center',
    padding: 20,
    fontSize: 12,
    color: COLORS.slate400,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
    marginBottom: 8,
  },
  btn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingHorizontal: 15,
    paddingVertical: 11,
    borderRadius: 12,
  },
  btnOutline: {
    backgroundColor: COLORS.slate50,
    borderWidth: 1,
    borderColor: COLORS.slate200,
  },
  btnText: {
    fontSize: 13,
    fontWeight: '800',
  },
  dateSheet: {
    backgroundColor: COLORS.white,
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: COLORS.slate200,
  },
  calNavRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: COLORS.slate50,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.slate200,
  },
  calYearBtn: {
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.slate200,
  },
  calYearText: {
    fontSize: 11,
    fontWeight: '800',
    color: COLORS.slate700,
  },
  calArrowBtn: {
    padding: 5,
    borderRadius: 8,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.slate200,
  },
  calMonthTitle: {
    fontSize: 14,
    fontWeight: '900',
    color: COLORS.brand700,
    flex: 1,
    textAlign: 'center',
  },
  calGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  calCell: {
    width: '14.2857%',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 4,
  },
  calWeekday: {
    fontSize: 11,
    fontWeight: '800',
    color: COLORS.slate400,
    textTransform: 'uppercase',
  },
  calDayCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  calDayToday: {
    backgroundColor: COLORS.accentSoft,
    borderWidth: 1,
    borderColor: COLORS.accentBorder,
  },
  calDaySelected: {
    backgroundColor: COLORS.brand700,
  },
  calDayText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.slate800,
  },
  calDayTodayText: {
    color: COLORS.accentDark,
    fontWeight: '800',
  },
  calDaySelectedText: {
    color: COLORS.white,
    fontWeight: '900',
  },
  timeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.slate100,
    backgroundColor: COLORS.slate50,
  },
  timeLabel: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.slate600,
  },
  timeStepBtn: {
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.slate200,
  },
  timeStepText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: COLORS.brand700,
  },
  timeValue: {
    fontSize: 14,
    fontWeight: '900',
    color: COLORS.accentDark,
    minWidth: 48,
    textAlign: 'center',
  },
  dateFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 8,
    padding: 12,
    borderTopWidth: 1,
    borderTopColor: COLORS.slate200,
    backgroundColor: COLORS.white,
  },
  calTodayBtn: {
    marginRight: 'auto',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 9,
    backgroundColor: COLORS.accentSoft,
    borderWidth: 1,
    borderColor: COLORS.accentBorder,
  },
  calTodayBtnText: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.accentDark,
  },
  calClearBtn: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 9,
    backgroundColor: COLORS.slate100,
  },
  calClearBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.slate700,
  },
  calConfirmBtn: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 9,
    backgroundColor: COLORS.brand700,
  },
  calConfirmBtnText: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.white,
  },
});
