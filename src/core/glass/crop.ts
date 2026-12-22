export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Where an image lands when it fills a box, as CSS `object-fit: cover` draws it. `focus` is `object-position`, from 0 to 1. */
export function coverCrop(box: Box, image: { width: number; height: number }, focus: { x: number; y: number }): Box {
  const scale = Math.max(box.width / image.width, box.height / image.height);
  const width = image.width * scale;
  const height = image.height * scale;
  return { x: box.x + (box.width - width) * focus.x, y: box.y + (box.height - height) * focus.y, width, height };
}
