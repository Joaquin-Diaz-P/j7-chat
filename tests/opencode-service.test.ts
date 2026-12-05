import { afterEach, expect, it, vi } from 'vitest';
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { OpenCodeProvider, openCodePermissions, serviceUrl } from '../src/main/providers/opencode.js';
const commands = vi.hoisted(() => [] as string[][]);
vi.mock('node:child_process', async (original) => ({
  ...await original<typeof import('node:child_process')>(),
  execFile: Object.assign(() => {}, { [Symbol.for('nodejs.util.promisify.custom')]: async (_binary: string, args: string[]) => {
    commands.push(args);
    return {stdout: args[1] === 'status' && commands.filter(a => a[1] === 'status').length > 1 ? 'http://127.0.0.1:49374\n' : '', stderr:''};
  }}),
}));
afterEach(() => { vi.unstubAllGlobals(); commands.length = 0; });
it('accepts only a loopback service URL', () => {
  expect(serviceUrl('http://127.0.0.1:49374\n')).toBe('http://127.0.0.1:49374');
  expect(serviceUrl('failed http://127.0.0.1:49374')).toBeUndefined();
  expect(serviceUrl('http://example.com:1234')).toBeUndefined();
});
it('starts only a missing service, applies permissions every turn and never stops it', async () => {
 const dir = await mkdtemp(join(tmpdir(), 'j7-service-test-'));
 await mkdir(join(dir,'.config/opencode'),{recursive:true});
 await writeFile(join(dir,'.config/opencode/service.json'),JSON.stringify({password:'test-only'}));
 let stream: ReadableStreamDefaultController<Uint8Array>;
 const requests: {path:string; method:string; body:Record<string,unknown>}[]=[];
 vi.stubGlobal('fetch', vi.fn(async (url:string, init:RequestInit={}) => {
  const path=new URL(url).pathname, method=init.method ?? 'GET';
  const body=JSON.parse(String(init.body ?? '{}')) as Record<string,unknown>;
  requests.push({path,method,body});
  if(path==='/api/event') return new Response(new ReadableStream<Uint8Array>({start(c){stream=c; init.signal?.addEventListener('abort',()=>c.close());}}));
  if(path.endsWith('/prompt') || path.endsWith('/reply')) queueMicrotask(()=>stream.enqueue(new TextEncoder().encode('data: '+JSON.stringify(path.endsWith('/reply') ? {type:'session.execution.succeeded',data:{sessionID:'test-session'}} : {type:'permission.asked',data:{sessionID:'test-session',id:'permission-test'}})+'\n\n')));
  return Response.json(path==='/api/model' ? {data:[{providerID:'opencode',type:'chat',id:'free',name:'Free',capabilities:{input:['text']},variants:[],cost:[{input:0,output:0,cache:{read:0,write:0}}]}]} : {data:{id:'test-session'}});
 }));
 const provider=new OpenCodeProvider({binaryPath:'/bin/echo',dataDir:join(dir,'data'),environment:{HOME:dir}});
 try {
  for(const webSearch of [false,true]) {
   const events=[];
   for await(const event of provider.runTurn({model:'free',effort:'normal',webSearch,instructions:'J7 instructions',text:'hello',attachments:[],signal:new AbortController().signal,...(webSearch?{nativeSessionId:'test-session'}:{})})) events.push(event);
   expect(events.at(-1)?.type).toBe('done');
  }
  expect(requests.find(r=>r.method==='POST'&&r.path==='/api/session')?.body.permissions).toEqual(openCodePermissions(false));
  expect(requests.filter(r=>r.method==='PATCH').map(r=>r.body.permissions)).toEqual([openCodePermissions(false),openCodePermissions(true)]);
  expect(requests.filter(r=>r.path.endsWith('/reply')).map(r=>r.body)).toEqual([{decision:'reject'},{decision:'reject'}]);
  expect(requests.filter(r=>r.path.endsWith('/prompt')).every(r=>String(r.body.text).includes('J7 instructions'))).toBe(true);
 } finally {await provider.dispose();await rm(dir,{recursive:true,force:true});}
 expect(commands).toEqual([['service','status'],['service','start'],['service','status']]);
});

