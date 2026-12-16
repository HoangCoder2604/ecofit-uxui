import { registerRootComponent } from 'expo';
import App from './App';
const sandbox = __DEV__ && process.env.EXPO_PUBLIC_VISION_QA === '1'
  && process.env.EXPO_PUBLIC_FIREBASE_APP_NAME === 'vision-sandbox';
registerRootComponent(sandbox ? require('./src/components/VisionSandbox').VisionSandbox : App);
