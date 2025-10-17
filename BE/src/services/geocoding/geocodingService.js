const axios = require('axios');

/**
 * Geocoding Service
 * Supports both Google Maps and Mapbox (free tier)
 *
 * For Google Maps: Set GOOGLE_MAPS_API_KEY in .env
 * For Mapbox: Set MAPBOX_ACCESS_TOKEN in .env
 */

class GeocodingService {
  constructor() {
    this.provider = process.env.GEOCODING_PROVIDER || 'mapbox'; // 'google' or 'mapbox'
    this.googleApiKey = process.env.GOOGLE_MAPS_API_KEY;
    this.mapboxToken = process.env.MAPBOX_ACCESS_TOKEN;
  }

  /**
   * Search for places based on query string (autocomplete)
   */
  async searchPlaces(query, location = null) {
    if (this.provider === 'google' && this.googleApiKey) {
      return this._searchPlacesGoogle(query, location);
    } else if (this.provider === 'mapbox' && this.mapboxToken) {
      return this._searchPlacesMapbox(query, location);
    } else {
      throw new Error('No geocoding provider configured. Set GOOGLE_MAPS_API_KEY or MAPBOX_ACCESS_TOKEN in .env');
    }
  }

  /**
   * Reverse geocode: Get address from coordinates
   */
  async reverseGeocode(latitude, longitude) {
    if (this.provider === 'google' && this.googleApiKey) {
      return this._reverseGeocodeGoogle(latitude, longitude);
    } else if (this.provider === 'mapbox' && this.mapboxToken) {
      return this._reverseGeocodeMapbox(latitude, longitude);
    } else {
      throw new Error('No geocoding provider configured');
    }
  }

  /**
   * Calculate route between two points (with polyline)
   */
  async getRoute(origin, destination) {
    if (this.provider === 'google' && this.googleApiKey) {
      return this._getRouteGoogle(origin, destination);
    } else if (this.provider === 'mapbox' && this.mapboxToken) {
      return this._getRouteMapbox(origin, destination);
    } else {
      throw new Error('No geocoding provider configured');
    }
  }

  // ============================================
  // GOOGLE MAPS IMPLEMENTATION
  // ============================================

  async _searchPlacesGoogle(query, location) {
    try {
      const params = {
        input: query,
        key: this.googleApiKey,
        types: 'geocode|establishment'
      };

      if (location) {
        params.location = `${location.latitude},${location.longitude}`;
        params.radius = 50000; // 50km radius
      }

      const response = await axios.get(
        'https://maps.googleapis.com/maps/api/place/autocomplete/json',
        { params }
      );

      return response.data.predictions.map(place => ({
        id: place.place_id,
        name: place.description,
        address: place.description
      }));
    } catch (error) {
      console.error('Google Places search error:', error.message);
      throw new Error('Failed to search places');
    }
  }

  async _reverseGeocodeGoogle(latitude, longitude) {
    try {
      const response = await axios.get(
        'https://maps.googleapis.com/maps/api/geocode/json',
        {
          params: {
            latlng: `${latitude},${longitude}`,
            key: this.googleApiKey
          }
        }
      );

      if (response.data.results && response.data.results.length > 0) {
        return {
          address: response.data.results[0].formatted_address,
          latitude,
          longitude
        };
      }

      throw new Error('No address found for coordinates');
    } catch (error) {
      console.error('Google reverse geocode error:', error.message);
      throw new Error('Failed to reverse geocode');
    }
  }

  async _getRouteGoogle(origin, destination) {
    try {
      const response = await axios.get(
        'https://maps.googleapis.com/maps/api/directions/json',
        {
          params: {
            origin: `${origin.latitude},${origin.longitude}`,
            destination: `${destination.latitude},${destination.longitude}`,
            key: this.googleApiKey,
            mode: 'driving'
          }
        }
      );

      if (response.data.routes && response.data.routes.length > 0) {
        const route = response.data.routes[0];
        const leg = route.legs[0];

        return {
          distance_km: leg.distance.value / 1000,
          duration_minutes: Math.ceil(leg.duration.value / 60),
          polyline: route.overview_polyline.points,
          steps: leg.steps.map(step => ({
            distance: step.distance.text,
            duration: step.duration.text,
            instruction: step.html_instructions.replace(/<[^>]*>/g, '')
          }))
        };
      }

      throw new Error('No route found');
    } catch (error) {
      console.error('Google route error:', error.message);
      throw new Error('Failed to get route');
    }
  }

  // ============================================
  // MAPBOX IMPLEMENTATION (FREE TIER)
  // ============================================

  async _searchPlacesMapbox(query, location) {
    try {
      let url = `https://api.mapbox.com/geocoding/v5/mapbox.places/${encodeURIComponent(query)}.json`;

      const params = {
        access_token: this.mapboxToken,
        autocomplete: true,
        limit: 5
      };

      if (location) {
        params.proximity = `${location.longitude},${location.latitude}`;
      }

      const response = await axios.get(url, { params });

      return response.data.features.map(place => ({
        id: place.id,
        name: place.place_name,
        address: place.place_name,
        coordinates: {
          latitude: place.center[1],
          longitude: place.center[0]
        }
      }));
    } catch (error) {
      console.error('Mapbox search error:', error.message);
      throw new Error('Failed to search places');
    }
  }

  async _reverseGeocodeMapbox(latitude, longitude) {
    try {
      const url = `https://api.mapbox.com/geocoding/v5/mapbox.places/${longitude},${latitude}.json`;

      const response = await axios.get(url, {
        params: {
          access_token: this.mapboxToken
        }
      });

      if (response.data.features && response.data.features.length > 0) {
        return {
          address: response.data.features[0].place_name,
          latitude,
          longitude
        };
      }

      throw new Error('No address found for coordinates');
    } catch (error) {
      console.error('Mapbox reverse geocode error:', error.message);
      throw new Error('Failed to reverse geocode');
    }
  }

  async _getRouteMapbox(origin, destination) {
    try {
      const url = `https://api.mapbox.com/directions/v5/mapbox/driving/${origin.longitude},${origin.latitude};${destination.longitude},${destination.latitude}`;

      const response = await axios.get(url, {
        params: {
          access_token: this.mapboxToken,
          geometries: 'polyline',
          steps: true,
          overview: 'full'
        }
      });

      if (response.data.routes && response.data.routes.length > 0) {
        const route = response.data.routes[0];

        return {
          distance_km: route.distance / 1000,
          duration_minutes: Math.ceil(route.duration / 60),
          polyline: route.geometry,
          steps: route.legs[0].steps.map(step => ({
            distance: `${(step.distance / 1000).toFixed(1)} km`,
            duration: `${Math.ceil(step.duration / 60)} min`,
            instruction: step.maneuver.instruction
          }))
        };
      }

      throw new Error('No route found');
    } catch (error) {
      console.error('Mapbox route error:', error.message);
      throw new Error('Failed to get route');
    }
  }
}

module.exports = new GeocodingService();
