import dotenv from 'dotenv';
import { createApp } from './server/app';

dotenv.config();

const PORT = Number(process.env.PORT) || 3000;
const app = await createApp();

app.listen(PORT, '0.0.0.0', () => {
  console.log(`[ChemLab 3D] Full-stack server running on http://0.0.0.0:${PORT}`);
});
