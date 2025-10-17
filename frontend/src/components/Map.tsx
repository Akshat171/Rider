import React, { useEffect, useRef } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import './Map.css';

// Fix for default marker icons in react-leaflet
import icon from 'leaflet/dist/images/marker-icon.png';
import iconShadow from 'leaflet/dist/images/marker-shadow.png';

let DefaultIcon = L.icon({
  iconUrl: icon,
  shadowUrl: iconShadow,
  iconSize: [25, 41],
  iconAnchor: [12, 41],
});

L.Marker.prototype.options.icon = DefaultIcon;

// Custom icons for different marker types
const createCustomIcon = (type: string, label?: string) => {
  const colors: Record<string, string> = {
    pickup: '#28a745',
    destination: '#dc3545',
    driver: '#007bff',
    rider: '#ffc107',
  };

  const emoji: Record<string, string> = {
    pickup: '📍',
    destination: '🏁',
    driver: '🚗',
    rider: '👤',
  };

  const color = colors[type] || '#6c757d';
  const icon = emoji[type] || '📍';

  return L.divIcon({
    className: 'custom-marker',
    html: `
      <div style="
        background: ${color};
        width: 40px;
        height: 40px;
        border-radius: 50% 50% 50% 0;
        transform: rotate(-45deg);
        border: 3px solid white;
        box-shadow: 0 3px 10px rgba(0,0,0,0.3);
        display: flex;
        align-items: center;
        justify-content: center;
      ">
        <span style="
          transform: rotate(45deg);
          font-size: 20px;
        ">${icon}</span>
      </div>
      ${
        label
          ? `<div style="
        position: absolute;
        top: -25px;
        left: 50%;
        transform: translateX(-50%);
        background: white;
        padding: 4px 8px;
        border-radius: 4px;
        box-shadow: 0 2px 5px rgba(0,0,0,0.2);
        white-space: nowrap;
        font-size: 12px;
        font-weight: 600;
      ">${label}</div>`
          : ''
      }
    `,
    iconSize: [40, 40],
    iconAnchor: [20, 40],
  });
};

interface MarkerData {
  position: { latitude: number; longitude: number };
  label?: string;
  type?: 'pickup' | 'destination' | 'driver' | 'rider';
  popup?: string;
}

interface MapProps {
  center: { latitude: number; longitude: number };
  markers?: MarkerData[];
  route?: { latitude: number; longitude: number }[];
  height?: string;
  zoom?: number;
  onMapClick?: (lat: number, lng: number) => void;
}

// Component to update map view when center changes
const MapUpdater: React.FC<{ center: { latitude: number; longitude: number }; zoom: number }> = ({
  center,
  zoom,
}) => {
  const map = useMap();

  useEffect(() => {
    map.setView([center.latitude, center.longitude], zoom);
  }, [center, zoom, map]);

  return null;
};

const Map: React.FC<MapProps> = ({
  center,
  markers = [],
  route = [],
  height = '500px',
  zoom = 13,
  onMapClick,
}) => {
  const mapRef = useRef<any>(null);

  useEffect(() => {
    // Fit bounds to show all markers
    if (mapRef.current && markers.length > 1) {
      const bounds = L.latLngBounds(
        markers.map((m) => [m.position.latitude, m.position.longitude])
      );
      mapRef.current.fitBounds(bounds, { padding: [50, 50] });
    }
  }, [markers]);

  const routePositions: [number, number][] = route.map((r) => [r.latitude, r.longitude]);

  return (
    <div className="map-wrapper" style={{ height }}>
      <MapContainer
        center={[center.latitude, center.longitude]}
        zoom={zoom}
        style={{ height: '100%', width: '100%', borderRadius: '8px' }}
        ref={mapRef}
      >
        <MapUpdater center={center} zoom={zoom} />

        {/* OpenStreetMap Tiles */}
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        {/* Markers */}
        {markers.map((marker, index) => (
          <Marker
            key={index}
            position={[marker.position.latitude, marker.position.longitude]}
            icon={createCustomIcon(marker.type || 'pickup', marker.label)}
          >
            {marker.popup && <Popup>{marker.popup}</Popup>}
          </Marker>
        ))}

        {/* Route Polyline */}
        {routePositions.length > 1 && (
          <Polyline
            positions={routePositions}
            color="#007bff"
            weight={5}
            opacity={0.7}
          />
        )}
      </MapContainer>
    </div>
  );
};

export default Map;

