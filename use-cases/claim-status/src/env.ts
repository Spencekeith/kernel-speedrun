// Reads .env from this folder, or from the top of the repo if there isn't one here.
import { config } from 'dotenv';
config({ path: ['.env', '../../.env'], quiet: true });
