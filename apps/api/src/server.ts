import { app } from './app.js';
import { env } from './config.js';
import { prisma } from './db.js';
const server=app.listen(env.API_PORT,()=>console.log(JSON.stringify({level:'info',message:'PeopleCore API listening',port:env.API_PORT})));
async function shutdown(signal:string){console.log(`${signal} received; shutting down`);server.close(async()=>{await prisma.$disconnect();process.exit(0);});setTimeout(()=>process.exit(1),10000).unref();}
process.on('SIGTERM',()=>void shutdown('SIGTERM'));
process.on('SIGINT',()=>void shutdown('SIGINT'));
