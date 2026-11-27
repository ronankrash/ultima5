// Opt-in local diagnostics for display/audio acceptance. No game or save contents are collected.
const { writeFileSync } = require('node:fs');
const { join } = require('node:path');
const brand = require('./brand.cjs');

const rendererMetrics = `(() => {
  const canvas = document.getElementById('screen');
  const rect = element => element ? Object.fromEntries(['x','y','width','height','top','bottom'].map(k => [k,element.getBoundingClientRect()[k]])) : null;
  const game = window[${JSON.stringify(brand.global)}];
  const sound = game?.screen?.sound;
  const player = sound?.player;
  const context = sound?.ctx;
  const options = game?.g?.options;
  return {
    inner: {width:innerWidth,height:innerHeight,dpr:devicePixelRatio,scrollX,scrollY},
    screen: {width:screen.width,height:screen.height,availWidth:screen.availWidth,availHeight:screen.availHeight},
    viewport: visualViewport ? {width:visualViewport.width,height:visualViewport.height,scale:visualViewport.scale,offsetTop:visualViewport.offsetTop} : null,
    document: {clientWidth:document.documentElement.clientWidth,clientHeight:document.documentElement.clientHeight,scrollHeight:document.documentElement.scrollHeight,body:rect(document.body)},
    canvas: {rect:rect(canvas),width:canvas?.width,height:canvas?.height},
    audio: {context:context?.state,time:context?.currentTime,wanted:sound?.wanted,occasion:sound?.occasion,asked:sound?.asked,voice:sound?.voice,holds:sound?.holds?.size,
      player:player ? {current:player.current,paused:player.paused,held:player.held,gain:player.out?.gain?.value} : null,
      musicLevel:options?.musicLevel,soundChoice:options?.soundChoice},
    musicResources:performance.getEntriesByType('resource').filter(r=>r.name.includes('/music/')).map(r=>({name:r.name,status:r.responseStatus,duration:r.duration,bytes:r.decodedBodySize}))
  };
})()`;

function attachDiagnostics(win, screen, profile) {
  let samples = 0;
  let pending = false;
  let capturedTitle = false;
  const sample = async () => {
    if (pending || win.isDestroyed() || win.webContents.isDestroyed()) return;
    pending = true;
    try {
      const bounds = win.getBounds();
      const data = {
        at: new Date().toISOString(),
        native: {
          bounds,
          contentBounds: win.getContentBounds(),
          fullScreen: win.isFullScreen(),
          zoom: win.webContents.getZoomFactor(),
          muted: win.webContents.isAudioMuted(),
          audible: win.webContents.isCurrentlyAudible(),
        },
        displays: screen.getAllDisplays().map(({ bounds, workArea, scaleFactor, size }) => ({ bounds, workArea, scaleFactor, size })),
        renderer: await win.webContents.executeJavaScript(rendererMetrics),
      };
      writeFileSync(join(profile, 'diagnostics.json'), JSON.stringify(data, null, 2));
      if (!capturedTitle && data.native.audible && data.renderer.audio.occasion === 'title') {
        capturedTitle = true;
        const image = await win.webContents.capturePage();
        writeFileSync(join(profile, 'diagnostics-title.png'), image.toPNG());
      }
    } catch (error) {
      console.warn('Ally diagnostics:', error.message);
    } finally {
      pending = false;
    }
    if (++samples >= 120) clearInterval(timer);
  };
  const timer = setInterval(() => void sample(), 1000);
  win.on('closed', () => clearInterval(timer));
}

module.exports = { attachDiagnostics };
