// src/utils/AuthContext.js
import React, { createContext, useState, useEffect, useContext } from 'react';
import { supabase } from '../services/supabase';

const AuthContext = createContext({});

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Get initial session
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null);
      setLoading(false);
    });

    // Listen for auth changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
    });

    return () => subscription.unsubscribe();
  }, []);

  const signUp = async (email, password, fullName) => {
    try {
      console.log('🔵 Starting signup for:', email);

      // Step 1: Sign up with Supabase Auth
      const { data: authData, error: authError } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: { 
            full_name: fullName 
          }
        }
      });

      if (authError) {
        console.error('❌ Auth error:', authError);
        throw authError;
      }

      if (!authData?.user) {
        throw new Error('No user data returned from signup');
      }

      console.log('✅ Auth user created:', authData.user.id);

      // Step 2: Wait for trigger to execute
      await new Promise(resolve => setTimeout(resolve, 1000)); // Increased to 1 second

      // Step 3: Check if profile exists
      const { data: profile, error: profileCheckError } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', authData.user.id)
        .maybeSingle();

      if (profileCheckError) {
        console.error('❌ Profile check error:', profileCheckError);
      }

      // Step 4: If no profile exists, create manually
      if (!profile) {
        console.log('⚠️ Profile not found, creating manually...');
        
        const { data: newProfile, error: insertError } = await supabase
          .from('profiles')
          .insert({
            id: authData.user.id,
            email: email,
            full_name: fullName,
            avatar_url: null, // Explicitly NULL
            created_at: new Date().toISOString()
          })
          .select()
          .single();

        if (insertError) {
          console.error('❌ Profile creation failed:', insertError);
          throw new Error(`Failed to create profile: ${insertError.message}`);
        }

        console.log('✅ Profile created manually:', newProfile);
      } else {
        console.log('✅ Profile exists:', profile);
      }

      console.log('🎉 Signup complete!');
      return authData;

    } catch (error) {
      console.error('💥 Signup failed:', error);
      throw error;
    }
  };

  const signIn = async (email, password) => {
    try {
      console.log('🔵 Signing in:', email);
      
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });
      
      if (error) {
        console.error('❌ Sign in error:', error);
        throw error;
      }

      // Verify profile exists after login
      const { data: profile } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', data.user.id)
        .single();

      if (!profile) {
        console.error('❌ No profile found for user');
        throw new Error('Profile not found. Please contact support.');
      }
      
      console.log('✅ Signed in successfully with profile');
      return data;
    } catch (error) {
      console.error('💥 Sign in failed:', error);
      throw error;
    }
  };

  const signOut = async () => {
    try {
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
      console.log('✅ Signed out successfully');
    } catch (error) {
      console.error('💥 Sign out failed:', error);
      throw error;
    }
  };

  return (
    <AuthContext.Provider value={{ user, loading, signUp, signIn, signOut }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};