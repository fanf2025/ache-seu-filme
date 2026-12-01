import { Feather } from '@expo/vector-icons';
import { ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, TextInputProps, View, ViewStyle } from 'react-native';
import { colors, radius, shadow } from '../theme';

export function Button({
  title,
  onPress,
  kind = 'primary',
  disabled,
  loading,
  style,
  icon,
}: {
  title: string;
  onPress: () => void;
  kind?: 'primary' | 'secondary' | 'danger';
  disabled?: boolean;
  loading?: boolean;
  style?: ViewStyle;
  icon?: keyof typeof Feather.glyphMap;
}) {
  const bg = kind === 'primary' ? colors.navy : colors.card;
  const fg = kind === 'primary' ? '#fff' : kind === 'danger' ? colors.red : colors.navy;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: bg, opacity: disabled ? 0.45 : pressed ? 0.85 : 1 },
        kind !== 'primary' && { borderWidth: 1, borderColor: kind === 'danger' ? '#f1c9c9' : colors.border },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <View style={styles.buttonInner}>
          {icon && <Feather name={icon} size={17} color={fg} />}
          <Text style={[styles.buttonText, { color: fg }]}>{title}</Text>
        </View>
      )}
    </Pressable>
  );
}

// Botão grande azul-marinho com seta redonda (estilo "Book Consultation").
export function CtaButton({ title, subtitle, onPress, icon = 'arrow-right' }: { title: string; subtitle?: string; onPress: () => void; icon?: keyof typeof Feather.glyphMap }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.cta, pressed && { opacity: 0.9 }]}>
      <View style={{ flex: 1 }}>
        <Text style={styles.ctaTitle}>{title}</Text>
        {!!subtitle && <Text style={styles.ctaSub}>{subtitle}</Text>}
      </View>
      <View style={styles.ctaArrow}>
        <Feather name={icon} size={20} color={colors.navy} />
      </View>
    </Pressable>
  );
}

export function RoundButton({
  icon,
  onPress,
  dark,
  label,
  size = 40,
}: {
  icon: keyof typeof Feather.glyphMap;
  onPress?: () => void;
  dark?: boolean;
  label?: string;
  size?: number;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityLabel={label}
      hitSlop={8}
      style={[
        styles.round,
        { width: size, height: size, borderRadius: size / 2 },
        dark ? { backgroundColor: 'rgba(255,255,255,0.12)' } : { backgroundColor: '#fff', ...shadow },
      ]}
    >
      <Feather name={icon} size={size * 0.45} color={dark ? '#fff' : colors.navy} />
    </Pressable>
  );
}

export function Field(props: TextInputProps) {
  return <TextInput placeholderTextColor={colors.muted} {...props} style={[styles.input, props.style]} />;
}

export function Card({ children, style }: { children: ReactNode; style?: ViewStyle | ViewStyle[] }) {
  return <View style={[styles.card, style as ViewStyle]}>{children}</View>;
}

export function Segmented<T extends string>({
  value,
  options,
  onChange,
  dark,
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
  dark?: boolean;
}) {
  return (
    <View style={[styles.seg, dark && styles.segDark]}>
      {options.map((o) => {
        const active = o.value === value;
        return (
          <Pressable
            key={o.value}
            onPress={() => onChange(o.value)}
            style={[styles.segItem, active && (dark ? styles.segActiveDark : styles.segActive)]}
          >
            <Text
              style={[
                styles.segText,
                dark && { color: 'rgba(255,255,255,0.7)' },
                active && (dark ? { color: colors.navy } : { color: '#fff' }),
              ]}
            >
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Toggle({ value, onChange, label }: { value: boolean; onChange: (v: boolean) => void; label: ReactNode }) {
  return (
    <Pressable onPress={() => onChange(!value)} style={styles.toggleRow} accessibilityRole="switch" accessibilityState={{ checked: value }}>
      <View style={[styles.toggle, value && styles.toggleOn]}>
        <View style={[styles.knob, value && styles.knobOn]} />
      </View>
      <Text style={styles.toggleLabel}>{label}</Text>
    </Pressable>
  );
}

export function Badge({ isPublic }: { isPublic: boolean }) {
  return (
    <View style={[styles.badge, { backgroundColor: isPublic ? '#e2f3ea' : colors.cardAlt }]}>
      <Feather name={isPublic ? 'globe' : 'lock'} size={11} color={isPublic ? colors.green : colors.muted} />
      <Text style={[styles.badgeText, { color: isPublic ? colors.green : colors.muted }]}>
        {isPublic ? 'Pública' : 'Particular'}
      </Text>
    </View>
  );
}

export const styles = StyleSheet.create({
  button: {
    borderRadius: radius.pill,
    paddingHorizontal: 20,
    minHeight: 46,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonInner: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  buttonText: { fontWeight: '700', fontSize: 15 },
  cta: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.navy,
    borderRadius: radius.lg,
    paddingVertical: 16,
    paddingLeft: 20,
    paddingRight: 12,
    gap: 12,
    boxShadow: '0px 12px 28px rgba(15, 31, 61, 0.25)',
  },
  ctaTitle: { color: '#fff', fontSize: 16, fontWeight: '700' },
  ctaSub: { color: 'rgba(255,255,255,0.7)', fontSize: 13, marginTop: 2 },
  ctaArrow: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  round: { alignItems: 'center', justifyContent: 'center' },
  input: {
    backgroundColor: colors.card,
    color: colors.text,
    borderRadius: radius.sm,
    paddingHorizontal: 16,
    paddingVertical: 13,
    fontSize: 16,
    borderWidth: 1,
    borderColor: colors.border,
  },
  card: { backgroundColor: colors.card, borderRadius: radius.lg, padding: 16, ...shadow },
  seg: {
    flexDirection: 'row',
    backgroundColor: colors.cardAlt,
    borderRadius: radius.pill,
    padding: 4,
  },
  segDark: { backgroundColor: 'rgba(255,255,255,0.1)' },
  segItem: { flex: 1, paddingVertical: 9, alignItems: 'center', borderRadius: radius.pill },
  segActive: { backgroundColor: colors.navy },
  segActiveDark: { backgroundColor: '#fff' },
  segText: { color: colors.muted, fontWeight: '700', fontSize: 14 },
  toggleRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6 },
  toggle: { width: 46, height: 28, borderRadius: 14, backgroundColor: '#cfd6e2', padding: 3 },
  toggleOn: { backgroundColor: colors.navy },
  knob: { width: 22, height: 22, borderRadius: 11, backgroundColor: '#fff' },
  knobOn: { transform: [{ translateX: 18 }] },
  toggleLabel: { color: colors.text, fontSize: 15, flexShrink: 1 },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: radius.pill,
    paddingHorizontal: 9,
    paddingVertical: 3,
    alignSelf: 'flex-start',
  },
  badgeText: { fontSize: 11, fontWeight: '700' },
});
