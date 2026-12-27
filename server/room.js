// Et rum i sin egen tråd. Her kører kampen og alle botterne.
import { parentPort, workerData } from 'node:worker_threads';
import { begin, hear } from '../src/net/match.js';
import { listBots, readBot } from './files.js';
begin((m) => parentPort.postMessage(m), { ...workerData, listBots, readBot });
parentPort.on('message', hear);
