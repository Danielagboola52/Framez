// src/screens/HomeScreen.js
import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  FlatList,
  ActivityIndicator,
  StyleSheet,
  RefreshControl,
  Text,
} from 'react-native';
import { supabase } from '../services/supabase';
import PostCard from '../components/PostCard';
import { useNavigation } from '@react-navigation/native';
import { FAB } from 'react-native-paper';

export default function HomeScreen() {
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const navigation = useNavigation();

  // ---------- FETCH ----------
  const fetchPosts = useCallback(async () => {
    try {
      console.log('🔄 Fetching posts...');
      
      // ✅ FIX: Better query structure
      const { data, error } = await supabase
        .from('posts')
        .select(`
          id,
          content,
          image_url,
          created_at,
          user_id,
          profiles!posts_user_id_fkey (
            id,
            full_name,
            email
          )
        `)
        .order('created_at', { ascending: false });

      if (error) {
        console.error('❌ Fetch error:', error);
        throw error;
      }

      console.log('✅ Posts fetched:', data?.length);
      console.log('Sample post:', data?.[0]); // Debug log
      
      setPosts(data ?? []);
    } catch (error) {
      console.error('Error fetching posts:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  // ---------- REAL-TIME ----------
  useEffect(() => {
    fetchPosts();

    const channel = supabase
      .channel('public:posts')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'posts' },
        async (payload) => {
          console.log('📢 New post received:', payload.new);
          
          // ✅ FIX: Fetch the profile for the new post
          const { data: profile } = await supabase
            .from('profiles')
            .select('id, full_name, email')
            .eq('id', payload.new.user_id)
            .single();

          // Add profile to the post
          const newPost = {
            ...payload.new,
            profiles: profile,
          };

          setPosts((prev) => [newPost, ...prev]);
        }
      )
      .subscribe();

    return () => supabase.removeChannel(channel);
  }, [fetchPosts]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchPosts();
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#007AFF" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Framez</Text>
      </View>

      <FlatList
        data={posts}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => {
          // ✅ FIX: Pass profiles correctly
          console.log('Rendering post:', item.id, 'Profile:', item.profiles);
          return <PostCard post={item} profile={item.profiles} />;
        }}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={styles.emptyTitle}>No posts yet</Text>
            <Text style={styles.emptySub}>Tap the + button to share!</Text>
          </View>
        }
      />

      <FAB
        style={styles.fab}
        icon="plus"
        color="#fff"
        onPress={() => navigation.navigate('CreatePost')}
      />
    </View>
  );
}

/* ---------- STYLES ---------- */
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fafafa' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header: {
    paddingTop: 50,
    paddingBottom: 12,
    paddingHorizontal: 20,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderColor: '#eee',
  },
  title: { fontSize: 28, fontWeight: 'bold' },
  list: { padding: 12 },
  empty: { alignItems: 'center', marginTop: 80 },
  emptyTitle: { fontSize: 20, fontWeight: '600', color: '#666' },
  emptySub: { fontSize: 14, color: '#999', marginTop: 6 },
  fab: {
    position: 'absolute',
    margin: 20,
    right: 0,
    bottom: 0,
    backgroundColor: '#007AFF',
  },
});