import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { CheckCircle2, XCircle, Info, X } from 'lucide-react-native';
import { COLORS } from '../../constants/theme';

type ToastKind = 'success' | 'error' | 'info';

interface ToastItem {
  id: number;
  kind: ToastKind;
  message: string;
}

type Listener = (item: ToastItem) => void;
const listeners = new Set<Listener>();
let seq = 1;

function emit(kind: ToastKind, message: string) {
  const item: ToastItem = { id: seq++, kind, message: String(message || '') };
  listeners.forEach((fn) => fn(item));
}

export const notify = {
  success: (message: string) => emit('success', message),
  error: (message: string) => emit('error', message),
  info: (message: string) => emit('info', message),
};

export const ToastContainer: React.FC = () => {
  const [items, setItems] = useState<ToastItem[]>([]);

  useEffect(() => {
    const handler: Listener = (item) => {
      setItems((prev) => [...prev.slice(-2), item]);
      setTimeout(() => {
        setItems((prev) => prev.filter((x) => x.id !== item.id));
      }, 3400);
    };
    listeners.add(handler);
    return () => {
      listeners.delete(handler);
    };
  }, []);

  if (items.length === 0) return null;

  return (
    <View style={styles.wrapper} pointerEvents="box-none">
      {items.map((item) => {
        const bg =
          item.kind === 'success'
            ? COLORS.emerald700
            : item.kind === 'error'
              ? COLORS.rose600
              : COLORS.slate800;
        const Icon =
          item.kind === 'success'
            ? CheckCircle2
            : item.kind === 'error'
              ? XCircle
              : Info;
        return (
          <View key={item.id} style={[styles.toast, { backgroundColor: bg }]}>
            <Icon size={16} color={COLORS.white} />
            <Text style={styles.text} numberOfLines={3}>
              {item.message}
            </Text>
            <TouchableOpacity
              onPress={() => setItems((prev) => prev.filter((x) => x.id !== item.id))}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <X size={14} color={COLORS.white} />
            </TouchableOpacity>
          </View>
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    top: 46,
    left: 14,
    right: 14,
    zIndex: 9999,
    gap: 8,
  },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: 12,
    elevation: 6,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
  },
  text: {
    flex: 1,
    color: COLORS.white,
    fontSize: 12,
    fontWeight: '700',
  },
});
