const CITY_COORDINATES = [
    { match: ['vijayapur', 'bijapur'], lat: 16.8302, lng: 75.7100, city: 'Vijayapur' },
    { match: ['hubli', 'hubballi'], lat: 15.3647, lng: 75.1240, city: 'Hubballi' },
    { match: ['dharwad'], lat: 15.4589, lng: 75.0078, city: 'Dharwad' },
    { match: ['belagavi', 'belgaum'], lat: 15.8497, lng: 74.4977, city: 'Belagavi' },
    { match: ['gadag'], lat: 15.4315, lng: 75.6355, city: 'Gadag' },
    { match: ['bagalkot'], lat: 16.1691, lng: 75.6615, city: 'Bagalkot' },
    { match: ['kalaburagi', 'gulbarga'], lat: 17.3297, lng: 76.8343, city: 'Kalaburagi' },
    { match: ['bengaluru', 'bangalore'], lat: 12.9716, lng: 77.5946, city: 'Bengaluru' }
];

function resolveCoordinatesFromAddress(addressText, fallback = { lat: 15.3647, lng: 75.1240 }) {
    const normalized = String(addressText || '').toLowerCase();
    for (const entry of CITY_COORDINATES) {
        if (entry.match.some(kw => normalized.includes(kw))) {
            return { lat: entry.lat, lng: entry.lng };
        }
    }
    return fallback;
}

function calculateDistanceKm(lat1, lng1, lat2, lng2) {
    if (
        lat1 == null || lng1 == null || lat2 == null || lng2 == null ||
        !Number.isFinite(Number(lat1)) || !Number.isFinite(Number(lng1)) ||
        !Number.isFinite(Number(lat2)) || !Number.isFinite(Number(lng2))
    ) {
        return null;
    }

    const toRad = (deg) => (deg * Math.PI) / 180;
    const R = 6371;
    const dLat = toRad(Number(lat2) - Number(lat1));
    const dLng = toRad(Number(lng2) - Number(lng1));
    const a =
        Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos(toRad(Number(lat1))) * Math.cos(toRad(Number(lat2))) *
        Math.sin(dLng / 2) * Math.sin(dLng / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return Number((R * c).toFixed(1));
}

module.exports = {
    resolveCoordinatesFromAddress,
    calculateDistanceKm
};
