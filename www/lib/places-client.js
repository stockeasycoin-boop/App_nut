/**
 * Google Places API (New) — nearby grocery / restaurants for protein sources.
 * Key: app-secrets.js → PLATE_GOOGLE_MAPS_API_KEY, or Settings override (localStorage).
 */
(function (global) {
  const SEARCH_URL = 'https://places.googleapis.com/v1/places:searchText';
  const FIELD_MASK =
    'places.displayName,places.formattedAddress,places.rating,places.userRatingCount,places.googleMapsUri,places.location,places.primaryType';

  const CITY_COORDS = {
    hyderabad: { latitude: 17.385044, longitude: 78.486671 },
    mumbai: { latitude: 19.075984, longitude: 72.877656 },
    default: { latitude: 28.613939, longitude: 77.209023 },
  };

  const DEFAULT_FILTER = { minReviews: 500, minRating: 4.0 };

  function cityCenter(city) {
    const key = String(city || '')
      .trim()
      .toLowerCase();
    if (key.includes('mumbai')) return CITY_COORDS.mumbai;
    if (key.includes('hyderabad')) return CITY_COORDS.hyderabad;
    return CITY_COORDS.default;
  }

  function getUserMapsKey() {
    try {
      return (localStorage.getItem('dl_google_maps_key') || '').trim();
    } catch (e) {
      return '';
    }
  }

  function getMapsApiKey() {
    const user = getUserMapsKey();
    if (user) return user;
    return (global.PLATE_GOOGLE_MAPS_API_KEY && String(global.PLATE_GOOGLE_MAPS_API_KEY).trim()) || '';
  }

  function loadPlacesFilter() {
    try {
      const raw = localStorage.getItem('dl_places_filter');
      if (raw) return Object.assign({}, DEFAULT_FILTER, JSON.parse(raw));
    } catch (e) {}
    return { ...DEFAULT_FILTER };
  }

  function savePlacesFilter(filter) {
    try {
      localStorage.setItem('dl_places_filter', JSON.stringify(filter));
    } catch (e) {}
  }

  function mapsSearchFallbackUrl(source, coords, city) {
    const isMeal = source.exploreContext === 'meal' || source.placeKind === 'restaurant';
    const q = [
      source.placeQuery || source.name,
      isMeal ? 'restaurant cafe' : 'grocery supermarket',
      city || '',
    ]
      .filter(Boolean)
      .join(' ');
    const enc = encodeURIComponent(q);
    if (coords) {
      return (
        'https://www.google.com/maps/search/?api=1&query=' +
        enc +
        '&query_place_id=&center=' +
        coords.latitude +
        ',' +
        coords.longitude
      );
    }
    return 'https://www.google.com/maps/search/?api=1&query=' + enc;
  }

  function getCurrentPosition() {
    return new Promise((resolve, reject) => {
      if (!navigator.geolocation) {
        reject(new Error('Location not available on this device'));
        return;
      }
      navigator.geolocation.getCurrentPosition(
        (pos) =>
          resolve({
            latitude: pos.coords.latitude,
            longitude: pos.coords.longitude,
          }),
        (err) => reject(err),
        { enableHighAccuracy: true, timeout: 12000, maximumAge: 600000 }
      );
    });
  }

  function passFilter(place, filter) {
    const rating = Number(place.rating) || 0;
    const reviews = Number(place.userRatingCount ?? place.user_ratings_total) || 0;
    return rating >= filter.minRating && reviews >= filter.minReviews;
  }

  function haversineKm(lat1, lon1, lat2, lon2) {
    const R = 6371;
    const toRad = (d) => (d * Math.PI) / 180;
    const dLat = toRad(lat2 - lat1);
    const dLon = toRad(lon2 - lon1);
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }

  function formatDistanceKm(km) {
    if (!km && km !== 0) return '';
    if (km < 1) return Math.round(km * 1000) + ' m';
    return (Math.round(km * 10) / 10) + ' km';
  }

  /** Urban averages (estimates — not live traffic). */
  function estimateTravelMinutes(km, speedKmh) {
    if (!km) return null;
    return Math.max(1, Math.round((km / speedKmh) * 60));
  }

  function normalizePlace(p, origin) {
    const lat = p.location && p.location.latitude;
    const lng = p.location && p.location.longitude;
    const place = {
      name: (p.displayName && p.displayName.text) || p.name || 'Place',
      address: p.formattedAddress || '',
      rating: Number(p.rating) || 0,
      reviewCount: Number(p.userRatingCount) || 0,
      mapsUrl: p.googleMapsUri || '',
      type: p.primaryType || '',
      distanceKm: null,
      distanceLabel: '',
      driveMin: null,
      walkMin: null,
    };
    if (origin && lat != null && lng != null) {
      const km = haversineKm(origin.latitude, origin.longitude, lat, lng);
      place.distanceKm = Math.round(km * 100) / 100;
      place.distanceLabel = formatDistanceKm(km);
      place.driveMin = estimateTravelMinutes(km, 22);
      place.walkMin = estimateTravelMinutes(km, 4.8);
    }
    return place;
  }

  function sortPlacesByDistance(places) {
    return places.slice().sort((a, b) => {
      const da = a.distanceKm != null ? a.distanceKm : 9999;
      const db = b.distanceKm != null ? b.distanceKm : 9999;
      return da - db;
    });
  }

  async function searchNearbyForSource(source, city, filter) {
    const apiKey = getMapsApiKey();
    const f = filter || loadPlacesFilter();
    let coords;
    let locationSource = 'gps';
    try {
      coords = await getCurrentPosition();
    } catch (e) {
      coords = cityCenter(city);
      locationSource = 'city';
    }

    const textQuery = [source.placeQuery || source.name, city]
      .filter(Boolean)
      .join(' ');

    if (!apiKey) {
      return {
        places: [],
        coords,
        fallbackUrl: mapsSearchFallbackUrl(source, coords, city),
        error: 'no_key',
        filter: f,
        locationSource,
      };
    }

    const body = {
      textQuery,
      locationBias: {
        circle: {
          center: { latitude: coords.latitude, longitude: coords.longitude },
          radius: 8000.0,
        },
      },
      includedType:
        source.exploreContext === 'meal' || source.placeKind === 'restaurant' ? 'restaurant' : 'grocery_store',
      minRating: f.minRating,
    };

    try {
      const response = await fetch(SEARCH_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Goog-Api-Key': apiKey,
          'X-Goog-FieldMask': FIELD_MASK,
        },
        body: JSON.stringify(body),
      });

      if (!response.ok) {
        let msg = 'Places API ' + response.status;
        try {
          const err = await response.json();
          if (err.error && err.error.message) msg = err.error.message;
        } catch (e) {}
        return {
          places: [],
          coords,
          fallbackUrl: mapsSearchFallbackUrl(source, coords, city),
          error: msg,
          filter: f,
          locationSource,
        };
      }

      const data = await response.json();
      let places = (data.places || []).map((p) => normalizePlace(p, coords)).filter((p) => passFilter(p, f));

      if (!places.length && data.places && data.places.length) {
        places = (data.places || [])
          .map((p) => normalizePlace(p, coords))
          .sort((a, b) => b.reviewCount - a.reviewCount)
          .slice(0, 5);
      }

      places = sortPlacesByDistance(places);

      return {
        places,
        coords,
        fallbackUrl: mapsSearchFallbackUrl(source, coords, city),
        error: null,
        filter: f,
        locationSource,
      };
    } catch (e) {
      return {
        places: [],
        coords,
        fallbackUrl: mapsSearchFallbackUrl(source, coords, city),
        error: e.message || 'Network error',
        filter: f,
        locationSource,
      };
    }
  }

  global.PlatePlaces = {
    DEFAULT_FILTER,
    getMapsApiKey,
    getUserMapsKey,
    loadPlacesFilter,
    savePlacesFilter,
    searchNearbyForSource,
    mapsSearchFallbackUrl,
    cityCenter,
  };
})(typeof window !== 'undefined' ? window : globalThis);