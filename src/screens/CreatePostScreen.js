// src/screens/CreatePostScreen.js
import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  Image,
  Alert,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { supabase } from '../services/supabase';
import { useAuth } from '../utils/AuthContext';
import { useNavigation } from '@react-navigation/native';

export default function CreatePostScreen() {
  const [content, setContent] = useState('');
  const [image, setImage] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [hasProfile, setHasProfile] = useState(false);
  const { user } = useAuth();
  const navigation = useNavigation();

  useEffect(() => {
    const checkProfile = async () => {
      if (!user) return;
      const { data } = await supabase
        .from('profiles')
        .select('id')
        .eq('id', user.id)
        .maybeSingle();
      setHasProfile(!!data);
    };
    checkProfile();
  }, [user]);

  const pickImage = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission', 'Camera roll permission required');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      quality: 0.8,
    });

    if (!result.canceled) {
      setImage(result.assets[0].uri);
    }
  };

  // 🔥 NEW UPLOAD METHOD - Using FormData
  const uploadImage = async (uri) => {
    console.log('🚨 UPLOAD FUNCTION CALLED!!!');
    console.log('📱 URI:', uri);
    
    try {
      const ext = uri.split('.').pop()?.toLowerCase() || 'jpg';
      const fileName = `${Date.now()}.${ext}`;
      const filePath = `${user.id}/${fileName}`;

      console.log('📁 File path:', filePath);

      // Create FormData
      const formData = new FormData();
      formData.append('file', {
        uri: uri,
        name: fileName,
        type: `image/${ext === 'png' ? 'png' : 'jpeg'}`,
      });

      console.log('📤 Uploading with FormData...');

      const { data: uploadData, error: uploadError } = await supabase.storage
        .from('post-images')
        .upload(filePath, formData);

      if (uploadError) {
        console.error('❌ Upload error:', uploadError);
        throw uploadError;
      }

      console.log('✅ Upload successful!', uploadData);

      // Get public URL
      const { data: urlData } = supabase.storage
        .from('post-images')
        .getPublicUrl(filePath);

      console.log('🔗 Public URL:', urlData.publicUrl);

      return urlData.publicUrl;
    } catch (error) {
      console.error('❌ uploadImage error:', error);
      throw error;
    }
  };

  const handlePost = async () => {
    console.log('🚨 USING NEW CODE VERSION 2.0 - handlePost called');
    
    if (!hasProfile) {
      Alert.alert('Error', 'Profile not found. Please log out and sign up again.');
      return;
    }

    if (!content.trim() && !image) {
      Alert.alert('Oops', 'Add some text or a photo');
      return;
    }

    setUploading(true);
    try {
      let imageUrl = null;

      if (image) {
        console.log('📷 Image detected, calling uploadImage...');
        imageUrl = await uploadImage(image);
        console.log('✅ Image URL received:', imageUrl);
      } else {
        console.log('📝 Text-only post (no image)');
      }

      const postData = {
        user_id: user.id,
        content: content.trim(),
        image_url: imageUrl,
      };

      console.log('💾 Saving post to database:', postData);

      const { data: insertedPost, error: insertError } = await supabase
        .from('posts')
        .insert(postData)
        .select()
        .single();

      if (insertError) {
        console.error('❌ Database insert error:', insertError);
        throw insertError;
      }

      console.log('✅ Post saved successfully!', insertedPost);

      Alert.alert('Posted!', 'Your post is live', [
        { text: 'OK', onPress: () => navigation.goBack() },
      ]);

      setContent('');
      setImage(null);
    } catch (e) {
      console.error('❌ handlePost error:', e);
      Alert.alert('Error', e.message || 'Failed to create post');
    } finally {
      setUploading(false);
    }
  };

  if (!user) {
    return (
      <View style={styles.centerContainer}>
        <Text>Please log in to create posts.</Text>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={styles.container}
    >
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Text style={styles.cancel}>Cancel</Text>
        </TouchableOpacity>
        <Text style={styles.title}>New Post</Text>
        <TouchableOpacity onPress={handlePost} disabled={uploading || !hasProfile}>
          {uploading ? (
            <ActivityIndicator color="#000" />
          ) : (
            <Text style={[styles.post, (!hasProfile || uploading) && styles.disabled]}>
              Post
            </Text>
          )}
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.body}>
        <TextInput
          placeholder="What's on your mind?"
          value={content}
          onChangeText={setContent}
          multiline
          style={styles.input}
          maxLength={500}
        />

        {image && (
          <View style={styles.preview}>
            <Image source={{ uri: image }} style={styles.previewImg} />
            <TouchableOpacity style={styles.remove} onPress={() => setImage(null)}>
              <Text style={styles.removeTxt}>×</Text>
            </TouchableOpacity>
          </View>
        )}

        <TouchableOpacity style={styles.photoBtn} onPress={pickImage}>
          <Text style={styles.photoTxt}>
            {image ? '📷 Change Photo' : '📷 Add Photo'}
          </Text>
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff' },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 50,
    paddingBottom: 12,
    paddingHorizontal: 20,
    borderBottomWidth: 1,
    borderColor: '#eee',
  },
  title: { fontSize: 18, fontWeight: '600' },
  cancel: { fontSize: 16, color: '#666' },
  post: { fontSize: 16, fontWeight: '600', color: '#007AFF' },
  disabled: { color: '#ccc' },
  body: { flex: 1, padding: 20 },
  input: {
    fontSize: 16,
    minHeight: 120,
    textAlignVertical: 'top',
    marginBottom: 20,
  },
  preview: { position: 'relative', marginBottom: 20 },
  previewImg: {
    width: '100%',
    height: 300,
    borderRadius: 12,
    backgroundColor: '#f0f0f0',
  },
  remove: {
    position: 'absolute',
    top: 12,
    right: 12,
    backgroundColor: 'rgba(0,0,0,0.6)',
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  removeTxt: { color: '#fff', fontSize: 20, fontWeight: 'bold' },
  photoBtn: {
    backgroundColor: '#f2f2f2',
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
  },
  photoTxt: { fontSize: 16, color: '#555' },
});