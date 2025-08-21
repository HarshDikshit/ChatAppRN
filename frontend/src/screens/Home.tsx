import React, { useState, useEffect } from 'react';
import { View, Text, FlatList, TouchableOpacity, StyleSheet } from 'react-native';
import api from '../utils/api';
import AsyncStorage from '@react-native-async-storage/async-storage';
import socket from '../utils/socket';

const Home = ({ navigation }: { navigation: any }) => {
  const [users, setUsers] = useState([]);
  const [onlineUsers, setOnlineUsers] = useState(new Set());

  const userId = async ()=> {return await AsyncStorage.getItem('userId')};

  useEffect(() => {
    const fetchUsers = async () => {
      const res = await api.get('/users');
      setUsers(res.data);
    };
    fetchUsers();

    
    socket.emit('join', userId);

    socket.on('onlineStatus', ({ userId, online }) => {
      setOnlineUsers(prev => {
        const newSet = new Set(prev);
        if (online) newSet.add(userId);
        else newSet.delete(userId);
        return newSet;
      });
    });

    return () => {
      socket.off('onlineStatus');
    };
  }, []);

  const renderUser = ({ item }: { item: any }) => (
    <TouchableOpacity
      style={styles.userItem}
      onPress={() => navigation.navigate('Chat', { userId: item._id, username: item.username })}
    >
      <View style={styles.avatar}>
        <Text style={styles.avatarText}>{item.username[0].toUpperCase()}</Text>
      </View>
      <View style={styles.userInfo}>
        <Text style={styles.username}>{item.username}</Text>
        <Text style={styles.lastMessage}>{item.lastMessage || 'No messages yet'}</Text>
      </View>
      <Text style={onlineUsers.has(item._id) ? styles.online : styles.offline}>
        {onlineUsers.has(item._id) ? 'Online' : 'Offline'}
      </Text>
    </TouchableOpacity>
  );

  return (
    <View style={styles.container}>
      <FlatList data={users} renderItem={renderUser} keyExtractor={item => item._id} />
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff' },
  userItem: { flexDirection: 'row', padding: 15, borderBottomWidth: 1, borderColor: '#eee', alignItems: 'center' },
  avatar: { width: 50, height: 50, borderRadius: 25, backgroundColor: '#3b5998', justifyContent: 'center', alignItems: 'center', marginRight: 15 },
  avatarText: { color: 'white', fontSize: 20, fontWeight: 'bold' },
  userInfo: { flex: 1 },
  username: { fontSize: 16, fontWeight: 'bold' },
  lastMessage: { color: 'gray' },
  online: { color: 'green' },
  offline: { color: 'gray' },
});

export default Home;