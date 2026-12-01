import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { IMG, MovieSummary, year } from '../api';
import { colors } from '../theme';

type Props = { movie: MovieSummary; width: number; onPress: () => void };

export default function MovieCard({ movie, width, onPress }: Props) {
  const height = Math.round(width * 1.5);
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [{ width, opacity: pressed ? 0.7 : 1 }]}>
      {movie.poster_path ? (
        <Image source={{ uri: `${IMG}/w342${movie.poster_path}` }} style={[styles.poster, { width, height }]} />
      ) : (
        <View style={[styles.poster, styles.noPoster, { width, height }]}>
          <Text style={styles.noPosterText} numberOfLines={4}>
            {movie.title}
          </Text>
        </View>
      )}
      {!!movie.vote_average && (
        <View style={styles.badge}>
          <Text style={styles.badgeText}>★ {movie.vote_average.toFixed(1)}</Text>
        </View>
      )}
      <Text style={styles.title} numberOfLines={2}>
        {movie.title}
      </Text>
      <Text style={styles.year}>{year(movie.release_date)}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  poster: { borderRadius: 10, backgroundColor: colors.card },
  noPoster: { alignItems: 'center', justifyContent: 'center', padding: 8 },
  noPosterText: { color: colors.muted, textAlign: 'center', fontSize: 13 },
  badge: {
    position: 'absolute',
    top: 6,
    left: 6,
    backgroundColor: 'rgba(0,0,0,0.75)',
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  badgeText: { color: colors.accent, fontSize: 12, fontWeight: '700' },
  title: { color: colors.text, fontSize: 13, fontWeight: '600', marginTop: 6 },
  year: { color: colors.muted, fontSize: 12 },
});
