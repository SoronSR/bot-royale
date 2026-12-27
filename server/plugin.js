// Lader også npm run dev holde kampe.
import { attach } from './hub.js';
export default () => ({
  name: 'bot-royale-server',
  configureServer(s) {
    if (s.httpServer) attach(s.httpServer, 5220);
  },
});
