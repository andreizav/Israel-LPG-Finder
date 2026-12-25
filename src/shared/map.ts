import L from 'leaflet';

const ISRAEL = L.latLngBounds([29.3, 34.0], [33.5, 35.95]);

export function createMap(element: HTMLElement): L.Map {
  const map = L.map(element, {
    minZoom: 7,
    maxBounds: ISRAEL.pad(0.4),
    zoomControl: matchMedia('(pointer: fine)').matches,
  }).fitBounds(ISRAEL);
  // Only the credit that the map licence requires: the corner is narrow on a phone.
  map.attributionControl.setPrefix(false);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    // The map licence requires this credit to be visible.
    attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>',
  }).addTo(map);
  return map;
}
