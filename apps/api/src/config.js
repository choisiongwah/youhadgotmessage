import dotenv from 'dotenv';
import { fileURLToPath } from 'node:url';

dotenv.config({ path: fileURLToPath(new URL('../.env', import.meta.url)) });
dotenv.config({ path: fileURLToPath(new URL('../../../.env', import.meta.url)) });
export function loadConfig(env=process.env){
 const port=Number(env.API_PORT??3000);
 if(!Number.isInteger(port)||port<1||port>65535)throw new Error('API_PORT must be an integer between 1 and 65535.');
 const adminPassword=env.ADMIN_PASSWORD??(env.NODE_ENV==='production'?'':'local-development-only-change-me');
 if(env.NODE_ENV==='production'&&(!adminPassword||adminPassword.length<12))throw new Error('Set ADMIN_PASSWORD to a secret of at least 12 characters in production.');
 return Object.freeze({nodeEnv:env.NODE_ENV??'development',host:env.HOST??'0.0.0.0',port,databasePath:env.DATABASE_PATH??'./data/app.sqlite',assetDirectory:env.ASSET_DIRECTORY??'./data/uploads',corsOrigin:env.CORS_ORIGIN??'http://localhost:5173',defaultGameId:env.DEFAULT_GAME_ID?.trim()??'',allowUnpublishedGame:env.ALLOW_UNPUBLISHED_GAME?.trim().toLowerCase()==='true',adminPassword,adminSessionSecret:env.ADMIN_SESSION_SECRET??adminPassword});
}
