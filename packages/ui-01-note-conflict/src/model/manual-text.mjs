function display(text) {
  return text.replace(/\r\n?/g, '\n');
}

function rawOffset(text, position) {
  let view = 0;
  let offset = 0;
  while (offset < text.length && view < position) {
    const crlf = text[offset] === '\r' && text[offset + 1] === '\n';
    offset += crlf ? 2 : 1;
    view += 1;
  }
  return offset;
}

export function spliceManualText(original, start, end, insertion) {
  return original.slice(0, rawOffset(original, start)) + insertion + original.slice(rawOffset(original, end));
}

export function preserveManualEdit(original, nextDisplay) {
  const previous = display(original);
  let left = 0;
  while (left < previous.length && left < nextDisplay.length && previous[left] === nextDisplay[left]) left += 1;
  let right = 0;
  while (right < previous.length - left && right < nextDisplay.length - left &&
         previous[previous.length - right - 1] === nextDisplay[nextDisplay.length - right - 1]) right += 1;
  return spliceManualText(original, left, previous.length - right, nextDisplay.slice(left, nextDisplay.length - right));
}
