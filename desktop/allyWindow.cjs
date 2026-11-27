// Electron sizes windows in logical pixels. At high Windows scaling, 640x400 may exceed the entire display.
function fitAllyWindow(saved = {}, display) {
  const area = display.workArea ?? display.bounds;
  const availableWidth = Math.max(1, Math.floor(area.width));
  const availableHeight = Math.max(1, Math.floor(area.height));
  const minWidth = Math.min(640, availableWidth);
  const minHeight = Math.min(400, availableHeight);
  const clamp = (value, low, high) => Math.min(high, Math.max(low, Math.round(value)));
  const width = clamp(Number.isFinite(saved.width) ? saved.width : 1280, minWidth, availableWidth);
  const height = clamp(Number.isFinite(saved.height) ? saved.height : 800, minHeight, availableHeight);
  const x = clamp(Number.isFinite(saved.x) ? saved.x : area.x + (availableWidth - width) / 2, area.x, area.x + availableWidth - width);
  const y = clamp(Number.isFinite(saved.y) ? saved.y : area.y + (availableHeight - height) / 2, area.y, area.y + availableHeight - height);
  return { x, y, width, height, minWidth, minHeight };
}
module.exports = { fitAllyWindow };
