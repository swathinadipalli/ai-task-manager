// Seeds a demo account into the database in MONGODB_URI.
//   npm run seed   ->  login: demo@taskflow.dev / demo1234
import { connectDB, disconnectDB } from '../src/config/db.js';
import { DEMO_USER, seedDemoData } from './seedData.js';

await connectDB();
const { count } = await seedDemoData();
console.log(`Seeded ${count} tasks. Login: ${DEMO_USER.email} / ${DEMO_USER.password}`);
await disconnectDB();
