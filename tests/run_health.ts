import dotenv from 'dotenv';
import { handleHealthRequest } from '../src/server/health.ts';

dotenv.config();

const res = await handleHealthRequest();
console.log(JSON.stringify(res.payload, null, 2));
