import 'react-native-gesture-handler';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { StatusBar } from 'expo-status-bar';
import React, { useState, useEffect } from 'react';
import { 
  StyleSheet, Text, View, TouchableOpacity, Alert, 
  TextInput, FlatList, ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView 
} from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createStackNavigator } from '@react-navigation/stack';

// Firebase Imports
import { initializeApp } from "firebase/app";
import { 
  getFirestore, collection, addDoc, query, where, 
  orderBy, onSnapshot, serverTimestamp, doc, getDoc 
} from "firebase/firestore";

// Firebase Configuration
const firebaseConfig = {
  apiKey: "AIzaSyDFsegq0pjkLT5MiZw6bb_1YL7pgo7FyDo",
  authDomain: "first-app-a96d9.firebaseapp.com",
  projectId: "first-app-a96d9",
  storageBucket: "first-app-a96d9.firebasestorage.app",
  messagingSenderId: "785937947344",
  appId: "1:785937947344:web:51216ecda789be09099cd5",
  measurementId: "G-GQ4RTH9PNC"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

const Stack = createStackNavigator();

// --- Global User Context ---
let currentUserId = '';

// --- 1. Login Screen ---
function LoginScreen({ onLogin }: any) {
  const [id, setId] = useState('');
  const [password, setPassword] = useState('');

  const handleLogin = () => {
    if (id === 'test' && password === '1234') {
      currentUserId = id;
      onLogin(id);
    } else {
      Alert.alert('로그인 실패', '아이디(test) / 비번(1234)');
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Community App</Text>
      <TextInput style={styles.input} placeholder="아이디 (test)" value={id} onChangeText={setId} autoCapitalize="none" />
      <TextInput style={styles.input} placeholder="비밀번호 (1234)" value={password} onChangeText={setPassword} secureTextEntry />
      <TouchableOpacity style={styles.loginButton} onPress={handleLogin}>
        <Text style={styles.buttonText}>로그인하기</Text>
      </TouchableOpacity>
    </View>
  );
}

// --- 2. Home Screen ---
const CATEGORIES = [
  { id: 'free', name: '자유게시판', color: '#3498db' },
  { id: 'qna', name: '질문게시판', color: '#e67e22' },
  { id: 'notice', name: '공지사항', color: '#e74c3c' },
  { id: 'anon', name: '익명게시판', color: '#9b59b6' },
];

function HomeScreen({ navigation }: any) {
  return (
    <View style={styles.container}>
      <Text style={styles.sectionTitle}>카테고리를 선택하세요</Text>
      <View style={styles.categoryGrid}>
        {CATEGORIES.map((cat) => (
          <TouchableOpacity 
            key={cat.id} 
            style={[styles.categoryCard, { backgroundColor: cat.color }]}
            onPress={() => navigation.navigate('CategoryPosts', { category: cat })}
          >
            <Text style={styles.categoryName}>{cat.name}</Text>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );
}

// --- 3. Category Posts Screen ---
function CategoryPostsScreen({ route, navigation }: any) {
  const { category } = route.params;
  const [posts, setPosts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const q = query(
      collection(db, "posts"),
      where("category", "==", category.id),
      orderBy("createdAt", "desc")
    );
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setPosts(data);
      setLoading(false);
    });
    return () => unsubscribe();
  }, [category.id]);

  return (
    <View style={styles.container}>
      <Text style={styles.sectionTitle}>{category.name}</Text>
      {loading ? <ActivityIndicator size="large" /> : (
        <FlatList
          data={posts}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => (
            <TouchableOpacity 
              style={styles.postCard}
              onPress={() => navigation.navigate('PostDetail', { post: item })}
            >
              <Text style={styles.postTitle}>{item.title}</Text>
              <View style={styles.postInfo}>
                <Text style={styles.postAuthor}>{item.authorId}</Text>
                <Text style={styles.postDate}>{item.createdAt?.toDate().toLocaleDateString()}</Text>
              </View>
            </TouchableOpacity>
          )}
        />
      )}
      <TouchableOpacity style={styles.fab} onPress={() => navigation.navigate('CreatePost', { category })}>
        <Text style={styles.fabText}>+</Text>
      </TouchableOpacity>
    </View>
  );
}

// --- 4. Create Post Screen ---
function CreatePostScreen({ route, navigation }: any) {
  const { category } = route.params;
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');

  const handleSave = async () => {
    if (!title || !content) return;
    await addDoc(collection(db, "posts"), {
      category: category.id,
      title, content, authorId: currentUserId,
      createdAt: serverTimestamp()
    });
    navigation.goBack();
  };

  return (
    <View style={styles.container}>
      <Text style={styles.sectionTitle}>{category.name} 글쓰기</Text>
      <TextInput style={styles.input} placeholder="제목" value={title} onChangeText={setTitle} />
      <TextInput style={[styles.input, { height: 150 }]} placeholder="내용" value={content} onChangeText={setContent} multiline />
      <TouchableOpacity style={styles.loginButton} onPress={handleSave}>
        <Text style={styles.buttonText}>등록하기</Text>
      </TouchableOpacity>
    </View>
  );
}

// --- 5. Post Detail Screen (with Threaded Comments) ---
function PostDetailScreen({ route }: any) {
  const { post } = route.params;
  const [comments, setComments] = useState<any[]>([]);
  const [commentText, setCommentText] = useState('');
  const [replyTo, setReplyTo] = useState<any>(null); // 대댓글 대상

  useEffect(() => {
    const q = query(collection(db, "posts", post.id, "comments"), orderBy("createdAt", "asc"));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setComments(data);
    });
    return () => unsubscribe();
  }, [post.id]);

  const handleAddComment = async () => {
    if (!commentText) return;
    await addDoc(collection(db, "posts", post.id, "comments"), {
      content: commentText,
      authorId: currentUserId,
      createdAt: serverTimestamp(),
      parentId: replyTo ? replyTo.id : null // 대댓글일 경우 부모 ID 저장
    });
    setCommentText('');
    setReplyTo(null);
  };

  // 계층형 댓글 구조 만들기 (부모-자식)
  const renderComment = (comment: any, isReply = false) => (
    <View key={comment.id} style={[styles.commentItem, isReply && { marginLeft: 30, borderLeftWidth: 2, borderLeftColor: '#ddd', paddingLeft: 10 }]}>
      <Text style={styles.commentAuthor}>{comment.authorId}</Text>
      <Text style={styles.commentContent}>{comment.content}</Text>
      {!isReply && (
        <TouchableOpacity onPress={() => { setReplyTo(comment); }}>
          <Text style={styles.replyBtn}>답글 달기</Text>
        </TouchableOpacity>
      )}
    </View>
  );

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
      <ScrollView style={styles.container}>
        <View style={styles.postDetailHeader}>
          <Text style={styles.detailTitle}>{post.title}</Text>
          <Text style={styles.detailInfo}>{post.authorId} | {post.createdAt?.toDate().toLocaleString()}</Text>
        </View>
        <Text style={styles.detailContent}>{post.content}</Text>
        
        <View style={styles.commentSection}>
          <Text style={styles.commentTitle}>댓글 {comments.length}개</Text>
          {comments.filter(c => !c.parentId).map(parent => (
            <View key={parent.id}>
              {renderComment(parent)}
              {comments.filter(c => c.parentId === parent.id).map(reply => renderComment(reply, true))}
            </View>
          ))}
        </View>
      </ScrollView>

      {/* 댓글 입력창 */}
      <View style={styles.inputContainer}>
        {replyTo && (
          <View style={styles.replyIndicator}>
            <Text style={{ fontSize: 12 }}>{replyTo.authorId}님에게 답글 작성 중...</Text>
            <TouchableOpacity onPress={() => setReplyTo(null)}><Text style={{ color: 'red', marginLeft: 10 }}>취소</Text></TouchableOpacity>
          </View>
        )}
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <TextInput 
            style={styles.commentInput} 
            placeholder="댓글을 입력하세요..." 
            value={commentText} 
            onChangeText={setCommentText} 
          />
          <TouchableOpacity style={styles.sendBtn} onPress={handleAddComment}>
            <Text style={{ color: '#fff', fontWeight: 'bold' }}>전송</Text>
          </TouchableOpacity>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

