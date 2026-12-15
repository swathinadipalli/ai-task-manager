// Zero-setup local run: starts a throwaway in-memory MongoDB, then the API.
// Data is lost when the process exits. Use a real MONGODB_URI for anything else.
//   npm run dev:memory
import { MongoMemoryServer } from 'mongodb-memory-server';

const mongo = await MongoMemoryServer.create();
process.env.MONGODB_URI = mongo.getUri('taskflow');
console.log(`[dev] in-memory MongoDB at ${process.env.MONGODB_URI}`);

const stop = async () => {
  await mongo.stop();
  process.exit(0);
};
process.on('SIGINT', stop);
process.on('SIGTERM', stop);

await import('../src/server.js');

// Seed a demo account so there is something to look at straight away.
const { DEMO_USER, seedDemoData } = await import('./seedData.js');
const mongoose = (await import('mongoose')).default;
await mongoose.connection.asPromise();
await seedDemoData();
console.log(`[dev] demo login: ${DEMO_USER.email} / ${DEMO_USER.password}`);
