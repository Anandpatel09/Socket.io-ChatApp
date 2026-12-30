import { SafeAreaProvider } from 'react-native-safe-area-context';
import ChatScreen from './src/screen/ChatScreen';

function App() {
  return (
    <SafeAreaProvider>
      <ChatScreen />
    </SafeAreaProvider>
  );
}

export default App;