// --- Main App ---
export default function App() {
  const [user, setUser] = useState<string | null>(null);
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <NavigationContainer>
        {!user ? (
          <Stack.Navigator screenOptions={{ headerShown: false }}>
            <Stack.Screen name="Login">
              {props => <LoginScreen onLogin={setUser} />}
            </Stack.Screen>
          </Stack.Navigator>
        ) : (
          <Stack.Navigator initialRouteName="Home">
            <Stack.Screen name="Home" component={HomeScreen} options={{ title: '홈' }} />
            <Stack.Screen name="CategoryPosts" component={CategoryPostsScreen} options={{ title: '목록' }} />
            <Stack.Screen name="CreatePost" component={CreatePostScreen} options={{ title: '글쓰기' }} />
            <Stack.Screen name="PostDetail" component={PostDetailScreen} options={{ title: '상세보기' }} />
          </Stack.Navigator>
        )}
      </NavigationContainer>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FFFFF0', padding: 20 },
  title: { fontSize: 28, fontWeight: 'bold', marginBottom: 30, textAlign: 'center', marginTop: 100 },
  sectionTitle: { fontSize: 22, fontWeight: 'bold', marginBottom: 20, color: '#2c3e50', marginTop: 40 },
  input: { width: '100%', height: 50, backgroundColor: '#fff', borderRadius: 8, paddingHorizontal: 15, marginBottom: 15, borderWidth: 1, borderColor: '#ddd' },
  loginButton: { backgroundColor: '#2ecc71', width: '100%', paddingVertical: 15, borderRadius: 8, alignItems: 'center' },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: 'bold' },
  categoryGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  categoryCard: { width: '48%', height: 100, borderRadius: 12, justifyContent: 'center', alignItems: 'center', marginBottom: 15 },
  categoryName: { color: '#fff', fontSize: 18, fontWeight: 'bold' },
  postCard: { backgroundColor: '#fff', padding: 15, borderRadius: 10, marginBottom: 10 },
  postTitle: { fontSize: 16, fontWeight: '600' },
  postInfo: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 5 },
  postAuthor: { color: '#7f8c8d', fontSize: 12 },
  postDate: { color: '#bdc3c7', fontSize: 12 },
  fab: { position: 'absolute', right: 20, bottom: 20, backgroundColor: '#3498db', width: 60, height: 60, borderRadius: 30, justifyContent: 'center', alignItems: 'center' },
  fabText: { color: '#fff', fontSize: 30 },
  postDetailHeader: { borderBottomWidth: 1, borderBottomColor: '#ddd', paddingBottom: 15, marginBottom: 15 },
  detailTitle: { fontSize: 20, fontWeight: 'bold' },
  detailInfo: { color: '#7f8c8d', fontSize: 14, marginTop: 5 },
  detailContent: { fontSize: 16, lineHeight: 24, minHeight: 150 },
  commentSection: { marginTop: 20, paddingBottom: 50 },
  commentTitle: { fontSize: 18, fontWeight: 'bold', marginBottom: 15 },
  commentItem: { marginBottom: 15, backgroundColor: '#f9f9f9', padding: 10, borderRadius: 8 },
  commentAuthor: { fontWeight: 'bold', fontSize: 14, color: '#333' },
  commentContent: { fontSize: 15, color: '#444', marginTop: 3 },
  replyBtn: { color: '#3498db', fontSize: 12, marginTop: 5 },
  inputContainer: { padding: 10, backgroundColor: '#fff', borderTopWidth: 1, borderTopColor: '#eee' },
  commentInput: { flex: 1, height: 40, backgroundColor: '#f0f2f5', borderRadius: 20, paddingHorizontal: 15 },
  sendBtn: { marginLeft: 10, backgroundColor: '#3498db', paddingHorizontal: 15, paddingVertical: 10, borderRadius: 20 },
  replyIndicator: { flexDirection: 'row', backgroundColor: '#e1f5fe', padding: 5, borderRadius: 5, marginBottom: 5 },
});
