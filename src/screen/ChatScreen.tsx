import React, { useState, useRef } from 'react';

import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useEffect } from 'react';
import {
  connectSocket,
  sendMessage,
  subscribeMessages,
  joinRoom,
  leaveRoom,
} from '../service/socketService';
import type { ChatMessage } from '../service/socketService';
import AsyncStorage from '@react-native-async-storage/async-storage';


type Message = {
  id: string;
  text: string;
  senderId: string;
  sender: 'me' | 'other';
  createdAt: number;
  roomId: string;
};

const ROOMS = [
  { id: 'general', label: 'General' },
  { id: 'development', label: 'Development' },
];

const ChatScreen = () => {
  const [message, setMessage] = useState('');
  const [messages, setMessages] = useState<Message[]>([]);
  const flatListRef = useRef<FlatList<Message>>(null);
  const [connectionStatus, setConnectionStatus] = useState('Connecting');
  const [currentUserId, setCurrentUserId] = useState('');
  const [userName, setUserName] = useState('');
  const [nameInput, setNameInput] = useState('');
  const [selectedRoom, setSelectedRoom] = useState('general');
  const [setupRoom, setSetupRoom] = useState('general');
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [isRoomModalVisible, setRoomModalVisible] = useState(false);
  const selectedRoomRef = useRef(selectedRoom);
  selectedRoomRef.current = selectedRoom;
  const [messagesByRoom, setMessagesByRoom] = useState<
    Record<string, ChatMessage[]>
  >({});

  useEffect(() => {
    if (!currentUserId) {
      return;
    }
    
    const socket = connectSocket();
    const handleConnect = () => {
      console.log('Socket connected:', socket.id);
      setConnectionStatus('Connected');
      // Join the active room after socket connection
      joinRoom(selectedRoomRef.current);
    };

    const handleDisconnect = () => {
      console.log('Socket disconnected');
      setConnectionStatus('Disconnected');
    };

    socket.on('connect', handleConnect);
    socket.on('disconnect', handleDisconnect);

    // Listen for messages from the server
    const unsubscribeMessages = subscribeMessages(incomingMessage => {
      const formattedMessage: ChatMessage = {
        id: incomingMessage.id,
        text: incomingMessage.text,
        senderId: incomingMessage.senderId,
        sender: incomingMessage.senderId === currentUserId ? 'me' : 'other',
        createdAt: incomingMessage.createdAt,
        roomId: incomingMessage.roomId,
      };

      // Store message in its respective room
      setMessagesByRoom(previousMessages => ({
        ...previousMessages,
        [formattedMessage.roomId]: [
          ...(previousMessages[formattedMessage.roomId] || []),
          formattedMessage,
        ],
      }));

      // Update visible messages only for the selected room
      if (formattedMessage.roomId === selectedRoomRef.current) {
        setMessages(previousMessages => [
          ...previousMessages,
          formattedMessage,
        ]);
      }
    });
    // Handle an already connected socket
    if (socket.connected) {
      setConnectionStatus('Connected');
      joinRoom(selectedRoomRef.current);
    }

    return () => {
      socket.off('connect', handleConnect);
      socket.off('disconnect', handleDisconnect);
      unsubscribeMessages();
    };
  }, [currentUserId]);

// load user id 
  useEffect(() => {
  const loadUserId = async () => {
    let savedUserId = await AsyncStorage.getItem('currentUserId');
    const savedUserName = await AsyncStorage.getItem('userName');
    const savedRoom = await AsyncStorage.getItem('selectedRoom');

    if (savedUserName) {
      setUserName(savedUserName);
      setNameInput(savedUserName);
    }

    if (savedRoom) {
      setSelectedRoom(savedRoom);
      setSetupRoom(savedRoom);
    }

    if (!savedUserId) {
      savedUserId = 'user_' + Date.now();

      await AsyncStorage.setItem('currentUserId', savedUserId);
      
    }

    setCurrentUserId(savedUserId);
    console.log('Current User ID:', savedUserId);
  };

  loadUserId();
}, []);

//handlesave name 
const handleSaveName = async () => {
  const trimmedName = nameInput.trim();

  if (!trimmedName) {
    return;
  }

  await AsyncStorage.setItem('userName', trimmedName);
  await AsyncStorage.setItem('selectedRoom', setupRoom);

  setSelectedRoom(setupRoom);
  setUserName(trimmedName);
  setIsDropdownOpen(false);

  console.log('User name saved:', trimmedName, 'Room:', setupRoom);
};

// handle room change 
const handleRoomChange = async (newRoom: string) => {
  setRoomModalVisible(false);

  if (selectedRoom === newRoom) {
    return;
  }
  // Leave the current room
  leaveRoom(selectedRoom);
  // Join the new room
  joinRoom(newRoom);
  // Update the selected room
  setSelectedRoom(newRoom);
  await AsyncStorage.setItem('selectedRoom', newRoom);
  // Load messages for the selected room
  setMessages(messagesByRoom[newRoom] || []);
};

const getRoomLabel = (roomId: string) =>
  ROOMS.find(room => room.id === roomId)?.label || roomId;




  // Send a new message
  const handleSendMessage = () => {
    const trimmedMessage = message.trim();
    if (!trimmedMessage) {
      return;
    }
    const newMessage: ChatMessage = {
  id: Date.now().toString(),
  text: trimmedMessage,
  senderId: currentUserId,
  sender: 'me',
  createdAt: Date.now(),
    roomId: selectedRoom,
};

    // Send message to Socket.IO server
    sendMessage(newMessage);
    // Clear input field
    setMessage('');
  };

  // Render individual message
  const renderMessage = ({ item }: { item: Message }) => {
    const isMyMessage = item.sender === 'me';

    return (
      <View
        style={[
          styles.messageRow,
          isMyMessage ? styles.myMessageRow : styles.otherMessageRow,
        ]}
      >
        <View
          style={[
            styles.messageBubble,
            isMyMessage ? styles.myMessageBubble : styles.otherMessageBubble,
          ]}
        >
          <Text
            style={[styles.messageText, isMyMessage && styles.myMessageText]}
          >
            {item.text}
          </Text>
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.container}>

      {!userName ? (
        <View style={styles.nameSetupContainer}>
          <Text style={styles.nameTitle}>Welcome to ChatApp</Text>

          <TextInput
            style={styles.nameInput}
            placeholder="Enter your name"
            placeholderTextColor="#888888"
            value={nameInput}
            onChangeText={setNameInput}
          />

          <Text style={styles.dropdownLabel}>Select Room</Text>
          <TouchableOpacity
            style={styles.dropdownButton}
            onPress={() => setIsDropdownOpen(prev => !prev)}
          >
            <Text style={styles.dropdownButtonText}>
              {getRoomLabel(setupRoom)}
            </Text>
            <Text style={styles.dropdownArrow}>
              {isDropdownOpen ? '▲' : '▼'}
            </Text>
          </TouchableOpacity>

          {isDropdownOpen && (
            <View style={styles.dropdownList}>
              {ROOMS.map(room => {
                const isSelected = setupRoom === room.id;
                return (
                  <TouchableOpacity
                    key={room.id}
                    style={[
                      styles.dropdownItem,
                      isSelected && styles.dropdownItemSelected,
                    ]}
                    onPress={() => {
                      setSetupRoom(room.id);
                      setIsDropdownOpen(false);
                    }}
                  >
                    <Text
                      style={[
                        styles.dropdownItemText,
                        isSelected && styles.dropdownItemTextSelected,
                      ]}
                    >
                      {room.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          )}

          <TouchableOpacity
            style={[styles.sendButton, styles.continueButton]}
            onPress={handleSaveName}
          >
            <Text style={styles.sendButtonText}>Continue</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          {/* Chat Header */}
          <View style={styles.header}>
            <View style={styles.headerLeft}>
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>
                  {userName.charAt(0).toUpperCase()}
                </Text>
              </View>

              <View>
                <Text style={styles.userName}>{userName}</Text>
                <Text style={styles.onlineStatus}>{connectionStatus}</Text>
              </View>
            </View>

            <TouchableOpacity
              style={styles.headerRoomButton}
              onPress={() => setRoomModalVisible(true)}
            >
              <Text style={styles.headerRoomText}>
                # {getRoomLabel(selectedRoom)} ▾
              </Text>
            </TouchableOpacity>
          </View>

          <Modal
            visible={isRoomModalVisible}
            transparent
            animationType="fade"
            onRequestClose={() => setRoomModalVisible(false)}
          >
            <TouchableOpacity
              style={styles.modalOverlay}
              activeOpacity={1}
              onPress={() => setRoomModalVisible(false)}
            >
              <View
                style={styles.modalContent}
                onStartShouldSetResponder={() => true}
              >
                <Text style={styles.modalTitle}>Select Room</Text>

                {ROOMS.map(room => {
                  const isActive = selectedRoom === room.id;
                  return (
                    <TouchableOpacity
                      key={room.id}
                      style={[
                        styles.modalRoomItem,
                        isActive && styles.modalRoomItemActive,
                      ]}
                      onPress={() => handleRoomChange(room.id)}
                    >
                      <Text
                        style={[
                          styles.modalRoomText,
                          isActive && styles.modalRoomTextActive,
                        ]}
                      >
                        # {room.label}
                      </Text>
                      {isActive && <Text style={styles.modalCheck}>✓</Text>}
                    </TouchableOpacity>
                  );
                })}

                <TouchableOpacity
                  style={styles.modalCancelButton}
                  onPress={() => setRoomModalVisible(false)}
                >
                  <Text style={styles.modalCancelText}>Cancel</Text>
                </TouchableOpacity>
              </View>
            </TouchableOpacity>
          </Modal>

        {/* Messages List */}
        <FlatList
          ref={flatListRef}
          data={messages}
          keyExtractor={item => item.id}
          renderItem={renderMessage}
          contentContainerStyle={styles.messagesContainer}
          onContentSizeChange={() =>
            flatListRef.current?.scrollToEnd({ animated: true })
          }
          keyboardShouldPersistTaps="handled"
        />

        {/* Message Input */}
        <View style={styles.inputContainer}>
          <TextInput
            style={styles.input}
            placeholder="Type a message..."
            placeholderTextColor="#888"
            value={message}
            onChangeText={setMessage}
            multiline
          />

          <TouchableOpacity
            style={styles.sendButton}
            onPress={handleSendMessage}
          >
            <Text style={styles.sendButtonText}>Send</Text>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
)}
      
    </SafeAreaView>
  );
};

export default ChatScreen;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F5F5F5',
  },

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    padding: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#EEEEEE',
  },

  avatar: {
    width: 45,
    height: 45,
    borderRadius: 25,
    backgroundColor: '#2196F3',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },

  avatarText: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: 'bold',
  },

  userName: {
    fontSize: 17,
    fontWeight: 'bold',
    color: '#222222',
  },

  onlineStatus: {
    fontSize: 12,
    color: '#4CAF50',
    marginTop: 3,
  },

  messagesContainer: {
    padding: 15,
    paddingBottom: 20,
  },

  messageRow: {
    flexDirection: 'row',
    marginVertical: 5,
  },

  myMessageRow: {
    justifyContent: 'flex-end',
  },

  otherMessageRow: {
    justifyContent: 'flex-start',
  },

  messageBubble: {
    maxWidth: '80%',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 15,
  },

  myMessageBubble: {
    backgroundColor: '#4eedcaff',
    borderBottomRightRadius: 3,
  },

  otherMessageBubble: {
    backgroundColor: '#FFFFFF',
    borderBottomLeftRadius: 3,
  },

  messageText: {
    fontSize: 15,
    color: '#222222',
  },

  myMessageText: {
    color: '#7f6d6dff',
  },

  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    padding: 10,
    borderTopWidth: 1,
    borderTopColor: '#EEEEEE',
  },

  input: {
    flex: 1,
    minHeight: 45,
    maxHeight: 100,
    backgroundColor: '#F1F1F1',
    borderRadius: 22,
    paddingHorizontal: 15,
    paddingVertical: 10,
    color: '#222222',
  },

  sendButton: {
    backgroundColor: '#2196F3',
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: 22,
    marginLeft: 8,
  },

  sendButtonText: {
    color: '#FFFFFF',
    fontWeight: 'bold',
  },nameSetupContainer: {
  flex: 1,
  justifyContent: 'center',
  padding: 25,
},

nameTitle: {
  fontSize: 24,
  fontWeight: 'bold',
  textAlign: 'center',
  marginBottom: 25,
  color: '#222',
},

nameInput: {
  height: 50,
  borderWidth: 1,
  borderColor: '#ccc',
  borderRadius: 10,
  paddingHorizontal: 15,
  marginBottom: 15,
  color: '#222',
  backgroundColor: '#fff',
},

dropdownLabel: {
  fontSize: 14,
  fontWeight: '600',
  color: '#444',
  marginBottom: 6,
},

dropdownButton: {
  height: 50,
  borderWidth: 1,
  borderColor: '#ccc',
  borderRadius: 10,
  paddingHorizontal: 15,
  backgroundColor: '#fff',
  flexDirection: 'row',
  alignItems: 'center',
  justifyContent: 'space-between',
},

dropdownButtonText: {
  fontSize: 15,
  color: '#222',
},

dropdownArrow: {
  fontSize: 12,
  color: '#666',
},

dropdownList: {
  borderWidth: 1,
  borderColor: '#ccc',
  borderRadius: 10,
  backgroundColor: '#fff',
  marginTop: 6,
  overflow: 'hidden',
},

dropdownItem: {
  paddingVertical: 13,
  paddingHorizontal: 15,
  borderBottomWidth: 1,
  borderBottomColor: '#eee',
},

dropdownItemSelected: {
  backgroundColor: '#E3F2FD',
},

dropdownItemText: {
  fontSize: 15,
  color: '#222',
},

dropdownItemTextSelected: {
  color: '#1976D2',
  fontWeight: '600',
},

continueButton: {
  marginLeft: 0,
  marginTop: 18,
  alignItems: 'center',
},

headerLeft: {
  flexDirection: 'row',
  alignItems: 'center',
  flex: 1,
},

headerRoomButton: {
  backgroundColor: '#E3F2FD',
  paddingHorizontal: 12,
  paddingVertical: 7,
  borderRadius: 16,
},

headerRoomText: {
  color: '#1976D2',
  fontWeight: '600',
  fontSize: 13,
},

modalOverlay: {
  flex: 1,
  backgroundColor: 'rgba(0, 0, 0, 0.45)',
  justifyContent: 'center',
  alignItems: 'center',
  padding: 24,
},

modalContent: {
  width: '100%',
  backgroundColor: '#FFFFFF',
  borderRadius: 14,
  padding: 20,
},

modalTitle: {
  fontSize: 18,
  fontWeight: 'bold',
  color: '#222222',
  marginBottom: 14,
},

modalRoomItem: {
  flexDirection: 'row',
  alignItems: 'center',
  justifyContent: 'space-between',
  paddingVertical: 13,
  paddingHorizontal: 14,
  borderRadius: 10,
  marginBottom: 8,
  backgroundColor: '#F5F5F5',
},

modalRoomItemActive: {
  backgroundColor: '#E3F2FD',
},

modalRoomText: {
  fontSize: 15,
  color: '#222222',
  fontWeight: '500',
},

modalRoomTextActive: {
  color: '#1976D2',
  fontWeight: 'bold',
},

modalCheck: {
  color: '#1976D2',
  fontSize: 16,
  fontWeight: 'bold',
},

modalCancelButton: {
  marginTop: 6,
  paddingVertical: 10,
  alignItems: 'center',
},

modalCancelText: {
  color: '#666666',
  fontSize: 15,
  fontWeight: '600',
},
});
