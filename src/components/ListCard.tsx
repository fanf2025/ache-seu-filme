import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { IMG } from '../api';
import { List } from '../social';
import { colors } from '../theme';
import { Badge } from './ui';

export default function ListCard({ list, onPress, showOwner }: { list: List; onPress: () => void; showOwner?: boolean }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.card, pressed && { opacity: 0.8 }]}>
      <View style={styles.covers}>
        {[0, 1, 2, 3].map((i) =>
          list.covers[i] ? (
            <Image key={i} source={{ uri: `${IMG}/w154${list.covers[i]}` }} style={[styles.cover, { left: i * 18, zIndex: 4 - i }]} />
          ) : (
            <View key={i} style={[styles.cover, styles.empty, { left: i * 18, zIndex: 4 - i }]} />
          ),
        )}
      </View>
      <View style={{ flex: 1, gap: 3 }}>
        <Text style={styles.name} numberOfLines={2}>
          {list.name}
        </Text>
        <Text style={styles.meta}>
          {showOwner ? `@${list.username} · ` : ''}
          {list.count} {list.count === 1 ? 'título' : 'títulos'}
        </Text>
        {!showOwner && <Badge isPublic={list.is_public} />}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: colors.card,
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: colors.border,
  },
  covers: { width: 104, height: 72 },
  cover: {
    position: 'absolute',
    width: 48,
    height: 72,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: colors.bg,
  },
  empty: { backgroundColor: colors.cardAlt },
  name: { color: colors.text, fontSize: 16, fontWeight: '800' },
  meta: { color: colors.muted, fontSize: 13 },
});
