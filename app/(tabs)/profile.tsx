// app/(tabs)/profile.tsx
import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  TouchableOpacity,
  Image,
  ActivityIndicator,
  Alert,
  Modal,
  TouchableWithoutFeedback,
} from 'react-native';
import { supabase } from '../../src/services/supabase';
import { useAuth } from '../../src/utils/AuthContext';
import PostCard from '../../src/components/PostCard';
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';

export default function ProfileScreen() {
  const [profile, setProfile] = useState<any>(null);
  const [posts, setPosts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalVisible, setModalVisible] = useState(false); // For full-screen image
  const { user, signOut } = useAuth();
  const router = useRouter();

  const fetchProfile = async () => {
    if (!user) return;
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', user.id)
      .maybeSingle();

    if (error) {
      console.error('Profile fetch error:', error);
      setProfile(null);
    } else {
      setProfile(data);
    }
  };

  const fetchUserPosts = async () => {
    if (!user) return;

    setLoading(true);
    const { data, error } = await supabase
      .from('posts')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Posts fetch error:', error);
      setPosts([]);
    } else {
      setPosts(data ?? []);
    }
    setLoading(false);
  };

  useEffect(() => {
    if (user) {
      fetchProfile();
      fetchUserPosts();
    } else {
      setLoading(false);
    }
  }, [user]);

  const uploadAvatar = async () => {
    if (!user) {
      Alert.alert('Error', 'User not found');
      return;
    }

    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission needed', 'Allow access to your photos.');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });

    if (result.canceled) return;

    const uri = result.assets[0].uri;
    const ext = uri.split('.').pop()?.toLowerCase() || 'jpg';
    const filePath = `${user.id}/avatar.${ext}`;

    setLoading(true);
    try {
      const response = await fetch(uri);
      const arrayBuffer = await response.arrayBuffer();

      const { error: upErr } = await supabase.storage
        .from('post-images')
        .upload(filePath, arrayBuffer, {
          upsert: true,
          contentType: ext === 'png' ? 'image/png' : 'image/jpeg',
        });

      if (upErr) throw upErr;

      const { data: { publicUrl } } = supabase.storage
        .from('post-images')
        .getPublicUrl(filePath);

      const { error: dbErr } = await supabase
        .from('profiles')
        .update({ avatar_url: publicUrl })
        .eq('id', user.id);

      if (dbErr) throw dbErr;

      setProfile((p: any) => ({ ...p, avatar_url: publicUrl }));
      Alert.alert('Success', 'Profile picture updated!');
    } catch (e: any) {
      console.error('Upload error:', e);
      Alert.alert('Upload failed', e.message);
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    Alert.alert('Logout', 'Are you sure?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Logout', style: 'destructive', onPress: signOut },
    ]);
  };

  if (loading && !profile) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#007AFF" />
      </View>
    );
  }

  if (!profile && !loading) {
    return (
      <View style={styles.centerContainer}>
        <Text style={styles.errorText}>Profile not found. Please sign up again.</Text>
        <TouchableOpacity onPress={handleLogout}>
          <Text style={styles.logoutButton}>Log Out</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Profile</Text>
        <TouchableOpacity onPress={handleLogout}>
          <Text style={styles.logoutButton}>Logout</Text>
        </TouchableOpacity>
      </View>

      {/* FULL-SCREEN IMAGE MODAL */}
      <Modal
        visible={modalVisible}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setModalVisible(false)}
      >
        <TouchableWithoutFeedback onPress={() => setModalVisible(false)}>
          <View style={styles.modalOverlay}>
            <TouchableWithoutFeedback>
              <Image
                source={{ uri: profile?.avatar_url }}
                style={styles.fullScreenImage}
                resizeMode="contain"
              />
            </TouchableWithoutFeedback>
          </View>
        </TouchableWithoutFeedback>
      </Modal>

      <FlatList
        data={posts}
        renderItem={({ item }) => <PostCard post={item} profile={profile} />}
        keyExtractor={(item) => item.id.toString()}
        ListHeaderComponent={
          <View style={styles.profileSection}>
            <View style={styles.avatarContainer}>
              {/* TAP AVATAR → OPEN FULL SCREEN */}
              {profile?.avatar_url ? (
                <TouchableOpacity onPress={() => setModalVisible(true)}>
                  <Image source={{ uri: profile.avatar_url }} style={styles.avatarImage} />
                </TouchableOpacity>
              ) : (
                <View style={styles.avatarFallback}>
                  <Text style={styles.avatarText}>
                    {(profile?.full_name?.[0] ?? user?.email?.[0] ?? 'U').toUpperCase()}
                  </Text>
                </View>
              )}

              {/* TAP "Edit Photo" → OPEN IMAGE PICKER */}
              <TouchableOpacity onPress={uploadAvatar}>
                <Text style={styles.editAvatar}>Edit Photo</Text>
              </TouchableOpacity>
            </View>

            <Text style={styles.nameText}>{profile.full_name || 'User'}</Text>
            <Text style={styles.emailText}>{profile.email || user?.email}</Text>

            <View style={styles.statsContainer}>
              <View style={styles.statItem}>
                <Text style={styles.statNumber}>{posts.length}</Text>
                <Text style={styles.statLabel}>Posts</Text>
              </View>
            </View>
          </View>
        }
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyText}>No posts yet</Text>
            <TouchableOpacity onPress={() => router.push('/(tabs)/create')}>
              <Text style={styles.emptySubtext}>Create your first post!</Text>
            </TouchableOpacity>
          </View>
        }
        refreshing={loading}
        onRefresh={fetchUserPosts}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8f9fa' },
  centerContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 20 },
  errorText: { fontSize: 16, color: '#ff3b30', textAlign: 'center', marginBottom: 20 },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 50,
    paddingBottom: 15,
    paddingHorizontal: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#efefef',
    backgroundColor: '#fff',
  },
  headerTitle: { fontSize: 28, fontWeight: 'bold' },
  logoutButton: { fontSize: 16, color: '#ff3b30', fontWeight: '600' },
  listContent: { paddingBottom: 20 },
  profileSection: {
    alignItems: 'center',
    paddingVertical: 30,
    borderBottomWidth: 1,
    borderBottomColor: '#efefef',
    backgroundColor: '#fff',
  },
  avatarContainer: { alignItems: 'center', marginBottom: 15 },
  avatarImage: {
    width: 80,
    height: 80,
    borderRadius: 40,
    borderWidth: 3,
    borderColor: '#007AFF',
  },
  avatarFallback: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#007AFF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarText: { color: '#fff', fontSize: 36, fontWeight: 'bold' },
  editAvatar: { fontSize: 12, color: '#007AFF', marginTop: 8 },
  nameText: { fontSize: 24, fontWeight: 'bold', marginBottom: 5 },
  emailText: { fontSize: 14, color: '#666', marginBottom: 20 },
  statsContainer: { flexDirection: 'row', justifyContent: 'center' },
  statItem: { alignItems: 'center', marginHorizontal: 20 },
  statNumber: { fontSize: 20, fontWeight: 'bold' },
  statLabel: { fontSize: 14, color: '#666', marginTop: 2 },
  emptyContainer: { alignItems: 'center', marginTop: 50 },
  emptyText: { fontSize: 16, color: '#999' },
  emptySubtext: { fontSize: 16, color: '#007AFF', marginTop: 5 },

  // FULL-SCREEN MODAL
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.9)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  fullScreenImage: {
    width: '90%',
    height: '80%',
    borderRadius: 10,
  },
});