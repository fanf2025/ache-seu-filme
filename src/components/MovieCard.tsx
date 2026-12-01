import { Feather } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { IMG, MovieSummary, year } from '../api';
import { colors, radius, shadow } from '../theme';

type Props = { movie: MovieSummary; width: number; onPress: () => void };

// Card com o pôster inteiro e o título sobreposto, com botão redondo de seta.
export default function MovieCard({ movie, width, onPress }: Props) {
  const height = Math.round(width * 1.5);
  const small = width < 140;
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.card, { width, height, transform: [{ scale: pressed ? 0.98 : 1 }] }]}
    >
      {movie.poster_path ? (
        <Image source={{ uri: `${IMG}/w342${movie.poster_path}` }} style={StyleSheet.absoluteFill} />
      ) : (
        <View style={[StyleSheet.absoluteFill, styles.noPoster]}>
          <Feather name="film" size={28} color="#9fb0cc" />
        </View>
      )}
      <LinearGradient
        colors={['rgba(15,31,61,0)', 'rgba(15,31,61,0.55)', 'rgba(15,31,61,0.92)']}
        locations={[0.35, 0.65, 1]}
        style={StyleSheet.absoluteFill}
      />
      {!!movie.vote_average && (
        <View style={styles.badge}>
          <Feather name="star" size={11} color={colors.imdb} />
          <Text style={styles.badgeText}>{movie.vote_average.toFixed(1)}</Text>
        </View>
      )}
      <View style={styles.bottom}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.title, small && { fontSize: 13 }]} numberOfLines={2}>
            {movie.title}
          </Text>
          <Text style={styles.year}>
            {[year(movie.release_date), movie.media_type === 'tv' ? 'Série' : null].filter(Boolean).join(' · ')}
          </Text>
        </View>
        {!small && (
          <View style={styles.arrow}>
            <Feather name="arrow-right" size={16} color={colors.navy} />
          </View>
        )}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.lg, overflow: 'hidden', backgroundColor: colors.soft, ...shadow },
  noPoster: { alignItems: 'center', justifyContent: 'center', backgroundColor: colors.soft },
  badge: {
    position: 'absolute',
    top: 10,
    left: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(15,31,61,0.7)',
    borderRadius: radius.pill,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  badgeText: { color: '#fff', fontSize: 12, fontWeight: '700' },
  bottom: {
    position: 'absolute',
    left: 12,
    right: 10,
    bottom: 12,
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
  },
  title: { color: '#fff', fontSize: 15, fontWeight: '700', lineHeight: 19 },
  year: { color: 'rgba(255,255,255,0.75)', fontSize: 12, marginTop: 2 },
  arrow: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
