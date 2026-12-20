'use strict';
/* Opens and shrinks the numbered frames beside the page, so the screen never waits for it. */
onmessage = async ({ data: { id, blob, size } }) => {
  try { const frame = await (size ? createImageBitmap(blob, size) : createImageBitmap(blob)); postMessage({ id, frame }, [frame]); }
  catch { postMessage({ id }); }
};
