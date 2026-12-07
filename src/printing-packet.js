import { collectedPacket } from './editorial-bundle.js';

/** Mount the original ROOM 03 rendering onto a transparent, independently moving wrapper. */
export function packetLayer(issue, { box, tilt, roll, skew }) {
  const [x, y, width, height] = box;
  const item = document.createElement('div');
  item.className = 'r04-packet-art';
  Object.assign(item.style, {
    position: 'absolute',
    left: x + 'px',
    top: y + 'px',
    width: width + 'px',
    height: height + 'px',
  });
  const bearing = document.createElement('div');
  bearing.className = 'r04-packet-bearing';
  Object.assign(bearing.style, {
    position: 'absolute',
    inset: '0',
    transform: `perspective(1400px) rotate(${roll}deg) skewX(${skew}deg) rotateX(${tilt}deg)`,
  });
  const originalScale = document.createElement('div');
  Object.assign(originalScale.style, {
    position: 'absolute',
    inset: '0 auto auto 0',
    width: '1920px',
    height: '480px',
    containerType: 'inline-size',
    transformOrigin: '0 0',
    transform: `scale(${width / 353.28})`,
  });
  const packet = collectedPacket(issue);
  packet.style.inset = '0 auto auto 0';
  originalScale.append(packet);
  bearing.append(originalScale);
  item.append(bearing);
  return item;
}
