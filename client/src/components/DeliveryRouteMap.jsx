import React, { useState } from 'react';
import { MapPin, ExternalLink, Navigation } from 'lucide-react';

export default function DeliveryRouteMap({ origin, destination, address, hasVerifiedProofGps }) {
    const [mapMode, setMapMode] = useState('osm');

    const destLat = destination?.lat;
    const destLng = destination?.lng;
    const origLat = origin?.lat;
    const origLng = origin?.lng;
    const hasCoords = destLat != null && destLng != null;

    const delta = 0.035;
    const osmEmbedUrl = hasCoords
        ? `https://www.openstreetmap.org/export/embed.html?bbox=${destLng - delta}%2C${destLat - delta}%2C${destLng + delta}%2C${destLat + delta}&layer=mapnik&marker=${destLat}%2C${destLng}`
        : '';

    const googleMapsUrl = hasCoords && origLat != null && origLng != null
        ? `https://www.google.com/maps/dir/?api=1&origin=${origLat},${origLng}&destination=${destLat},${destLng}`
        : hasCoords
        ? `https://www.google.com/maps/search/?api=1&query=${destLat},${destLng}`
        : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address || destination?.label || '')}`;

    return (
        <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.6rem', gap: '0.5rem', flexWrap: 'wrap' }}>
                <div className="nav-center" style={{ padding: '0.2rem' }}>
                    <button
                        type="button"
                        className={`nav-tab ${mapMode === 'osm' ? 'active' : ''}`}
                        style={{ padding: '0.32rem 0.65rem', fontSize: '0.76rem' }}
                        onClick={() => setMapMode('osm')}
                    >
                        <MapPin size={13} /> Live Map
                    </button>
                    <button
                        type="button"
                        className={`nav-tab ${mapMode === 'schematic' ? 'active' : ''}`}
                        style={{ padding: '0.32rem 0.65rem', fontSize: '0.76rem' }}
                        onClick={() => setMapMode('schematic')}
                    >
                        <Navigation size={13} /> Route Schematic
                    </button>
                </div>

                <a
                    href={googleMapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-outline btn-sm"
                >
                    <ExternalLink size={13} /> Open Directions
                </a>
            </div>

            {mapMode === 'osm' && hasCoords ? (
                <div className="delivery-map-frame">
                    <iframe
                        title={`Delivery map for ${destination?.label || 'destination'}`}
                        src={osmEmbedUrl}
                        loading="lazy"
                        style={{ width: '100%', height: '240px', border: 0, display: 'block' }}
                    />
                </div>
            ) : (
                <div className="delivery-map-schematic">
                    <svg viewBox="0 0 420 150" style={{ width: '100%', height: '140px' }} aria-label="Route corridor">
                        <defs>
                            <linearGradient id="routeStroke" x1="0%" y1="0%" x2="100%" y2="0%">
                                <stop offset="0%" stopColor="#0d7a6f" />
                                <stop offset="100%" stopColor="#0369a1" />
                            </linearGradient>
                        </defs>
                        <path
                            d="M 55 105 Q 160 35, 250 78 T 365 48"
                            fill="none"
                            stroke="url(#routeStroke)"
                            strokeWidth="4"
                            strokeDasharray="7 5"
                            strokeLinecap="round"
                        />
                        <circle cx="55" cy="105" r="8" fill="#0d7a6f" />
                        <circle cx="55" cy="105" r="14" fill="#0d7a6f" fillOpacity="0.16" />
                        <circle cx="365" cy="48" r="8" fill="#0369a1" />
                        <circle cx="365" cy="48" r="14" fill="#0369a1" fillOpacity="0.18" />
                        <text x="55" y="132" textAnchor="middle" fill="#0f2422" fontSize="10" fontWeight="700">Warehouse Origin</text>
                        <text x="365" y="28" textAnchor="middle" fill="#0369a1" fontSize="10" fontWeight="700">Pharmacy Drop</text>
                    </svg>
                </div>
            )}

            <div className="mono" style={{ fontSize: '0.73rem', color: 'var(--ink-muted)', marginTop: '0.55rem', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.4rem' }}>
                <span>
                    {hasCoords
                        ? `${hasVerifiedProofGps ? 'Proof GPS' : 'City Center Coords'}: ${Number(destLat).toFixed(4)}, ${Number(destLng).toFixed(4)}`
                        : 'Coordinates unavailable'}
                </span>
                <span>{origin?.label} &rarr; {destination?.label}</span>
            </div>
        </div>
    );
}
