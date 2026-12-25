import React from 'react';
import { ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { Plus, Search } from 'lucide-react-native';
import { COLORS } from '../../constants/theme';
import { SelectOption } from './FormControls';

interface SearchFilterBarProps {
  title: string;
  subtitle?: string;
  icon?: React.ReactNode;
  search?: string;
  onSearchChange?: (text: string) => void;
  searchPlaceholder?: string;
  filters?: Array<{
    label: string;
    value: string;
    options: SelectOption[];
    onChange: (val: string) => void;
  }>;
  primaryActionLabel?: string;
  onPrimaryAction?: () => void;
  onRefresh?: () => void;
  rightExtra?: React.ReactNode;
}

export const ModuleHeader: React.FC<SearchFilterBarProps> = ({
  title,
  subtitle,
  icon,
  search,
  onSearchChange,
  searchPlaceholder = 'Search...',
  filters,
  primaryActionLabel,
  onPrimaryAction,
  rightExtra,
}) => {
  return (
    <View style={styles.container}>
      <View style={styles.titleRow}>
        <View style={{ flex: 1 }}>
          <View style={styles.titleInner}>
            {icon}
            <Text style={styles.title} numberOfLines={1}>
              {title}
            </Text>
          </View>
          {subtitle ? (
            <Text style={styles.subtitle} numberOfLines={2}>
              {subtitle}
            </Text>
          ) : null}
        </View>
        <View style={styles.actionGroup}>
          {rightExtra}
          {primaryActionLabel && onPrimaryAction ? (
            <TouchableOpacity onPress={onPrimaryAction} style={styles.primaryBtn}>
              <Plus size={15} color={COLORS.white} />
              <Text style={styles.primaryBtnText}>{primaryActionLabel}</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      </View>

      {onSearchChange !== undefined ? (
        <View style={styles.searchCard}>
          <Search size={15} color={COLORS.slate400} />
          <TextInput
            value={search || ''}
            onChangeText={onSearchChange}
            placeholder={searchPlaceholder}
            placeholderTextColor={COLORS.slate400}
            style={styles.searchInput}
          />
        </View>
      ) : null}

      {filters && filters.length > 0 ? (
        <View style={styles.filtersWrap}>
          {filters.map((filter) => (
            <View key={filter.label} style={styles.filterGroup}>
              <Text style={styles.filterLabel}>{filter.label}:</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipsRow}>
                {filter.options.map((opt) => {
                  const active = String(opt.value) === String(filter.value ?? '');
                  return (
                    <TouchableOpacity
                      key={`${filter.label}-${opt.value}`}
                      onPress={() => filter.onChange(String(opt.value))}
                      style={[styles.chip, active && styles.chipActive]}
                    >
                      <Text style={[styles.chipText, active && styles.chipTextActive]}>
                        {opt.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginBottom: 12,
    gap: 10,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.slate200,
  },
  titleInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  title: {
    fontSize: 18,
    fontWeight: '900',
    color: COLORS.slate900,
    flexShrink: 1,
  },
  subtitle: {
    fontSize: 12.5,
    color: COLORS.slate500,
    marginTop: 2,
  },
  actionGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.brand600,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  primaryBtnText: {
    color: COLORS.white,
    fontSize: 12,
    fontWeight: '800',
  },
  searchCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.white,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.slate200,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  searchInput: {
    flex: 1,
    fontSize: 13.5,
    color: COLORS.slate900,
    paddingVertical: 4,
  },
  filtersWrap: {
    gap: 6,
  },
  filterGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  filterLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.slate500,
  },
  chipsRow: {
    gap: 6,
    paddingRight: 10,
  },
  chip: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.slate200,
  },
  chipActive: {
    backgroundColor: COLORS.brand600,
    borderColor: COLORS.brand600,
  },
  chipText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.slate600,
  },
  chipTextActive: {
    color: COLORS.white,
  },
});

export default ModuleHeader;
