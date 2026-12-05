import {test,expect,_electron as electron} from '@playwright/test';
import {execFileSync} from 'node:child_process';
import {mkdtemp,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
test('barra, markdown, cambio de modelo, adjunto e historial',async()=>{
 const data=await mkdtemp(join(tmpdir(),'j7-e2e-'));
 const env: Record<string,string>={...Object.fromEntries(Object.entries(process.env).filter((entry):entry is [string,string]=>typeof entry[1]==='string')),J7_MOCK:'1',J7_TEST:'1',J7_DATA_DIR:data};delete env.ELECTRON_RUN_AS_NODE;
 const app=await electron.launch({args:['.'],env});
 try {
 await app.evaluate(()=>{(globalThis as typeof globalThis & {j7Show?:()=>void}).j7Show?.();});
 const page=await app.firstWindow();
 // Keep the floating panel visible if macOS shifts focus during automation.
 await page.evaluate(()=>window.j7.setPinned(true));await page.locator('textarea').first().fill('/md');await page.locator('textarea').first().press('Enter');
 await expect.poll(()=>page.evaluate(async()=>(await window.j7.snapshot()).messages.some(m=>m.role==='assistant'&&m.status==='complete'))).toBe(true);
 await expect(page.locator('table')).toBeVisible();
 await page.locator('.model-trigger').click();
 await page.locator('.model-list').getByRole('button',{name:'Mock B',exact:true}).click();
 await expect.poll(()=>page.evaluate(async()=>(await window.j7.snapshot()).model)).toBe('mock-b:mock-b');
 await app.evaluate(({dialog},path)=>{dialog.showOpenDialog=async()=>({canceled:false,filePaths:[path]});},resolve('tests/fixtures/attachments/j7-42.png'));
 await page.getByRole('button',{name:'Adjuntar',exact:true}).click();await page.getByRole('menuitem',{name:'Adjuntar archivo…'}).click();await expect(page.locator('.attachment-chip')).toHaveCount(1);
 await page.locator('textarea').first().press('Meta+b');
 await expect(page.getByPlaceholder('Buscar en el historial')).toBeVisible();
 await page.getByPlaceholder('Buscar en el historial').fill('/md');
 await expect(page.locator('.history-row')).toHaveCount(1);
 }finally{await app.close();await rm(data,{recursive:true,force:true});}
});

test('enviar y dictar con HEX desde los botones del compositor',async()=>{
 const data=await mkdtemp(join(tmpdir(),'j7-voice-e2e-'));
 const hex=join(data,'hex');
 await writeFile(hex,`#!/bin/sh
case "$1 $2" in
  "dictation start") echo '{"changed":true}';;
  "dictation stop") sleep 1; echo 'Texto dictado';;
  "settings get") echo right-command;;
  *) echo '{}';;
esac
`,{mode:0o700});
 const env: Record<string,string>={...Object.fromEntries(Object.entries(process.env).filter((entry):entry is [string,string]=>typeof entry[1]==='string')),J7_MOCK:'1',J7_TEST:'1',J7_DATA_DIR:data,J7_HEX_BINARY:hex};delete env.ELECTRON_RUN_AS_NODE;
 const app=await electron.launch({args:['.'],env});
 try {
 await app.evaluate(()=>{(globalThis as typeof globalThis & {j7Show?:()=>void}).j7Show?.();});
 const page=await app.firstWindow();
 // Keep the floating panel visible if macOS shifts focus during automation.
 await page.evaluate(()=>window.j7.setPinned(true));
 const composer=page.locator('.composer textarea');
 await expect(page.locator('.send-button')).toBeDisabled();
 await composer.fill('Escrito');await page.getByRole('button',{name:'Enviar',exact:true}).click();
 await expect.poll(()=>page.evaluate(async()=>(await window.j7.snapshot()).messages.some(m=>m.role==='assistant'&&m.status==='complete'))).toBe(true);
 await composer.fill('Borrador');await page.getByRole('button',{name:'Dictar con HEX',exact:true}).click();
 await expect(page.getByRole('button',{name:'Terminar y transcribir',exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Terminar y transcribir',exact:true}).click();
 await expect(composer).toHaveValue('Borrador\nTexto dictado');
 await expect(page.locator('.attachment-chip')).toHaveCount(0);
 expect((await page.evaluate(()=>window.j7.snapshot())).messages.filter(m=>m.role==='user')).toHaveLength(1);
 // Sending during a pending transcript includes the complete draft exactly once.
 await page.getByRole('button',{name:'Dictar con HEX',exact:true}).click();
 await page.getByRole('button',{name:'Terminar y transcribir',exact:true}).click();
 await page.getByRole('button',{name:'Transcribir y enviar',exact:true}).click();
 await expect.poll(()=>page.evaluate(async()=>(await window.j7.snapshot()).messages.filter(m=>m.role==='user').map(m=>m.text))).toEqual(['Escrito','Borrador\nTexto dictado\nTexto dictado']);
 await expect(composer).toHaveValue('');
 }finally{await app.close();await rm(data,{recursive:true,force:true});}
});

test('sin Hex instalado no hay micrófono ni avisos de voz', async () => {
 const data = await mkdtemp(join(tmpdir(), 'j7-nohex-e2e-'));
 const env: Record<string,string> = {...Object.fromEntries(Object.entries(process.env).filter((entry): entry is [string,string] => typeof entry[1] === 'string')), J7_MOCK:'1', J7_TEST:'1', J7_DATA_DIR:data, J7_HEX_BINARY:join(data,'missing-hex')}; delete env.ELECTRON_RUN_AS_NODE;
 const app = await electron.launch({args:['.'], env});
 try {
  await app.evaluate(() => { (globalThis as typeof globalThis & {j7Show?:()=>void}).j7Show?.(); });
  const page = await app.firstWindow();
  await page.evaluate(() => window.j7.setPinned(true));
  await expect(page.locator('.composer textarea')).toBeVisible();
  await expect(page.locator('.dictation-button')).toHaveCount(0);
  await expect(page.locator('.composer [role="alert"]')).toHaveCount(0);
  await page.locator('.composer textarea').fill('Hola');
  await page.getByRole('button', {name:'Enviar', exact:true}).click();
  await expect.poll(() => page.evaluate(async () => (await window.j7.snapshot()).messages.some(m => m.role === 'assistant' && m.status === 'complete'))).toBe(true);
 } finally { await app.close(); await rm(data, { recursive: true, force: true }); }
});

test('Q6 y Q13: borrador y dos capturas sobreviven al reabrir, e historial no cambia revision por token', async () => {
 const data = await mkdtemp(join(tmpdir(), 'j7-q6-q13-e2e-'));
 await writeFile(join(data, 'settings.json'), JSON.stringify({ firstRunDone: true, positionsVersion: 2 }));
 const env: Record<string,string> = {...Object.fromEntries(Object.entries(process.env).filter((entry): entry is [string,string] => typeof entry[1] === 'string')), J7_MOCK:'1', J7_TEST:'1', J7_DATA_DIR:data}; delete env.ELECTRON_RUN_AS_NODE;
 const app = await electron.launch({ args: ['.'], env });
 try {
  const page = await app.firstWindow();
  await page.waitForLoadState('load');
  const show = () => app.evaluate(() => { (globalThis as typeof globalThis & { j7Show?: () => void }).j7Show?.(); });
  await show();
  const composer = page.locator('.composer textarea');
  await expect(composer).toBeVisible();

  // Q6: type a draft and add first capture in a brand-new chat (chatId === null).
  await composer.fill('Borrador sin enviar');
  const img = resolve('tests/fixtures/attachments/j7-42.png');
  await app.evaluate(({ BrowserWindow }, p) => {
   const win = BrowserWindow.getAllWindows()[0]!;
   win.webContents.send('capture:event', { state: { phase: 'idle', seconds: 0 }, attachment: { id: 'cap-1', kind: 'image', path: p, name: 'cap-1.png', mime: 'image/png' } });
  }, img);
  await expect(page.locator('.attachment-chip')).toHaveCount(1);

  // Hide the panel and wait past the 150 ms hide animation, then reopen within 5 min.
  await page.evaluate(() => window.j7.hide());
  await expect.poll(() => app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.isVisible())).toBe(false);
  await show();
  await expect(composer).toHaveValue('Borrador sin enviar');
  await expect(page.locator('.attachment-chip')).toHaveCount(1);

  // Second capture in the same brand-new chat leaves BOTH captures attached.
  await app.evaluate(({ BrowserWindow }, p) => {
   const win = BrowserWindow.getAllWindows()[0]!;
   win.webContents.send('capture:event', { state: { phase: 'idle', seconds: 0 }, attachment: { id: 'cap-2', kind: 'image', path: p, name: 'cap-2.png', mime: 'image/png' } });
  }, img);
  await expect(page.locator('.attachment-chip')).toHaveCount(2);
  await expect(composer).toHaveValue('Borrador sin enviar');

  // Clear fake capture chips before sending, then test Q13 with History open during /slow streaming.
  await page.evaluate(() => window.j7.setPinned(true));
  await page.locator('.attachment-remove').first().click();
  await page.locator('.attachment-remove').first().click();
  await expect(page.locator('.attachment-chip')).toHaveCount(0);
  await composer.fill('/slow');
  await composer.press('Enter');
  await page.evaluate(() => window.j7.historyAction('open', '', true));
  await expect(page.getByPlaceholder('Buscar en el historial')).toBeVisible();

  // While /slow streams multiple tokens, historyRevision stays constant until completion.
  const revisions = await page.evaluate(async () => {
   const seen = new Set<number>();
   let firstLen = -1;
   let maxLen = 0;
   const deadline = Date.now() + 2500;
   while (Date.now() < deadline) {
    const snap = await window.j7.snapshot();
    const msg = snap.messages.at(-1);
    if (msg?.status === 'streaming') {
     if (firstLen === -1) firstLen = msg.text.length;
     maxLen = Math.max(maxLen, msg.text.length);
     if (snap.historyRevision !== undefined) seen.add(snap.historyRevision);
     if (maxLen > firstLen + 10) break;
    }
    await new Promise(r => setTimeout(r, 60));
   }
   return { count: seen.size, grew: maxLen > firstLen + 10 };
  });
  expect(revisions.grew).toBe(true);
  expect(revisions.count).toBe(1);
 } finally {
  await app.close();
  await rm(data, { recursive: true, force: true });
 }
});

test('Q10: pegar texto conserva cursor y deshacer; pegar imagen o archivo adjunta', async () => {
 const data = await mkdtemp(join(tmpdir(), 'j7-q10-e2e-'));
 await writeFile(join(data, 'settings.json'), JSON.stringify({ firstRunDone: true, positionsVersion: 2 }));
 const env: Record<string,string> = {...Object.fromEntries(Object.entries(process.env).filter((entry): entry is [string,string] => typeof entry[1] === 'string')), J7_MOCK:'1', J7_TEST:'1', J7_DATA_DIR:data}; delete env.ELECTRON_RUN_AS_NODE;
 const app = await electron.launch({ args: ['.'], env });
 const savedText = await app.evaluate(({ clipboard }) => clipboard.readText());
 try {
  const page = await app.firstWindow();
  await page.waitForLoadState('load');
  await app.evaluate(() => { (globalThis as typeof globalThis & { j7Show?: () => void }).j7Show?.(); });
  await page.evaluate(() => window.j7.setPinned(true));
  const composer = page.locator('.composer textarea');
  await expect(composer).toBeVisible();

  // 1. Plain text paste in the middle of existing text: cursor stays after pasted text & Cmd+Z undoes it.
  await composer.click();
  await composer.pressSequentially('hola !');
  await composer.evaluate(el => { (el as HTMLTextAreaElement).setSelectionRange(5, 5); });
  await app.evaluate(({ clipboard }) => clipboard.writeText('mundo'));
  await page.keyboard.press('Meta+v');
  await expect(composer).toHaveValue('hola mundo!');
  const caret = await composer.evaluate(el => (el as HTMLTextAreaElement).selectionStart);
  expect(caret).toBe(10);
  await page.keyboard.press('Meta+z');
  await expect(composer).toHaveValue('hola !');

  // 2. Pasting a copied image (like Ctrl+Cmd+Shift+4) attaches it without pasting text.
  const img = resolve('tests/fixtures/attachments/j7-42.png');
  await app.evaluate(async ({ clipboard, nativeImage, ClipboardItem }, p) => {
   const image = nativeImage.createFromPath(p);
   await clipboard.write([new ClipboardItem({ 'image/png': new Blob([new Uint8Array(image.toPNG())]) })]);
  }, img);
  await page.keyboard.press('Meta+v');
  await expect(page.locator('.attachment-chip')).toHaveCount(1);
  await expect(composer).toHaveValue('hola !');

  // 3. Pasting a copied Finder file (NSURL on NSPasteboard -> text/uri-list & Files) attaches it.
  const sampleTxt = join(data, 'nota.txt');
  await writeFile(sampleTxt, 'contenido de prueba');
  execFileSync('swift', ['-e', `import Cocoa; let pb = NSPasteboard.general; pb.clearContents(); pb.writeObjects([URL(fileURLWithPath: ${JSON.stringify(sampleTxt)}) as NSURL])`]);
  await page.keyboard.press('Meta+v');
  await expect(page.locator('.attachment-chip')).toHaveCount(2);
  await expect(composer).toHaveValue('hola !');
 } finally {
  await app.evaluate(({ clipboard }, text) => clipboard.writeText(text), savedText).catch(() => {});
  await app.close();
  await rm(data, { recursive: true, force: true });
 }
});
