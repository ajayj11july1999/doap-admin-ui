export interface PlaceLocation {
  placeId: string;
  name: string;
  formattedAddress: string;
  latitude: number;
  longitude: number;
  placeTypes: string[];
  locationType?: string;
  areaName?: string;
  venueName?: string;
  locality?: string;
  city?: string;
  state?: string;
  country?: string;
  matchAreas?: string[];
  source?: 'search' | 'address' | 'gps';
  pincode?: string;
}

export interface LocationTypeOption {
  id: string;
  label: string;
  googleType?: string;
}

export interface PlacePrediction {
  placeId: string;
  description: string;
  mainText: string;
  secondaryText: string;
}

export function formatAreaLabel(location: {
  areaName?: string;
  locality?: string;
  city?: string;
  state?: string;
}): string {
  const area =
    location.areaName || location.locality || location.city || location.state;
  const parts = [area, location.city, location.state].filter(Boolean);
  return [...new Set(parts.map((p) => p!.trim()))].join(', ');
}

export function areaLocationKey(location: PlaceLocation): string {
  return [location.areaName || location.locality, location.city, location.state]
    .map((v) => (v ?? '').trim().toLowerCase())
    .filter(Boolean)
    .join('|');
}

export function displayLocationTitle(location: PlaceLocation): string {
  return location.areaName || location.name;
}
