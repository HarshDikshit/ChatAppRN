import React, { useState, useEffect, useRef } from 'react';
import { View, TextInput, FlatList, Text, StyleSheet, TouchableOpacity } from 'react-native';
import api from '../utils/api';
import socket from '../utils/socket';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Icon from 'react-native-vector-icons/MaterialIcons';


const Chat = ({ route, navigation }: { route: any; navigation: any }) => {
  const { userId: receiverId, username } = route.params;
  const [messages, setMessages] = useState<any[]>([]);
  const [text, setText] = useState('');
  const [typing, setTyping] = useState(false);
  const [online, setOnline] = useState(false);
  const flatListRef = useRef<FlatList>(null);
  const typingTimeoutRef = useRef<any>(null);
  const senderId = useRef<string>('');

  useEffect(() => {
    navigation.setOptions({ title: username });

    const init = async () => {
      senderId.current = await AsyncStorage.getItem('userId') || '';
      const res = await api.get(`/conversations/${receiverId}/messages`);
      setMessages(res.data.map((msg: any) => ({ ...msg, status: msg.read ? 'read' : msg.delivered ? 'delivered' : 'sent' })));

      // Mark unread as read
      res.data.forEach((msg: any) => {
        if (!msg.read && msg.receiver === senderId.current) {
          socket.emit('message:read', { messageId: msg._id, readerId: senderId.current });
        }
      });
    };
    init();

    socket.on('message:new', (msg) => {
      setMessages(prev => [...prev, msg]);
      if (msg.receiver === senderId.current) {
        socket.emit('message:read', { messageId: msg._id, readerId: senderId.current });
      }
      flatListRef.current?.scrollToEnd();
    });

    socket.on('message:delivered', ({ messageId }) => {
      setMessages(prev => prev.map(m => m._id === messageId ? { ...m, status: 'delivered' } : m));
    });

    socket.on('message:read', ({ messageId }) => {
      setMessages(prev => prev.map(m => m._id === messageId ? { ...m, status: 'read' } : m));
    });

    socket.on('typing:start', ({ userId }) => {
      if (userId === receiverId) setTyping(true);
    });

    socket.on('typing:stop', ({ userId }) => {
      if (userId === receiverId) setTyping(false);
    });

    socket.on('onlineStatus', ({ userId, online: isOnline }) => {
      if (userId === receiverId) setOnline(isOnline);
    });

    return () => {
      socket.off('message:new');
      socket.off('message:delivered');
      socket.off('message:read');
      socket.off('typing:start');
      socket.off('typing:stop');
      socket.off('onlineStatus');
    };
  }, [receiverId]);

  const sendMessage = () => {
    if (text.trim()) {
      socket.emit('message:send', { senderId: senderId.current, receiverId, text });
      setText('');
      socket.emit('typing:stop', { senderId: senderId.current, receiverId });
    }
  };

  const handleTyping = (input: string) => {
    setText(input);
    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    socket.emit('typing:start', { senderId: senderId.current, receiverId });
    typingTimeoutRef.current = setTimeout(() => {
      socket.emit('typing:stop', { senderId: senderId.current, receiverId });
    }, 2000);
  };

  const renderMessage = ({ item }: { item: any }) => {
    const isSender = item.sender === senderId.current;
    return (
      <View style={[styles.message, isSender ? styles.sender : styles.receiver]}>
        <Text style={styles.messageText}>{item.text}</Text>
        <View style={styles.ticks}>
          {item.status === 'sent' && <Icon name="check" size={16} color="gray" />}
          {item.status === 'delivered' && <Icon name="done-all" size={16} color="gray" />}
          {item.status === 'read' && <Icon name="done-all" size={16} color="blue" />}
        </View>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <Text style={styles.status}>{online ? 'Online' : 'Offline'}</Text>
      <FlatList
        ref={flatListRef}
        data={messages}
        renderItem={renderMessage}
        keyExtractor={item => item._id}
        onContentSizeChange={() => flatListRef.current?.scrollToEnd()}
      />
      {typing && <Text style={styles.typing}>Typing...</Text>}
      <View style={styles.inputContainer}>
        <TextInput style={styles.input} value={text} onChangeText={handleTyping} placeholder="Type a message" />
        <TouchableOpacity onPress={sendMessage}>
          <Icon name="send" size={24} color="#3b5998" />
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f0f0f0' },
  status: { textAlign: 'center', color: 'green', margin: 10 },
  message: { maxWidth: '70%', margin: 10, padding: 10, borderRadius: 10 },
  sender: { alignSelf: 'flex-end', backgroundColor: '#dcf8c6' },
  receiver: { alignSelf: 'flex-start', backgroundColor: '#fff' },
  messageText: { fontSize: 16 },
  ticks: { alignSelf: 'flex-end' },
  typing: { textAlign: 'center', color: 'gray', marginBottom: 5 },
  inputContainer: { flexDirection: 'row', padding: 10, borderTopWidth: 1, borderColor: '#eee' },
  input: { flex: 1, borderWidth: 1, borderColor: '#ccc', padding: 10, borderRadius: 20, marginRight: 10 },
});

export default Chat;