it('reports an unavailable service without stopping or restarting it', async () => {
 const dir=await mkdtemp(join(tmpdir(),'j7-service-missing-'));
 vi.stubGlobal('fetch',vi.fn());
 const provider=new OpenCodeProvider({binaryPath:'/bin/echo',dataDir:dir,environment:{HOME:dir}});
 try {
  const status=await provider.getStatus();
  expect(status.state).toBe('error');
  expect('detail' in status && status.detail).toContain('servicio de OpenCode');
  expect(fetch).not.toHaveBeenCalled();
 } finally {await provider.dispose();await rm(dir,{recursive:true,force:true});}
 expect(commands.every(args=>args[0]==='service' && ['status','start'].includes(args[1]!))).toBe(true);
});

it('reconnects SSE on the next turn after the stream closes between turns or errors mid-turn (Q8)', async () => {
 const dir = await mkdtemp(join(tmpdir(), 'j7-service-reconnect-'));
 await mkdir(join(dir, '.config/opencode'), { recursive: true });
 await writeFile(join(dir, '.config/opencode/service.json'), JSON.stringify({ password: 'test-only' }));
 const controllers: ReadableStreamDefaultController<Uint8Array>[] = [];
 let eventStreams = 0;
 let failOnPrompt = false;
 vi.stubGlobal('fetch', vi.fn(async (url: string, init: RequestInit = {}) => {
  const path = new URL(url).pathname;
  if (path === '/api/event') {
   eventStreams++;
   return new Response(new ReadableStream<Uint8Array>({
    start(c) {
     controllers.push(c);
     init.signal?.addEventListener('abort', () => { try { c.close(); } catch {} });
    },
   }));
  }
  if (path.endsWith('/prompt')) {
   const current = controllers.at(-1)!;
   queueMicrotask(() => {
    if (failOnPrompt) {
     failOnPrompt = false;
     current.error(new Error('network drop'));
    } else {
     current.enqueue(new TextEncoder().encode('data: ' + JSON.stringify({ type: 'session.text.delta', data: { sessionID: 'test-session', delta: 'ok' } }) + '\n\n'));
     current.enqueue(new TextEncoder().encode('data: ' + JSON.stringify({ type: 'session.execution.succeeded', data: { sessionID: 'test-session' } }) + '\n\n'));
    }
   });
  }
  return Response.json(path === '/api/model'
   ? { data: [{ providerID: 'opencode', type: 'chat', id: 'free', name: 'Free', capabilities: { input: ['text'] }, variants: [], cost: [{ input: 0, output: 0, cache: { read: 0, write: 0 } }] }] }
   : { data: { id: 'test-session' } });
 }));
 const provider = new OpenCodeProvider({ binaryPath: '/bin/echo', dataDir: join(dir, 'data'), environment: { HOME: dir } });
 const run = async () => {
  const events = [];
  for await (const event of provider.runTurn({ model: 'free', effort: 'normal', webSearch: false, instructions: 'J7', text: 'hi', attachments: [], signal: new AbortController().signal })) events.push(event);
  return events;
 };
 try {
  // Turn 1 succeeds on SSE stream #1.
  expect((await run()).at(-1)?.type).toBe('done');
  expect(eventStreams).toBe(1);

  // Server closes SSE stream #1 while idle -> pump ends on its own and clears connection state.
  controllers[0]!.close();
  await new Promise(resolve => setTimeout(resolve, 10));

  // Turn 2 must reconnect (SSE stream #2) instead of hanging on the dead stream.
  expect((await run()).at(-1)?.type).toBe('done');
  expect(eventStreams).toBe(2);

  // Turn 3 drops mid-turn with a stream error -> emits error and clears connection state.
  failOnPrompt = true;
  const errored = await run();
  expect(errored.at(-1)?.type).toBe('error');

  // Turn 4 reconnects (SSE stream #3) and succeeds.
  expect((await run()).at(-1)?.type).toBe('done');
  expect(eventStreams).toBe(3);
 } finally {
  await provider.dispose();
  await rm(dir, { recursive: true, force: true });
 }
});
